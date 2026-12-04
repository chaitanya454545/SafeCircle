# Business Rules

- Only users with recorded adult/service consent may create talker requests or apply as listeners.
- Listener availability requires an approved application.
- Matching is tenant-scoped; a listener cannot match themself, previously declined requests, or blocked pairs.
- A waiting request can transition to matched once; match creation is atomic.
- Only session participants can read/send messages, end, rate, or report a session. Only the talker rates an ended session.
- Client-provided role, user id, and tenant id never grant access.
- Only moderator/admin roles can read or update moderation cases. Staff roles must be provisioned outside public APIs.
- Support and peer listening are not emergency response or clinical care.
