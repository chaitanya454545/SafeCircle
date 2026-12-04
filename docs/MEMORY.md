# PROJECT MEMORY

## Current State
- Backend implemented as an Express API backed by MongoDB.
- Current phase: API source created; frontend remains on its demo local-storage store.

## Completed
- OTP sign-in, consent/profile, listener application, request matching, sessions/chat, reports/blocks, help/support, moderation case actions.
- MongoDB connection, indexes, seed command, and password login for seeded demo accounts.
- API, security, database, deployment, and decision notes.

## Important Decisions
- MongoDB transactions require Atlas replica set; rate limiting remains per-process.
- Production OTP delivery uses configured HTTPS provider; no provider credentials are present.

## Constraints
- Staff roles must be provisioned outside public routes. No real secrets belong in `.env.example`.

## Known Issues
- UI-to-API migration, production staff MFA, verified directory content, and automated API tests remain.

## Next Actions
- Configure Atlas and OTP delivery, seed test accounts, connect frontend flows, then add API tests.

## Important Files
- `backend/server.js`: routes, auth, validation, errors.
- `backend/db.js`: MongoDB connection, indexes, transaction helper.
- `backend/seed.js`: idempotent demo data seeding.
- `docs/API_CONTRACT.md`: route contract.
