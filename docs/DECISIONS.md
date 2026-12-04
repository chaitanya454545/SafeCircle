# Decisions

## DEC-001 — SQLite for the single-instance pilot

Decision: use Node's built-in SQLite binding and transactional writes.

Why: the supplied app has no database provider or DB dependency configured; a transactional relational store supports its user/session/report relationships without adding install-time dependencies.

Alternatives considered: PostgreSQL would be the preferred shared production store but needs provider/connection configuration not included in the supplied setup.

Impact: one API instance only; move to PostgreSQL and distributed rate limiting before horizontal scaling.

Date: 2026-12-04

## DEC-002 — Email OTP with external delivery

Decision: generate short-lived, attempt-limited codes on the server and deliver through an operator-configured HTTPS endpoint.

Why: the frontend uses email OTP and the repository has no email provider credentials.

Impact: production startup requires an OTP delivery endpoint; codes are exposed in the response only when explicitly enabled in development.

Date: 2026-12-04
