# Testing

Run `node --check backend/server.js` for syntax and `npm run lint`/`npm run build` for frontend checks. API verification should cover OTP expiry/attempts, consent gating, tenant scoping, atomic match acceptance, blocked pairs, message idempotency, participant access, staff authorization, validation, and generic production errors. Automated API tests remain to be added.
