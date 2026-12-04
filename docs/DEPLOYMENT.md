# Deployment

Render Web Service:

- Build Command: `npm install && npm run build`
- Start Command: `npm start`
- Health Check Path: `/api/v1/health`
- Runtime: Node 24

Production environment variables:

- `NODE_ENV=production`
- `MONGODB_URI=<MongoDB Atlas connection string>`
- `MONGODB_DATABASE=safecircle`
- `JWT_SECRET=<random 32+ character secret>`
- `OTP_DELIVERY_URL=<HTTPS OTP provider endpoint>`
- `OTP_DELIVERY_TOKEN=<provider token, if required>`
- `CONSENT_NOTICE_VERSION=1`
- `TRUST_PROXY=true`

In Atlas, create a database user with a strong password and allow the Render service to connect through Network Access. URL-encode special characters in the connection-string password. Never commit the URI or put it in a frontend `VITE_*` variable. `npm run dev` is a frontend-only command and is not the production Start Command.
