import React from 'react';
import { ArrowRight, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';

export function LandingView() {
  const { navigate, currentUser, activeTenant } = useSafeCircule();

  const handleRequestListener = () => {
    if (currentUser && currentUser.age18Verified) {
      navigate('talker');
    } else {
      navigate('auth');
    }
  };

  const handleApplyListener = () => {
    if (currentUser && currentUser.age18Verified) {
      navigate('listener');
    } else {
      navigate('auth');
    }
  };

  return (
    <main className="flex-1">
      {/* Hero Section */}
      <section className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <p className="text-sm font-medium text-[#4D444D]">
              <span className={activeTenant.isWithinStaffedHours ? 'text-[#156B56] font-semibold' : 'text-[#8F4B14] font-semibold'}>
                {activeTenant.isWithinStaffedHours ? 'Staffed Hours Active' : 'Outside Staffed Hours'}
              </span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{activeTenant.staffedHoursLabel}</span>
              <span aria-hidden="true"> · </span>
              <span>18+ Adults in India</span>
            </p>

            <h1 className="font-display text-[clamp(2.25rem,4vw,3.35rem)] leading-[1.15] tracking-tight font-semibold text-[#1B1B1D] text-balance max-w-2xl">
              A quiet place to be heard, without advice or judgement.
            </h1>

            <p className="text-base lg:text-lg text-[#4D444D] max-w-prose leading-relaxed">
              SafeCircule connects adults in India with approved peer listeners for private, one-to-one text conversations. You stay in control—decline, end, block, or report at any moment.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={handleRequestListener}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                <span>Request a Listener</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleApplyListener}
                className="inline-flex items-center justify-center px-5 py-3 min-h-[44px] rounded-md bg-white text-[#481D53] border border-[#D8CED6] hover:bg-[#EDDEEA] text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
              >
                Apply as Peer Listener
              </button>
            </div>
          </div>

          {/* Explicit Boundary Panel */}
          <aside className="lg:col-span-5 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-[#481D53] shrink-0" aria-hidden="true" />
              <h2 className="font-sans text-lg font-bold text-[#1B1B1D]">
                What SafeCircule is—and is not
              </h2>
            </div>

            <ul className="flex flex-col gap-4">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#156B56] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-[#1B1B1D]">Private 1-to-1 text listening</p>
                  <p className="text-sm text-[#4D444D] mt-0.5">
                    Talk through stress, loneliness, or an everyday difficulty with a trained peer.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <Info className="w-5 h-5 text-[#BA1A1A] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-[#1B1B1D]">Not therapy or crisis dispatch</p>
                  <p className="text-sm text-[#4D444D] mt-0.5">
                    Listeners are peers, not clinicians. We cannot diagnose, treat, or dispatch emergency services.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#481D53] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-[#1B1B1D]">Minimal data & accountable moderation</p>
                  <p className="text-sm text-[#4D444D] mt-0.5">
                    Only verified safety reports are reviewed by assigned moderators with an immutable audit trail.
                  </p>
                </div>
              </li>
            </ul>

            <div className="pt-4 border-t border-[#D8CED6] flex items-center justify-between gap-4">
              <span className="text-sm text-[#4D444D]">Need immediate clinical support?</span>
              <button
                type="button"
                onClick={() => navigate('help')}
                className="text-sm font-bold text-[#481D53] hover:underline whitespace-nowrap cursor-pointer"
              >
                Open Help Directory
              </button>
            </div>
          </aside>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-[#F6F3F5] border-y border-[#D8CED6] py-12 lg:py-14">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
                How a session works
              </h2>
              <p className="text-sm text-[#4D444D] mt-1">
                Simple, consent-first steps with clear exits at every stage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('talker')}
              className="text-sm font-bold text-[#481D53] hover:underline whitespace-nowrap cursor-pointer"
            >
              Open Talker Space →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            <article className="h-full bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-2.5">
              <p className="font-mono text-xs font-medium text-[#481D53]">01</p>
              <h3 className="text-lg font-bold text-[#1B1B1D]">Verify 18+ & consent</h3>
              <p className="text-sm text-[#4D444D] leading-relaxed">
                Create an account with minimal details, affirm adult eligibility, and review our plain-language privacy notice.
              </p>
            </article>

            <article className="h-full bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-2.5">
              <p className="font-mono text-xs font-medium text-[#156B56]">02</p>
              <h3 className="text-lg font-bold text-[#1B1B1D]">Match with an approved peer</h3>
              <p className="text-sm text-[#4D444D] leading-relaxed">
                See honest wait status during staffed hours ({activeTenant.staffedHoursLabel}) and connect in a private one-to-one text room.
              </p>
            </article>

            <article className="h-full bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-2.5">
              <p className="font-mono text-xs font-medium text-[#481D53]">03</p>
              <h3 className="text-lg font-bold text-[#1B1B1D]">End, report, or rate</h3>
              <p className="text-sm text-[#4D444D] leading-relaxed">
                Either participant can end, block, or report at any time. Optional usefulness feedback carries no penalty.
              </p>
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
