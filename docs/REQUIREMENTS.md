# Backend Requirements

Derived from the supplied frontend data model and screens. PRD details that were not available are not inferred as requirements.

| ID | Requirement | Source | Priority | Status |
|---|---|---|---|---|
| REQ-001 | Verify email with expiring, attempt-limited OTP before issuing a session | Auth screen/store | High | Implemented |
| REQ-002 | Record adult and service consent, alias, and language preference | Consent/profile views | High | Implemented |
| REQ-003 | Keep talker requests tenant-scoped and support listener acceptance/decline | Talker/listener views | High | Implemented |
| REQ-004 | Persist session chat with participant checks and retry-safe message creation | Chat view/types | High | Implemented |
| REQ-005 | Allow session participants to report and block; restrict case management to staff roles | Report/moderator views | High | Implemented |
| REQ-006 | Expose active verified-help entries and accept support requests | Help/support views | Medium | Implemented |
| REQ-007 | Preserve account deletion requests and audit significant staff actions | Profile/moderator views | High | Partial |

## Assumptions

- Email is the sign-in identifier, matching the current UI.
- A single-instance SQLite deployment is used for a pilot. Multi-instance rollout requires PostgreSQL and shared rate limiting.
- OTP delivery is supplied by an operator-configured HTTPS service; provider credentials are not present in the project.
