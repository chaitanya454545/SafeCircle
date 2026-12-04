import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import {
  randomBytes,
  randomInt,
  randomUUID,
  createHash,
  createHmac,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { closeDatabase, connectDatabase, db, runTransaction } from './db.js';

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
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(express.json({ limit: '32kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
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
function limitRequests(windowMs, limit) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const tick = Date.now();
    let bucket = rateBuckets.get(key);
    if (!bucket || bucket.until <= tick) bucket = { count: 0, until: tick + windowMs };
    bucket.count += 1;
    rateBuckets.set(key, bucket);
    if (rateBuckets.size > 10_000) {
      for (const [bucketKey, value] of rateBuckets) if (value.until <= tick) rateBuckets.delete(bucketKey);
    }
    res.setHeader('RateLimit-Limit', String(limit));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
    if (bucket.count > limit) return next(fail(429, 'RATE_LIMITED', 'Too many requests; try again later'));
    next();
  };
}
api.use(limitRequests(60_000, 60));
const authLimit = limitRequests(15 * 60_000, 10);

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({
    sub: user.id,
    tid: user.tenant_id,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 3600),
  })).toString('base64url');
  const signature = createHmac('sha256', signingKey).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

const requireAuth = asyncHandler(async (req, _res, next) => {
  let claims;
  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) throw new Error('missing');
    const [payload, signature] = token.split('.');
    const expected = createHmac('sha256', signingKey).update(payload).digest();
    const actual = Buffer.from(signature || '', 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error('signature');
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (claims.exp <= Date.now() / 1000) throw new Error('expired');
  } catch {
    throw fail(401, 'UNAUTHENTICATED', 'Sign in to continue');
  }
  const user = await db.collection('users').findOne({
    id: claims.sub,
    tenant_id: claims.tid,
    status: 'active',
  });
  if (!user) throw fail(401, 'UNAUTHENTICATED', 'Sign in to continue');
  req.user = user;
  next();
});

function requireRole(...roles) {
  return (req, _res, next) => req.user?.roles?.some((role) => roles.includes(role))
    ? next()
    : next(fail(403, 'FORBIDDEN', 'This action is not allowed'));
}

async function audit(actorId, action, target, reason = 'User initiated action', outcome = 'ALLOWED', session) {
  await db.collection('audit_events').insertOne({
    id: id('aud'),
    tenant_id: tenantId,
    actor_id: actorId,
    action,
    target,
    reason,
    outcome,
    created_at: now(),
  }, session ? { session } : {});
}

function requiredString(value, name, max, min = 1) {
  if (typeof value !== 'string') throw fail(422, 'VALIDATION_ERROR', `${name} is required`);
  const result = value.trim();
  if (result.length < min || result.length > max) throw fail(422, 'VALIDATION_ERROR', `${name} must be ${min}-${max} characters`);
  return result;
}

function publicUser(user) {
  return {
    id: user.id,
    tenantId: user.tenant_id,
    email: user.email,
    alias: user.alias,
    preferredLanguage: user.preferred_language,
    age18Verified: Boolean(user.age18_verified),
    roles: user.roles || [],
    status: user.status,
  };
}

async function sessionMember(req, sessionId) {
  const session = await db.collection('sessions').findOne({ id: sessionId, tenant_id: req.user.tenant_id });
  if (!session || ![session.talker_id, session.listener_id].includes(req.user.id)) {
    throw fail(404, 'NOT_FOUND', 'Session not found');
  }
  return session;
}

api.get('/health', asyncHandler(async (_req, res) => {
  await db.command({ ping: 1 });
  res.json({ success: true, data: { status: 'ok', time: now() } });
}));

api.post('/auth/otp', authLimit, asyncHandler(async (req, res) => {
  const email = requiredString(req.body.email?.toLowerCase(), 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(422, 'VALIDATION_ERROR', 'Enter a valid email address');
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const challengeId = id('otp');
  const expiresAt = new Date(Date.now() + 5 * 60_000);
  await db.collection('otp_challenges').insertOne({
    id: challengeId,
    email,
    code_hash: hash(`${challengeId}:${code}`),
    expires_at: expiresAt,
    attempts: 0,
    created_at: now(),
  });

  if (process.env.OTP_DELIVERY_URL) {
    const response = await fetch(process.env.OTP_DELIVERY_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(process.env.OTP_DELIVERY_TOKEN ? { authorization: `Bearer ${process.env.OTP_DELIVERY_TOKEN}` } : {}),
      },
      body: JSON.stringify({ to: email, code, expiresInSeconds: 300 }),
    });
    if (!response.ok) {
      await db.collection('otp_challenges').deleteOne({ id: challengeId });
      throw fail(503, 'DELIVERY_UNAVAILABLE', 'Unable to send a sign-in code right now');
    }
  } else if (!isProduction && process.env.DEV_RETURN_OTP === 'true') {
    return res.status(202).json({ success: true, data: { challengeId, expiresInSeconds: 300, developmentCode: code } });
  } else if (!isProduction) {
    console.info(JSON.stringify({ event: 'development_otp', email, code, challengeId }));
  }
  res.status(202).json({ success: true, data: { challengeId, expiresInSeconds: 300 } });
}));

api.post('/auth/verify', authLimit, asyncHandler(async (req, res) => {
  const challengeId = requiredString(req.body.challengeId, 'challengeId', 100);
  const code = requiredString(req.body.code, 'code', 6, 6);
  const challenges = db.collection('otp_challenges');
  const challenge = await challenges.findOne({ id: challengeId });
  if (!challenge || challenge.consumed_at || challenge.expires_at <= new Date() || challenge.attempts >= 5) {
    throw fail(401, 'OTP_INVALID', 'The sign-in code is invalid or expired');
  }

  const valid = timingSafeEqual(
    Buffer.from(challenge.code_hash),
    Buffer.from(hash(`${challengeId}:${code}`)),
  );
  const update = {
    $inc: { attempts: 1 },
    ...(valid ? { $set: { consumed_at: now() } } : {}),
  };
  const attempt = await challenges.updateOne({
    id: challengeId,
    consumed_at: { $exists: false },
    expires_at: { $gt: new Date() },
    attempts: { $lt: 5 },
  }, update);
  if (!attempt.modifiedCount || !valid) throw fail(401, 'OTP_INVALID', 'The sign-in code is invalid or expired');

  const users = db.collection('users');
  let user = await users.findOne({ tenant_id: tenantId, email: challenge.email });
  if (!user) {
    const newUser = {
      id: id('usr'),
      tenant_id: tenantId,
      email: challenge.email,
      alias: '',
      preferred_language: 'Any',
      age18_verified: false,
      roles: ['talker'],
      status: 'active',
      created_at: now(),
    };
    try {
      await users.insertOne(newUser);
      user = newUser;
    } catch (error) {
      if (error?.code !== 11000) throw error;
      user = await users.findOne({ tenant_id: tenantId, email: challenge.email });
    }
  }
  if (!user || user.status !== 'active') throw fail(403, 'ACCOUNT_UNAVAILABLE', 'This account is unavailable');
  res.json({
    success: true,
    data: {
      accessToken: signToken(user),
      tokenType: 'Bearer',
      expiresIn: Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 3600),
      user: publicUser(user),
    },
  });
}));

api.post('/auth/password', authLimit, asyncHandler(async (req, res) => {
  const email = requiredString(req.body.email?.toLowerCase(), 'email', 254).toLowerCase();
  const password = requiredString(req.body.password, 'password', 200, 1);
  const user = await db.collection('users').findOne({ tenant_id: tenantId, email, status: 'active' });
  const candidate = user?.password_salt
    ? scryptSync(password, user.password_salt, 64)
    : randomBytes(64);
  const expected = user?.password_hash ? Buffer.from(user.password_hash, 'hex') : randomBytes(64);
  if (!user?.password_hash || expected.length !== candidate.length || !timingSafeEqual(expected, candidate)) {
    throw fail(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }
  res.json({
    success: true,
    data: {
      accessToken: signToken(user),
      tokenType: 'Bearer',
      expiresIn: Number(process.env.ACCESS_TOKEN_TTL_SECONDS || 3600),
      user: publicUser(user),
    },
  });
}));

api.get('/me', requireAuth, (req, res) => res.json({ success: true, data: publicUser(req.user) }));

api.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const alias = requiredString(req.body.alias, 'alias', 40, 2);
  const language = req.body.preferredLanguage || req.user.preferred_language;
  if (!['English', 'Hindi', 'Hinglish', 'Any'].includes(language)) throw fail(422, 'VALIDATION_ERROR', 'Unsupported language');
  await db.collection('users').updateOne({ id: req.user.id, tenant_id: req.user.tenant_id }, {
    $set: { alias, preferred_language: language, updated_at: now() },
  });
  const user = await db.collection('users').findOne({ id: req.user.id, tenant_id: req.user.tenant_id });
  res.json({ success: true, data: publicUser(user) });
}));

api.post('/consents', requireAuth, asyncHandler(async (req, res) => {
  if (req.body.age18Verified !== true || req.body.accepted !== true) throw fail(422, 'CONSENT_REQUIRED', 'Age and service consent are required');
  const version = requiredString(req.body.noticeVersion || process.env.CONSENT_NOTICE_VERSION || '1', 'noticeVersion', 40);
  const alias = requiredString(req.body.alias, 'alias', 40, 2);
  const acceptedAt = now();
  await db.collection('users').updateOne({ id: req.user.id, tenant_id: req.user.tenant_id }, {
    $set: { age18_verified: true, alias, updated_at: acceptedAt },
  });
  await db.collection('consents').insertOne({
    id: id('cns'),
    user_id: req.user.id,
    tenant_id: req.user.tenant_id,
    notice_version: version,
    accepted_at: acceptedAt,
  });
  await audit(req.user.id, 'ACCEPT_CONSENT', req.user.id, version);
  res.status(201).json({ success: true, data: { accepted: true, version } });
}));

api.delete('/me', requireAuth, asyncHandler(async (req, res) => {
  await db.collection('users').updateOne({ id: req.user.id, tenant_id: req.user.tenant_id }, {
    $set: { status: 'deletion_pending', updated_at: now() },
  });
  await audit(req.user.id, 'REQUEST_ACCOUNT_DELETION', req.user.id);
  res.status(202).json({ success: true, data: { status: 'pending_review' } });
}));

api.get('/listener-application', requireAuth, asyncHandler(async (req, res) => {
  const application = await db.collection('listener_applications').findOne({
    user_id: req.user.id,
    tenant_id: req.user.tenant_id,
  });
  res.json({ success: true, data: application || null });
}));

api.post('/listener-application', requireAuth, asyncHandler(async (req, res) => {
  if (!req.user.age18_verified) throw fail(403, 'CONSENT_REQUIRED', 'Complete age and service consent first');
  const modules = req.body.modules;
  const requiredModules = ['mod-listening', 'mod-boundaries', 'mod-escalation'];
  if (!Array.isArray(modules) || !requiredModules.every((module) => modules.includes(module))) {
    throw fail(422, 'VALIDATION_ERROR', 'Complete the required training modules');
  }
  const applicationId = id('lapp');
  const timestamp = now();
  await db.collection('listener_applications').updateOne(
    { tenant_id: req.user.tenant_id, user_id: req.user.id },
    {
      $set: {
        id: applicationId,
        tenant_id: req.user.tenant_id,
        user_id: req.user.id,
        alias: req.user.alias,
        modules: [...new Set(modules)],
        status: 'pending_review',
        available: false,
        acknowledgements_completed: true,
        ack_version: 'v0.9',
        acknowledged_at: timestamp,
        updated_at: timestamp,
      },
      $setOnInsert: { created_at: timestamp },
    },
    { upsert: true },
  );
  await db.collection('users').updateOne({ id: req.user.id }, { $addToSet: { roles: 'listener_applicant' } });
  res.status(201).json({ success: true, data: { status: 'pending_review' } });
}));

api.patch('/listener-application/availability', requireAuth, asyncHandler(async (req, res) => {
  if (typeof req.body.available !== 'boolean') throw fail(422, 'VALIDATION_ERROR', 'available must be a boolean');
  if (req.body.available) {
    const activeSession = await db.collection('sessions').findOne({
      tenant_id: req.user.tenant_id,
      listener_id: req.user.id,
      status: 'active',
    });
    if (activeSession) throw fail(409, 'LISTENER_ENGAGED', 'Availability cannot be enabled during an active session');
  }
  const result = await db.collection('listener_applications').updateOne({
    user_id: req.user.id,
    tenant_id: req.user.tenant_id,
    status: 'approved',
  }, { $set: { available: req.body.available, updated_at: now() } });
  if (!result.matchedCount) throw fail(403, 'LISTENER_NOT_APPROVED', 'An approved listener application is required');
  res.json({ success: true, data: { available: req.body.available } });
}));

api.post('/requests', requireAuth, asyncHandler(async (req, res) => {
  if (!req.user.age18_verified) throw fail(403, 'CONSENT_REQUIRED', 'Complete age and service consent first');
  const note = typeof req.body.optionalNote === 'string' ? req.body.optionalNote.trim() : '';
  if (note.length > 1000) throw fail(422, 'VALIDATION_ERROR', 'optionalNote is too long');
  const language = req.body.preferredLanguage;
  if (!['English', 'Hindi', 'Hinglish', 'Any'].includes(language)) throw fail(422, 'VALIDATION_ERROR', 'Unsupported language');
  const requestId = id('req');
  const createdAt = now();
  try {
    await db.collection('session_requests').insertOne({
      id: requestId,
      tenant_id: req.user.tenant_id,
      talker_id: req.user.id,
      note,
      preferred_language: language,
      status: 'waiting',
      declined_by: [],
      active_slot: true,
      created_at: createdAt,
    });
  } catch (error) {
    if (error?.code === 11000) throw fail(409, 'ACTIVE_REQUEST_EXISTS', 'You already have an active request');
    throw error;
  }
  res.status(201).json({ success: true, data: { id: requestId, status: 'waiting', createdAt, waitSeconds: 0 } });
}));

api.get('/requests/queue', requireAuth, requireRole('listener'), asyncHandler(async (req, res) => {
  const items = await db.collection('session_requests').find({
    tenant_id: req.user.tenant_id,
    status: 'waiting',
    talker_id: { $ne: req.user.id },
    declined_by: { $ne: req.user.id },
  }).sort({ created_at: 1 }).limit(50).toArray();
  const eligible = [];
  for (const request of items) {
    const [userA, userB] = [req.user.id, request.talker_id].sort();
    const blocked = await db.collection('blocked_pairs').findOne({
      tenant_id: req.user.tenant_id,
      user_a: userA,
      user_b: userB,
    });
    if (!blocked) eligible.push({
      id: request.id,
      preferred_language: request.preferred_language,
      created_at: request.created_at,
      note: request.note,
    });
  }
  res.json({ success: true, data: eligible });
}));

api.delete('/requests/:id', requireAuth, asyncHandler(async (req, res) => {
  const result = await db.collection('session_requests').updateOne({
    id: req.params.id,
    talker_id: req.user.id,
    tenant_id: req.user.tenant_id,
    status: 'waiting',
  }, { $set: { status: 'cancelled', active_slot: false, cancelled_at: now() } });
  if (!result.modifiedCount) throw fail(404, 'NOT_FOUND', 'Waiting request not found');
  res.status(204).end();
}));

api.post('/requests/:id/decline', requireAuth, requireRole('listener'), asyncHandler(async (req, res) => {
  const result = await db.collection('session_requests').updateOne({
    id: req.params.id,
    tenant_id: req.user.tenant_id,
    status: 'waiting',
  }, { $addToSet: { declined_by: req.user.id } });
  if (!result.matchedCount) throw fail(404, 'NOT_FOUND', 'Waiting request not found');
  res.status(204).end();
}));

api.post('/requests/:id/accept', requireAuth, requireRole('listener'), asyncHandler(async (req, res) => {
  const sessionData = await runTransaction(async (mongoSession) => {
    const listenerApplication = await db.collection('listener_applications').findOne({
      user_id: req.user.id,
      tenant_id: req.user.tenant_id,
      status: 'approved',
      available: true,
    }, { session: mongoSession });
    if (!listenerApplication) throw fail(403, 'LISTENER_UNAVAILABLE', 'An approved, available listener account is required');
    const activeSession = await db.collection('sessions').findOne({
      tenant_id: req.user.tenant_id,
      listener_id: req.user.id,
      status: 'active',
    }, { session: mongoSession });
    if (activeSession) throw fail(409, 'LISTENER_ENGAGED', 'Listener already has an active session');

    const request = await db.collection('session_requests').findOne({
      id: req.params.id,
      tenant_id: req.user.tenant_id,
      status: 'waiting',
      declined_by: { $ne: req.user.id },
    }, { session: mongoSession });
    if (!request) throw fail(409, 'REQUEST_UNAVAILABLE', 'This request is no longer available');

    const [userA, userB] = [request.talker_id, req.user.id].sort();
    const blocked = await db.collection('blocked_pairs').findOne({
      tenant_id: req.user.tenant_id,
      user_a: userA,
      user_b: userB,
    }, { session: mongoSession });
    if (blocked) throw fail(403, 'PAIR_BLOCKED', 'This match is unavailable');

    const claimedListener = await db.collection('listener_applications').updateOne({
      id: listenerApplication.id,
      tenant_id: req.user.tenant_id,
      available: true,
      status: 'approved',
    }, { $set: { available: false, updated_at: now() } }, { session: mongoSession });
    if (!claimedListener.modifiedCount) throw fail(409, 'LISTENER_UNAVAILABLE', 'Listener is unavailable');

    const claimedRequest = await db.collection('session_requests').updateOne({
      id: request.id,
      tenant_id: req.user.tenant_id,
      status: 'waiting',
    }, { $set: { status: 'matched', matched_at: now() } }, { session: mongoSession });
    if (!claimedRequest.modifiedCount) throw fail(409, 'REQUEST_UNAVAILABLE', 'This request was already accepted');

    const sessionId = id('ses');
    const startedAt = now();
    await db.collection('sessions').insertOne({
      id: sessionId,
      tenant_id: req.user.tenant_id,
      request_id: request.id,
      talker_id: request.talker_id,
      listener_id: req.user.id,
      status: 'active',
      started_at: startedAt,
      rating_skipped: false,
    }, { session: mongoSession });
    return { sessionId, startedAt };
  });
  res.status(201).json({ success: true, data: sessionData });
}));

api.get('/sessions', requireAuth, asyncHandler(async (req, res) => {
  const items = await db.collection('sessions').find({
    tenant_id: req.user.tenant_id,
    $or: [{ talker_id: req.user.id }, { listener_id: req.user.id }],
  }).sort({ started_at: -1 }).limit(100).toArray();
  res.json({ success: true, data: items });
}));

api.get('/sessions/:id/messages', requireAuth, asyncHandler(async (req, res) => {
  await sessionMember(req, req.params.id);
  const messages = await db.collection('messages').find({ session_id: req.params.id })
    .sort({ created_at: 1 }).limit(500).toArray();
  res.json({ success: true, data: messages });
}));

api.post('/sessions/:id/messages', requireAuth, asyncHandler(async (req, res) => {
  const session = await sessionMember(req, req.params.id);
  if (session.status !== 'active') throw fail(409, 'SESSION_ENDED', 'This conversation has ended');
  const body = requiredString(req.body.body, 'body', 4000);
  const key = requiredString(req.get('Idempotency-Key') || req.body.idempotencyKey, 'Idempotency-Key', 100);
  const messageId = id('msg');
  const createdAt = now();
  try {
    await db.collection('messages').updateOne(
      { session_id: session.id, sender_id: req.user.id, idempotency_key: key },
      {
        $setOnInsert: {
          id: messageId,
          session_id: session.id,
          sender_id: req.user.id,
          idempotency_key: key,
          body,
          created_at: createdAt,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }
  const saved = await db.collection('messages').findOne({
    session_id: session.id,
    sender_id: req.user.id,
    idempotency_key: key,
  });
  res.status(201).json({ success: true, data: saved });
}));

api.post('/sessions/:id/end', requireAuth, asyncHandler(async (req, res) => {
  const session = await sessionMember(req, req.params.id);
  const endedAt = now();
  await db.collection('sessions').updateOne({
    id: session.id,
    status: 'active',
  }, { $set: { status: 'ended', ended_at: endedAt, ended_by: req.user.id } });
  await db.collection('session_requests').updateOne(
    { id: session.request_id, tenant_id: req.user.tenant_id },
    { $set: { active_slot: false, ended_at: endedAt } },
  );
  res.status(204).end();
}));

api.post('/sessions/:id/rating', requireAuth, asyncHandler(async (req, res) => {
  const session = await sessionMember(req, req.params.id);
  const score = req.body.score;
  if (!Number.isInteger(score) || score < 1 || score > 5) throw fail(422, 'VALIDATION_ERROR', 'score must be an integer from 1 to 5');
  if (session.talker_id !== req.user.id || session.status !== 'ended') throw fail(403, 'FORBIDDEN', 'Only the talker can rate an ended session');
  const result = await db.collection('sessions').updateOne({
    id: session.id,
    status: 'ended',
    rating: { $exists: false },
  }, { $set: { rating: score, rated_at: now() } });
  if (!result.modifiedCount) throw fail(409, 'RATING_ALREADY_SUBMITTED', 'This session has already been rated');
  res.status(204).end();
}));

api.post('/sessions/:id/reports', requireAuth, asyncHandler(async (req, res) => {
  const session = await sessionMember(req, req.params.id);
  const subjectId = session.talker_id === req.user.id ? session.listener_id : session.talker_id;
  const category = requiredString(req.body.category, 'category', 120);
  const categories = [
    'Boundary violation or unsolicited clinical advice',
    'Harassment or disrespectful conduct',
    'Off-platform contact solicitation',
    'Immediate safety concern',
  ];
  if (!categories.includes(category)) throw fail(422, 'VALIDATION_ERROR', 'Unsupported report category');
  const details = requiredString(req.body.details || 'Report submitted without additional details', 'details', 2000);
  const reportId = id('rpt');
  const createdAt = now();
  await runTransaction(async (mongoSession) => {
    await db.collection('reports').insertOne({
      id: reportId,
      tenant_id: req.user.tenant_id,
      session_id: session.id,
      reporter_id: req.user.id,
      subject_id: subjectId,
      category,
      details,
      also_blocked: req.body.alsoBlocked === true,
      status: 'Open',
      created_at: createdAt,
    }, { session: mongoSession });
    if (req.body.alsoBlocked === true) {
      const [userA, userB] = [req.user.id, subjectId].sort();
      await db.collection('blocked_pairs').updateOne(
        { tenant_id: req.user.tenant_id, user_a: userA, user_b: userB },
        { $setOnInsert: { tenant_id: req.user.tenant_id, user_a: userA, user_b: userB, created_at: createdAt } },
        { upsert: true, session: mongoSession },
      );
    }
    await audit(req.user.id, 'SUBMIT_SAFETY_REPORT', reportId, category, 'ALLOWED', mongoSession);
  });
  res.status(201).json({ success: true, data: { id: reportId, status: 'Open', createdAt } });
}));

api.get('/help', asyncHandler(async (_req, res) => {
  const entries = await db.collection('help_entries').find({ active: true, stale: false })
    .sort({ updated_at: -1 }).toArray();
  res.json({ success: true, data: entries.map((entry) => entry.payload) });
}));

api.post('/support-tickets', asyncHandler(async (req, res) => {
  const category = requiredString(req.body.category, 'category', 80);
  const message = requiredString(req.body.message, 'message', 3000);
  const ticketId = id('sup');
  await db.collection('support_tickets').insertOne({
    id: ticketId,
    tenant_id: tenantId,
    user_id: null,
    category,
    message,
    status: 'Received',
    created_at: now(),
  });
  res.status(201).json({ success: true, data: { id: ticketId, status: 'Received' } });
}));

api.get('/moderation/reports', requireAuth, requireRole('moderator', 'admin'), asyncHandler(async (req, res) => {
  const reports = await db.collection('reports').find({ tenant_id: req.user.tenant_id })
    .sort({ created_at: -1 }).limit(200).toArray();
  res.json({ success: true, data: reports });
}));

api.post('/moderation/reports/:id/assign', requireAuth, requireRole('moderator', 'admin'), asyncHandler(async (req, res) => {
  const result = await db.collection('reports').updateOne({
    id: req.params.id,
    tenant_id: req.user.tenant_id,
    status: { $ne: 'Closed' },
  }, { $set: { status: 'Assigned', assigned_to: req.user.id, assigned_at: now() } });
  if (!result.modifiedCount) throw fail(404, 'NOT_FOUND', 'Open report not found');
  await audit(req.user.id, 'ASSIGN_CASE', req.params.id);
  res.status(204).end();
}));

api.post('/moderation/reports/:id/close', requireAuth, requireRole('moderator', 'admin'), asyncHandler(async (req, res) => {
  const reason = requiredString(req.body.reason, 'reason', 1000);
  const result = await db.collection('reports').updateOne({
    id: req.params.id,
    tenant_id: req.user.tenant_id,
    status: { $ne: 'Closed' },
  }, { $set: { status: 'Closed', disposition: reason, closed_at: now() } });
  if (!result.modifiedCount) throw fail(404, 'NOT_FOUND', 'Open report not found');
  await audit(req.user.id, 'CLOSE_CASE', req.params.id, reason);
  res.status(204).end();
}));

api.get('/admin/listener-applications', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const applications = await db.collection('listener_applications').find({ tenant_id: req.user.tenant_id })
    .sort({ created_at: -1 }).toArray();
  res.json({ success: true, data: applications });
}));

api.post('/admin/listener-applications/:id/decision', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const decision = req.body.decision;
  if (!['approved', 'rejected', 'suspended'].includes(decision)) throw fail(422, 'VALIDATION_ERROR', 'Unsupported listener decision');
  const reason = requiredString(req.body.reason, 'reason', 1000);
  const application = await db.collection('listener_applications').findOne({
    id: req.params.id,
    tenant_id: req.user.tenant_id,
  });
  if (!application) throw fail(404, 'NOT_FOUND', 'Listener application not found');

  await runTransaction(async (mongoSession) => {
    await db.collection('listener_applications').updateOne(
      { id: application.id, tenant_id: req.user.tenant_id },
      { $set: { status: decision, available: false, decision_reason: reason, decided_by: req.user.id, decided_at: now() } },
      { session: mongoSession },
    );
    const userUpdate = decision === 'approved'
      ? { $addToSet: { roles: 'listener' }, $set: { status: 'active' } }
      : decision === 'suspended'
        ? { $set: { status: 'suspended' } }
        : { $pull: { roles: 'listener' } };
    await db.collection('users').updateOne({
      id: application.user_id,
      tenant_id: req.user.tenant_id,
    }, userUpdate, { session: mongoSession });
    await audit(req.user.id, 'LISTENER_DECISION', application.id, reason, 'ALLOWED', mongoSession);
  });
  res.json({ success: true, data: { id: application.id, status: decision, reason } });
}));

api.use((req, _res, next) => next(fail(404, 'NOT_FOUND', 'API endpoint not found')));
app.use('/api/v1', api);

const distDir = path.resolve(process.cwd(), 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir, { immutable: true, maxAge: '1y', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((error, req, res, _next) => {
  const status = Number.isInteger(error.status) ? error.status : error.code === 11000 ? 409 : 500;
  if (status >= 500) {
    console.error(JSON.stringify({
      event: 'request_error',
      path: req.path,
      method: req.method,
      message: error.message,
      requestId: req.get('x-request-id') || null,
    }));
  }
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'An unexpected error occurred' : error.message,
    code: error.code === 11000 ? 'CONFLICT' : error.code || 'INTERNAL_ERROR',
    ...(error.details ? { errors: error.details } : {}),
  });
});

const server = await connectDatabase().then(() => app.listen(port, () => {
  console.info(JSON.stringify({ event: 'server_started', port, nodeEnv: process.env.NODE_ENV || 'development', database: 'mongodb' }));
}));

let isShuttingDown = false;
async function shutdown() {
  if (isShuttingDown) return;
  isShuttingDown = true;
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
