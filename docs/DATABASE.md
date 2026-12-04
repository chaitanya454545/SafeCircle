# Database

SafeCircle uses MongoDB through the official Node.js driver. `MONGODB_URI` selects the Atlas cluster, and `MONGODB_DATABASE` selects the database (default `safecircle`). Indexes are created by `backend/db.js`.

Collections include `users`, `otp_challenges`, `consents`, `listener_applications`, `session_requests`, `sessions`, `messages`, `reports`, `blocked_pairs`, `help_entries`, `support_tickets`, and `audit_events`.

Tenant-aware unique indexes protect account identity, active talker requests, listener applications, message idempotency, and blocked pairs. Match acceptance and report/block persistence use MongoDB transactions, so use an Atlas replica set or another transaction-capable MongoDB deployment.

The previous SQLite database is not automatically migrated. Keep a backup of it and migrate required data before switching a live deployment.
