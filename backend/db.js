import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const filename = path.resolve(process.env.SQLITE_PATH || './data/safecircule.sqlite');
mkdirSync(path.dirname(filename), { recursive: true });
export const db = new DatabaseSync(filename);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE,
 alias TEXT NOT NULL DEFAULT '', preferred_language TEXT NOT NULL DEFAULT 'Any',
 age18_verified INTEGER NOT NULL DEFAULT 0, roles TEXT NOT NULL DEFAULT '["talker"]',
 status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL,
 UNIQUE(tenant_id,email)
);
CREATE TABLE IF NOT EXISTS otp_challenges (
 id TEXT PRIMARY KEY, email TEXT NOT NULL COLLATE NOCASE, code_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, consumed_at INTEGER,
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS otp_email_idx ON otp_challenges(email, created_at);
CREATE TABLE IF NOT EXISTS consents (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), tenant_id TEXT NOT NULL,
 notice_version TEXT NOT NULL, accepted_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS listener_applications (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), tenant_id TEXT NOT NULL,
 modules TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending_review', available INTEGER NOT NULL DEFAULT 0,
 decision_reason TEXT, decided_by TEXT, decided_at TEXT, created_at TEXT NOT NULL,
 UNIQUE(tenant_id,user_id)
);
CREATE TABLE IF NOT EXISTS session_requests (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, talker_id TEXT NOT NULL REFERENCES users(id),
 note TEXT NOT NULL DEFAULT '', preferred_language TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting',
 declined_by TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS request_queue_idx ON session_requests(tenant_id,status,created_at);
CREATE TABLE IF NOT EXISTS sessions (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, request_id TEXT NOT NULL REFERENCES session_requests(id),
 talker_id TEXT NOT NULL REFERENCES users(id), listener_id TEXT NOT NULL REFERENCES users(id),
 status TEXT NOT NULL DEFAULT 'active', started_at TEXT NOT NULL, ended_at TEXT,
 ended_by TEXT, rating INTEGER, rating_skipped INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS messages (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id), sender_id TEXT NOT NULL REFERENCES users(id),
 idempotency_key TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(session_id,sender_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS message_session_idx ON messages(session_id,created_at);
CREATE TABLE IF NOT EXISTS reports (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, session_id TEXT NOT NULL REFERENCES sessions(id),
 reporter_id TEXT NOT NULL REFERENCES users(id), subject_id TEXT NOT NULL REFERENCES users(id),
 category TEXT NOT NULL, details TEXT NOT NULL, also_blocked INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'Open', assigned_to TEXT, disposition TEXT, created_at TEXT NOT NULL,
 closed_at TEXT
);
CREATE TABLE IF NOT EXISTS blocked_pairs (
 tenant_id TEXT NOT NULL, user_a TEXT NOT NULL REFERENCES users(id), user_b TEXT NOT NULL REFERENCES users(id),
 created_at TEXT NOT NULL, PRIMARY KEY(tenant_id,user_a,user_b), CHECK(user_a < user_b)
);
CREATE TABLE IF NOT EXISTS help_entries (
 id TEXT PRIMARY KEY, payload TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
 stale INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS support_tickets (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT REFERENCES users(id),
 category TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Received', created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_events (
 id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, actor_id TEXT, action TEXT NOT NULL,
 target TEXT NOT NULL, reason TEXT NOT NULL, outcome TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_tenant_idx ON audit_events(tenant_id,created_at);
`);

export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = fn(); db.exec('COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
