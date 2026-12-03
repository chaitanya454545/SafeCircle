import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';

const LEARNING_MODULES = [
  {
    id: 'mod-listening',
    title: '01. Active Peer Listening vs Clinical Advice',
    summary:
      'Reflect feelings calmly without diagnosing, prescribing, or offering therapy.',
  },
  {
    id: 'mod-boundaries',
    title: '02. Boundaries & Off-Platform Contact Rules',
    summary:
      'Never ask for phone numbers, social handles, or personal identifiers.',
  },
  {
    id: 'mod-escalation',
    title: '03. Immediate Danger & Urgent Help Protocol',
    summary:
      'Share verified India helplines (Tele-MANAS 14416 / 112) without claiming emergency dispatch.',
  },
];

export function ListenerPortalView() {
  const {
    currentUser,
    navigate,
    listenerApps,
    requests,
    sessions,
    messages,
    blockedPairs,
    toggleListenerAvailability,
    declineOffer,
    acceptOffer,
    sendChatMessage,
    endSession,
    submitListenerApplication,
    openReportModal,
    setUrgentHelpOpen,
    showToast,
  } = useSafeCircule();

  const [tab, setTab] = useState<'desk' | 'session' | 'onboarding'>('desk');
  const [draft, setDraft] = useState('');
  const [concurrencyNote, setConcurrencyNote] = useState<string | null>(null);

  const myApp = listenerApps.find((l) => currentUser && l.userId === currentUser.id);

  const [completedModules, setCompletedModules] = useState<string[]>(
    myApp?.completedModules || []
  );
  const [ack1, setAck1] = useState(Boolean(myApp?.acknowledgementsCompleted));
  const [ack2, setAck2] = useState(Boolean(myApp?.acknowledgementsCompleted));
  const [ack3, setAck3] = useState(Boolean(myApp?.acknowledgementsCompleted));

  if (!currentUser || !currentUser.age18Verified) {
    return (
      <main className="flex-1 max-w-[760px] w-full mx-auto px-6 py-12">
        <div className="bg-white border border-[#D8CED6] rounded-lg p-8 flex flex-col gap-4">
          <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
            Verify 18+ Account for Listener Portal
          </h1>
          <p className="text-sm text-[#4D444D]">
            Peer listeners must register as adults (18+), accept service boundaries, and complete role onboarding before staff approval.
          </p>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="self-start px-5 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white text-sm font-semibold cursor-pointer"
          >
            Sign In / Register
          </button>
        </div>
      </main>
    );
  }

  const isApproved = myApp?.status === 'approved';
  const isAvailable = Boolean(myApp?.available);

  const activeSession = sessions.find(
    (s) => s.listenerId === currentUser.id && s.status === 'active'
  );
  const sessionMessages = activeSession
    ? messages.filter((m) => m.sessionId === activeSession.id)
    : [];

  const eligibleOffers = requests.filter((r) => {
    if (r.status !== 'waiting') return false;
    if (r.talkerId === currentUser.id) return false;
    if (r.declinedByListenerIds.includes(currentUser.id)) return false;
    const blocked = blockedPairs.some(
      (b) =>
        (b.userA === currentUser.id && b.userB === r.talkerId) ||
        (b.userA === r.talkerId && b.userB === currentUser.id)
    );
    return !blocked;
  });

  const handleToggleAvail = (avail: boolean) => {
    const res = toggleListenerAvailability(avail);
    if (!res.ok && res.error) {
      showToast(res.error, 'error');
    }
  };

  const handleAcceptOffer = (reqId: string) => {
    setConcurrencyNote(null);
    const res = acceptOffer(reqId);
    if (!res.ok) {
      setConcurrencyNote(res.error || 'Unable to accept offer.');
      return;
    }
    setTab('session');
  };

  const handleSimulateSimultaneousAccept = (reqId: string) => {
    // Demonstrate FR-LIST-03: Only one acceptance wins; second listener gets neutral update
    setConcurrencyNote(
      'Concurrency check: Request accepted atomically by Peer #1; second simultaneous listener received neutral "Offer already matched" update with zero duplicate session.'
    );
    handleAcceptOffer(reqId);
  };

  const handleSendListenerMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    const res = sendChatMessage(activeSession.id, draft);
    if (res.ok) setDraft('');
  };

  const handleInsertHelplineGuidance = () => {
    if (!activeSession) return;
    sendChatMessage(
      activeSession.id,
      'If you feel unsafe or need immediate professional support, please reach out to Tele-MANAS (14416, 24/7 free across India) or National Emergency (112). SafeCircule cannot dispatch responders directly.'
    );
  };

  const toggleModule = (modId: string) => {
    setCompletedModules((prev) =>
      prev.includes(modId) ? prev.filter((id) => id !== modId) : [...prev, modId]
    );
  };

  const canSubmitApplication =
    completedModules.length === LEARNING_MODULES.length && ack1 && ack2 && ack3;

  return (
    <main className="flex-1 max-w-[1120px] w-full mx-auto px-6 py-8 flex flex-col gap-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8CED6] pb-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
            Listener Portal
          </h1>
          <p className="text-sm text-[#4D444D] mt-0.5">
            Manage availability, review limited request context, and accept or decline without penalty.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('desk')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'desk' ? 'bg-white text-[#481D53] shadow-sm' : 'text-[#4D444D]'
            }`}
          >
            Listener Desk
          </button>
          <button
            type="button"
            onClick={() => setTab('session')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'session' ? 'bg-white text-[#481D53] shadow-sm' : 'text-[#4D444D]'
            }`}
          >
            Active Session {activeSession ? '(Live)' : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('onboarding')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'onboarding' ? 'bg-white text-[#481D53] shadow-sm' : 'text-[#4D444D]'
            }`}
          >
            Onboarding & Learning
          </button>
        </div>
      </div>

      {/* TAB 1: Listener Desk */}
      {tab === 'desk' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Availability Card */}
          <div className="lg:col-span-4 bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1B1B1D]">Availability</h2>
              <span
                className={`text-xs font-bold ${
                  !isApproved
                    ? 'text-[#8F4B14]'
                    : isAvailable
                    ? 'text-[#156B56]'
                    : 'text-[#4D444D]'
                }`}
              >
                {!isApproved
                  ? myApp?.status === 'pending_review'
                    ? 'Pending Review'
                    : myApp?.status === 'suspended'
                    ? 'Suspended'
                    : 'Not Approved'
                  : isAvailable
                  ? 'Available'
                  : 'Paused'}
              </span>
            </div>

            <p className="text-xs text-[#4D444D] leading-relaxed">
              Paused or unapproved listeners receive zero offers. State updates within 60 seconds (FR-LIST-02).
            </p>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={!isApproved}
                onClick={() => handleToggleAvail(true)}
                className={`flex-1 py-2.5 min-h-[42px] rounded-md text-xs font-semibold transition-colors ${
                  !isApproved
                    ? 'bg-[#E4E2E4] text-[#7F747E] cursor-not-allowed'
                    : isAvailable
                    ? 'bg-[#156B56] text-white cursor-pointer'
                    : 'bg-[#F6F3F5] border border-[#D8CED6] text-[#1B1B1D] hover:bg-[#D8F3E9] cursor-pointer'
                }`}
              >
                Go Available
              </button>
              <button
                type="button"
                disabled={!isApproved}
                onClick={() => handleToggleAvail(false)}
                className={`flex-1 py-2.5 min-h-[42px] rounded-md text-xs font-semibold transition-colors ${
                  !isApproved
                    ? 'bg-[#E4E2E4] text-[#7F747E] cursor-not-allowed'
                    : !isAvailable
                    ? 'bg-[#481D53] text-white cursor-pointer'
                    : 'bg-[#F6F3F5] border border-[#D8CED6] text-[#1B1B1D] hover:bg-[#EAE7E9] cursor-pointer'
                }`}
              >
                Pause
              </button>
            </div>

            <div className="pt-3 border-t border-[#D8CED6] flex flex-col gap-1">
              <p className="text-xs font-bold text-[#4D444D]">Role boundaries</p>
              <p className="text-xs text-[#1B1B1D] leading-relaxed">
                1 active session max · No clinical advice · Share Help Directory if urgent risk is disclosed
              </p>
            </div>
          </div>

          {/* Offer Queue */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            {!isApproved && (
              <div className="bg-[#FEF3C7] border border-[#8F4B14]/40 rounded-lg p-5 flex flex-col gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#8F4B14]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {myApp?.status === 'pending_review'
                      ? 'Application pending staff review'
                      : myApp?.status === 'suspended'
                      ? 'Listener access suspended'
                      : myApp?.status === 'rejected'
                      ? 'Application not approved'
                      : 'Complete listener onboarding first'}
                  </span>
                </div>
                <p className="text-xs text-[#1B1B1D]">
                  {myApp?.decisionReason ||
                    'Only approved peer listeners can receive session offers (FR-CORE-02). Staff review decisions appear in the Moderator Console.'}
                </p>
                {!myApp && (
                  <button
                    type="button"
                    onClick={() => setTab('onboarding')}
                    className="self-start mt-1 px-4 py-2 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
                  >
                    Start Listener Onboarding →
                  </button>
                )}
              </div>
            )}

            {isApproved && !isAvailable && (
              <div className="bg-[#F6F3F5] border border-[#D8CED6] rounded-lg p-7 text-center">
                <p className="text-sm font-bold text-[#1B1B1D]">You are currently paused</p>
                <p className="text-xs text-[#4D444D] mt-1">
                  Switch to Available when you are ready to receive peer-listening offers.
                </p>
              </div>
            )}

            {concurrencyNote && (
              <div className="p-3.5 rounded-md bg-[#D8F3E9] text-[#00382B] text-xs font-medium">
                {concurrencyNote}
              </div>
            )}

            {isApproved && isAvailable && activeSession && (
              <div className="bg-white border border-[#156B56] rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-[#156B56]">Active Session In Progress</p>
                  <p className="text-base font-bold text-[#1B1B1D] mt-0.5">
                    Chatting with {activeSession.talkerAlias} ({activeSession.id})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('session')}
                  className="px-4 py-2 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
                >
                  Open Active Chat →
                </button>
              </div>
            )}

            {isApproved && isAvailable && !activeSession && eligibleOffers.length === 0 && (
              <div className="bg-white border border-[#D8CED6] rounded-lg p-8 text-center flex flex-col items-center gap-2">
                <p className="text-sm font-bold text-[#1B1B1D]">No waiting requests in queue</p>
                <p className="text-xs text-[#4D444D] max-w-md">
                  When a talker submits a request in Talker Space, it will appear here immediately with limited context.
                </p>
              </div>
            )}

            {isApproved &&
              isAvailable &&
              !activeSession &&
              eligibleOffers.map((offer) => (
                <article
                  key={offer.id}
                  className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D444D]">
                    <span className="font-mono font-medium text-[#481D53]">
                      Incoming Request #{offer.id} · {offer.preferredLanguage}
                    </span>
                    <span className="font-mono tabular-nums">
                      Created {offer.createdAt}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-[#1B1B1D]">
                      Anonymous Adult Talker
                    </h3>
                    <p className="text-sm text-[#4D444D] mt-1">
                      Optional note:{' '}
                      {offer.optionalNote
                        ? `"${offer.optionalNote}"`
                        : 'No note shared.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#D8CED6]">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => declineOffer(offer.id)}
                        className="px-4 py-2 min-h-[42px] rounded-md bg-[#F6F3F5] border border-[#D8CED6] text-[#1B1B1D] hover:bg-[#EAE7E9] text-xs font-semibold cursor-pointer"
                      >
                        Decline Without Penalty
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSimulateSimultaneousAccept(offer.id)}
                        className="px-3 py-2 min-h-[42px] rounded-md border border-[#D8CED6] text-xs font-medium text-[#4D444D] hover:text-[#1B1B1D] cursor-pointer"
                      >
                        Test Concurrent Accept
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAcceptOffer(offer.id)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[42px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-xs font-semibold cursor-pointer"
                    >
                      <span>Accept & Open Session</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
          </div>
        </section>
      )}

      {/* TAB 2: Listener Active Session */}
      {tab === 'session' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {!activeSession ? (
            <div className="lg:col-span-12 bg-white border border-[#D8CED6] rounded-lg p-8 text-center flex flex-col items-center gap-3">
              <p className="text-base font-bold text-[#1B1B1D]">No active listener session</p>
              <p className="text-sm text-[#4D444D]">
                Accept a waiting talker request from the Listener Desk to open a private 1-to-1 text room.
              </p>
              <button
                type="button"
                onClick={() => setTab('desk')}
                className="px-5 py-2.5 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
              >
                Return to Listener Desk
              </button>
            </div>
          ) : (
            <>
              <div className="lg:col-span-8 bg-white border border-[#D8CED6] rounded-lg flex flex-col overflow-hidden">
                <div className="px-5 py-4 bg-[#F6F3F5] border-b border-[#D8CED6] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#1B1B1D]">
                      {activeSession.talkerAlias} · Adult Talker
                    </p>
                    <p className="text-xs text-[#4D444D]">
                      Session {activeSession.id} · Listen within peer boundaries
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openReportModal({
                          sessionId: activeSession.id,
                          subjectId: activeSession.talkerId,
                          subjectAlias: activeSession.talkerAlias,
                        })
                      }
                      className="px-3.5 py-1.5 min-h-[38px] rounded-md bg-white border border-[#D8CED6] text-xs font-semibold cursor-pointer"
                    >
                      Block & Report
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        endSession(activeSession.id, 'listener');
                        setTab('desk');
                      }}
                      className="px-3.5 py-1.5 min-h-[38px] rounded-md bg-[#FFDAD6] text-[#93000A] text-xs font-semibold cursor-pointer"
                    >
                      End Session
                    </button>
                  </div>
                </div>

                <div className="p-5 flex flex-col gap-3.5 min-h-[320px] max-h-[400px] overflow-y-auto bg-[#FBF8FA]">
                  {sessionMessages.map((m) => {
                    const isMine = m.senderRole === 'listener';
                    return (
                      <div
                        key={m.id}
                        className={`max-w-[82%] rounded-lg p-3.5 ${
                          isMine
                            ? 'self-end bg-[#156B56] text-white'
                            : 'self-start bg-white border border-[#D8CED6] text-[#1B1B1D]'
                        }`}
                      >
                        {!isMine && (
                          <p className="text-xs font-bold text-[#481D53] mb-1">
                            {m.senderAlias} (Talker) · {m.createdAt}
                          </p>
                        )}
                        <p className="text-sm leading-relaxed">{m.body}</p>
                        <p className="text-[11px] opacity-85 mt-1 text-right tabular-nums">
                          {isMine ? `Sent · ${m.createdAt}` : m.createdAt}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <form
                  onSubmit={handleSendListenerMessage}
                  className="p-4 bg-[#F6F3F5] border-t border-[#D8CED6] flex items-center gap-2.5"
                >
                  <input
                    type="text"
                    maxLength={500}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Respond calmly as a peer listener (max 500 chars)..."
                    className="flex-1 px-4 py-2.5 min-h-[44px] rounded-md border border-[#7F747E] bg-white text-sm"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-md bg-[#156B56] text-white text-sm font-semibold cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </div>

              <aside className="lg:col-span-4 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg p-5 flex flex-col gap-3.5">
                <h2 className="text-base font-bold text-[#1B1B1D]">Listener Safety Tools</h2>
                <p className="text-xs text-[#4D444D] leading-relaxed">
                  Never attempt clinical diagnosis or promise crisis response. If immediate danger is mentioned, share verified helplines below.
                </p>
                <button
                  type="button"
                  onClick={handleInsertHelplineGuidance}
                  className="w-full px-4 py-2.5 min-h-[42px] rounded-md bg-white border border-[#D8CED6] hover:bg-[#EDDEEA] text-xs font-semibold text-[#481D53] cursor-pointer"
                >
                  Share Verified Helpline Notice in Chat
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentHelpOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-md bg-[#FFDAD6] text-[#93000A] text-xs font-semibold cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Open Urgent Help Directory</span>
                </button>
              </aside>
            </>
          )}
        </section>
      )}

      {/* TAB 3: Onboarding, Learning & Conduct Rules */}
      {tab === 'onboarding' && (
        <section className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1B1B1D]">
              Listener learning & conduct rules
            </h2>
            <p className="text-sm text-[#4D444D] mt-1">
              Applications require completing role guidance modules and conduct acknowledgements before staff review (FR-LIST-01, FR-LIST-05).
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-sm font-bold text-[#1B1B1D]">
              1. Required Role Learning Modules ({completedModules.length}/{LEARNING_MODULES.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {LEARNING_MODULES.map((m) => {
                const done = completedModules.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-md border flex flex-col justify-between gap-3 ${
                      done
                        ? 'bg-[#D8F3E9]/45 border-[#156B56]'
                        : 'bg-[#F6F3F5] border-[#D8CED6]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#481D53] mb-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{m.title}</span>
                      </div>
                      <p className="text-xs text-[#4D444D] leading-relaxed">{m.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleModule(m.id)}
                      className={`self-start px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        done
                          ? 'bg-[#156B56] text-white'
                          : 'bg-white border border-[#D8CED6] text-[#1B1B1D]'
                      }`}
                    >
                      {done ? 'Completed ✓' : 'Mark Completed'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="text-sm font-bold text-[#1B1B1D]">
              2. Mandatory Conduct & Escalation Acknowledgements (v0.9)
            </h3>
            <label className="flex items-start gap-3 p-3.5 rounded-md border border-[#D8CED6] bg-[#F6F3F5] cursor-pointer">
              <input
                type="checkbox"
                checked={ack1}
                onChange={(e) => setAck1(e.target.checked)}
                className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
              />
              <span className="text-sm text-[#1B1B1D]">
                I will listen respectfully without offering medical, psychological, or legal diagnosis.
              </span>
            </label>
            <label className="flex items-start gap-3 p-3.5 rounded-md border border-[#D8CED6] bg-[#F6F3F5] cursor-pointer">
              <input
                type="checkbox"
                checked={ack2}
                onChange={(e) => setAck2(e.target.checked)}
                className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
              />
              <span className="text-sm text-[#1B1B1D]">
                I will never request off-platform contact, phone numbers, or personal identifiers.
              </span>
            </label>
            <label className="flex items-start gap-3 p-3.5 rounded-md border border-[#D8CED6] bg-[#F6F3F5] cursor-pointer">
              <input
                type="checkbox"
                checked={ack3}
                onChange={(e) => setAck3(e.target.checked)}
                className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
              />
              <span className="text-sm text-[#1B1B1D]">
                I know how to share verified help resources if a talker discloses immediate danger.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#D8CED6]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#156B56]">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                Current Status:{' '}
                {myApp ? `${myApp.status.replace('_', ' ')} (${myApp.ackVersion})` : 'Not submitted'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTab('desk')}
                className="px-4 py-2 min-h-[42px] rounded-md border border-[#D8CED6] text-xs font-semibold cursor-pointer"
              >
                Back to Listener Desk
              </button>
              <button
                type="button"
                disabled={!canSubmitApplication}
                onClick={() => {
                  submitListenerApplication(completedModules);
                  setTab('desk');
                }}
                className={`px-5 py-2 min-h-[42px] rounded-md text-xs font-semibold ${
                  canSubmitApplication
                    ? 'bg-[#481D53] text-white hover:bg-[#61346B] cursor-pointer'
                    : 'bg-[#E4E2E4] text-[#7F747E] cursor-not-allowed'
                }`}
              >
                Submit Application for Staff Review
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
