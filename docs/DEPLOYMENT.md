# Deployment

Run `npm run backend` with Node 22.5+ (Node 24 recommended). Set `NODE_ENV=production`, a strong `JWT_SECRET`, `OTP_DELIVERY_URL`, persistent `SQLITE_PATH`, `CORS_ORIGIN`, and current consent version. Terminate TLS at a trusted proxy and set `TRUST_PROXY=true` only behind that proxy. Expose `/api/v1/health` for liveness. Back up and restrict the database file. Use one API instance until PostgreSQL/shared rate limiting are deployed.
