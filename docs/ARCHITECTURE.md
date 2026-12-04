# Architecture

The Vite frontend forwards `/api/*` to the Express API. The API validates input, authenticates bearer tokens, enforces tenant and object access, runs domain checks, then persists through SQLite transactions. API errors use `{ success:false, message, code, errors? }`.

SQLite tables cover users, OTP challenges, consent, listener applications, requests, sessions, messages, reports, blocked pairs, help entries, support tickets, and audit events. WAL and foreign keys are enabled. There are no queues or external clinical services. OTP delivery is an HTTPS integration configured outside the repository.

The local database and in-memory request limiter assume one API instance. A multi-instance deployment must migrate both to shared infrastructure before scaling out.
