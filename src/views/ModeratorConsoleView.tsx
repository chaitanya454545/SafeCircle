import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  Plus,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';
import { HelpCategory, HelpDirectoryEntry, SafetyReport } from '../types/safecircule';

type AdminTab = 'cases' | 'listeners' | 'help' | 'audit' | 'ops';

export function ModeratorConsoleView() {
  const {
    currentUser,
    switchDemoPersona,
    navigate,
    staffMfaVerified,
    verifyStaffMfa,
    lockStaffConsole,
    reports,
    sessions,
    listenerApps,
    users,
    helpEntries,
    auditEvents,
    notifications,
    tenants,
    activeTenant,
    switchTenant,
    updateTenantConfig,
    assignCaseToSelf,
    logCaseContextView,
    recordCaseDisposition,
    reopenCase,
    decideListenerApplication,
    restoreUserAccount,
    saveHelpEntry,
    toggleHelpEntryStale,
    showToast,
  } = useSafeCircule();

  const [mfaCode, setMfaCode] = useState('654321');
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [tab, setTab] = useState<AdminTab>('cases');

  // Case filtering & modal
  const [caseStatusFilter, setCaseStatusFilter] = useState<'ALL' | 'Open' | 'Assigned' | 'Closed'>('ALL');
  const [activeCase, setActiveCase] = useState<SafetyReport | null>(null);
  const [contextReason, setContextReason] = useState('SLA safety review of reported excerpt');
  const [contextUnlocked, setContextUnlocked] = useState(false);
  const [dispositionAction, setDispositionAction] = useState<
    'Warn Peer' | 'Suspend Listener' | 'Dismiss / No Violation' | 'Escalate to Safety Lead'
  >('Suspend Listener');
  const [dispositionText, setDispositionText] = useState(
    'Confirmed boundary violation; suspended listener pending retraining.'
  );

  // Listener decision reason
  const [decisionReason, setDecisionReason] = useState(
    'Completed conduct rules and boundary verification.'
  );
  const [suspendExpiry, setSuspendExpiry] = useState('2026-12-17');

  // Help Directory Editor state
  const [editingEntry, setEditingEntry] = useState<Partial<HelpDirectoryEntry> | null>(null);

  // Audit filter
  const [auditQuery, setAuditQuery] = useState('');

  const isStaff =
    currentUser &&
    (currentUser.roles.includes('moderator') || currentUser.roles.includes('admin'));
  const isAdmin = Boolean(currentUser && currentUser.roles.includes('admin'));

  // Aggregate Metrics (FR-ADM-05)
  const ratedSessions = sessions.filter((s) => s.status === 'ended' && s.rating !== undefined);
  const usefulSessions = ratedSessions.filter((s) => (s.rating || 0) >= 4 && !s.hasReport);
  const susRate =
    ratedSessions.length >= 2
      ? `${Math.round((usefulSessions.length / ratedSessions.length) * 100)}%`
      : 'Suppressed (<2)';
  const openCasesCount = reports.filter((r) => r.status !== 'Closed').length;

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => (caseStatusFilter === 'ALL' ? true : r.status === caseStatusFilter))
      .sort((a, b) => {
        const pOrder = { High: 0, Medium: 1, Low: 2 };
        return pOrder[a.priority] - pOrder[b.priority];
      });
  }, [reports, caseStatusFilter]);

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return auditEvents;
    return auditEvents.filter(
      (a) =>
        a.action.toLowerCase().includes(q) ||
        a.target.toLowerCase().includes(q) ||
        a.actorLabel.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
    );
  }, [auditEvents, auditQuery]);

  // Restricted Gate 1: Non-staff denied (FR-ADM-01: Restricted admin content must not render before authorization)
  if (!isStaff) {
    return (
      <main className="flex-1 max-w-[680px] w-full mx-auto px-6 py-12">
        <section className="bg-white border border-[#D8CED6] rounded-lg p-8 flex flex-col gap-4">
          <div className="flex items-center gap-2.5 text-[#BA1A1A]">
            <Lock className="w-5 h-5" />
            <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
              Staff Authorization Required
            </h1>
          </div>
          <p className="text-sm text-[#4D444D]">
            This operations surface is restricted to authorized Trust & Safety moderators and platform administrators (FR-ADM-01). Non-admin accounts are denied server-side.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => switchDemoPersona('usr-mira')}
              className="px-4 py-2.5 min-h-[42px] rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
            >
              Switch to Mira (Moderator)
            </button>
            <button
              type="button"
              onClick={() => switchDemoPersona('usr-dev')}
              className="px-4 py-2.5 min-h-[42px] rounded-md bg-[#156B56] text-white text-xs font-semibold cursor-pointer"
            >
              Switch to Dev (Platform Admin)
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="px-4 py-2.5 min-h-[42px] rounded-md border border-[#D8CED6] text-xs font-semibold cursor-pointer"
            >
              Return Home
            </button>
          </div>
        </section>
      </main>
    );
  }

  // Restricted Gate 2: Stronger factor MFA required before rendering cases/audit (NFR-SEC-02)
  if (!staffMfaVerified) {
    return (
      <main className="flex-1 max-w-[540px] w-full mx-auto px-6 py-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMfaError(null);
            const res = verifyStaffMfa(mfaCode);
            if (!res.ok) setMfaError(res.error || 'MFA failed.');
          }}
          className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-5"
        >
          <div className="flex items-center gap-2.5 text-[#481D53]">
            <ShieldCheck className="w-5 h-5" />
            <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
              Staff MFA Verification
            </h1>
          </div>
          <p className="text-sm text-[#4D444D]">
            Signed in as <strong>{currentUser.alias}</strong> ({currentUser.activeRole}). Enter your 6-digit authenticator token to unlock restricted case operations (NFR-SEC-02).
          </p>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#1B1B1D]">Authenticator Code</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              className="w-48 px-3.5 py-2.5 min-h-[44px] rounded-md border border-[#7F747E] font-mono text-sm tracking-widest tabular-nums"
            />
            <span className="text-xs text-[#156B56]">
              Demo staff token pre-filled (<span className="font-mono">654321</span>).
            </span>
          </label>

          {mfaError && (
            <p className="text-xs p-3 rounded-md bg-[#FFDAD6] text-[#93000A]">{mfaError}</p>
          )}

          <button
            type="submit"
            className="self-start px-5 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold cursor-pointer"
          >
            Verify MFA & Open Console
          </button>
        </form>
      </main>
    );
  }

  const handleOpenCase = (report: SafetyReport) => {
    setActiveCase(report);
    setContextUnlocked(Boolean(report.contextViewedBy));
    setContextReason(report.contextViewReason || 'SLA safety review of reported excerpt');
    setDispositionText(
      report.disposition || 'Confirmed boundary violation; suspended listener pending retraining.'
    );
  };

  const handleUnlockExcerpt = () => {
    if (!activeCase || !contextReason.trim()) return;
    logCaseContextView(activeCase.id, contextReason.trim());
    setContextUnlocked(true);
  };

  const handleSaveDisposition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !dispositionText.trim()) return;
    recordCaseDisposition({
      reportId: activeCase.id,
      disposition: dispositionText.trim(),
      action: dispositionAction,
    });
    setActiveCase(null);
  };

  const handleExportCase = (r: SafetyReport) => {
    const payload = {
      exportedBy: currentUser.alias,
      purpose: 'Controlled case summary export (FR-ADM-08)',
      caseId: r.id,
      category: r.category,
      priority: r.priority,
      status: r.status,
      dispositionAction: r.dispositionAction || null,
      createdAt: r.createdAt,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safecircule-case-${r.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Controlled export generated for #${r.id} (minimum fields).`, 'info');
  };

  const handleSaveHelpForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry?.name || !editingEntry?.number || !editingEntry?.source) return;
    saveHelpEntry({
      id: editingEntry.id,
      name: editingEntry.name,
      category: (editingEntry.category as HelpCategory) || '24x7',
      geography: editingEntry.geography || 'All India',
      languages: editingEntry.languages || 'English, Hindi',
      purpose: editingEntry.purpose || 'Verified support helpline.',
      number: editingEntry.number.replace(/[^0-9+]/g, ''),
      displayNumber: editingEntry.displayNumber || editingEntry.number,
      source: editingEntry.source,
      verifiedBy: `${currentUser.alias} (${currentUser.activeRole})`,
      verifiedAt: editingEntry.verifiedAt || '03 Dec 2026',
      stale: Boolean(editingEntry.stale),
      active: !editingEntry.stale,
    });
    setEditingEntry(null);
  };

  return (
    <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8 flex flex-col gap-6">
      {/* Staff Identity & Least-Privilege Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8CED6] pb-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
            Moderator & Admin Console
          </h1>
          <p className="text-xs text-[#4D444D] mt-0.5">
            MFA Verified · {currentUser.alias} ({currentUser.activeRole}) · Zero routine chat access (FR-ADM-05)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => switchDemoPersona(isAdmin ? 'usr-mira' : 'usr-dev')}
            className="px-3.5 py-2 rounded-md border border-[#D8CED6] bg-white text-xs font-semibold text-[#1B1B1D] hover:bg-[#F6F3F5] cursor-pointer"
          >
            {isAdmin ? 'Switch to Moderator (Mira)' : 'Switch to Admin (Dev)'}
          </button>
          <button
            type="button"
            onClick={lockStaffConsole}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#F6F3F5] border border-[#D8CED6] text-xs font-semibold text-[#BA1A1A] cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Lock MFA Session</span>
          </button>
        </div>
      </div>

      {/* Aggregate Health Metrics */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#D8CED6] rounded-lg p-5">
          <p className="text-xs font-bold text-[#4D444D]">Safe Useful Sessions (Pilot)</p>
          <p className="font-display text-3xl font-semibold text-[#481D53] tabular-nums mt-1">
            {susRate}
          </p>
          <p className="text-xs text-[#4D444D] mt-1 tabular-nums">
            {usefulSessions.length}/{ratedSessions.length} rated ≥4/5 without unresolved reports
          </p>
        </div>

        <div className="bg-white border border-[#D8CED6] rounded-lg p-5">
          <p className="text-xs font-bold text-[#4D444D]">Offer Fulfillment (≤10m)</p>
          <p className="font-display text-3xl font-semibold text-[#156B56] tabular-nums mt-1">
            84.2%
          </p>
          <p className="text-xs text-[#4D444D] mt-1">
            During staffed coverage ({activeTenant.staffedHoursLabel})
          </p>
        </div>

        <div className="bg-white border border-[#D8CED6] rounded-lg p-5">
          <p className="text-xs font-bold text-[#4D444D]">Open Safety Cases</p>
          <p className="font-display text-3xl font-semibold text-[#1B1B1D] tabular-nums mt-1">
            {openCasesCount}
          </p>
          <p className="text-xs text-[#4D444D] mt-1">
            100% triaged within 2h SLA · Audited access only
          </p>
        </div>
      </section>

      {/* Console Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg self-start">
        {[
          { id: 'cases' as const, label: `Safety Case Queue (${reports.length})` },
          { id: 'listeners' as const, label: `Listeners & Users (${listenerApps.length})` },
          { id: 'help' as const, label: 'Help-Directory Editor' },
          { id: 'audit' as const, label: `Immutable Audit Log (${auditEvents.length})` },
          { id: 'ops' as const, label: 'Tenant & Ops Policy' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-white text-[#481D53] shadow-sm' : 'text-[#4D444D]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Safety Case Queue */}
      {tab === 'cases' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#D8CED6] flex flex-wrap items-center justify-between gap-3 bg-[#F6F3F5]">
            <p className="text-xs font-bold text-[#1B1B1D]">
              Restricted Case Queue (ordered by policy priority)
            </p>
            <div className="flex items-center gap-1.5">
              {(['ALL', 'Open', 'Assigned', 'Closed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setCaseStatusFilter(st)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    caseStatusFilter === st
                      ? 'bg-[#481D53] text-white'
                      : 'bg-white border border-[#D8CED6] text-[#4D444D]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FBF8FA] border-b border-[#D8CED6] text-xs font-bold text-[#4D444D]">
                  <th className="px-5 py-3">Case ID</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Priority</th>
                  <th className="px-5 py-3">Status & Owner</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8CED6] text-sm">
                {filteredReports.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FBF8FA]">
                    <td className="px-5 py-3.5 font-mono text-xs text-[#481D53] tabular-nums">
                      #{r.id}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-[#1B1B1D]">{r.category}</td>
                    <td className="px-5 py-3.5 text-xs font-bold">
                      <span
                        className={
                          r.priority === 'High' ? 'text-[#BA1A1A]' : 'text-[#8F4B14]'
                        }
                      >
                        {r.priority}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#4D444D]">
                      <span className="font-semibold text-[#1B1B1D]">{r.status}</span>
                      {r.assignedTo && <span> · {r.assignedTo}</span>}
                      {r.dispositionAction && <span> · {r.dispositionAction}</span>}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {r.status === 'Open' && (
                          <button
                            type="button"
                            onClick={() => assignCaseToSelf(r.id)}
                            className="px-3 py-1.5 rounded-md border border-[#D8CED6] bg-white text-xs font-semibold text-[#481D53] hover:bg-[#EDDEEA] cursor-pointer"
                          >
                            Assign to Me
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenCase(r)}
                          className="px-3 py-1.5 rounded-md bg-[#481D53] text-white text-xs font-semibold hover:bg-[#61346B] cursor-pointer"
                        >
                          {r.status === 'Closed' ? 'View Disposition' : 'Review Context'}
                        </button>
                        {r.status === 'Closed' && (
                          <button
                            type="button"
                            onClick={() => reopenCase(r.id, 'Additional review requested')}
                            className="px-3 py-1.5 rounded-md border border-[#D8CED6] text-xs font-semibold text-[#4D444D] cursor-pointer"
                          >
                            Reopen
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleExportCase(r)}
                          title="Controlled case export (FR-ADM-08)"
                          className="p-1.5 rounded-md border border-[#D8CED6] text-[#4D444D] hover:text-[#481D53] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Listener Applications & User Controls (Admin Scope) */}
      {tab === 'listeners' && (
        <section className="flex flex-col gap-5">
          {!isAdmin && (
            <div className="p-4 rounded-md bg-[#FEF3C7] text-[#8F4B14] text-xs font-medium">
              Least-privilege notice: Moderators handle safety cases only. Switch to Platform Admin (Dev) to approve, reject, suspend, or restore listener accounts (Section 14).
            </div>
          )}

          <div className="bg-white border border-[#D8CED6] rounded-lg p-5 flex flex-col gap-3">
            <h2 className="text-sm font-bold text-[#1B1B1D]">
              Reason & optional suspension expiry for next staff action
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                placeholder="Required audit reason..."
                className="md:col-span-2 px-3 py-2 rounded-md border border-[#7F747E] text-sm"
              />
              <input
                type="date"
                value={suspendExpiry}
                onChange={(e) => setSuspendExpiry(e.target.value)}
                aria-label="Optional suspension expiry date"
                className="px-3 py-2 rounded-md border border-[#7F747E] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {listenerApps.map((app) => (
              <article
                key={app.id}
                className="bg-white border border-[#D8CED6] rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#1B1B1D]">
                      Applicant: {app.alias}
                    </h3>
                    <span
                      className={`text-xs font-bold capitalize ${
                        app.status === 'approved'
                          ? 'text-[#156B56]'
                          : app.status === 'suspended' || app.status === 'rejected'
                          ? 'text-[#BA1A1A]'
                          : 'text-[#8F4B14]'
                      }`}
                    >
                      {app.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-[#4D444D] mt-1">
                    Modules: {app.completedModules.length}/3 · Consent {app.ackVersion} ({app.acknowledgedAt || 'pending'})
                  </p>
                  {app.decisionReason && (
                    <p className="text-xs text-[#1B1B1D] mt-2 bg-[#F6F3F5] p-2.5 rounded">
                      Last decision ({app.decidedBy}): {app.decisionReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#D8CED6]">
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() =>
                      decideListenerApplication({
                        appId: app.id,
                        decision: 'approved',
                        reason: decisionReason,
                      })
                    }
                    className="px-3.5 py-1.5 rounded-md bg-[#156B56] text-white disabled:bg-[#E4E2E4] disabled:text-[#7F747E] text-xs font-semibold cursor-pointer"
                  >
                    Approve Listener
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() =>
                      decideListenerApplication({
                        appId: app.id,
                        decision: 'rejected',
                        reason: decisionReason,
                      })
                    }
                    className="px-3.5 py-1.5 rounded-md border border-[#D8CED6] text-[#1B1B1D] disabled:text-[#7F747E] text-xs font-semibold cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() =>
                      decideListenerApplication({
                        appId: app.id,
                        decision: 'suspended',
                        reason: decisionReason,
                        expiry: suspendExpiry,
                      })
                    }
                    className="px-3.5 py-1.5 rounded-md bg-[#FFDAD6] text-[#93000A] disabled:bg-[#E4E2E4] disabled:text-[#7F747E] text-xs font-semibold cursor-pointer"
                  >
                    Suspend
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* User Accounts Restoration */}
          <div className="bg-white border border-[#D8CED6] rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#F6F3F5] border-b border-[#D8CED6]">
              <h3 className="text-xs font-bold text-[#1B1B1D]">
                Account Status Controls (FR-ADM-04)
              </h3>
            </div>
            <div className="divide-y divide-[#D8CED6]">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <span className="font-bold text-[#1B1B1D]">{u.alias}</span>
                    <span className="text-xs text-[#4D444D]">
                      {' '}
                      · {u.roles.join(', ')} · Status: {u.status}
                    </span>
                  </div>
                  {u.status === 'suspended' && (
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => restoreUserAccount(u.id, decisionReason)}
                      className="px-3 py-1.5 rounded-md bg-[#D8F3E9] text-[#00382B] text-xs font-semibold cursor-pointer"
                    >
                      Restore Account
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: Help-Directory Editor (FR-ADM-06) */}
      {tab === 'help' && (
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#1B1B1D]">
                Verified Help-Directory Content Management
              </h2>
              <p className="text-xs text-[#4D444D]">
                Stale entries are automatically hidden from the public Help Directory (FR-ADM-06).
              </p>
            </div>
            <button
              type="button"
              disabled={!isAdmin}
              onClick={() =>
                setEditingEntry({
                  name: '',
                  category: '24x7',
                  geography: 'All India',
                  languages: 'English, Hindi',
                  purpose: '',
                  number: '',
                  displayNumber: '',
                  source: '',
                  verifiedAt: '03 Dec 2026',
                  stale: false,
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#481D53] text-white disabled:bg-[#E4E2E4] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Verified Entry</span>
            </button>
          </div>

          {editingEntry && (
            <form
              onSubmit={handleSaveHelpForm}
              className="bg-white border border-[#481D53] rounded-lg p-6 grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold">Service Name</span>
                <input
                  required
                  value={editingEntry.name || ''}
                  onChange={(e) => setEditingEntry({ ...editingEntry, name: e.target.value })}
                  className="px-3 py-2 rounded border border-[#7F747E] text-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold">Helpline Number</span>
                <input
                  required
                  value={editingEntry.displayNumber || editingEntry.number || ''}
                  onChange={(e) =>
                    setEditingEntry({
                      ...editingEntry,
                      number: e.target.value,
                      displayNumber: e.target.value,
                    })
                  }
                  className="px-3 py-2 rounded border border-[#7F747E] text-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold">Official Source</span>
                <input
                  required
                  value={editingEntry.source || ''}
                  onChange={(e) => setEditingEntry({ ...editingEntry, source: e.target.value })}
                  className="px-3 py-2 rounded border border-[#7F747E] text-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold">Category</span>
                <select
                  value={editingEntry.category || '24x7'}
                  onChange={(e) =>
                    setEditingEntry({
                      ...editingEntry,
                      category: e.target.value as HelpCategory,
                    })
                  }
                  className="px-3 py-2 rounded border border-[#7F747E] text-sm"
                >
                  <option value="24x7">24x7 Helpline</option>
                  <option value="youth">Youth & Adults</option>
                  <option value="emergency">Emergency</option>
                </select>
              </label>
              <label className="md:col-span-2 flex flex-col gap-1">
                <span className="text-xs font-bold">Purpose</span>
                <input
                  required
                  value={editingEntry.purpose || ''}
                  onChange={(e) => setEditingEntry({ ...editingEntry, purpose: e.target.value })}
                  className="px-3 py-2 rounded border border-[#7F747E] text-sm"
                />
              </label>
              <div className="md:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="px-4 py-2 rounded border border-[#D8CED6] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
                >
                  Save & Audit Entry
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#D8CED6] rounded-lg divide-y divide-[#D8CED6]">
            {helpEntries.map((h) => (
              <div
                key={h.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm"
              >
                <div>
                  <p className="font-bold text-[#1B1B1D]">
                    {h.name} <span className="font-mono text-xs text-[#481D53]">({h.displayNumber})</span>
                  </p>
                  <p className="text-xs text-[#4D444D]">
                    Source: {h.source} · Verified {h.verifiedAt} ·{' '}
                    <span className={h.stale ? 'text-[#BA1A1A] font-bold' : 'text-[#156B56] font-bold'}>
                      {h.stale ? 'Stale (Hidden from public)' : 'Published'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => setEditingEntry(h)}
                    className="px-3 py-1.5 rounded border border-[#D8CED6] text-xs font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => toggleHelpEntryStale(h.id)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                      h.stale
                        ? 'bg-[#D8F3E9] text-[#00382B]'
                        : 'bg-[#FFDAD6] text-[#93000A]'
                    }`}
                  >
                    {h.stale ? 'Verify & Publish' : 'Mark Stale (Hide)'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: Immutable Audit Log (FR-OPS-02) */}
      {tab === 'audit' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#1B1B1D]">
                Privileged Action Audit Trail (Read-only)
              </h2>
              <p className="text-xs text-[#4D444D]">
                Append-only immutable log; chat message bodies and secrets are excluded (FR-OPS-02, NFR-OBS-01).
              </p>
            </div>
            <input
              type="search"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Filter actor, action, or target..."
              className="px-3 py-1.5 rounded-md border border-[#7F747E] text-xs w-60"
            />
          </div>

          <div className="flex flex-col gap-2 font-mono text-xs">
            {filteredAudit.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded bg-[#F6F3F5] border border-[#D8CED6]/70 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-[#1B1B1D]">
                  <span className="tabular-nums text-[#4D444D]">{ev.timestamp}</span> ·{' '}
                  <strong>{ev.actorLabel}</strong> ·{' '}
                  <span className="text-[#481D53] font-semibold">{ev.action}</span> {ev.target} ·{' '}
                  {ev.reason}
                </span>
                <span className="text-[#4D444D] tabular-nums">
                  {ev.outcome} · {ev.correlationId}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: Tenant & Operations Policy (Architecture Diagram) */}
      {tab === 'ops' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-4">
            <h2 className="text-base font-bold text-[#1B1B1D]">
              Multi-Tenant Isolation & Pilot Controls
            </h2>
            <p className="text-xs text-[#4D444D] leading-relaxed">
              Architecture model: Shared MongoDB cluster + shared schema scoped by server-resolved <span className="font-mono">tenant_id</span>. Cross-tenant matching and discovery are denied by default.
            </p>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold">Active Tenant Scope</span>
              <select
                value={activeTenant.tenantId}
                onChange={(e) => switchTenant(e.target.value)}
                className="px-3 py-2 rounded-md border border-[#7F747E] text-sm"
              >
                {tenants.map((t) => (
                  <option key={t.tenantId} value={t.tenantId}>
                    {t.name} ({t.tenantId})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-2 pt-2 border-t border-[#D8CED6] text-xs">
              <label className="flex items-center justify-between">
                <span>Within staffed hours ({activeTenant.staffedHoursLabel})</span>
                <input
                  type="checkbox"
                  checked={activeTenant.isWithinStaffedHours}
                  onChange={(e) =>
                    updateTenantConfig({ isWithinStaffedHours: e.target.checked })
                  }
                />
              </label>
              <label className="flex items-center justify-between">
                <span>Listener queue has available capacity</span>
                <input
                  type="checkbox"
                  checked={activeTenant.hasListenerCapacity}
                  onChange={(e) =>
                    updateTenantConfig({ hasListenerCapacity: e.target.checked })
                  }
                />
              </label>
            </div>
          </div>

          <div className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-3">
            <h2 className="text-base font-bold text-[#1B1B1D]">
              Neutral Notification Outbox (FR-NOT-02)
            </h2>
            <p className="text-xs text-[#4D444D]">
              Email/SMS outbox carries neutral notices only—never message bodies or sensitive report categories.
            </p>
            <div className="flex flex-col gap-2 max-h-[240px] overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded bg-[#F6F3F5] border border-[#D8CED6] text-xs"
                >
                  <p className="font-bold text-[#1B1B1D]">
                    {n.subject} · {n.recipientAlias}
                  </p>
                  <p className="text-[#4D444D] mt-0.5">{n.summary}</p>
                  <p className="font-mono text-[11px] text-[#4D444D] mt-1 tabular-nums">
                    {n.channel} · {n.status} · {n.timestamp}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Case-Bound Context Review Modal (FR-ADM-07) */}
      {activeCase && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1B1D]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveDisposition}
            className="bg-white border border-[#D8CED6] rounded-xl max-w-lg w-full p-6 flex flex-col gap-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1B1B1D]">
                  Case-Bound Context: #{activeCase.id}
                </h2>
                <p className="text-xs text-[#4D444D] mt-0.5">
                  Subject: {activeCase.subjectAlias} · Reporter: {activeCase.reporterAlias} · SLA: {activeCase.slaWindow}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveCase(null)}
                aria-label="Close case drawer"
                className="w-9 h-9 rounded-md bg-[#F6F3F5] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!contextUnlocked ? (
              <div className="p-4 rounded-md bg-[#F6F3F5] border border-[#D8CED6] flex flex-col gap-3">
                <p className="text-xs font-bold text-[#1B1B1D]">
                  Reason required before viewing reported excerpt (FR-ADM-07)
                </p>
                <input
                  type="text"
                  value={contextReason}
                  onChange={(e) => setContextReason(e.target.value)}
                  className="px-3 py-2 rounded border border-[#7F747E] bg-white text-sm"
                />
                <button
                  type="button"
                  onClick={handleUnlockExcerpt}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Log Reason & View Minimum Excerpt</span>
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-md bg-[#F6F3F5] border border-[#D8CED6] flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#156B56]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Minimum Reported Excerpt (Access Logged to Audit Trail)</span>
                </div>
                <p className="text-sm text-[#1B1B1D] italic">{activeCase.reportedExcerpt}</p>
                <p className="text-xs text-[#4D444D]">Reporter note: {activeCase.details}</p>
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[#1B1B1D]">Moderation Action</span>
              <select
                value={dispositionAction}
                onChange={(e) =>
                  setDispositionAction(e.target.value as typeof dispositionAction)
                }
                className="px-3 py-2 rounded-md border border-[#7F747E] text-sm"
              >
                <option value="Warn Peer">Warn Peer</option>
                <option value="Suspend Listener">Suspend Listener</option>
                <option value="Dismiss / No Violation">Dismiss / No Violation</option>
                <option value="Escalate to Safety Lead">Escalate to Safety Lead</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-[#1B1B1D]">
                Required disposition & reason
              </span>
              <input
                type="text"
                required
                value={dispositionText}
                onChange={(e) => setDispositionText(e.target.value)}
                className="px-3 py-2 rounded-md border border-[#7F747E] text-sm"
              />
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D8CED6]">
              <button
                type="button"
                onClick={() => setActiveCase(null)}
                className="px-4 py-2 rounded-md border border-[#D8CED6] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
              >
                Record Disposition
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
