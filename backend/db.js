import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DATABASE || 'safecircle';

if (!uri) {
  throw new Error('MONGODB_URI is required. Configure MongoDB Atlas or a local MongoDB server.');
}

export const client = new MongoClient(uri, {
  appName: 'SafeCircle',
  serverSelectionTimeoutMS: 10_000,
});

export let db;

export async function connectDatabase() {
  await client.connect();
  db = client.db(databaseName);

  await Promise.all([
    db.collection('users').createIndex({ tenant_id: 1, email: 1 }, { unique: true, name: 'tenant_email_unique' }),
    db.collection('otp_challenges').createIndex({ expires_at: 1 }, { expireAfterSeconds: 0, name: 'otp_expiry_ttl' }),
    db.collection('listener_applications').createIndex({ tenant_id: 1, user_id: 1 }, { unique: true, name: 'tenant_listener_unique' }),
    db.collection('session_requests').createIndex(
      { tenant_id: 1, talker_id: 1 },
      { unique: true, partialFilterExpression: { active_slot: true }, name: 'one_active_request_per_talker' },
    ),
    db.collection('session_requests').createIndex({ tenant_id: 1, status: 1, created_at: 1 }, { name: 'request_queue' }),
    db.collection('sessions').createIndex({ tenant_id: 1, talker_id: 1, started_at: -1 }, { name: 'talker_sessions' }),
    db.collection('sessions').createIndex({ tenant_id: 1, listener_id: 1, started_at: -1 }, { name: 'listener_sessions' }),
    db.collection('messages').createIndex(
      { session_id: 1, sender_id: 1, idempotency_key: 1 },
      { unique: true, name: 'message_idempotency' },
    ),
    db.collection('messages').createIndex({ session_id: 1, created_at: 1 }, { name: 'session_messages' }),
    db.collection('reports').createIndex({ tenant_id: 1, status: 1, created_at: -1 }, { name: 'report_queue' }),
    db.collection('blocked_pairs').createIndex({ tenant_id: 1, user_a: 1, user_b: 1 }, { unique: true, name: 'blocked_pair_unique' }),
    db.collection('audit_events').createIndex({ tenant_id: 1, created_at: -1 }, { name: 'tenant_audit_history' }),
  ]);

  return db;
}

export async function closeDatabase() {
  await client.close();
}

export async function runTransaction(work) {
  const session = client.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
