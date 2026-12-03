import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Hourglass,
  RefreshCw,
  Send,
  ShieldAlert,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';

type TalkerStage = 'request' | 'queue' | 'chat' | 'ended' | 'history';

export function TalkerSpaceView() {
  const {
    currentUser,
    navigate,
    activeTenant,
    updateTenantConfig,
    requests,
    sessions,
    messages,
    createSessionRequest,
    cancelSessionRequest,
    expireSessionRequest,
    simulateListenerMatch,
    sendChatMessage,
    retryChatMessage,
    endSession,
    rateSession,
    skipSessionRating,
    openReportModal,
    setUrgentHelpOpen,
  } = useSafeCircule();

  const myActiveRequest = requests.find(
    (r) => currentUser && r.talkerId === currentUser.id && r.status === 'waiting'
  );
  const myActiveSession = sessions.find(
    (s) => currentUser && s.talkerId === currentUser.id && s.status === 'active'
  );
  const myRecentEndedSession = sessions.find(
    (s) => currentUser && s.talkerId === currentUser.id && s.status === 'ended'
  );
  const myHistory = sessions.filter(
    (s) => currentUser && s.talkerId === currentUser.id
  );

  const [manualStage, setManualStage] = useState<TalkerStage | null>(null);
  const [optionalNote, setOptionalNote] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState(
    currentUser?.preferredLanguage || 'English'
  );
  const [requestError, setRequestError] = useState<string | null>(null);
  const [waitElapsed, setWaitElapsed] = useState(14);
  const [expiredNotice, setExpiredNotice] = useState(false);

  const [draft, setDraft] = useState('');
  const [weakNetworkMode, setWeakNetworkMode] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastEndedSessionId, setLastEndedSessionId] = useState<string | null>(null);

  // Derive natural stage unless user manually switches tabs to inspect history/stage
  const stage: TalkerStage =
    manualStage ||
    (myActiveSession
      ? 'chat'
      : myActiveRequest
      ? 'queue'
      : lastEndedSessionId
      ? 'ended'
      : 'request');

  useEffect(() => {
    if (stage !== 'queue') return;
    const timer = setInterval(() => {
      setWaitElapsed((t) => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [stage]);

  const formatWait = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (!currentUser || !currentUser.age18Verified) {
    return (
      <main className="flex-1 max-w-[760px] w-full mx-auto px-6 py-12">
        <div className="bg-white border border-[#D8CED6] rounded-lg p-8 flex flex-col gap-4">
          <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
            18+ Verification Required for Talker Space
          </h1>
          <p className="text-sm text-[#4D444D]">
            Before requesting a peer listener, please verify your email and confirm 18+ eligibility and our peer-listening boundaries.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="px-5 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white text-sm font-semibold cursor-pointer"
            >
              Verify & Consent
            </button>
            <button
              type="button"
              onClick={() => navigate('help')}
              className="px-5 py-2.5 min-h-[44px] rounded-md border border-[#D8CED6] text-sm font-semibold cursor-pointer"
            >
              Open Help Directory
            </button>
          </div>
        </div>
      </main>
    );
  }

  const activeSessionForView =
    myActiveSession ||
    sessions.find((s) => s.id === lastEndedSessionId) ||
    myRecentEndedSession ||
    null;

  const sessionMessages = activeSessionForView
    ? messages.filter((m) => m.sessionId === activeSessionForView.id)
    : [];

  const failedMessages = sessionMessages.filter((m) => m.status === 'failed');

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError(null);
    setExpiredNotice(false);
    const res = createSessionRequest(optionalNote, preferredLanguage);
    if (!res.ok) {
      setRequestError(res.error || 'Could not create request.');
      return;
    }
    setWaitElapsed(0);
    setManualStage('queue');
  };

  const handleCancelRequest = () => {
    if (myActiveRequest) {
      cancelSessionRequest(myActiveRequest.id);
    }
    setManualStage('request');
  };

  const handleExpireRequest = () => {
    if (myActiveRequest) {
      expireSessionRequest(myActiveRequest.id);
    }
    setExpiredNotice(true);
    setManualStage('request');
  };

  const handleMatchNow = () => {
    if (!myActiveRequest) return;
    const res = simulateListenerMatch(myActiveRequest.id);
    if (!res.ok) {
      setRequestError(res.error || 'No eligible listener available right now.');
      return;
    }
    setManualStage('chat');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    setChatError(null);
    if (!activeSessionForView) return;
    const res = sendChatMessage(activeSessionForView.id, draft, weakNetworkMode);
    if (!res.ok) {
      setChatError(res.error || 'Failed to send.');
      if (weakNetworkMode) setDraft('');
      return;
    }
    setDraft('');
  };

  const handleEndSession = () => {
    if (!activeSessionForView) return;
    endSession(activeSessionForView.id, 'talker');
    setLastEndedSessionId(activeSessionForView.id);
    setManualStage('ended');
  };

  const ratingTargetSession =
    sessions.find((s) => s.id === lastEndedSessionId) || myRecentEndedSession;

  return (
    <main className="flex-1 max-w-[1080px] w-full mx-auto px-6 py-8 flex flex-col gap-6">
      {/* Stage Switcher + Edge-Case Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'request' as const, label: '1. Request' },
            { id: 'queue' as const, label: '2. Waiting Queue' },
            { id: 'chat' as const, label: '3. Live 1-to-1 Chat' },
            { id: 'ended' as const, label: '4. Post-Session' },
            { id: 'history' as const, label: `5. History (${myHistory.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setManualStage(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                stage === tab.id
                  ? 'bg-[#481D53] text-white'
                  : 'bg-white text-[#4D444D] border border-[#D8CED6] hover:text-[#1B1B1D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Pilot Availability Condition Simulator */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#4D444D] font-medium">Pilot condition:</span>
          <button
            type="button"
            onClick={() =>
              updateTenantConfig({ isWithinStaffedHours: true, hasListenerCapacity: true })
            }
            className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
              activeTenant.isWithinStaffedHours && activeTenant.hasListenerCapacity
                ? 'bg-[#D8F3E9] border-[#156B56] text-[#00382B]'
                : 'bg-white border-[#D8CED6] text-[#4D444D]'
            }`}
          >
            Staffed & Ready
          </button>
          <button
            type="button"
            onClick={() => updateTenantConfig({ isWithinStaffedHours: false })}
            className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
              !activeTenant.isWithinStaffedHours
                ? 'bg-[#FFDAD6] border-[#BA1A1A] text-[#93000A]'
                : 'bg-white border-[#D8CED6] text-[#4D444D]'
            }`}
          >
            Outside Hours
          </button>
          <button
            type="button"
            onClick={() =>
              updateTenantConfig({ isWithinStaffedHours: true, hasListenerCapacity: false })
            }
            className={`px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
              activeTenant.isWithinStaffedHours && !activeTenant.hasListenerCapacity
                ? 'bg-[#FEF3C7] border-[#8F4B14] text-[#8F4B14]'
                : 'bg-white border-[#D8CED6] text-[#4D444D]'
            }`}
          >
            No Capacity
          </button>
        </div>
      </div>

      {/* STAGE 1: Request & Staffed Hours Disclosure */}
      {stage === 'request' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="font-medium text-[#4D444D]">
              <span
                className={
                  activeTenant.isWithinStaffedHours
                    ? 'text-[#156B56] font-bold'
                    : 'text-[#BA1A1A] font-bold'
                }
              >
                {activeTenant.isWithinStaffedHours
                  ? 'Staffed Hours Active'
                  : 'Outside Staffed Hours'}
              </span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{activeTenant.staffedHoursLabel}</span>
            </p>
            <span className="text-[#4D444D] tabular-nums">
              {activeTenant.hasListenerCapacity
                ? 'Estimated wait: ~4 mins (not guaranteed)'
                : 'Current capacity: Full'}
            </span>
          </div>

          <div>
            <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
              Request a peer listener
            </h1>
            <p className="text-sm text-[#4D444D] mt-1">
              Share a brief optional note about what is on your mind. Only one active request is permitted at a time (FR-CORE-01).
            </p>
          </div>

          {expiredNotice && (
            <div className="p-4 rounded-md bg-[#FEF3C7] border border-[#8F4B14]/40 text-sm text-[#1B1B1D] flex flex-wrap items-center justify-between gap-3">
              <span>
                Your previous request timed out without an available peer. Matches are not guaranteed—you can retry below or open verified help resources.
              </span>
              <button
                type="button"
                onClick={() => navigate('help')}
                className="text-xs font-bold text-[#481D53] underline cursor-pointer"
              >
                Open Help Directory
              </button>
            </div>
          )}

          {requestError && (
            <div className="p-4 rounded-md bg-[#FFDAD6] text-[#93000A] text-sm flex flex-wrap items-center justify-between gap-3">
              <span>{requestError}</span>
              <button
                type="button"
                onClick={() => navigate('help')}
                className="text-xs font-bold underline cursor-pointer"
              >
                Verified Help Directory →
              </button>
            </div>
          )}

          <form onSubmit={handleSubmitRequest} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1B1B1D]">
                  Optional context for listener
                </span>
                <span className="text-xs text-[#4D444D] tabular-nums">
                  {optionalNote.length}/160
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={160}
                value={optionalNote}
                onChange={(e) => setOptionalNote(e.target.value)}
                placeholder="e.g. Feeling overwhelmed with work transitions and just want someone to listen."
                className="w-full px-3.5 py-2.5 rounded-md border border-[#7F747E] bg-white text-sm text-[#1B1B1D]"
              />
            </label>

            <label className="flex flex-col gap-1.5 max-w-xs">
              <span className="text-xs font-bold text-[#1B1B1D]">Preferred conversation language</span>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as typeof preferredLanguage)}
                className="px-3 py-2 min-h-[42px] rounded-md border border-[#7F747E] bg-white text-sm text-[#1B1B1D]"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Hinglish">Hinglish</option>
                <option value="Any">Any available</option>
              </select>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#D8CED6]">
              <button
                type="button"
                onClick={() => navigate('help')}
                className="text-sm font-semibold text-[#481D53] hover:underline cursor-pointer"
              >
                Need clinical or crisis help instead?
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold cursor-pointer"
              >
                Request a Listener
              </button>
            </div>
          </form>
        </section>
      )}

      {/* STAGE 2: Waiting Queue */}
      {stage === 'queue' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg p-8 flex flex-col items-center text-center gap-5">
          <div className="w-14 h-14 rounded-full bg-[#D8F3E9] text-[#156B56] flex items-center justify-center">
            <Hourglass className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="max-w-md flex flex-col gap-2">
            <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
              Looking for an available peer listener
            </h1>
            <p className="text-sm text-[#4D444D]">
              {myActiveRequest
                ? `Request #${myActiveRequest.id} is live in the Listener Portal queue. Matches are not guaranteed; you can cancel anytime.`
                : 'No waiting request currently open. Create a request first or simulate a match.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#F6F3F5] border border-[#D8CED6] font-mono text-sm text-[#481D53] tabular-nums">
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Elapsed wait: {formatWait(waitElapsed)}</span>
          </div>

          {requestError && (
            <p className="text-sm p-3 rounded-md bg-[#FFDAD6] text-[#93000A] max-w-md">
              {requestError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancelRequest}
              className="px-4 py-2.5 min-h-[44px] rounded-md border border-[#D8CED6] bg-white hover:bg-[#F6F3F5] text-sm font-semibold cursor-pointer"
            >
              Cancel Request
            </button>
            <button
              type="button"
              onClick={handleExpireRequest}
              className="px-4 py-2.5 min-h-[44px] rounded-md border border-[#D8CED6] bg-white hover:bg-[#F6F3F5] text-sm font-semibold text-[#8F4B14] cursor-pointer"
            >
              Simulate Wait Timeout
            </button>
            <button
              type="button"
              onClick={() => navigate('help')}
              className="px-4 py-2.5 min-h-[44px] rounded-md border border-[#D8CED6] bg-white hover:bg-[#EDDEEA] text-sm font-semibold text-[#481D53] cursor-pointer"
            >
              Open Help Directory
            </button>
            {myActiveRequest && (
              <button
                type="button"
                onClick={handleMatchNow}
                className="px-5 py-2.5 min-h-[44px] rounded-md bg-[#156B56] text-white hover:opacity-95 text-sm font-semibold cursor-pointer"
              >
                Simulate Listener Match →
              </button>
            )}
          </div>
        </section>
      )}

      {/* STAGE 3: Live 1-to-1 Text Session */}
      {stage === 'chat' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {!activeSessionForView ? (
            <div className="lg:col-span-12 bg-white border border-[#D8CED6] rounded-lg p-8 text-center flex flex-col items-center gap-3">
              <p className="text-base font-bold text-[#1B1B1D]">No active session yet</p>
              <p className="text-sm text-[#4D444D]">
                Submit a listening request and wait for an approved peer listener to accept.
              </p>
              <button
                type="button"
                onClick={() => setManualStage('request')}
                className="px-5 py-2.5 rounded-md bg-[#481D53] text-white text-sm font-semibold cursor-pointer"
              >
                Go to Request Form
              </button>
            </div>
          ) : (
            <>
              <div className="lg:col-span-8 bg-white border border-[#D8CED6] rounded-lg flex flex-col overflow-hidden">
                {/* Chat Header */}
                <div className="px-5 py-4 bg-[#F6F3F5] border-b border-[#D8CED6] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#1B1B1D]">
                      {activeSessionForView.listenerAlias} · Approved Peer Listener
                    </p>
                    <p className="text-xs text-[#4D444D]">
                      Session {activeSessionForView.id} ·{' '}
                      {activeSessionForView.status === 'active'
                        ? 'Private 1-to-1 text · Not clinical care'
                        : `Ended (${activeSessionForView.endedByRole || 'participant'})`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openReportModal({
                          sessionId: activeSessionForView.id,
                          subjectId: activeSessionForView.listenerId,
                          subjectAlias: activeSessionForView.listenerAlias,
                        })
                      }
                      className="px-3.5 py-1.5 min-h-[38px] rounded-md bg-white border border-[#D8CED6] hover:bg-[#EDDEEA] text-xs font-semibold text-[#1B1B1D] cursor-pointer"
                    >
                      Block & Report
                    </button>
                    {activeSessionForView.status === 'active' && (
                      <button
                        type="button"
                        onClick={handleEndSession}
                        className="px-3.5 py-1.5 min-h-[38px] rounded-md bg-[#FFDAD6] text-[#93000A] hover:bg-[#BA1A1A] hover:text-white text-xs font-semibold cursor-pointer"
                      >
                        End Session
                      </button>
                    )}
                  </div>
                </div>

                {/* Messages */}
                <div className="p-5 flex flex-col gap-3.5 min-h-[340px] max-h-[420px] overflow-y-auto bg-[#FBF8FA]">
                  {sessionMessages.map((m) => {
                    const isMine = m.senderRole === 'talker';
                    return (
                      <div
                        key={m.id}
                        className={`max-w-[82%] rounded-lg p-3.5 ${
                          isMine
                            ? 'self-end bg-[#481D53] text-white'
                            : 'self-start bg-white border border-[#D8CED6] text-[#1B1B1D]'
                        }`}
                      >
                        {!isMine && (
                          <p className="text-xs font-bold text-[#156B56] mb-1">
                            {m.senderAlias} (Listener) · {m.createdAt}
                          </p>
                        )}
                        <p className="text-sm leading-relaxed">{m.body}</p>
                        <div className="flex items-center justify-end gap-2 mt-1.5 text-[11px] opacity-85 tabular-nums">
                          {m.status === 'failed' ? (
                            <button
                              type="button"
                              onClick={() => retryChatMessage(m.id)}
                              className="inline-flex items-center gap-1 font-bold underline text-[#FFDAD6] cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Failed — Retry Send</span>
                            </button>
                          ) : (
                            <span>
                              {isMine ? `Sent · ${m.createdAt}` : m.createdAt}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Network Recovery Banner */}
                {failedMessages.length > 0 && (
                  <div className="px-5 py-2.5 bg-[#FFDAD6] text-[#93000A] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <WifiOff className="w-4 h-4 shrink-0" />
                      <span>
                        {failedMessages.length} message(s) failed to deliver on weak network.
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => failedMessages.forEach((fm) => retryChatMessage(fm.id))}
                      className="px-3 py-1 rounded bg-[#BA1A1A] text-white font-semibold cursor-pointer"
                    >
                      Retry Idempotently
                    </button>
                  </div>
                )}

                {chatError && (
                  <p className="px-5 py-2 bg-[#FEF3C7] text-[#8F4B14] text-xs font-medium">
                    {chatError}
                  </p>
                )}

                {/* Composer */}
                <form
                  onSubmit={handleSendMessage}
                  className="p-4 bg-[#F6F3F5] border-t border-[#D8CED6] flex items-center gap-2.5"
                >
                  <input
                    type="text"
                    maxLength={500}
                    disabled={activeSessionForView.status !== 'active'}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      activeSessionForView.status === 'active'
                        ? 'Write a message (max 500 chars)...'
                        : 'Session ended — subsequent sends rejected (FR-CORE-06)'
                    }
                    className="flex-1 px-4 py-2.5 min-h-[44px] rounded-md border border-[#7F747E] bg-white text-sm text-[#1B1B1D] disabled:bg-[#EAE7E9]"
                  />
                  <span className="text-xs text-[#4D444D] tabular-nums hidden sm:inline">
                    {draft.length}/500
                  </span>
                  <button
                    type="submit"
                    disabled={activeSessionForView.status !== 'active'}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] disabled:bg-[#D0C3CE] text-sm font-semibold cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              {/* Session Safety Sidebar */}
              <aside className="lg:col-span-4 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg p-5 flex flex-col gap-4">
                <h2 className="text-base font-bold text-[#1B1B1D]">
                  Your controls in this session
                </h2>
                <p className="text-xs text-[#4D444D] leading-relaxed">
                  You can end this conversation at any time. Blocking prevents future matches with this peer. Switch to the Listener Portal to reply live as {activeSessionForView.listenerAlias}.
                </p>

                <label className="flex items-center justify-between gap-2 p-3 rounded-md bg-white border border-[#D8CED6] text-xs cursor-pointer">
                  <span className="font-semibold text-[#1B1B1D]">
                    Simulate weak-network send fail
                  </span>
                  <input
                    type="checkbox"
                    checked={weakNetworkMode}
                    onChange={(e) => setWeakNetworkMode(e.target.checked)}
                    className="rounded border-[#7F747E] text-[#481D53]"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setUrgentHelpOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md bg-[#FFDAD6] text-[#93000A] hover:bg-[#BA1A1A] hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Urgent Help & Helplines</span>
                </button>
              </aside>
            </>
          )}
        </section>
      )}

      {/* STAGE 4: Post-Session & Optional Rating */}
      {stage === 'ended' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-5 max-w-xl mx-auto w-full">
          <div className="flex items-center gap-2.5 text-[#156B56]">
            <CheckCircle2 className="w-6 h-6" />
            <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
              Session ended
            </h1>
          </div>

          <p className="text-sm text-[#4D444D]">
            Thank you for using SafeCircule. Optional feedback helps us measure Safe Useful Sessions—skipping or rating low carries no penalty (FR-CORE-09).
          </p>

          {ratingTargetSession ? (
            <div className="flex flex-col gap-3">
              <p className="text-xs font-bold text-[#1B1B1D]">
                How useful was session {ratingTargetSession.id} with {ratingTargetSession.listenerAlias}? (Optional)
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {[1, 2, 3, 4, 5].map((score) => {
                  const selected = ratingTargetSession.rating === score;
                  return (
                    <button
                      key={score}
                      type="button"
                      disabled={
                        ratingTargetSession.rating !== undefined ||
                        ratingTargetSession.ratingSkipped
                      }
                      onClick={() => rateSession(ratingTargetSession.id, score)}
                      className={`w-11 h-11 rounded-md border text-sm font-bold tabular-nums cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#481D53] border-[#481D53] text-white'
                          : 'bg-[#F6F3F5] border-[#D8CED6] text-[#1B1B1D] hover:border-[#481D53]'
                      }`}
                    >
                      {score}
                    </button>
                  );
                })}
                {ratingTargetSession.rating === undefined &&
                  !ratingTargetSession.ratingSkipped && (
                    <button
                      type="button"
                      onClick={() => skipSessionRating(ratingTargetSession.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-[#4D444D] hover:underline cursor-pointer"
                    >
                      Skip without penalty
                    </button>
                  )}
              </div>
              {ratingTargetSession.rating !== undefined && (
                <p className="text-xs font-medium text-[#156B56]">
                  Feedback recorded ({ratingTargetSession.rating}/5). Thank you.
                </p>
              )}
              {ratingTargetSession.ratingSkipped && (
                <p className="text-xs text-[#4D444D]">Feedback skipped.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#4D444D]">No recently ended session selected.</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#D8CED6]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="px-4 py-2 min-h-[42px] rounded-md border border-[#D8CED6] bg-white text-sm font-semibold cursor-pointer"
              >
                Return Home
              </button>
              {ratingTargetSession && (
                <button
                  type="button"
                  onClick={() =>
                    openReportModal({
                      sessionId: ratingTargetSession.id,
                      subjectId: ratingTargetSession.listenerId,
                      subjectAlias: ratingTargetSession.listenerAlias,
                    })
                  }
                  className="px-4 py-2 min-h-[42px] rounded-md border border-[#D8CED6] text-[#BA1A1A] text-sm font-semibold cursor-pointer"
                >
                  Block / Report Peer
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setLastEndedSessionId(null);
                setManualStage('request');
              }}
              className="px-5 py-2 min-h-[42px] rounded-md bg-[#481D53] text-white text-sm font-semibold cursor-pointer"
            >
              New Request
            </button>
          </div>
        </section>
      )}

      {/* STAGE 5: Session History (FR-CORE-10: summary metadata only, no raw transcripts) */}
      {stage === 'history' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#D8CED6] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
                Your session history
              </h1>
              <p className="text-xs text-[#4D444D] mt-0.5">
                Summary metadata only—message transcripts are omitted by policy (FR-CORE-10).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManualStage('request')}
              className="px-4 py-2 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
            >
              New Request
            </button>
          </div>

          {myHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#4D444D]">
              No completed sessions yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F3F5] border-b border-[#D8CED6] text-xs font-bold text-[#4D444D]">
                    <th className="px-5 py-3">Session ID</th>
                    <th className="px-5 py-3">Date (UTC)</th>
                    <th className="px-5 py-3">Peer</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Usefulness</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8CED6] text-sm">
                  {myHistory.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FBF8FA]">
                      <td className="px-5 py-3 font-mono text-xs text-[#481D53] tabular-nums">
                        {s.id}
                      </td>
                      <td className="px-5 py-3 text-xs text-[#4D444D] tabular-nums">
                        {s.startedAt}
                      </td>
                      <td className="px-5 py-3 font-medium">{s.listenerAlias}</td>
                      <td className="px-5 py-3 text-xs tabular-nums">{s.durationLabel}</td>
                      <td className="px-5 py-3 text-xs">
                        {s.hasReport ? (
                          <span className="inline-flex items-center gap-1 text-[#BA1A1A] font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Reported & Ended</span>
                          </span>
                        ) : (
                          <span className="text-[#156B56] font-medium capitalize">
                            {s.status}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right text-xs tabular-nums">
                        {s.rating ? `${s.rating}/5` : s.ratingSkipped ? 'Skipped' : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
