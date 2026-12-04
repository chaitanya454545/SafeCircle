# SafeCircule Context

- Purpose: private, bounded peer listening for adults (18+) in India with accessible support information and accountable moderation.
- Users: talkers, listener applicants/listeners, moderators, administrators.
- Frontend: React 19, TypeScript, Vite. Backend: Express 4 on Node.js 22.5+ with MongoDB via the official Node.js driver.
- Authentication: short-lived HMAC bearer tokens issued after email OTP verification. Roles are assigned server-side.
- Current state: API modules and MongoDB indexes are implemented; browser UI still has demo state and needs API integration.
- Constraints: preserve aliases, consent, tenant boundaries, privacy, reporting, blocking, and moderation audit history. Do not present the service as clinical or emergency care.
