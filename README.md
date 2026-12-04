# SafeCircule

SafeCircule is a private peer-listening experience for adults in India. The frontend is a Vite/React app; the API is an Express service backed by MongoDB.

## Run locally

Use Node.js 22.5 or newer (Node.js 24 recommended).

```sh
npm install
cp .env.example .env
npm run dev:server
```

In a second terminal, run `npm run dev`. Vite forwards `/api` requests to the backend. For local sign-in, request an OTP; the code is written to the backend console. Set `DEV_RETURN_OTP=true` only when you want the development API to return the code directly.

Set `MONGODB_URI` in `.env` to your MongoDB Atlas connection string and optionally set `MONGODB_DATABASE` (defaults to `safecircle`).

## Seed demo accounts

Set a temporary demo password of at least 12 characters, then run `npm run seed`. In PowerShell from the repository root:

```powershell
$env:MONGODB_URI="mongodb+srv://<db-user>:<url-encoded-password>@<cluster-host>/safecircle?retryWrites=true&w=majority"
$env:SEED_DEMO_PASSWORD="<unique-demo-password>"
npm run seed
```

The seed command is idempotent and creates demo talker, listener, moderator, and admin accounts plus a sample help-directory entry. All demo accounts share the supplied password. Demo account emails are listed in `backend/seed.js`. Do not use the seed password for real accounts. Production seeding is blocked unless `ALLOW_DEMO_SEED=true` is explicitly set.

## Production configuration

Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and configure `OTP_DELIVERY_URL` to a trusted HTTPS service that sends the provided one-time code to the requested email. Configure `CORS_ORIGIN`, `TRUST_PROXY`, and `CONSENT_NOTICE_VERSION`. Never use development OTP behavior in production.

MongoDB Atlas is the production database. The application creates required indexes at startup. Existing records in a prior SQLite file are not copied automatically; export and migrate them before switching production traffic.

## API

The API is versioned under `/api/v1`. See [docs/API_CONTRACT.md](docs/API_CONTRACT.md), [docs/SECURITY.md](docs/SECURITY.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Current backend scope

The API includes email OTP sign-in, consent and profile management, listener applications, request matching, sessions and idempotent chat messages, safety reports and blocks, support tickets, a public help directory, and protected moderation case actions. Production OTP delivery and the frontend's migration from its demo-only local state are deployment/integration tasks listed in [docs/TODO.md](docs/TODO.md).
