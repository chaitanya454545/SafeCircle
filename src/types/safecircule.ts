export type AppRoute =
  | 'landing'
  | 'auth'
  | 'talker'
  | 'listener'
  | 'help'
  | 'moderator'
  | 'profile';

export type UserRole =
  | 'visitor'
  | 'talker'
  | 'listener_applicant'
  | 'listener'
  | 'moderator'
  | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'deletion_pending' | 'deleted';

export interface TenantConfig {
  tenantId: string;
  name: string;
  staffedHoursLabel: string;
  isWithinStaffedHours: boolean;
  hasListenerCapacity: boolean;
  rateLimitPerMin: number;
  staleTimeoutSec: number;
}

export interface DeletionRequest {
  id: string;
  requestedAt: string;
  status: 'pending_review' | 'restricted_exception' | 'completed';
  exceptionReason?: string;
}

export interface UserAccount {
  id: string;
  tenantId: string;
  email: string;
  alias: string;
  preferredLanguage: 'English' | 'Hindi' | 'Hinglish' | 'Any';
  age18Verified: boolean;
  roles: UserRole[];
  activeRole: UserRole;
  status: AccountStatus;
  suspensionReason?: string;
  suspensionExpiry?: string;
  deletionRequest?: DeletionRequest;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  tenantId: string;
  noticeTitle: string;
  version: string;
  acceptedAt: string;
}

export type ListenerStatus = 'not_applied' | 'pending_review' | 'approved' | 'rejected' | 'suspended';

export interface ListenerApplication {
  id: string;
  userId: string;
  tenantId: string;
  alias: string;
  status: ListenerStatus;
  completedModules: string[];
  acknowledgementsCompleted: boolean;
  ackVersion: string;
  acknowledgedAt?: string;
  available: boolean;
  decisionReason?: string;
  decidedBy?: string;
  decidedAt?: string;
}

export type RequestStatus = 'waiting' | 'matched' | 'cancelled' | 'expired';

export interface SessionRequest {
  id: string;
  tenantId: string;
  talkerId: string;
  talkerAlias: string;
  optionalNote: string;
  preferredLanguage: string;
  status: RequestStatus;
  createdAt: string;
  waitSeconds: number;
  declinedByListenerIds: string[];
}

export type SessionStatus = 'active' | 'ended';

export interface ConversationSession {
  id: string;
  tenantId: string;
  requestId: string;
  talkerId: string;
  talkerAlias: string;
  listenerId: string;
  listenerAlias: string;
  status: SessionStatus;
  startedAt: string;
  endedAt?: string;
  endedByRole?: 'talker' | 'listener' | 'moderator';
  rating?: number;
  ratingSkipped?: boolean;
  hasReport?: boolean;
  durationLabel: string;
}

export type MessageStatus = 'sending' | 'sent' | 'failed';

export interface Message {
  id: string;
  clientIdempotencyKey: string;
  sessionId: string;
  senderId: string;
  senderRole: 'talker' | 'listener' | 'system';
  senderAlias: string;
  body: string;
  createdAt: string;
  status: MessageStatus;
}

export type ReportCategory =
  | 'Boundary violation or unsolicited clinical advice'
  | 'Harassment or disrespectful conduct'
  | 'Off-platform contact solicitation'
  | 'Immediate safety concern';

export interface SafetyReport {
  id: string;
  tenantId: string;
  sessionId: string;
  reporterId: string;
  reporterAlias: string;
  subjectId: string;
  subjectAlias: string;
  category: ReportCategory;
  details: string;
  alsoBlocked: boolean;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'Assigned' | 'Closed';
  assignedTo?: string;
  reportedExcerpt: string;
  contextViewedBy?: string;
  contextViewReason?: string;
  disposition?: string;
  dispositionAction?: string;
  createdAt: string;
  closedAt?: string;
  slaWindow: string;
}

export type HelpCategory = '24x7' | 'youth' | 'emergency';

export interface HelpDirectoryEntry {
  id: string;
  name: string;
  category: HelpCategory;
  geography: string;
  languages: string;
  purpose: string;
  number: string;
  displayNumber: string;
  source: string;
  verifiedBy: string;
  verifiedAt: string;
  stale: boolean;
  active: boolean;
}

export interface AuditEvent {
  id: string;
  tenantId: string;
  actorId: string;
  actorLabel: string;
  actorRole: UserRole | 'system';
  action: string;
  target: string;
  reason: string;
  outcome: 'ALLOWED' | 'DENIED' | 'RECORDED';
  correlationId: string;
  timestamp: string;
}

export interface NotificationEvent {
  id: string;
  tenantId: string;
  recipientAlias: string;
  channel: 'in_app' | 'email_neutral';
  subject: string;
  summary: string;
  status: 'delivered' | 'queued';
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  tenantId: string;
  userId: string;
  category: string;
  message: string;
  createdAt: string;
  status: 'Received' | 'In Review';
}

export interface BlockedPair {
  id: string;
  tenantId: string;
  userA: string;
  userB: string;
  createdAt: string;
}
