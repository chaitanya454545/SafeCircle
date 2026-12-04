import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { randomBytes, randomInt, randomUUID, createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { db, transaction } from './db.js';

const app = express();
const port = Number(process.env.PORT || 8080);
const tenantId = process.env.DEFAULT_TENANT_ID || 'default-india-community';
const jwtSecret = process.env.JWT_SECRET;
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && (!jwtSecret || jwtSecret.length < 32)) throw new Error('JWT_SECRET must contain at least 32 characters in production');
if (isProduction && !process.env.OTP_DELIVERY_URL) throw new Error('OTP_DELIVERY_URL is required in production');
const signingKey = jwtSecret || randomBytes(32).toString('hex');
const now = () => new Date().toISOString();
const hash = (value) => createHash('sha256').update(value).digest('hex');
const id = (prefix) => `${prefix}_${randomUUID()}`;
const fail = (status, code, message, details) => Object.assign(new Error(message), { status, code, details });

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(express.json({ limit: '32kb' }));
app.use((req,res,next)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy','same-site');
  next();
});
app.use((req, res, next) => {
  const origin = process.env.CORS_ORIGIN;
  if (origin && req.headers.origin === origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const api = express.Router();
const rateBuckets = new Map();
function limitRequests(windowMs,limit) {
  return (req,res,next) => {
    const key=`${req.ip}:${req.path}`;
    const tick=Date.now();
    let bucket=rateBuckets.get(key);
    if(!bucket||bucket.until<=tick) bucket={count:0,until:tick+windowMs};
    bucket.count++;
    rateBuckets.set(key,bucket);
    if(rateBuckets.size>10_000) for(const [k,v] of rateBuckets) if(v.until<=tick) rateBuckets.delete(k);
    res.setHeader('RateLimit-Limit',String(limit));
    res.setHeader('RateLimit-Remaining',String(Math.max(0,limit-bucket.count)));
    if(bucket.count>limit) return next(fail(429,'RATE_LIMITED','Too many requests; try again later'));
    next();
  };
}
api.use(limitRequests(60_000,60));
const authLimit = limitRequests(15*60_000,10);

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({ sub: user.id, tid: user.tenant_id, iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 3600) })).toString('base64url');
  const signature = createHmac('sha256', signingKey).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
function requireAuth(req, res, next) {
  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) throw new Error('missing');
    const [payload, signature] = token.split('.');
    const expected = createHmac('sha256', signingKey).update(payload).digest();
    const actual = Buffer.from(signature || '', 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('signature');
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (claims.exp <= Date.now()/1000) throw new Error('expired');
    const user = db.prepare('SELECT * FROM users WHERE id=? AND tenant_id=? AND status="active"').get(claims.sub, claims.tid);
    if (!user) throw new Error('user');
    req.user = { ...user, roles: JSON.parse(user.roles) };
    next();
  } catch { next(fail(401, 'UNAUTHENTICATED', 'Sign in to continue')); }
}
function requireRole(...roles) {
  return (req, res, next) => req.user?.roles.some((role) => roles.includes(role)) ? next() : next(fail(403, 'FORBIDDEN', 'This action is not allowed'));
}
function audit(actorId, action, target, reason = 'User initiated action', outcome = 'ALLOWED') {
  db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)').run(id('aud'), tenantId, actorId, action, target, reason, outcome, now());
}
function requiredString(value, name, max, min = 1) {
  if (typeof value !== 'string') throw fail(422, 'VALIDATION_ERROR', `${name} is required`);
  const v = value.trim();
  if (v.length < min || v.length > max) throw fail(422, 'VALIDATION_ERROR', `${name} must be ${min}-${max} characters`);
  return v;
}
function publicUser(user) {
  return { id: user.id, tenantId: user.tenant_id, email: user.email, alias: user.alias, preferredLanguage: user.preferred_language, age18Verified: Boolean(user.age18_verified), roles: JSON.parse(user.roles), status: user.status };
}
function sessionMember(req, sessionId) {
  const session = db.prepare('SELECT * FROM sessions WHERE id=? AND tenant_id=?').get(sessionId, req.user.tenant_id);
  if (!session || ![session.talker_id, session.listener_id].includes(req.user.id)) throw fail(404, 'NOT_FOUND', 'Session not found');
  return session;
}

api.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok', time: now() } }));
api.post('/auth/otp', authLimit, async (req, res, next) => {
  try {
    const email = requiredString(req.body.email?.toLowerCase(), 'email', 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(422, 'VALIDATION_ERROR', 'Enter a valid email address');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const challengeId = id('otp');
    db.prepare('INSERT INTO otp_challenges(id,email,code_hash,expires_at,created_at) VALUES(?,?,?,?,?)').run(challengeId, email, hash(`${challengeId}:${code}`), Date.now()+5*60_000, now());
    if (process.env.OTP_DELIVERY_URL) {
      const response = await fetch(process.env.OTP_DELIVERY_URL, { method: 'POST', headers: { 'content-type':'application/json', ...(process.env.OTP_DELIVERY_TOKEN ? {authorization:`Bearer ${process.env.OTP_DELIVERY_TOKEN}`} : {}) }, body: JSON.stringify({ to: email, code, expiresInSeconds: 300 }) });
      if (!response.ok) throw fail(503, 'DELIVERY_UNAVAILABLE', 'Unable to send a sign-in code right now');
    } else if (!isProduction && process.env.DEV_RETURN_OTP === 'true') {
      return res.status(202).json({ success: true, data: { challengeId, expiresInSeconds: 300, developmentCode: code } });
    } else if (!isProduction) {
      console.info(JSON.stringify({ event:'development_otp', email, code, challengeId }));
    }
    res.status(202).json({ success: true, data: { challengeId, expiresInSeconds: 300 } });
  } catch (e) { next(e); }
});
api.post('/auth/verify', authLimit, (req, res, next) => {
  try {
    const challengeId = requiredString(req.body.challengeId, 'challengeId', 100);
    const code = requiredString(req.body.code, 'code', 6, 6);
    const challenge = db.prepare('SELECT * FROM otp_challenges WHERE id=?').get(challengeId);
    if (!challenge || challenge.consumed_at || challenge.expires_at < Date.now() || challenge.attempts >= 5) throw fail(401, 'OTP_INVALID', 'The sign-in code is invalid or expired');
    const valid = timingSafeEqual(Buffer.from(challenge.code_hash), Buffer.from(hash(`${challengeId}:${code}`)));
    db.prepare('UPDATE otp_challenges SET attempts=attempts+1, consumed_at=CASE WHEN ? THEN ? ELSE consumed_at END WHERE id=?').run(valid ? 1:0, valid ? Date.now():null, challengeId);
    if (!valid) throw fail(401, 'OTP_INVALID', 'The sign-in code is invalid or expired');
    let user = db.prepare('SELECT * FROM users WHERE tenant_id=? AND email=?').get(tenantId, challenge.email);
    if (!user) {
      const userId = id('usr');
      db.prepare('INSERT INTO users(id,tenant_id,email,created_at) VALUES(?,?,?,?)').run(userId, tenantId, challenge.email, now());
      user = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
    }
    res.json({ success: true, data: { accessToken: signToken(user), tokenType:'Bearer', expiresIn:Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 3600), user:publicUser(user) } });
  } catch (e) { next(e); }
});
api.get('/me', requireAuth, (req,res) => res.json({success:true,data:publicUser(req.user)}));
api.patch('/me', requireAuth, (req,res,next) => {
  try {
    const alias = requiredString(req.body.alias, 'alias', 40, 2);
    const language = req.body.preferredLanguage || req.user.preferred_language;
    if (!['English','Hindi','Hinglish','Any'].includes(language)) throw fail(422,'VALIDATION_ERROR','Unsupported language');
    db.prepare('UPDATE users SET alias=?,preferred_language=? WHERE id=?').run(alias,language,req.user.id);
    res.json({success:true,data:publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id))});
  } catch(e) { next(e); }
});
api.post('/consents', requireAuth, (req,res,next) => {
  try {
    if (req.body.age18Verified !== true || req.body.accepted !== true) throw fail(422,'CONSENT_REQUIRED','Age and service consent are required');
    const version = requiredString(req.body.noticeVersion || process.env.CONSENT_NOTICE_VERSION || '1', 'noticeVersion', 40);
    const alias = requiredString(req.body.alias, 'alias', 40, 2);
    db.prepare('UPDATE users SET age18_verified=1,alias=? WHERE id=?').run(alias,req.user.id);
    db.prepare('INSERT INTO consents VALUES(?,?,?,?,?)').run(id('cns'),req.user.id,req.user.tenant_id,version,now());
    res.status(201).json({success:true,data:{accepted:true,version}});
  } catch(e) { next(e); }
});
api.delete('/me', requireAuth, (req,res) => {
  db.prepare('UPDATE users SET status="deletion_pending" WHERE id=?').run(req.user.id);
  audit(req.user.id,'REQUEST_ACCOUNT_DELETION',req.user.id);
  res.status(202).json({success:true,data:{status:'pending_review'}});
});
api.get('/listener-application', requireAuth, (req,res) => {
  const item = db.prepare('SELECT * FROM listener_applications WHERE user_id=? AND tenant_id=?').get(req.user.id,req.user.tenant_id);
  res.json({success:true,data:item ? {...item,modules:JSON.parse(item.modules),available:Boolean(item.available)} : null});
});
api.post('/listener-application', requireAuth, (req,res,next) => {
  try {
    if (!req.user.age18_verified) throw fail(403,'CONSENT_REQUIRED','Complete age and service consent first');
    const modules = req.body.modules;
    if (!Array.isArray(modules) || modules.length < 1 || modules.length > 30 || modules.some(x => typeof x !== 'string' || x.length > 80)) throw fail(422,'VALIDATION_ERROR','Complete the required training modules');
    const appId=id('lapp'), time=now();
    db.prepare(`INSERT INTO listener_applications(id,user_id,tenant_id,modules,created_at) VALUES(?,?,?,?,?) ON CONFLICT(tenant_id,user_id) DO UPDATE SET modules=excluded.modules,status='pending_review',available=0,created_at=excluded.created_at`).run(appId,req.user.id,req.user.tenant_id,JSON.stringify([...new Set(modules)]),time);
    res.status(201).json({success:true,data:{status:'pending_review'}});
  } catch(e) { next(e); }
});
api.patch('/listener-application/availability', requireAuth, (req,res,next) => {
  try {
    if (typeof req.body.available !== 'boolean') throw fail(422,'VALIDATION_ERROR','available must be a boolean');
    const result=db.prepare("UPDATE listener_applications SET available=? WHERE user_id=? AND tenant_id=? AND status='approved'").run(req.body.available?1:0,req.user.id,req.user.tenant_id);
    if (!result.changes) throw fail(403,'LISTENER_NOT_APPROVED','An approved listener application is required');
    res.json({success:true,data:{available:req.body.available}});
  } catch(e) { next(e); }
});
api.post('/requests', requireAuth, (req,res,next) => {
  try {
    if (!req.user.age18_verified) throw fail(403,'CONSENT_REQUIRED','Complete age and service consent first');
    const note=typeof req.body.optionalNote==='string'?req.body.optionalNote.trim():'';
    if (note.length>1000) throw fail(422,'VALIDATION_ERROR','optionalNote is too long');
    const language=req.body.preferredLanguage;
    if (!['English','Hindi','Hinglish','Any'].includes(language)) throw fail(422,'VALIDATION_ERROR','Unsupported language');
    const reqId=id('req'), time=now();
    db.prepare('INSERT INTO session_requests(id,tenant_id,talker_id,note,preferred_language,created_at) VALUES(?,?,?,?,?,?)').run(reqId,req.user.tenant_id,req.user.id,note,language,time);
    res.status(201).json({success:true,data:{id:reqId,status:'waiting',createdAt:time,waitSeconds:0}});
  } catch(e) { next(e); }
});
api.get('/requests/queue', requireAuth, requireRole('listener'), (req,res) => {
  const items=db.prepare(`SELECT r.id,r.preferred_language,r.created_at,r.note FROM session_requests r
    WHERE r.tenant_id=? AND r.status='waiting' AND r.talker_id<>?
    AND NOT EXISTS (SELECT 1 FROM blocked_pairs b WHERE b.tenant_id=r.tenant_id AND ((b.user_a=? AND b.user_b=r.talker_id) OR (b.user_b=? AND b.user_a=r.talker_id)))
    ORDER BY r.created_at LIMIT 50`).all(req.user.tenant_id,req.user.id,req.user.id,req.user.id);
  res.json({success:true,data:items});
});
api.delete('/requests/:id', requireAuth, (req,res,next) => {
  try { const r=db.prepare("UPDATE session_requests SET status='cancelled' WHERE id=? AND talker_id=? AND tenant_id=? AND status='waiting'").run(req.params.id,req.user.id,req.user.tenant_id); if (!r.changes) throw fail(404,'NOT_FOUND','Waiting request not found'); res.status(204).end(); }
  catch(e){next(e);}
});
api.post('/requests/:id/decline', requireAuth, requireRole('listener'), (req,res,next) => {
  try {
    const request=db.prepare("SELECT * FROM session_requests WHERE id=? AND tenant_id=? AND status='waiting'").get(req.params.id,req.user.tenant_id);
    if (!request) throw fail(404,'NOT_FOUND','Waiting request not found');
    const declined=JSON.parse(request.declined_by); if (!declined.includes(req.user.id)) declined.push(req.user.id);
    db.prepare('UPDATE session_requests SET declined_by=? WHERE id=?').run(JSON.stringify(declined),request.id);
    res.status(204).end();
  } catch(e){next(e);}
});
api.post('/requests/:id/accept', requireAuth, requireRole('listener'), (req,res,next) => {
  try {
    const result=transaction(() => {
      const application=db.prepare("SELECT * FROM listener_applications WHERE user_id=? AND tenant_id=? AND status='approved' AND available=1").get(req.user.id,req.user.tenant_id);
      if (!application) throw fail(403,'LISTENER_UNAVAILABLE','An approved, available listener account is required');
      const request=db.prepare("SELECT * FROM session_requests WHERE id=? AND tenant_id=? AND status='waiting'").get(req.params.id,req.user.tenant_id);
      if (!request || JSON.parse(request.declined_by).includes(req.user.id)) throw fail(409,'REQUEST_UNAVAILABLE','This request is no longer available');
      const blocked=db.prepare('SELECT 1 FROM blocked_pairs WHERE tenant_id=? AND user_a=? AND user_b=?').get(req.user.tenant_id,...[request.talker_id,req.user.id].sort());
      if (blocked) throw fail(403,'PAIR_BLOCKED','This match is unavailable');
      const claimed=db.prepare("UPDATE session_requests SET status='matched' WHERE id=? AND status='waiting'").run(request.id);
      if (!claimed.changes) throw fail(409,'REQUEST_UNAVAILABLE','This request was already accepted');
      const sessionId=id('ses'), time=now();
      db.prepare('INSERT INTO sessions(id,tenant_id,request_id,talker_id,listener_id,started_at) VALUES(?,?,?,?,?,?)').run(sessionId,req.user.tenant_id,request.id,request.talker_id,req.user.id,time);
      db.prepare('UPDATE listener_applications SET available=0 WHERE user_id=?').run(req.user.id);
      return {sessionId,startedAt:time};
    });
    res.status(201).json({success:true,data:result});
  } catch(e){next(e);}
});
api.get('/sessions', requireAuth, (req,res) => {
  const items=db.prepare('SELECT * FROM sessions WHERE tenant_id=? AND (talker_id=? OR listener_id=?) ORDER BY started_at DESC LIMIT 100').all(req.user.tenant_id,req.user.id,req.user.id);
  res.json({success:true,data:items});
});
api.get('/sessions/:id/messages', requireAuth, (req,res,next) => {
  try { sessionMember(req,req.params.id); const rows=db.prepare('SELECT id,session_id AS sessionId,sender_id AS senderId,body,created_at AS createdAt FROM messages WHERE session_id=? ORDER BY created_at LIMIT 500').all(req.params.id); res.json({success:true,data:rows}); }
  catch(e){next(e);}
});
api.post('/sessions/:id/messages', requireAuth, (req,res,next) => {
  try {
    const session=sessionMember(req,req.params.id); if (session.status!=='active') throw fail(409,'SESSION_ENDED','This conversation has ended');
    const body=requiredString(req.body.body,'body',4000); const key=requiredString(req.get('Idempotency-Key') || req.body.idempotencyKey,'Idempotency-Key',100);
    const messageId=id('msg'), time=now();
    db.prepare('INSERT OR IGNORE INTO messages VALUES(?,?,?,?,?,?)').run(messageId,session.id,req.user.id,key,body,time);
    const saved=db.prepare('SELECT id,session_id AS sessionId,sender_id AS senderId,body,created_at AS createdAt FROM messages WHERE session_id=? AND sender_id=? AND idempotency_key=?').get(session.id,req.user.id,key);
    res.status(201).json({success:true,data:saved});
  } catch(e){next(e);}
});
api.post('/sessions/:id/end', requireAuth, (req,res,next) => {
  try { const s=sessionMember(req,req.params.id); db.prepare("UPDATE sessions SET status='ended',ended_at=?,ended_by=? WHERE id=? AND status='active'").run(now(),req.user.id,s.id); res.status(204).end(); }
  catch(e){next(e);}
});
api.post('/sessions/:id/rating', requireAuth, (req,res,next) => {
  try { const s=sessionMember(req,req.params.id); const score=req.body.score; if (!Number.isInteger(score)||score<1||score>5) throw fail(422,'VALIDATION_ERROR','score must be an integer from 1 to 5'); if (s.talker_id!==req.user.id||s.status!=='ended') throw fail(403,'FORBIDDEN','Only the talker can rate an ended session'); db.prepare('UPDATE sessions SET rating=? WHERE id=?').run(score,s.id); res.status(204).end(); }
  catch(e){next(e);}
});
api.post('/sessions/:id/reports', requireAuth, (req,res,next) => {
  try {
    const s=sessionMember(req,req.params.id); const subjectId=s.talker_id===req.user.id?s.listener_id:s.talker_id;
    const category=requiredString(req.body.category,'category',120); const categories=['Boundary violation or unsolicited clinical advice','Harassment or disrespectful conduct','Off-platform contact solicitation','Immediate safety concern'];
    if (!categories.includes(category)) throw fail(422,'VALIDATION_ERROR','Unsupported report category');
    const details=requiredString(req.body.details||'Report submitted without additional details','details',2000);
    const reportId=id('rpt'), time=now();
    transaction(()=>{
      db.prepare('INSERT INTO reports(id,tenant_id,session_id,reporter_id,subject_id,category,details,also_blocked,created_at) VALUES(?,?,?,?,?,?,?,?,?)').run(reportId,req.user.tenant_id,s.id,req.user.id,subjectId,category,details,req.body.alsoBlocked===true?1:0,time);
      if (req.body.alsoBlocked===true) { const [a,b]=[req.user.id,subjectId].sort(); db.prepare('INSERT OR IGNORE INTO blocked_pairs VALUES(?,?,?,?)').run(req.user.tenant_id,a,b,time); }
      audit(req.user.id,'SUBMIT_SAFETY_REPORT',reportId,category);
    });
    res.status(201).json({success:true,data:{id:reportId,status:'Open',createdAt:time}});
  } catch(e){next(e);}
});
api.get('/help', (req,res) => {
  const items=db.prepare('SELECT payload FROM help_entries WHERE active=1 AND stale=0 ORDER BY updated_at DESC').all().map(x=>JSON.parse(x.payload));
  res.json({success:true,data:items});
});
api.post('/support-tickets', (req,res,next) => {
  try { const category=requiredString(req.body.category,'category',80); const message=requiredString(req.body.message,'message',3000); const ticketId=id('sup'); db.prepare('INSERT INTO support_tickets VALUES(?,?,?,?,?,?,?)').run(ticketId,tenantId,null,category,message,'Received',now()); res.status(201).json({success:true,data:{id:ticketId,status:'Received'}}); }
  catch(e){next(e);}
});
api.get('/moderation/reports', requireAuth, requireRole('moderator','admin'), (req,res) => {
  const items=db.prepare('SELECT id,session_id AS sessionId,reporter_id AS reporterId,subject_id AS subjectId,category,details,status,assigned_to AS assignedTo,disposition,created_at AS createdAt FROM reports WHERE tenant_id=? ORDER BY created_at DESC LIMIT 200').all(req.user.tenant_id);
  res.json({success:true,data:items});
});
api.post('/moderation/reports/:id/assign', requireAuth, requireRole('moderator','admin'), (req,res,next) => {
  try { const r=db.prepare("UPDATE reports SET status='Assigned',assigned_to=? WHERE id=? AND tenant_id=? AND status<>'Closed'").run(req.user.id,req.params.id,req.user.tenant_id); if(!r.changes) throw fail(404,'NOT_FOUND','Open report not found'); audit(req.user.id,'ASSIGN_CASE',req.params.id); res.status(204).end(); }
  catch(e){next(e);}
});
api.post('/moderation/reports/:id/close', requireAuth, requireRole('moderator','admin'), (req,res,next) => {
  try { const reason=requiredString(req.body.reason,'reason',1000); const r=db.prepare("UPDATE reports SET status='Closed',disposition=?,closed_at=? WHERE id=? AND tenant_id=? AND status<>'Closed'").run(reason,now(),req.params.id,req.user.tenant_id); if(!r.changes) throw fail(404,'NOT_FOUND','Open report not found'); audit(req.user.id,'CLOSE_CASE',req.params.id,reason); res.status(204).end(); }
  catch(e){next(e);}
});
api.use((req,res,next)=>next(fail(404,'NOT_FOUND','API endpoint not found')));
app.use('/api/v1',api);
const distDir = path.resolve(process.cwd(), 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir, {
    immutable: true,
    maxAge: '1y',
    index: false,
  }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}
app.use((err,req,res,next) => {
  const status=Number.isInteger(err.status)?err.status:500;
  if (status>=500) console.error(JSON.stringify({event:'request_error',path:req.path,method:req.method,message:err.message,requestId:req.get('x-request-id')||null}));
  res.status(status).json({success:false,message:status>=500?'An unexpected error occurred':err.message,code:err.code||'INTERNAL_ERROR',...(err.details?{errors:err.details}:{})});
});
const server=app.listen(port,()=>console.info(JSON.stringify({event:'server_started',port,nodeEnv:process.env.NODE_ENV||'development'})));
function shutdown(){server.close(()=>{db.close();process.exit(0);}); setTimeout(()=>process.exit(1),10_000).unref();}
process.on('SIGTERM',shutdown); process.on('SIGINT',shutdown);
