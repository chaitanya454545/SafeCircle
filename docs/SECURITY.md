# Security

- OTPs are random six-digit values, stored only as SHA-256 hashes with challenge-specific salt, expire after five minutes, and allow at most five attempts.
- HMAC bearer tokens expire; production requires a 32+ character secret. Use HTTPS at the edge.
- Server-side roles, tenant scoping, participant checks, and approved-listener checks protect object access.
- Helmet-equivalent baseline headers, bounded JSON body size, CORS allowlisting, and per-IP rate limits are enabled. The in-process limiter is for single-instance pilot use only.
- Do not log OTPs in production. Development OTP logging and response disclosure are disabled in production.
- Keep `.env` out of version control; use managed secrets and restrict database/backups. Use MongoDB Atlas encryption and least-privilege database credentials.
- Staff are never self-provisioned by public API; demo staff are created only by the explicit seed command. Production staff MFA and hardened case-access workflow remain deployment requirements.
