# PROJECT MEMORY

## Current State
- Backend implemented as an Express API with SQLite for one-instance pilot use.
- Current phase: API source created; frontend remains on its demo local-storage store.

## Completed
- OTP sign-in, consent/profile, listener application, request matching, sessions/chat, reports/blocks, help/support, moderation case actions.
- API, security, database, deployment, and decision notes.

## Important Decisions
- SQLite pilot; PostgreSQL plus shared rate limiting required before horizontal scale.
- Production OTP delivery uses configured HTTPS provider; no provider credentials are present.

## Constraints
- Staff roles must be provisioned outside public routes. No real secrets belong in `.env.example`.

## Known Issues
- UI-to-API migration, production staff MFA, verified directory content, and automated API tests remain.

## Next Actions
- Run backend smoke checks, configure OTP delivery, connect frontend flows, then add API tests.

## Important Files
- `backend/server.js`: routes, auth, validation, errors.
- `backend/db.js`: schema and transaction helper.
- `docs/API_CONTRACT.md`: route contract.
