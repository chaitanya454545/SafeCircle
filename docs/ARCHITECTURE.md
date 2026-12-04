# Architecture

The Vite frontend forwards `/api/*` to the Express API. The API validates input, authenticates bearer tokens, enforces tenant and object access, runs domain checks, then persists through MongoDB collections and transactions. API errors use `{ success:false, message, code, errors? }`.

MongoDB collections cover users, OTP challenges, consent, listener applications, requests, sessions, messages, reports, blocked pairs, help entries, support tickets, and audit events. Tenant and idempotency indexes are created on startup. Match acceptance and report/block persistence use transactions. There are no queues or external clinical services. OTP delivery is an HTTPS integration configured outside the repository.

The in-memory request limiter assumes one API instance. A multi-instance deployment should move rate limiting to shared infrastructure before scaling out.
