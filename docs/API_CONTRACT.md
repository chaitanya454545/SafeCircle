# API Contract

All routes are under `/api/v1`. Protected routes require `Authorization: Bearer <accessToken>`. JSON errors are `{success:false,message,code}`. Tenant identity and roles are derived from the authenticated user, never request fields.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness |
| POST | `/auth/otp` | Public, rate limited | Request email code; returns opaque challenge id |
| POST | `/auth/verify` | Public, rate limited | Verify `{challengeId,code}` and issue token |
| POST | `/auth/password` | Seeded demo account only | Sign in to an account created by `npm run seed` |
| GET/PATCH | `/me` | User | Read/update alias and language |
| POST/DELETE | `/consents`, `/me` | User | Record consent; request deletion |
| GET/POST/PATCH | `/listener-application` and `/listener-application/availability` | User | Apply and manage approved listener availability |
| POST/DELETE | `/requests`, `/requests/:id` | Talker | Create/cancel waiting request |
| GET | `/requests/queue` | Listener | List eligible waiting requests |
| POST | `/requests/:id/decline`, `/requests/:id/accept` | Listener | Decline or atomically accept a request |
| GET | `/sessions` | Participant | List own sessions |
| GET/POST | `/sessions/:id/messages` | Participant | Read or send idempotent chat (`Idempotency-Key`) |
| POST | `/sessions/:id/end`, `/sessions/:id/rating` | Participant/talker | End or rate session |
| POST | `/sessions/:id/reports` | Participant | Report the other session member; optionally block |
| GET | `/help` | Public | Active help directory entries |
| POST | `/support-tickets` | Public | Submit a support request |
| GET | `/moderation/reports` | Moderator/admin | List tenant cases |
| POST | `/moderation/reports/:id/assign`, `/close` | Moderator/admin | Assign or close a case with audit event |

Validation failures use HTTP 422, unauthenticated requests 401, forbidden actions 403, missing resources 404, request conflicts 409, and rate limits 429. OTP verification returns an access token and a public user object; it never returns password or OTP hashes.

The password endpoint only authenticates users with a seeded password hash; regular user registration remains email OTP based.
