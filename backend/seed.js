import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import { closeDatabase, connectDatabase } from './db.js';

const tenantId = process.env.DEFAULT_TENANT_ID || 'default-india-community';
const password = process.env.SEED_DEMO_PASSWORD;

if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required to seed SafeCircle.');
if (!password || password.length < 12) {
  throw new Error('SEED_DEMO_PASSWORD is required and must be at least 12 characters.');
}
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
  throw new Error('Demo seeding is disabled in production. Set ALLOW_DEMO_SEED=true only if you intend to create demo accounts.');
}

const timestamp = new Date().toISOString();
const demoUsers = [
  { id: 'usr-asha', email: 'asha.k@example.in', alias: 'Asha', preferred_language: 'English', roles: ['talker'] },
  { id: 'usr-rohan', email: 'rohan.v@example.in', alias: 'Rohan', preferred_language: 'Hinglish', roles: ['talker', 'listener'] },
  { id: 'usr-kavya', email: 'kavya.m@example.in', alias: 'Kavya_M', preferred_language: 'English', roles: ['talker', 'listener_applicant'] },
  { id: 'usr-mira', email: 'mira.safety@safecircule.in', alias: 'Mira', preferred_language: 'English', roles: ['moderator'] },
  { id: 'usr-dev', email: 'dev.admin@safecircule.in', alias: 'Dev', preferred_language: 'English', roles: ['admin', 'moderator'] },
];

const directoryEntry = {
  id: 'hlp-telemanas',
  name: 'Tele-MANAS',
  category: '24x7',
  geography: 'All India',
  languages: '20+ Indian languages',
  purpose: 'Free 24/7 national mental health support.',
  number: '14416',
  displayNumber: '14416',
  source: 'Ministry of Health & Family Welfare',
  verifiedBy: 'SafeCircle admin',
  verifiedAt: '2026-12-01',
  stale: false,
  active: true,
};

let db;
try {
  db = await connectDatabase();

  for (const user of demoUsers) {
    const userSalt = randomBytes(16).toString('hex');
    const userPasswordHash = scryptSync(password, userSalt, 64).toString('hex');
    await db.collection('users').updateOne(
      { tenant_id: tenantId, email: user.email },
      {
        $set: {
          ...user,
          tenant_id: tenantId,
          age18_verified: true,
          status: 'active',
          password_salt: userSalt,
          password_hash: userPasswordHash,
          updated_at: timestamp,
        },
        $setOnInsert: { created_at: timestamp },
      },
      { upsert: true },
    );
  }

  const listener = await db.collection('users').findOne({ tenant_id: tenantId, email: 'rohan.v@example.in' });
  const applicant = await db.collection('users').findOne({ tenant_id: tenantId, email: 'kavya.m@example.in' });

  await db.collection('listener_applications').updateOne(
    { tenant_id: tenantId, user_id: listener.id },
    {
      $set: {
        id: 'lapp-rohan',
        tenant_id: tenantId,
        user_id: listener.id,
        alias: listener.alias,
        modules: ['mod-listening', 'mod-boundaries', 'mod-escalation'],
        status: 'approved',
        available: true,
        acknowledgements_completed: true,
        ack_version: 'v0.9',
        decided_at: timestamp,
        updated_at: timestamp,
      },
      $setOnInsert: { created_at: timestamp },
    },
    { upsert: true },
  );
  await db.collection('listener_applications').updateOne(
    { tenant_id: tenantId, user_id: applicant.id },
    {
      $set: {
        id: 'lapp-kavya',
        tenant_id: tenantId,
        user_id: applicant.id,
        alias: applicant.alias,
        modules: ['mod-listening', 'mod-boundaries', 'mod-escalation'],
        status: 'pending_review',
        available: false,
        acknowledgements_completed: true,
        ack_version: 'v0.9',
        updated_at: timestamp,
      },
      $setOnInsert: { created_at: timestamp },
    },
    { upsert: true },
  );

  await db.collection('help_entries').updateOne(
    { _id: directoryEntry.id },
    { $set: { payload: directoryEntry, active: true, stale: false, updated_at: timestamp } },
    { upsert: true },
  );

  console.info(`Seeded ${demoUsers.length} SafeCircle demo users and ${directoryEntry.id}.`);
  console.info('Demo accounts use the password supplied in SEED_DEMO_PASSWORD.');
} finally {
  await closeDatabase();
}
