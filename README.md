# SafeCircule

SafeCircule is a private peer-listening experience for adults in India. The frontend is a Vite/React app; the API is an Express service backed by SQLite for a single-instance pilot deployment.

## Run locally

Use Node.js 22.5 or newer (Node.js 24 recommended).

```sh
npm install
cp .env.example .env
npm run backend
```

In a second terminal, run `npm run dev`. Vite forwards `/api` requests to the backend. For local sign-in, request an OTP; the code is written to the backend console. Set `DEV_RETURN_OTP=true` only when you want the development API to return the code directly.

## Production configuration

Set a random `JWT_SECRET` of at least 32 characters and configure `OTP_DELIVERY_URL` to a trusted HTTPS service that sends the provided one-time code to the requested email. Configure `CORS_ORIGIN`, `TRUST_PROXY`, persistent storage for `SQLITE_PATH`, and `CONSENT_NOTICE_VERSION`. Never use development OTP behavior in production.

This SQLite deployment is intended for a single API instance and pilot data volume. Before running multiple API instances or a high-availability production service, migrate persistence and rate limits to a shared PostgreSQL database and shared rate-limit store.

## API

The API is versioned under `/api/v1`. See [docs/API_CONTRACT.md](docs/API_CONTRACT.md), [docs/SECURITY.md](docs/SECURITY.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Current backend scope

The API includes email OTP sign-in, consent and profile management, listener applications, request matching, sessions and idempotent chat messages, safety reports and blocks, support tickets, a public help directory, and protected moderation case actions. Production OTP delivery and the frontend's migration from its demo-only local state are deployment/integration tasks listed in [docs/TODO.md](docs/TODO.md).
