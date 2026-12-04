# Deployment

Render Web Service:

- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/v1/health`
- Runtime: Node 24

Production environment variables:

- `NODE_ENV=production`
- `JWT_SECRET=<random 32+ character secret>`
- `OTP_DELIVERY_URL=<HTTPS OTP provider endpoint>`
- `OTP_DELIVERY_TOKEN=<provider token, if required>`
- `SQLITE_PATH=/var/data/safecircule.sqlite`
- `CONSENT_NOTICE_VERSION=1`
- `TRUST_PROXY=true`

SQLite requires persistent disk and one application instance. Add a Render disk mounted at `/var/data` or migrate to PostgreSQL before horizontal scaling. `npm run dev` is a frontend-only command and is not the production Start Command.
