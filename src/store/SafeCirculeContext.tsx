import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppRoute,
  AuditEvent,
  BlockedPair,
  ConsentRecord,
  ConversationSession,
  HelpDirectoryEntry,
  ListenerApplication,
  Message,
  NotificationEvent,
  ReportCategory,
  SafetyReport,
  SessionRequest,
  SupportTicket,
  TenantConfig,
  UserAccount,
  UserRole,
} from '../types/safecircule';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface SafeCirculeContextValue {
  route: AppRoute;
  navigate: (r: AppRoute) => void;
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'info' | 'success' | 'error') => void;
  dismissToast: () => void;

  // Modals
  urgentHelpOpen: boolean;
  setUrgentHelpOpen: (v: boolean) => void;
  reportModalTarget: { sessionId: string; subjectId: string; subjectAlias: string } | null;
  openReportModal: (target: { sessionId: string; subjectId: string; subjectAlias: string }) => void;
  closeReportModal: () => void;
  supportModalOpen: boolean;
  setSupportModalOpen: (v: boolean) => void;

  // Tenant & Policy
  tenants: TenantConfig[];
  activeTenantId: string;
  activeTenant: TenantConfig;
  switchTenant: (tenantId: string) => void;
  updateTenantConfig: (patch: Partial<TenantConfig>) => void;

  // Auth & Users
  users: UserAccount[];
  currentUserId: string | null;
  currentUser: UserAccount | null;
  switchDemoPersona: (userId: string | null) => void;
  registerOrSignIn: (email: string, otp: string) => { ok: boolean; error?: string };
  requestOtp: (email: string) => { ok: boolean; demoCode?: string; error?: string };
  requestAccountRecovery: (email: string) => { ok: boolean; message: string };
  recordConsentsAndActivate: (alias: string) => void;
  selectPrimaryRole: (role: 'talker' | 'listener') => void;
  signOut: () => void;
  updateProfile: (alias: string, preferredLanguage: UserAccount['preferredLanguage']) => { ok: boolean; error?: string };
  requestDataExport: () => string;
  requestAccountDeletion: () => { ok: boolean; status: string; message: string };

  // Consents
  consents: ConsentRecord[];

  // Listeners & Requests & Sessions
  listenerApps: ListenerApplication[];
  requests: SessionRequest[];
  sessions: ConversationSession[];
  messages: Message[];
  blockedPairs: BlockedPair[];

  // Talker Actions
  createSessionRequest: (optionalNote: string, preferredLanguage: string) => { ok: boolean; error?: string; request?: SessionRequest };
  cancelSessionRequest: (requestId: string) => void;
  expireSessionRequest: (requestId: string) => void;
  simulateListenerMatch: (requestId: string) => { ok: boolean; error?: string };

  // Listener Actions
  submitListenerApplication: (modules: string[]) => void;
  toggleListenerAvailability: (available: boolean) => { ok: boolean; error?: string };
  declineOffer: (requestId: string) => void;
  acceptOffer: (requestId: string) => { ok: boolean; error?: string; sessionId?: string };

  // Conversation Actions
  sendChatMessage: (
    sessionId: string,
    body: string,
    simulateNetworkFail?: boolean,
    existingKey?: string
  ) => { ok: boolean; error?: string; messageId?: string };
  retryChatMessage: (messageId: string) => void;
  endSession: (sessionId: string, endedBy: 'talker' | 'listener' | 'moderator') => void;
  rateSession: (sessionId: string, score: number) => void;
  skipSessionRating: (sessionId: string) => void;

  // Safety & Moderation
  reports: SafetyReport[];
  submitSafetyReport: (params: {
    sessionId: string;
    subjectId: string;
    subjectAlias: string;
    category: ReportCategory;
    details: string;
    alsoBlocked: boolean;
  }) => { ok: boolean; reportId: string; duplicate?: boolean };

  // Staff MFA & Admin Console
  staffMfaVerified: boolean;
  verifyStaffMfa: (code: string) => { ok: boolean; error?: string };
  lockStaffConsole: () => void;
  assignCaseToSelf: (reportId: string) => void;
  logCaseContextView: (reportId: string, reason: string) => void;
  recordCaseDisposition: (params: {
    reportId: string;
    disposition: string;
    action: 'Warn Peer' | 'Suspend Listener' | 'Dismiss / No Violation' | 'Escalate to Safety Lead';
  }) => void;
  reopenCase: (reportId: string, reason: string) => void;
  decideListenerApplication: (params: {
    appId: string;
    decision: 'approved' | 'rejected' | 'suspended';
    reason: string;
    expiry?: string;
  }) => void;
  restoreUserAccount: (userId: string, reason: string) => void;

  // Help Directory
  helpEntries: HelpDirectoryEntry[];
  saveHelpEntry: (entry: Omit<HelpDirectoryEntry, 'id'> & { id?: string }) => void;
  toggleHelpEntryStale: (id: string) => void;

  // Audit, Notifications & Support
  auditEvents: AuditEvent[];
  notifications: NotificationEvent[];
  supportTickets: SupportTicket[];
  submitSupportTicket: (category: string, message: string) => string;

  // Reset demo data
  resetAllDemoData: () => void;
}

const STORAGE_KEY = 'safecircule_v09_state';

function nowUtcLabel(): string {
  const d = new Date();
  const iso = d.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function nowTimeLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function makeCorrelationId(): string {
  return `corr-${Math.random().toString(36).slice(2, 8)}`;
}

interface PersistedState {
  activeTenantId: string;
  tenants: TenantConfig[];
  users: UserAccount[];
  currentUserId: string | null;
  consents: ConsentRecord[];
  listenerApps: ListenerApplication[];
  requests: SessionRequest[];
  sessions: ConversationSession[];
  messages: Message[];
  blockedPairs: BlockedPair[];
  reports: SafetyReport[];
  helpEntries: HelpDirectoryEntry[];
  auditEvents: AuditEvent[];
  notifications: NotificationEvent[];
  supportTickets: SupportTicket[];
  staffMfaVerified: boolean;
}

const INITIAL_STATE: PersistedState = {
  activeTenantId: 'default-india-community',
  tenants: [
    {
      tenantId: 'default-india-community',
      name: 'SafeCircule India (Public Pilot)',
      staffedHoursLabel: '09:00–23:00 IST',
      isWithinStaffedHours: true,
      hasListenerCapacity: true,
      rateLimitPerMin: 20,
      staleTimeoutSec: 600,
    },
    {
      tenantId: 'campus-wellness-pilot',
      name: 'Partner University Peer Pilot',
      staffedHoursLabel: '10:00–22:00 IST',
      isWithinStaffedHours: true,
      hasListenerCapacity: true,
      rateLimitPerMin: 20,
      staleTimeoutSec: 600,
    },
  ],
  users: [
    {
      id: 'usr-asha',
      tenantId: 'default-india-community',
      email: 'asha.k@example.in',
      alias: 'Asha',
      preferredLanguage: 'English',
      age18Verified: true,
      roles: ['talker'],
      activeRole: 'talker',
      status: 'active',
    },
    {
      id: 'usr-rohan',
      tenantId: 'default-india-community',
      email: 'rohan.v@example.in',
      alias: 'Rohan',
      preferredLanguage: 'Hinglish',
      age18Verified: true,
      roles: ['talker', 'listener'],
      activeRole: 'listener',
      status: 'active',
    },
    {
      id: 'usr-kavya',
      tenantId: 'default-india-community',
      email: 'kavya.m@example.in',
      alias: 'Kavya_M',
      preferredLanguage: 'English',
      age18Verified: true,
      roles: ['talker', 'listener_applicant'],
      activeRole: 'listener_applicant',
      status: 'active',
    },
    {
      id: 'usr-mira',
      tenantId: 'default-india-community',
      email: 'mira.safety@safecircule.in',
      alias: 'Mira',
      preferredLanguage: 'English',
      age18Verified: true,
      roles: ['moderator'],
      activeRole: 'moderator',
      status: 'active',
    },
    {
      id: 'usr-dev',
      tenantId: 'default-india-community',
      email: 'dev.admin@safecircule.in',
      alias: 'Dev',
      preferredLanguage: 'English',
      age18Verified: true,
      roles: ['admin', 'moderator'],
      activeRole: 'admin',
      status: 'active',
    },
  ],
  currentUserId: 'usr-asha',
  consents: [
    {
      id: 'cns-101',
      userId: 'usr-asha',
      tenantId: 'default-india-community',
      noticeTitle: '18+ Eligibility, Peer-Listening Boundary & Privacy Notice',
      version: 'v0.9',
      acceptedAt: '2026-12-01 09:15 UTC',
    },
    {
      id: 'cns-102',
      userId: 'usr-rohan',
      tenantId: 'default-india-community',
      noticeTitle: '18+ Eligibility, Peer-Listening Boundary & Privacy Notice',
      version: 'v0.9',
      acceptedAt: '2026-11-28 11:02 UTC',
    },
  ],
  listenerApps: [
    {
      id: 'lapp-rohan',
      userId: 'usr-rohan',
      tenantId: 'default-india-community',
      alias: 'Rohan',
      status: 'approved',
      completedModules: ['mod-listening', 'mod-boundaries', 'mod-escalation'],
      acknowledgementsCompleted: true,
      ackVersion: 'v0.9',
      acknowledgedAt: '2026-11-28 11:18 UTC',
      available: true,
      decisionReason: 'Completed required boundary modules and role check.',
      decidedBy: 'Dev (Admin)',
      decidedAt: '2026-11-29 06:40 UTC',
    },
    {
      id: 'lapp-kavya',
      userId: 'usr-kavya',
      tenantId: 'default-india-community',
      alias: 'Kavya_M',
      status: 'pending_review',
      completedModules: ['mod-listening', 'mod-boundaries', 'mod-escalation'],
      acknowledgementsCompleted: true,
      ackVersion: 'v0.9',
      acknowledgedAt: '2026-12-02 14:20 UTC',
      available: false,
    },
  ],
  requests: [
    {
      id: 'REQ-884',
      tenantId: 'default-india-community',
      talkerId: 'usr-guest-peer',
      talkerAlias: 'Talker #884',
      optionalNote: 'Feeling overwhelmed with work transitions and just want someone to listen.',
      preferredLanguage: 'English',
      status: 'waiting',
      createdAt: '2026-12-03 08:30 UTC',
      waitSeconds: 102,
      declinedByListenerIds: [],
    },
  ],
  sessions: [
    {
      id: 'SES-204',
      tenantId: 'default-india-community',
      requestId: 'REQ-871',
      talkerId: 'usr-asha',
      talkerAlias: 'Asha',
      listenerId: 'usr-rohan',
      listenerAlias: 'Rohan',
      status: 'ended',
      startedAt: '2026-12-01 16:10 UTC',
      endedAt: '2026-12-01 16:34 UTC',
      endedByRole: 'talker',
      rating: 5,
      durationLabel: '24 mins',
    },
    {
      id: 'SES-201',
      tenantId: 'default-india-community',
      requestId: 'REQ-860',
      talkerId: 'usr-asha',
      talkerAlias: 'Asha',
      listenerId: 'usr-rohan',
      listenerAlias: 'Rohan',
      status: 'ended',
      startedAt: '2026-11-29 19:05 UTC',
      endedAt: '2026-11-29 19:22 UTC',
      endedByRole: 'talker',
      rating: 4,
      durationLabel: '17 mins',
    },
  ],
  messages: [
    {
      id: 'msg-demo-1',
      clientIdempotencyKey: 'key-demo-1',
      sessionId: 'SES-204',
      senderId: 'usr-rohan',
      senderRole: 'listener',
      senderAlias: 'Rohan',
      body: 'Hi Asha, thank you for reaching out. I am here to listen at your pace.',
      createdAt: '16:11',
      status: 'sent',
    },
  ],
  blockedPairs: [],
  reports: [
    {
      id: 'SC-409',
      tenantId: 'default-india-community',
      sessionId: 'SES-198',
      reporterId: 'usr-talker-92',
      reporterAlias: 'Talker #92',
      subjectId: 'usr-peer-19',
      subjectAlias: 'Listener #19',
      category: 'Boundary violation or unsolicited clinical advice',
      details: 'Peer suggested specific prescription anxiety medication.',
      alsoBlocked: true,
      priority: 'High',
      status: 'Assigned',
      assignedTo: 'Mira (Moderator)',
      reportedExcerpt: '"You probably have clinical anxiety, you should take medication for that."',
      createdAt: '2026-12-03 08:05 UTC',
      slaWindow: 'Within 2 hours (staffed coverage)',
    },
    {
      id: 'SC-408',
      tenantId: 'default-india-community',
      sessionId: 'SES-190',
      reporterId: 'usr-talker-74',
      reporterAlias: 'Talker #74',
      subjectId: 'usr-peer-11',
      subjectAlias: 'Listener #11',
      category: 'Off-platform contact solicitation',
      details: 'Asked for personal WhatsApp handle before ending.',
      alsoBlocked: true,
      priority: 'Medium',
      status: 'Closed',
      assignedTo: 'Mira (Moderator)',
      reportedExcerpt: '"Message me on WhatsApp later so we can talk longer."',
      contextViewedBy: 'Mira (Moderator)',
      contextViewReason: 'Initial SLA triage review',
      disposition: 'Issued formal conduct warning and reinforced off-platform rule.',
      dispositionAction: 'Warn Peer',
      createdAt: '2026-12-02 15:20 UTC',
      closedAt: '2026-12-02 16:05 UTC',
      slaWindow: 'Within 2 hours (staffed coverage)',
    },
  ],
  helpEntries: [
    {
      id: 'hlp-telemanas',
      name: 'Tele-MANAS',
      category: '24x7',
      geography: 'All India',
      languages: '20+ Indian languages',
      purpose: 'Free 24/7 national mental health support and counselling guidance.',
      number: '14416',
      displayNumber: '14416',
      source: 'Ministry of Health & Family Welfare (MoHFW)',
      verifiedBy: 'Dev (Admin)',
      verifiedAt: '01 Dec 2026',
      stale: false,
      active: true,
    },
    {
      id: 'hlp-kiran',
      name: 'KIRAN Helpline',
      category: '24x7',
      geography: 'All India',
      languages: '13 Indian languages',
      purpose: '24/7 toll-free helpline for early screening, first-aid distress support, and psychological guidance.',
      number: '18005990019',
      displayNumber: '1800-599-0019',
      source: 'DEPwD, Govt. of India',
      verifiedBy: 'Dev (Admin)',
      verifiedAt: '01 Dec 2026',
      stale: false,
      active: true,
    },
    {
      id: 'hlp-icall',
      name: 'iCall Psychosocial Helpline',
      category: 'youth',
      geography: 'All India (TISS Mumbai)',
      languages: 'English, Hindi, Marathi & regional',
      purpose: 'Free telephone and email counselling by trained mental health professionals (Mon–Sat, 08:00–22:00 IST).',
      number: '9152987821',
      displayNumber: '9152987821',
      source: 'Tata Institute of Social Sciences (TISS)',
      verifiedBy: 'Dev (Admin)',
      verifiedAt: '28 Nov 2026',
      stale: false,
      active: true,
    },
    {
      id: 'hlp-erss',
      name: 'National Emergency (ERSS)',
      category: 'emergency',
      geography: 'All India',
      languages: 'All states & UTs',
      purpose: 'Immediate police, ambulance, or medical emergency response across India.',
      number: '112',
      displayNumber: '112',
      source: 'Government of India (ERSS)',
      verifiedBy: 'Dev (Admin)',
      verifiedAt: '01 Dec 2026',
      stale: false,
      active: true,
    },
    {
      id: 'hlp-vandrevala',
      name: 'Vandrevala Foundation Helpline',
      category: '24x7',
      geography: 'All India',
      languages: 'English, Hindi, Gujarati, Marathi',
      purpose: '24/7 crisis intervention and mental health support line.',
      number: '9999666555',
      displayNumber: '+91 9999 666 555',
      source: 'Vandrevala Foundation Official Directory',
      verifiedBy: 'Dev (Admin)',
      verifiedAt: '20 Aug 2026',
      stale: true,
      active: false,
    },
  ],
  auditEvents: [
    {
      id: 'aud-1',
      tenantId: 'default-india-community',
      actorId: 'usr-mira',
      actorLabel: 'Mira (Moderator)',
      actorRole: 'moderator',
      action: 'ASSIGN_CASE',
      target: '#SC-409',
      reason: 'SLA triage assignment during staffed coverage',
      outcome: 'ALLOWED',
      correlationId: 'corr-9a41e2',
      timestamp: '2026-12-03 08:12 UTC',
    },
    {
      id: 'aud-2',
      tenantId: 'default-india-community',
      actorId: 'usr-dev',
      actorLabel: 'Dev (Admin)',
      actorRole: 'admin',
      action: 'VERIFY_HELP_ENTRY',
      target: 'Tele-MANAS (14416)',
      reason: 'Monthly official MoHFW source verification',
      outcome: 'RECORDED',
      correlationId: 'corr-7c28b1',
      timestamp: '2026-12-02 19:40 UTC',
    },
    {
      id: 'aud-3',
      tenantId: 'default-india-community',
      actorId: 'usr-mira',
      actorLabel: 'Mira (Moderator)',
      actorRole: 'moderator',
      action: 'CLOSE_CASE',
      target: '#SC-408',
      reason: 'Issued formal conduct warning for off-platform solicitation',
      outcome: 'RECORDED',
      correlationId: 'corr-4f10d8',
      timestamp: '2026-12-02 16:05 UTC',
    },
  ],
  notifications: [
    {
      id: 'not-1',
      tenantId: 'default-india-community',
      recipientAlias: 'Talker #92',
      channel: 'email_neutral',
      subject: 'SafeCircule: Update on your submission',
      summary: 'Neutral status notice sent (no sensitive category or message body included).',
      status: 'delivered',
      timestamp: '2026-12-03 08:06 UTC',
    },
  ],
  supportTickets: [],
  staffMfaVerified: false,
};

const SafeCirculeContext = createContext<SafeCirculeContextValue | null>(null);

export function SafeCirculeProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [urgentHelpOpen, setUrgentHelpOpen] = useState(false);
  const [reportModalTarget, setReportModalTarget] = useState<{
    sessionId: string;
    subjectId: string;
    subjectAlias: string;
  } | null>(null);
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  const [state, setState] = useState<PersistedState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as PersistedState;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STATE;
  });

  // Ephemeral OTP map
  const [pendingOtp, setPendingOtp] = useState<{ email: string; code: string } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const showToast = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Math.random().toString(36).slice(2, 8);
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  };

  const dismissToast = () => setToast(null);

  const navigate = (r: AppRoute) => {
    setRoute(r);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeTenant = useMemo(
    () =>
      state.tenants.find((t) => t.tenantId === state.activeTenantId) || state.tenants[0],
    [state.tenants, state.activeTenantId]
  );

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) || null,
    [state.users, state.currentUserId]
  );

  const appendAudit = (
    prev: PersistedState,
    entry: Omit<AuditEvent, 'id' | 'correlationId' | 'timestamp'>
  ): AuditEvent[] => [
    {
      ...entry,
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      correlationId: makeCorrelationId(),
      timestamp: nowUtcLabel(),
    },
    ...prev.auditEvents,
  ];

  const appendNotification = (
    prev: PersistedState,
    recipientAlias: string,
    subject: string,
    summary: string,
    channel: 'in_app' | 'email_neutral' = 'email_neutral'
  ): NotificationEvent[] => [
    {
      id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      tenantId: prev.activeTenantId,
      recipientAlias,
      channel,
      subject,
      summary,
      status: 'delivered',
      timestamp: nowUtcLabel(),
    },
    ...prev.notifications,
  ];

  const switchTenant = (tenantId: string) => {
    setState((prev) => ({
      ...prev,
      activeTenantId: tenantId,
      auditEvents: appendAudit(prev, {
        tenantId,
        actorId: currentUser?.id || 'system',
        actorLabel: currentUser?.alias || 'Reviewer',
        actorRole: currentUser?.activeRole || 'system',
        action: 'SWITCH_TENANT_CONTEXT',
        target: tenantId,
        reason: 'Scoped workspace tenant resolved',
        outcome: 'ALLOWED',
      }),
    }));
    showToast(`Workspace scoped to tenant: ${tenantId}`, 'info');
  };

  const updateTenantConfig = (patch: Partial<TenantConfig>) => {
    setState((prev) => ({
      ...prev,
      tenants: prev.tenants.map((t) =>
        t.tenantId === prev.activeTenantId ? { ...t, ...patch } : t
      ),
    }));
  };

  const switchDemoPersona = (userId: string | null) => {
    setState((prev) => ({
      ...prev,
      currentUserId: userId,
    }));
    if (userId) {
      const target = state.users.find((u) => u.id === userId);
      if (target) {
        showToast(`Switched account view to ${target.alias} (${target.activeRole})`, 'info');
      }
    } else {
      showToast('Signed out — browsing as Visitor', 'info');
    }
  };

  const requestOtp = (email: string) => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes('@') || !clean.includes('.')) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    const code = '482910';
    setPendingOtp({ email: clean, code });
    return { ok: true, demoCode: code };
  };

  const registerOrSignIn = (email: string, otp: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!pendingOtp || pendingOtp.email !== cleanEmail) {
      return { ok: false, error: 'Verification code expired or invalid. Please request a new code.' };
    }
    if (otp.trim() !== pendingOtp.code) {
      setState((prev) => ({
        ...prev,
        auditEvents: appendAudit(prev, {
          tenantId: prev.activeTenantId,
          actorId: 'auth-boundary',
          actorLabel: 'Auth Service',
          actorRole: 'system',
          action: 'OTP_VERIFY_FAILED',
          target: 'redacted-identifier',
          reason: 'Invalid 6-digit OTP presented',
          outcome: 'DENIED',
        }),
      }));
      return { ok: false, error: 'Verification code invalid or expired. Check and try again.' };
    }

    const existing = state.users.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.tenantId === state.activeTenantId
    );
    if (existing) {
      if (existing.status === 'deleted') {
        return {
          ok: false,
          error: 'Unable to sign in with these credentials. Contact support if you need help.',
        };
      }
      setState((prev) => ({
        ...prev,
        currentUserId: existing.id,
        notifications: appendNotification(
          prev,
          existing.alias,
          'SafeCircule sign-in verification',
          'Neutral sign-in confirmation (no sensitive data).'
        ),
      }));
      return { ok: true };
    }

    const newUser: UserAccount = {
      id: `usr-${Date.now().toString(36)}`,
      tenantId: state.activeTenantId,
      email: cleanEmail,
      alias: cleanEmail.split('@')[0].slice(0, 14) || 'Member',
      preferredLanguage: 'English',
      age18Verified: false,
      roles: ['talker'],
      activeRole: 'talker',
      status: 'active',
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      currentUserId: newUser.id,
    }));
    return { ok: true };
  };

  const requestAccountRecovery = (email: string) => {
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      return { ok: false, message: 'Enter a valid email address to continue.' };
    }
    setState((prev) => ({
      ...prev,
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: 'auth-boundary',
        actorLabel: 'Auth Service',
        actorRole: 'system',
        action: 'RECOVERY_REQUESTED',
        target: 'redacted-identifier',
        reason: 'Neutral non-enumerating recovery flow',
        outcome: 'RECORDED',
      }),
    }));
    // FR-AUTH-04: Avoids account enumeration
    return {
      ok: true,
      message:
        'If an active account matches this email, a one-time recovery link has been sent. Please check your inbox.',
    };
  };

  const recordConsentsAndActivate = (alias: string) => {
    if (!currentUser) return;
    const cleanAlias = alias.trim() || currentUser.alias;
    const record: ConsentRecord = {
      id: `cns-${Date.now().toString(36)}`,
      userId: currentUser.id,
      tenantId: currentUser.tenantId,
      noticeTitle: '18+ Eligibility, Peer-Listening Boundary & Privacy Notice',
      version: 'v0.9',
      acceptedAt: nowUtcLabel(),
    };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, alias: cleanAlias, age18Verified: true } : u
      ),
      consents: [record, ...prev.consents],
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser.id,
        actorLabel: cleanAlias,
        actorRole: currentUser.activeRole,
        action: 'CONSENT_RECORDED',
        target: 'Notice v0.9 + 18+ Affirmation',
        reason: 'Required pre-activation acknowledgements signed',
        outcome: 'RECORDED',
      }),
    }));
    showToast('18+ affirmation and Privacy Notice (v0.9) recorded.', 'success');
  };

  const selectPrimaryRole = (role: 'talker' | 'listener') => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== currentUser.id) return u;
        if (role === 'talker') {
          return { ...u, activeRole: 'talker' };
        }
        const hasListener = u.roles.includes('listener');
        return {
          ...u,
          roles: hasListener
            ? u.roles
            : Array.from(new Set([...u.roles, 'listener_applicant' as UserRole])),
          activeRole: hasListener ? 'listener' : 'listener_applicant',
        };
      }),
    }));
    navigate(role === 'talker' ? 'talker' : 'listener');
  };

  const signOut = () => {
    setState((prev) => ({
      ...prev,
      currentUserId: null,
      staffMfaVerified: false,
    }));
    navigate('landing');
    showToast('Signed out safely. Session token cleared.', 'info');
  };

  const updateProfile = (alias: string, preferredLanguage: UserAccount['preferredLanguage']) => {
    if (!currentUser) return { ok: false, error: 'Not authenticated.' };
    const clean = alias.trim();
    if (clean.length < 2 || clean.length > 24) {
      return { ok: false, error: 'Display alias must be between 2 and 24 characters.' };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, alias: clean, preferredLanguage } : u
      ),
    }));
    showToast('Profile preferences updated.', 'success');
    return { ok: true };
  };

  const requestDataExport = () => {
    if (!currentUser) return '';
    const exportObj = {
      exportedAtUtc: nowUtcLabel(),
      tenantId: currentUser.tenantId,
      account: {
        id: currentUser.id,
        alias: currentUser.alias,
        preferredLanguage: currentUser.preferredLanguage,
        age18Verified: currentUser.age18Verified,
        roles: currentUser.roles,
        status: currentUser.status,
      },
      consents: state.consents.filter((c) => c.userId === currentUser.id),
      sessionSummaries: state.sessions
        .filter((s) => s.talkerId === currentUser.id || s.listenerId === currentUser.id)
        .map((s) => ({
          sessionId: s.id,
          startedAt: s.startedAt,
          endedAt: s.endedAt,
          status: s.status,
          durationLabel: s.durationLabel,
        })),
    };
    setState((prev) => ({
      ...prev,
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser.id,
        actorLabel: currentUser.alias,
        actorRole: currentUser.activeRole,
        action: 'DATA_EXPORT_REQUESTED',
        target: currentUser.id,
        reason: 'Authenticated user data rights export',
        outcome: 'ALLOWED',
      }),
    }));
    showToast('Account data summary exported.', 'success');
    return JSON.stringify(exportObj, null, 2);
  };

  const requestAccountDeletion = () => {
    if (!currentUser) {
      return { ok: false, status: 'error', message: 'Authentication required.' };
    }
    const openCase = state.reports.find(
      (r) =>
        r.status !== 'Closed' &&
        (r.reporterId === currentUser.id || r.subjectId === currentUser.id)
    );
    if (openCase) {
      const req = {
        id: `del-${Date.now().toString(36)}`,
        requestedAt: nowUtcLabel(),
        status: 'restricted_exception' as const,
        exceptionReason: `Active safety case ${openCase.id} requires retention until review disposition.`,
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? { ...u, status: 'deletion_pending', deletionRequest: req }
            : u
        ),
        auditEvents: appendAudit(prev, {
          tenantId: prev.activeTenantId,
          actorId: currentUser.id,
          actorLabel: currentUser.alias,
          actorRole: currentUser.activeRole,
          action: 'DELETION_EXCEPTION_APPLIED',
          target: currentUser.id,
          reason: req.exceptionReason,
          outcome: 'RECORDED',
        }),
      }));
      return {
        ok: true,
        status: 'restricted_exception',
        message: req.exceptionReason,
      };
    }

    const req = {
      id: `del-${Date.now().toString(36)}`,
      requestedAt: nowUtcLabel(),
      status: 'completed' as const,
    };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? { ...u, status: 'deletion_pending', deletionRequest: req }
          : u
      ),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser.id,
        actorLabel: currentUser.alias,
        actorRole: currentUser.activeRole,
        action: 'ACCOUNT_DELETION_REQUESTED',
        target: currentUser.id,
        reason: 'User initiated self-service deletion',
        outcome: 'RECORDED',
      }),
    }));
    showToast('Account deletion request scheduled and access restricted.', 'info');
    return {
      ok: true,
      status: 'completed',
      message: 'Your account access is now disabled and scheduled for permanent deletion within 7 days.',
    };
  };

  // Talker Request Lifecycle
  const createSessionRequest = (optionalNote: string, preferredLanguage: string) => {
    if (!currentUser) {
      return { ok: false, error: 'Please verify your 18+ account before requesting a listener.' };
    }
    if (!currentUser.age18Verified) {
      return { ok: false, error: '18+ affirmation and privacy consent are required first.' };
    }
    if (currentUser.status === 'suspended' || currentUser.status === 'deletion_pending') {
      return { ok: false, error: 'Your account is currently restricted from creating new requests.' };
    }
    if (!activeTenant.isWithinStaffedHours) {
      return {
        ok: false,
        error: `SafeCircule is currently outside staffed hours (${activeTenant.staffedHoursLabel}). Please try again during staffed hours or open the Verified Help Directory.`,
      };
    }
    if (!activeTenant.hasListenerCapacity) {
      return {
        ok: false,
        error:
          'All approved listeners are currently at capacity. We do not guarantee matches—please try again later or open the Verified Help Directory.',
      };
    }
    const existingActive = state.requests.find(
      (r) =>
        r.tenantId === activeTenant.tenantId &&
        r.talkerId === currentUser.id &&
        r.status === 'waiting'
    );
    if (existingActive) {
      return {
        ok: false,
        error: 'Only one active listening request is permitted at a time (FR-CORE-01).',
      };
    }
    const existingSession = state.sessions.find(
      (s) =>
        s.tenantId === activeTenant.tenantId &&
        s.talkerId === currentUser.id &&
        s.status === 'active'
    );
    if (existingSession) {
      return { ok: false, error: 'You already have an active listening session open.' };
    }

    const req: SessionRequest = {
      id: `REQ-${Math.floor(890 + Math.random() * 100)}`,
      tenantId: activeTenant.tenantId,
      talkerId: currentUser.id,
      talkerAlias: currentUser.alias,
      optionalNote: optionalNote.trim().slice(0, 160),
      preferredLanguage,
      status: 'waiting',
      createdAt: nowUtcLabel(),
      waitSeconds: 0,
      declinedByListenerIds: [],
    };
    setState((prev) => ({
      ...prev,
      requests: [req, ...prev.requests],
      notifications: appendNotification(
        prev,
        currentUser.alias,
        'Listening request placed in queue',
        'Neutral confirmation: request queued during staffed hours.',
        'in_app'
      ),
    }));
    showToast(`Request ${req.id} placed in queue.`, 'success');
    return { ok: true, request: req };
  };

  const cancelSessionRequest = (requestId: string) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId && r.status === 'waiting' ? { ...r, status: 'cancelled' } : r
      ),
    }));
    showToast('Request cancelled cleanly.', 'info');
  };

  const expireSessionRequest = (requestId: string) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId && r.status === 'waiting' ? { ...r, status: 'expired' } : r
      ),
    }));
    showToast('Request expired after wait timeout. You may retry or view Help Directory.', 'info');
  };

  const isPairBlocked = (userA: string, userB: string, pairs: BlockedPair[]) =>
    pairs.some(
      (p) => (p.userA === userA && p.userB === userB) || (p.userA === userB && p.userB === userA)
    );

  const simulateListenerMatch = (requestId: string) => {
    const req = state.requests.find((r) => r.id === requestId);
    if (!req || req.status !== 'waiting') {
      return { ok: false, error: 'Request is no longer in waiting state (stale/cancelled).' };
    }
    const eligibleListener = state.listenerApps.find(
      (l) =>
        l.tenantId === req.tenantId &&
        l.status === 'approved' &&
        l.available &&
        !isPairBlocked(req.talkerId, l.userId, state.blockedPairs) &&
        !state.sessions.some((s) => s.listenerId === l.userId && s.status === 'active')
    );
    if (!eligibleListener) {
      return {
        ok: false,
        error: 'No eligible unblocked approved listener is currently available.',
      };
    }

    const sessionId = `SES-${Math.floor(210 + Math.random() * 700)}`;
    const newSession: ConversationSession = {
      id: sessionId,
      tenantId: req.tenantId,
      requestId: req.id,
      talkerId: req.talkerId,
      talkerAlias: req.talkerAlias,
      listenerId: eligibleListener.userId,
      listenerAlias: eligibleListener.alias,
      status: 'active',
      startedAt: nowUtcLabel(),
      durationLabel: 'Live',
    };
    const introMsg: Message = {
      id: `msg-${Date.now()}`,
      clientIdempotencyKey: `intro-${sessionId}`,
      sessionId,
      senderId: eligibleListener.userId,
      senderRole: 'listener',
      senderAlias: eligibleListener.alias,
      body: `Hi ${req.talkerAlias}, thank you for reaching out. I am here to listen at your pace—what feels heaviest today?`,
      createdAt: nowTimeLabel(),
      status: 'sent',
    };

    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) => (r.id === req.id ? { ...r, status: 'matched' } : r)),
      sessions: [newSession, ...prev.sessions],
      messages: [...prev.messages, introMsg],
      notifications: appendNotification(
        prev,
        req.talkerAlias,
        'Peer listener matched',
        'A private 1-to-1 text session is now open.',
        'in_app'
      ),
    }));
    showToast(`Matched with approved peer listener ${eligibleListener.alias}.`, 'success');
    return { ok: true };
  };

  // Listener Actions
  const submitListenerApplication = (modules: string[]) => {
    if (!currentUser) return;
    const existing = state.listenerApps.find((l) => l.userId === currentUser.id);
    if (existing) {
      setState((prev) => ({
        ...prev,
        listenerApps: prev.listenerApps.map((l) =>
          l.userId === currentUser.id
            ? {
                ...l,
                completedModules: modules,
                acknowledgementsCompleted: true,
                ackVersion: 'v0.9',
                acknowledgedAt: nowUtcLabel(),
                status: l.status === 'approved' ? 'approved' : 'pending_review',
              }
            : l
        ),
      }));
    } else {
      const app: ListenerApplication = {
        id: `lapp-${Date.now().toString(36)}`,
        userId: currentUser.id,
        tenantId: currentUser.tenantId,
        alias: currentUser.alias,
        status: 'pending_review',
        completedModules: modules,
        acknowledgementsCompleted: true,
        ackVersion: 'v0.9',
        acknowledgedAt: nowUtcLabel(),
        available: false,
      };
      setState((prev) => ({
        ...prev,
        listenerApps: [app, ...prev.listenerApps],
        auditEvents: appendAudit(prev, {
          tenantId: prev.activeTenantId,
          actorId: currentUser.id,
          actorLabel: currentUser.alias,
          actorRole: currentUser.activeRole,
          action: 'LISTENER_APPLICATION_SUBMITTED',
          target: app.id,
          reason: 'Completed learning modules and conduct acknowledgement v0.9',
          outcome: 'RECORDED',
        }),
      }));
    }
    showToast('Listener application submitted for staff review.', 'success');
  };

  const toggleListenerAvailability = (available: boolean) => {
    if (!currentUser) return { ok: false, error: 'Sign in required.' };
    const app = state.listenerApps.find((l) => l.userId === currentUser.id);
    if (!app || app.status !== 'approved') {
      return {
        ok: false,
        error: 'Only approved listeners can go available (FR-CORE-02).',
      };
    }
    setState((prev) => ({
      ...prev,
      listenerApps: prev.listenerApps.map((l) =>
        l.userId === currentUser.id ? { ...l, available } : l
      ),
    }));
    showToast(
      available ? 'Availability set to Available.' : 'Paused — you will receive zero offers.',
      'info'
    );
    return { ok: true };
  };

  const declineOffer = (requestId: string) => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              declinedByListenerIds: Array.from(
                new Set([...r.declinedByListenerIds, currentUser.id])
              ),
            }
          : r
      ),
    }));
    showToast('Offer declined without penalty and returned to queue.', 'info');
  };

  const acceptOffer = (requestId: string) => {
    if (!currentUser) return { ok: false, error: 'Authentication required.' };
    const app = state.listenerApps.find((l) => l.userId === currentUser.id);
    if (!app || app.status !== 'approved') {
      return { ok: false, error: 'Approved listener status required (FR-CORE-02).' };
    }
    if (!app.available) {
      return { ok: false, error: 'Switch availability from Paused to Available before accepting.' };
    }
    const req = state.requests.find((r) => r.id === requestId);
    if (!req || req.status !== 'waiting') {
      return {
        ok: false,
        error: 'This offer was already claimed by another listener or cancelled (FR-LIST-03).',
      };
    }
    if (isPairBlocked(req.talkerId, currentUser.id, state.blockedPairs)) {
      return { ok: false, error: 'Pair blocked by prior safety policy (FR-CORE-08).' };
    }
    const activeListenerSession = state.sessions.find(
      (s) => s.listenerId === currentUser.id && s.status === 'active'
    );
    if (activeListenerSession) {
      return { ok: false, error: 'You already have an active session open.' };
    }

    const sessionId = `SES-${Math.floor(210 + Math.random() * 700)}`;
    const newSession: ConversationSession = {
      id: sessionId,
      tenantId: req.tenantId,
      requestId: req.id,
      talkerId: req.talkerId,
      talkerAlias: req.talkerAlias,
      listenerId: currentUser.id,
      listenerAlias: currentUser.alias,
      status: 'active',
      startedAt: nowUtcLabel(),
      durationLabel: 'Live',
    };

    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) => (r.id === req.id ? { ...r, status: 'matched' } : r)),
      sessions: [newSession, ...prev.sessions],
      notifications: appendNotification(
        prev,
        req.talkerAlias,
        'Peer listener accepted your request',
        'Session created. Join Talker Space to chat.',
        'in_app'
      ),
    }));
    showToast(`Accepted ${req.id}. Private 1-to-1 session ${sessionId} started.`, 'success');
    return { ok: true, sessionId };
  };

  // Messaging
  const sendChatMessage = (
    sessionId: string,
    body: string,
    simulateNetworkFail = false,
    existingKey?: string
  ) => {
    if (!currentUser) return { ok: false, error: 'Session expired. Re-authenticate to continue.' };
    const session = state.sessions.find((s) => s.id === sessionId);
    if (!session) return { ok: false, error: 'Session not found.' };
    if (session.status !== 'active') {
      return { ok: false, error: 'Cannot send message: this session has ended (FR-CORE-06).' };
    }
    if (currentUser.status === 'suspended') {
      return { ok: false, error: 'Cannot send message: account suspended.' };
    }
    const clean = body.trim();
    if (!clean) return { ok: false, error: 'Message cannot be empty.' };
    if (clean.length > 500) {
      return { ok: false, error: 'Message exceeds 500 character limit (FR-CORE-04).' };
    }

    const key = existingKey || `idem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (state.messages.some((m) => m.clientIdempotencyKey === key && m.status === 'sent')) {
      return { ok: true };
    }

    const senderRole: 'talker' | 'listener' =
      session.listenerId === currentUser.id ? 'listener' : 'talker';
    const msg: Message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      clientIdempotencyKey: key,
      sessionId,
      senderId: currentUser.id,
      senderRole,
      senderAlias: currentUser.alias,
      body: clean,
      createdAt: nowTimeLabel(),
      status: simulateNetworkFail ? 'failed' : 'sent',
    };

    setState((prev) => ({
      ...prev,
      messages: [...prev.messages, msg],
    }));

    if (simulateNetworkFail) {
      return {
        ok: false,
        error: 'Network timeout during send. Message saved locally for idempotent retry.',
        messageId: msg.id,
      };
    }
    return { ok: true, messageId: msg.id };
  };

  const retryChatMessage = (messageId: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === messageId ? { ...m, status: 'sent', createdAt: nowTimeLabel() } : m
      ),
    }));
    showToast('Failed message retried idempotently without duplication.', 'success');
  };

  const endSession = (sessionId: string, endedBy: 'talker' | 'listener' | 'moderator') => {
    setState((prev) => {
      const target = prev.sessions.find((s) => s.id === sessionId);
      if (!target || target.status === 'ended') return prev; // Idempotent end
      return {
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                status: 'ended',
                endedAt: nowUtcLabel(),
                endedByRole: endedBy,
                durationLabel: '12 mins',
              }
            : s
        ),
        notifications: appendNotification(
          prev,
          `${target.talkerAlias} & ${target.listenerAlias}`,
          'Listening session ended',
          `Ended cleanly by ${endedBy}.`,
          'in_app'
        ),
      };
    });
    showToast('Session ended for both participants.', 'info');
  };

  const rateSession = (sessionId: string, score: number) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId && s.rating === undefined ? { ...s, rating: score } : s
      ),
    }));
    showToast('Optional usefulness rating recorded. Thank you.', 'success');
  };

  const skipSessionRating = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId ? { ...s, ratingSkipped: true } : s
      ),
    }));
    showToast('Rating skipped — no penalty.', 'info');
  };

  // Reporting & Blocking
  const submitSafetyReport = (params: {
    sessionId: string;
    subjectId: string;
    subjectAlias: string;
    category: ReportCategory;
    details: string;
    alsoBlocked: boolean;
  }) => {
    const reporter = currentUser || { id: 'usr-anon', alias: 'Participant' };
    // Deduplicate identical recent report for same session & reporter
    const dup = state.reports.find(
      (r) =>
        r.sessionId === params.sessionId &&
        r.reporterId === reporter.id &&
        r.category === params.category
    );
    if (dup) {
      return { ok: true, reportId: dup.id, duplicate: true };
    }

    const reportId = `SC-${Math.floor(410 + Math.random() * 500)}`;
    const sessionMsgs = state.messages.filter((m) => m.sessionId === params.sessionId);
    const lastPeerMsg =
      [...sessionMsgs].reverse().find((m) => m.senderId === params.subjectId)?.body ||
      'No message excerpt captured; reporter initiated category concern.';

    const priority: SafetyReport['priority'] =
      params.category === 'Immediate safety concern' ||
      params.category === 'Boundary violation or unsolicited clinical advice'
        ? 'High'
        : 'Medium';

    const newReport: SafetyReport = {
      id: reportId,
      tenantId: activeTenant.tenantId,
      sessionId: params.sessionId,
      reporterId: reporter.id,
      reporterAlias: reporter.alias,
      subjectId: params.subjectId,
      subjectAlias: params.subjectAlias,
      category: params.category,
      details: params.details.trim() || 'No additional description provided.',
      alsoBlocked: params.alsoBlocked,
      priority,
      status: 'Open',
      reportedExcerpt: `"${lastPeerMsg}"`,
      createdAt: nowUtcLabel(),
      slaWindow: 'Within 2 hours (staffed coverage)',
    };

    const newBlock: BlockedPair | null = params.alsoBlocked
      ? {
          id: `blk-${Date.now().toString(36)}`,
          tenantId: activeTenant.tenantId,
          userA: reporter.id,
          userB: params.subjectId,
          createdAt: nowUtcLabel(),
        }
      : null;

    setState((prev) => ({
      ...prev,
      reports: [newReport, ...prev.reports],
      blockedPairs: newBlock ? [newBlock, ...prev.blockedPairs] : prev.blockedPairs,
      sessions: prev.sessions.map((s) =>
        s.id === params.sessionId
          ? { ...s, status: 'ended', endedAt: nowUtcLabel(), hasReport: true }
          : s
      ),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: reporter.id,
        actorLabel: reporter.alias,
        actorRole: currentUser?.activeRole || 'talker',
        action: 'SAFETY_REPORT_SUBMITTED',
        target: `#${reportId}`,
        reason: `${params.category}${params.alsoBlocked ? ' + Pair Blocked' : ''}`,
        outcome: 'RECORDED',
      }),
      notifications: appendNotification(
        prev,
        reporter.alias,
        `Report #${reportId} received`,
        'Neutral receipt confirmation. SLA: within 2 hours during staffed coverage.'
      ),
    }));

    showToast(`Report #${reportId} submitted${params.alsoBlocked ? ' & peer blocked' : ''}.`, 'success');
    return { ok: true, reportId };
  };

  // Staff MFA & Admin Actions
  const verifyStaffMfa = (code: string) => {
    if (code.trim() !== '654321') {
      setState((prev) => ({
        ...prev,
        auditEvents: appendAudit(prev, {
          tenantId: prev.activeTenantId,
          actorId: currentUser?.id || 'staff-unknown',
          actorLabel: currentUser?.alias || 'Staff',
          actorRole: currentUser?.activeRole || 'moderator',
          action: 'STAFF_MFA_FAILED',
          target: 'Moderator Console',
          reason: 'Invalid MFA token entered',
          outcome: 'DENIED',
        }),
      }));
      return { ok: false, error: 'Invalid MFA code. Use demo authenticator code 654321.' };
    }
    setState((prev) => ({
      ...prev,
      staffMfaVerified: true,
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-mira',
        actorLabel: currentUser?.alias || 'Mira',
        actorRole: currentUser?.activeRole || 'moderator',
        action: 'STAFF_MFA_VERIFIED',
        target: 'Moderator Console',
        reason: 'Stronger factor verified for restricted operations',
        outcome: 'ALLOWED',
      }),
    }));
    showToast('Staff MFA verified.', 'success');
    return { ok: true };
  };

  const lockStaffConsole = () => {
    setState((prev) => ({ ...prev, staffMfaVerified: false }));
    showToast('Operations console locked. Re-authentication required.', 'info');
  };

  const assignCaseToSelf = (reportId: string) => {
    const actor = currentUser?.alias || 'Mira';
    setState((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.id === reportId
          ? { ...r, status: 'Assigned', assignedTo: `${actor} (${currentUser?.activeRole || 'Moderator'})` }
          : r
      ),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-mira',
        actorLabel: `${actor} (${currentUser?.activeRole || 'moderator'})`,
        actorRole: currentUser?.activeRole || 'moderator',
        action: 'ASSIGN_CASE',
        target: `#${reportId}`,
        reason: 'Assigned for SLA safety triage',
        outcome: 'ALLOWED',
      }),
    }));
    showToast(`Case #${reportId} assigned to ${actor}.`, 'success');
  };

  const logCaseContextView = (reportId: string, reason: string) => {
    const actor = `${currentUser?.alias || 'Mira'} (${currentUser?.activeRole || 'moderator'})`;
    setState((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.id === reportId
          ? { ...r, contextViewedBy: actor, contextViewReason: reason }
          : r
      ),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-mira',
        actorLabel: actor,
        actorRole: currentUser?.activeRole || 'moderator',
        action: 'VIEW_CASE_CONTEXT',
        target: `#${reportId}`,
        reason: reason || 'Case-bound minimum excerpt review',
        outcome: 'ALLOWED',
      }),
    }));
  };

  const recordCaseDisposition = (params: {
    reportId: string;
    disposition: string;
    action: 'Warn Peer' | 'Suspend Listener' | 'Dismiss / No Violation' | 'Escalate to Safety Lead';
  }) => {
    const actor = `${currentUser?.alias || 'Mira'} (${currentUser?.activeRole || 'moderator'})`;
    const targetReport = state.reports.find((r) => r.id === params.reportId);

    setState((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.id === params.reportId
          ? {
              ...r,
              status: params.action === 'Escalate to Safety Lead' ? 'Assigned' : 'Closed',
              disposition: params.disposition,
              dispositionAction: params.action,
              closedAt: params.action === 'Escalate to Safety Lead' ? undefined : nowUtcLabel(),
            }
          : r
      ),
      listenerApps:
        params.action === 'Suspend Listener' && targetReport
          ? prev.listenerApps.map((l) =>
              l.userId === targetReport.subjectId
                ? {
                    ...l,
                    status: 'suspended',
                    available: false,
                    decisionReason: params.disposition,
                    decidedBy: actor,
                    decidedAt: nowUtcLabel(),
                  }
                : l
            )
          : prev.listenerApps,
      users:
        params.action === 'Suspend Listener' && targetReport
          ? prev.users.map((u) =>
              u.id === targetReport.subjectId
                ? { ...u, status: 'suspended', suspensionReason: params.disposition }
                : u
            )
          : prev.users,
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-mira',
        actorLabel: actor,
        actorRole: currentUser?.activeRole || 'moderator',
        action:
          params.action === 'Escalate to Safety Lead' ? 'ESCALATE_CASE' : 'CLOSE_CASE',
        target: `#${params.reportId}`,
        reason: `${params.action}: ${params.disposition}`,
        outcome: 'RECORDED',
      }),
    }));
    showToast(`Case #${params.reportId} updated (${params.action}).`, 'success');
  };

  const reopenCase = (reportId: string, reason: string) => {
    const actor = `${currentUser?.alias || 'Mira'} (${currentUser?.activeRole || 'moderator'})`;
    setState((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.id === reportId ? { ...r, status: 'Assigned', closedAt: undefined } : r
      ),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-mira',
        actorLabel: actor,
        actorRole: currentUser?.activeRole || 'moderator',
        action: 'REOPEN_CASE',
        target: `#${reportId}`,
        reason,
        outcome: 'RECORDED',
      }),
    }));
    showToast(`Case #${reportId} reopened with history preserved.`, 'info');
  };

  const decideListenerApplication = (params: {
    appId: string;
    decision: 'approved' | 'rejected' | 'suspended';
    reason: string;
    expiry?: string;
  }) => {
    const actor = `${currentUser?.alias || 'Dev'} (${currentUser?.activeRole || 'admin'})`;
    const targetApp = state.listenerApps.find((l) => l.id === params.appId);
    if (!targetApp) return;

    // FR-ADM-04: admin cannot self-grant privilege
    if (currentUser && targetApp.userId === currentUser.id) {
      showToast('Self-approval or self-privilege grant is blocked by policy.', 'error');
      return;
    }

    setState((prev) => ({
      ...prev,
      listenerApps: prev.listenerApps.map((l) =>
        l.id === params.appId
          ? {
              ...l,
              status: params.decision,
              available: params.decision === 'approved' ? l.available : false,
              decisionReason: params.reason,
              decidedBy: actor,
              decidedAt: nowUtcLabel(),
            }
          : l
      ),
      users: prev.users.map((u) => {
        if (u.id !== targetApp.userId) return u;
        if (params.decision === 'approved') {
          return {
            ...u,
            status: 'active',
            roles: Array.from(new Set([...u.roles, 'listener' as UserRole])),
            activeRole: 'listener',
            suspensionReason: undefined,
            suspensionExpiry: undefined,
          };
        }
        if (params.decision === 'suspended') {
          return {
            ...u,
            status: 'suspended',
            suspensionReason: params.reason,
            suspensionExpiry: params.expiry,
          };
        }
        return u;
      }),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-dev',
        actorLabel: actor,
        actorRole: currentUser?.activeRole || 'admin',
        action: `LISTENER_${params.decision.toUpperCase()}`,
        target: targetApp.alias,
        reason: params.reason,
        outcome: 'RECORDED',
      }),
      notifications: appendNotification(
        prev,
        targetApp.alias,
        'SafeCircule listener status update',
        `Account decision recorded (${params.decision}). Neutral notice sent.`
      ),
    }));
    showToast(`${targetApp.alias} marked as ${params.decision}.`, 'success');
  };

  const restoreUserAccount = (userId: string, reason: string) => {
    const actor = `${currentUser?.alias || 'Dev'} (${currentUser?.activeRole || 'admin'})`;
    const target = state.users.find((u) => u.id === userId);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId
          ? { ...u, status: 'active', suspensionReason: undefined, suspensionExpiry: undefined }
          : u
      ),
      listenerApps: prev.listenerApps.map((l) =>
        l.userId === userId && l.status === 'suspended'
          ? { ...l, status: 'approved', decisionReason: reason, decidedBy: actor, decidedAt: nowUtcLabel() }
          : l
      ),
      auditEvents: appendAudit(prev, {
        tenantId: prev.activeTenantId,
        actorId: currentUser?.id || 'usr-dev',
        actorLabel: actor,
        actorRole: currentUser?.activeRole || 'admin',
        action: 'RESTORE_ACCOUNT',
        target: target.alias,
        reason,
        outcome: 'RECORDED',
      }),
    }));
    showToast(`Account ${target.alias} restored.`, 'success');
  };

  // Help Directory Editor
  const saveHelpEntry = (entry: Omit<HelpDirectoryEntry, 'id'> & { id?: string }) => {
    const actor = `${currentUser?.alias || 'Dev'} (${currentUser?.activeRole || 'admin'})`;
    if (entry.id) {
      setState((prev) => ({
        ...prev,
        helpEntries: prev.helpEntries.map((h) =>
          h.id === entry.id ? { ...entry, id: entry.id! } : h
        ),
        auditEvents: appendAudit(prev, {
          tenantId: 'platform-global',
          actorId: currentUser?.id || 'usr-dev',
          actorLabel: actor,
          actorRole: currentUser?.activeRole || 'admin',
          action: 'UPDATE_HELP_ENTRY',
          target: entry.name,
          reason: `Verified against ${entry.source}`,
          outcome: 'RECORDED',
        }),
      }));
      showToast(`Updated verified entry: ${entry.name}`, 'success');
    } else {
      const newEntry: HelpDirectoryEntry = {
        ...entry,
        id: `hlp-${Date.now().toString(36)}`,
      };
      setState((prev) => ({
        ...prev,
        helpEntries: [newEntry, ...prev.helpEntries],
        auditEvents: appendAudit(prev, {
          tenantId: 'platform-global',
          actorId: currentUser?.id || 'usr-dev',
          actorLabel: actor,
          actorRole: currentUser?.activeRole || 'admin',
          action: 'PUBLISH_HELP_ENTRY',
          target: entry.name,
          reason: `Source verified: ${entry.source}`,
          outcome: 'RECORDED',
        }),
      }));
      showToast(`Published new verified entry: ${entry.name}`, 'success');
    }
  };

  const toggleHelpEntryStale = (id: string) => {
    const actor = `${currentUser?.alias || 'Dev'} (${currentUser?.activeRole || 'admin'})`;
    const target = state.helpEntries.find((h) => h.id === id);
    if (!target) return;
    const nextStale = !target.stale;
    setState((prev) => ({
      ...prev,
      helpEntries: prev.helpEntries.map((h) =>
        h.id === id ? { ...h, stale: nextStale, active: !nextStale } : h
      ),
      auditEvents: appendAudit(prev, {
        tenantId: 'platform-global',
        actorId: currentUser?.id || 'usr-dev',
        actorLabel: actor,
        actorRole: currentUser?.activeRole || 'admin',
        action: nextStale ? 'HIDE_STALE_HELP_ENTRY' : 'RESTORE_HELP_ENTRY',
        target: target.name,
        reason: nextStale ? 'Marked stale; auto-hidden from public directory' : 'Re-verified active',
        outcome: 'RECORDED',
      }),
    }));
    showToast(
      nextStale
        ? `${target.name} marked stale & auto-hidden from public directory.`
        : `${target.name} verified & published to directory.`,
      'info'
    );
  };

  const submitSupportTicket = (category: string, message: string) => {
    const id = `SUP-${Math.floor(100 + Math.random() * 899)}`;
    const ticket: SupportTicket = {
      id,
      tenantId: activeTenant.tenantId,
      userId: currentUser?.id || 'visitor',
      category,
      message,
      createdAt: nowUtcLabel(),
      status: 'Received',
    };
    setState((prev) => ({
      ...prev,
      supportTickets: [ticket, ...prev.supportTickets],
      notifications: appendNotification(
        prev,
        currentUser?.alias || 'User',
        `Support request ${id} received`,
        'Neutral support acknowledgement sent (separate from emergency help).'
      ),
    }));
    showToast(`Support ticket ${id} submitted.`, 'success');
    return id;
  };

  const resetAllDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
    setRoute('landing');
    showToast('Pilot state reset to clean baseline.', 'info');
  };

  return (
    <SafeCirculeContext.Provider
      value={{
        route,
        navigate,
        toast,
        showToast,
        dismissToast,
        urgentHelpOpen,
        setUrgentHelpOpen,
        reportModalTarget,
        openReportModal: (t) => setReportModalTarget(t),
        closeReportModal: () => setReportModalTarget(null),
        supportModalOpen,
        setSupportModalOpen,
        tenants: state.tenants,
        activeTenantId: state.activeTenantId,
        activeTenant,
        switchTenant,
        updateTenantConfig,
        users: state.users,
        currentUserId: state.currentUserId,
        currentUser,
        switchDemoPersona,
        registerOrSignIn,
        requestOtp,
        requestAccountRecovery,
        recordConsentsAndActivate,
        selectPrimaryRole,
        signOut,
        updateProfile,
        requestDataExport,
        requestAccountDeletion,
        consents: state.consents,
        listenerApps: state.listenerApps,
        requests: state.requests,
        sessions: state.sessions,
        messages: state.messages,
        blockedPairs: state.blockedPairs,
        createSessionRequest,
        cancelSessionRequest,
        expireSessionRequest,
        simulateListenerMatch,
        submitListenerApplication,
        toggleListenerAvailability,
        declineOffer,
        acceptOffer,
        sendChatMessage,
        retryChatMessage,
        endSession,
        rateSession,
        skipSessionRating,
        reports: state.reports,
        submitSafetyReport,
        staffMfaVerified: state.staffMfaVerified,
        verifyStaffMfa,
        lockStaffConsole,
        assignCaseToSelf,
        logCaseContextView,
        recordCaseDisposition,
        reopenCase,
        decideListenerApplication,
        restoreUserAccount,
        helpEntries: state.helpEntries,
        saveHelpEntry,
        toggleHelpEntryStale,
        auditEvents: state.auditEvents,
        notifications: state.notifications,
        supportTickets: state.supportTickets,
        submitSupportTicket,
        resetAllDemoData,
      }}
    >
      {children}
    </SafeCirculeContext.Provider>
  );
}

export function useSafeCircule() {
  const ctx = useContext(SafeCirculeContext);
  if (!ctx) throw new Error('useSafeCircule must be used within SafeCirculeProvider');
  return ctx;
}
