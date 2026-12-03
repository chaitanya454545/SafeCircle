import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, Mail, MessageSquare, Ear } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';

export function AuthConsentView() {
  const {
    navigate,
    currentUser,
    requestOtp,
    registerOrSignIn,
    requestAccountRecovery,
    recordConsentsAndActivate,
    selectPrimaryRole,
    signOut,
  } = useSafeCircule();

  const [mode, setMode] = useState<'signin' | 'recovery'>('signin');
  const [step, setStep] = useState<1 | 2 | 3>(currentUser && !currentUser.age18Verified ? 2 : 1);

  const [email, setEmail] = useState('asha.k@example.in');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('482910');
  const [authError, setAuthError] = useState<string | null>(null);
  const [recoveryMsg, setRecoveryMsg] = useState<string | null>(null);

  const [alias, setAlias] = useState(currentUser?.alias || 'Asha');
  const [chkAge, setChkAge] = useState(false);
  const [chkBoundary, setChkBoundary] = useState(false);
  const [chkPrivacy, setChkPrivacy] = useState(false);
  const [declinedMsg, setDeclinedMsg] = useState(false);

  const allConsented = chkAge && chkBoundary && chkPrivacy;

  const handleSendOtp = () => {
    setAuthError(null);
    const res = requestOtp(email);
    if (!res.ok) {
      setAuthError(res.error || 'Could not send code.');
      return;
    }
    setOtpSent(true);
    if (res.demoCode) setOtpCode(res.demoCode);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = registerOrSignIn(email, otpCode);
    if (!res.ok) {
      setAuthError(res.error || 'Verification failed.');
      return;
    }
    setStep(2);
  };

  const handleRecovery = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestAccountRecovery(email);
    setRecoveryMsg(res.message);
  };

  const handleConsentSubmit = () => {
    if (!allConsented) return;
    recordConsentsAndActivate(alias);
    setStep(3);
  };

  const handleDeclineConsent = () => {
    setDeclinedMsg(true);
    if (currentUser) signOut();
  };

  return (
    <main className="flex-1 max-w-[760px] w-full mx-auto px-6 py-10 flex flex-col gap-6">
      {/* Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setRecoveryMsg(null);
              setAuthError(null);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              mode === 'signin' ? 'bg-white text-[#481D53] shadow-sm' : 'text-[#4D444D]'
            }`}
          >
            Sign Up / Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('recovery');
              setAuthError(null);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              mode === 'recovery' ? 'bg-white text-[#481D53] shadow-sm' : 'text-[#4D444D]'
            }`}
          >
            Account Recovery
          </button>
        </div>

        <p className="text-xs text-[#4D444D]">
          Minimal-data adult registration · Notice v0.9
        </p>
      </div>

      {mode === 'recovery' ? (
        <section className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-5">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-[#481D53]" />
            <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
              Account Recovery
            </h1>
          </div>
          <p className="text-sm text-[#4D444D]">
            Enter the email associated with your account. To protect privacy, our response never confirms whether an email is registered (FR-AUTH-04).
          </p>
          <form onSubmit={handleRecovery} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#1B1B1D]">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="px-3.5 py-2.5 min-h-[44px] rounded-md border border-[#7F747E] bg-white text-sm text-[#1B1B1D]"
              />
            </label>
            {recoveryMsg && (
              <p className="text-sm p-3.5 rounded-md bg-[#D8F3E9] text-[#00382B]">
                {recoveryMsg}
              </p>
            )}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="text-sm font-semibold text-[#4D444D] hover:text-[#481D53] cursor-pointer"
              >
                ← Back to Sign In
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold cursor-pointer"
              >
                Send Recovery Link
              </button>
            </div>
          </form>
        </section>
      ) : (
        <>
          {/* Step Progress Bar */}
          <div className="flex items-center justify-between gap-3 border-b border-[#D8CED6] pb-4">
            {[
              { id: 1 as const, label: 'Verify Email' },
              { id: 2 as const, label: '18+ Consent' },
              { id: 3 as const, label: 'Choose Role' },
            ].map((s, idx) => (
              <React.Fragment key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (s.id === 1 || (s.id === 2 && currentUser) || (s.id === 3 && currentUser?.age18Verified)) {
                      setStep(s.id);
                    }
                  }}
                  className={`flex items-center gap-2 text-sm font-semibold whitespace-nowrap cursor-pointer ${
                    step === s.id ? 'text-[#481D53]' : 'text-[#4D444D]'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs tabular-nums ${
                      step === s.id
                        ? 'bg-[#481D53] text-white'
                        : 'bg-[#EAE7E9] text-[#4D444D]'
                    }`}
                  >
                    {s.id}
                  </span>
                  <span>{s.label}</span>
                </button>
                {idx < 2 && <span className="h-px flex-1 bg-[#D8CED6]" />}
              </React.Fragment>
            ))}
          </div>

          {declinedMsg && (
            <div className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-3">
              <h2 className="font-display text-xl font-semibold text-[#1B1B1D]">
                Account not activated
              </h2>
              <p className="text-sm text-[#4D444D]">
                SafeCircule requires 18+ eligibility and acceptance of our peer-listening boundary before activation. No active session was created. If you are looking for clinical or immediate support, you can still browse our public Help Directory.
              </p>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('help')}
                  className="px-4 py-2 rounded-md bg-[#481D53] text-white text-sm font-semibold cursor-pointer"
                >
                  Open Help Directory
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeclinedMsg(false);
                    setStep(1);
                  }}
                  className="px-4 py-2 rounded-md border border-[#D8CED6] text-sm font-semibold cursor-pointer"
                >
                  Return to Registration
                </button>
              </div>
            </div>
          )}

          {/* Step 1: Email & OTP */}
          {!declinedMsg && step === 1 && (
            <section className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-5">
              <div>
                <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
                  Create or access your account
                </h1>
                <p className="text-sm text-[#4D444D] mt-1">
                  We collect only your email for one-time verification and account recovery. No real name is required (FR-AUTH-03).
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#1B1B1D]">Email address (Required for verification)</span>
                  <div className="relative flex items-center">
                    <Mail className="w-4 h-4 text-[#7F747E] absolute left-3.5" aria-hidden="true" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.in"
                      className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-md border border-[#7F747E] bg-white text-sm text-[#1B1B1D]"
                    />
                  </div>
                  <span className="text-xs text-[#4D444D]">
                    Never shared with peer listeners or talkers.
                  </span>
                </label>

                {otpSent && (
                  <div className="p-4 rounded-md bg-[#F6F3F5] border border-[#D8CED6] flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-[#1B1B1D]" htmlFor="otp-field">
                        Enter 6-digit verification code
                      </label>
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        className="text-xs font-semibold text-[#481D53] hover:underline cursor-pointer"
                      >
                        Resend code
                      </button>
                    </div>
                    <input
                      id="otp-field"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="w-48 px-3.5 py-2 min-h-[44px] rounded-md border border-[#7F747E] bg-white font-mono text-sm tracking-widest tabular-nums"
                    />
                    <p className="text-xs text-[#156B56]">
                      Demo verification code pre-filled (<span className="font-mono">482910</span>). Enter an invalid code to test error handling.
                    </p>
                  </div>
                )}

                {authError && (
                  <p className="text-sm p-3 rounded-md bg-[#FFDAD6] text-[#93000A]">
                    {authError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#D8CED6]">
                  <button
                    type="button"
                    onClick={() => navigate('landing')}
                    className="text-sm font-semibold text-[#4D444D] hover:text-[#481D53] cursor-pointer"
                  >
                    ← Back to Home
                  </button>
                  {!otpSent ? (
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      className="px-5 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold cursor-pointer"
                    >
                      Send Verification Code
                    </button>
                  ) : (
                    <button
                      type="submit"
                      className="px-5 py-2.5 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold cursor-pointer"
                    >
                      Verify & Continue
                    </button>
                  )}
                </div>
              </form>
            </section>
          )}

          {/* Step 2: 18+ Affirmation & Consent */}
          {!declinedMsg && step === 2 && (
            <section className="bg-white border border-[#D8CED6] rounded-lg p-7 flex flex-col gap-5">
              <div>
                <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
                  Eligibility & service boundaries
                </h1>
                <p className="text-sm text-[#4D444D] mt-1">
                  Required acknowledgements are recorded with notice version (v0.9) and UTC timestamp before activation (FR-AUTH-02).
                </p>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-[#1B1B1D]">
                  Preferred display alias <span className="font-normal text-[#4D444D]">(Optional — defaults to first name/handle, no surname required)</span>
                </span>
                <input
                  type="text"
                  maxLength={24}
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="e.g. Asha"
                  className="max-w-xs px-3.5 py-2 min-h-[44px] rounded-md border border-[#7F747E] bg-white text-sm text-[#1B1B1D]"
                />
              </label>

              <div className="flex flex-col gap-3">
                <label className="flex items-start gap-3 p-4 rounded-md border border-[#D8CED6] bg-[#F6F3F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chkAge}
                    onChange={(e) => setChkAge(e.target.checked)}
                    className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
                  />
                  <span className="text-sm text-[#1B1B1D] leading-relaxed">
                    <strong>I confirm I am 18 years of age or older.</strong> SafeCircule is strictly for adults in India.
                  </span>
                </label>

                <label className="flex items-start gap-3 p-4 rounded-md border border-[#D8CED6] bg-[#F6F3F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chkBoundary}
                    onChange={(e) => setChkBoundary(e.target.checked)}
                    className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
                  />
                  <span className="text-sm text-[#1B1B1D] leading-relaxed">
                    <strong>I understand peer listening is not therapy or emergency dispatch.</strong> Approved peers cannot diagnose, treat, or send emergency responders.
                  </span>
                </label>

                <label className="flex items-start gap-3 p-4 rounded-md border border-[#D8CED6] bg-[#F6F3F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={chkPrivacy}
                    onChange={(e) => setChkPrivacy(e.target.checked)}
                    className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
                  />
                  <span className="text-sm text-[#1B1B1D] leading-relaxed">
                    <strong>I accept the Privacy Notice (v0.9) & Conduct Rules.</strong> Conversations are private by default; only reported interactions may be reviewed by assigned moderators.
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#D8CED6]">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-sm font-semibold text-[#4D444D] hover:text-[#481D53] cursor-pointer"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={handleDeclineConsent}
                    className="text-sm font-semibold text-[#BA1A1A] hover:underline cursor-pointer"
                  >
                    Decline & Exit
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!allConsented}
                  onClick={handleConsentSubmit}
                  className={`px-5 py-2.5 min-h-[44px] rounded-md text-sm font-semibold transition-colors ${
                    allConsented
                      ? 'bg-[#481D53] text-white hover:bg-[#61346B] cursor-pointer'
                      : 'bg-[#E4E2E4] text-[#7F747E] cursor-not-allowed'
                  }`}
                >
                  Confirm & Choose Role
                </button>
              </div>
            </section>
          )}

          {/* Step 3: Role Selection */}
          {!declinedMsg && step === 3 && (
            <section className="flex flex-col gap-5">
              <div>
                <div className="flex items-center gap-2 text-[#156B56] text-xs font-bold mb-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>18+ Eligibility & Consent Recorded (v0.9)</span>
                </div>
                <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
                  How would you like to use SafeCircule today?
                </h1>
                <p className="text-sm text-[#4D444D] mt-1">
                  You can switch roles or manage your account preferences anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
                <button
                  type="button"
                  onClick={() => selectPrimaryRole('talker')}
                  className="text-left h-full bg-white border border-[#D8CED6] rounded-lg p-6 hover:border-[#481D53] hover:bg-[#F6F3F5] transition-colors flex flex-col justify-between gap-5 cursor-pointer"
                >
                  <div className="flex flex-col gap-2.5">
                    <MessageSquare className="w-7 h-7 text-[#481D53]" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-[#481D53]">Continue as Talker</h2>
                    <p className="text-sm text-[#4D444D] leading-relaxed">
                      Request a private 1-to-1 text conversation with an available approved peer listener.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#481D53]">
                    <span>Enter Talker Space</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => selectPrimaryRole('listener')}
                  className="text-left h-full bg-white border border-[#D8CED6] rounded-lg p-6 hover:border-[#156B56] hover:bg-[#F6F3F5] transition-colors flex flex-col justify-between gap-5 cursor-pointer"
                >
                  <div className="flex flex-col gap-2.5">
                    <Ear className="w-7 h-7 text-[#156B56]" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-[#156B56]">Apply as Peer Listener</h2>
                    <p className="text-sm text-[#4D444D] leading-relaxed">
                      Complete role boundary guidance, submit for staff review, and manage your availability.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#156B56]">
                    <span>Open Listener Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
