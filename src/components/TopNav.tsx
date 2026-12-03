import React from 'react';
import { LifeBuoy, Menu, ShieldAlert, User, X } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';
import { AppRoute } from '../types/safecircule';

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'landing', label: 'Home' },
  { id: 'talker', label: 'Talker Space' },
  { id: 'listener', label: 'Listener Portal' },
  { id: 'help', label: 'Help Directory' },
  { id: 'moderator', label: 'Moderator' },
];

export function TopNav() {
  const {
    route,
    navigate,
    setUrgentHelpOpen,
    currentUser,
    users,
    switchDemoPersona,
    activeTenant,
  } = useSafeCircule();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleNav = (r: AppRoute) => {
    navigate(r);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FBF8FA] border-b border-[#D8CED6]">
        <div className="max-w-[1200px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="text-left font-display text-xl font-semibold tracking-tight text-[#481D53] whitespace-nowrap shrink-0 cursor-pointer"
          >
            SafeCircule
          </button>

          {/* Zone 2: 5 single-line text nav links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                    active
                      ? 'text-[#481D53] underline underline-offset-4 decoration-2'
                      : 'text-[#4D444D] hover:text-[#481D53]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setUrgentHelpOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#FFDAD6] text-[#93000A] hover:bg-[#BA1A1A] hover:text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Urgent Help</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[#D8CED6] bg-white text-[#1B1B1D] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile nav drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-[#D8CED6] bg-white px-6 py-4 flex flex-col gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`text-left px-3 py-2.5 rounded-md text-sm font-medium cursor-pointer ${
                    active
                      ? 'bg-[#EDDEEA] text-[#481D53]'
                      : 'text-[#1B1B1D] hover:bg-[#F6F3F5]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Workspace Context Bar (Account, Role Persona Switcher & Profile/Sign-In) */}
      <div className="bg-[#F6F3F5] border-b border-[#D8CED6]">
        <div className="max-w-[1200px] mx-auto px-6 py-2 flex flex-wrap items-center justify-between gap-4 text-xs text-[#4D444D]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[#1B1B1D]">
              {currentUser ? `${currentUser.alias}` : 'Guest Visitor'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {currentUser
                ? `${currentUser.activeRole.replace('_', ' ')} (${currentUser.age18Verified ? '18+ Verified' : 'Consent Pending'})`
                : 'Unauthenticated'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeTenant.name}</span>
            <span aria-hidden="true">·</span>
            <span className={activeTenant.isWithinStaffedHours ? 'text-[#156B56] font-medium' : 'text-[#8F4B14] font-medium'}>
              {activeTenant.isWithinStaffedHours
                ? `Staffed hours ${activeTenant.staffedHoursLabel}`
                : `Outside staffed hours (${activeTenant.staffedHoursLabel})`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5">
              <span className="text-[#4D444D]">Demo persona:</span>
              <select
                aria-label="Switch demo persona"
                value={currentUser?.id || ''}
                onChange={(e) => switchDemoPersona(e.target.value || null)}
                className="bg-white border border-[#D8CED6] rounded px-2 py-1 text-xs text-[#1B1B1D] font-medium cursor-pointer"
              >
                <option value="">Visitor (Signed out)</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.alias} ({u.activeRole})
                  </option>
                ))}
              </select>
            </label>

            {currentUser ? (
              <button
                type="button"
                onClick={() => navigate('profile')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#481D53] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Profile & Privacy</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('auth')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#481D53] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In / Register</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
