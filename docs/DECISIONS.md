# Decisions

## DEC-001 — SQLite for the single-instance pilot

Decision: use Node's built-in SQLite binding and transactional writes.

Why: the supplied app has no database provider or DB dependency configured; a transactional relational store supports its user/session/report relationships without adding install-time dependencies.

Alternatives considered: PostgreSQL would be the preferred shared production store but needs provider/connection configuration not included in the supplied setup.

Impact: this decision was superseded by DEC-003.

## DEC-003 — MongoDB for Atlas deployment

Decision: use the official MongoDB Node.js driver and MongoDB Atlas. Keep tenant-aware collection indexes and use transactions for matching and report/block writes.

Reason: deployment is moving to MongoDB Atlas and the user requested a Mongo seed workflow.

Impact: require an Atlas replica set / transaction-capable MongoDB deployment. Existing SQLite records are not automatically copied; retain the old DB and migrate explicitly if data must be preserved.

Date: 2026-12-04

## DEC-002 — Email OTP with external delivery

Decision: generate short-lived, attempt-limited codes on the server and deliver through an operator-configured HTTPS endpoint.

Why: the frontend uses email OTP and the repository has no email provider credentials.

Impact: production startup requires an OTP delivery endpoint; codes are exposed in the response only when explicitly enabled in development.

Date: 2026-12-04
