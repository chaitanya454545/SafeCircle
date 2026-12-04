# Database

SQLite schema is initialized in `backend/db.js`. IDs are random UUIDs with entity prefixes. Email is unique per tenant. Foreign keys protect user/session relationships; request queue, OTP, messages, and audit history have query indexes. Match acceptance uses `BEGIN IMMEDIATE` and a conditional state transition to prevent double acceptance. Message idempotency is unique by session, sender, and client key.

The pilot uses SQLite WAL mode on persistent local storage. It has no encryption-at-rest layer. Restrict host disk access and backups; migrate to managed PostgreSQL with encryption and shared locking before multi-instance production.
