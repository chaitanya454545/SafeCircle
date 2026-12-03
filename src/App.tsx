/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { X } from 'lucide-react';
import { SafeCirculeProvider, useSafeCircule } from './store/SafeCirculeContext';
import { TopNav } from './components/TopNav';
import { Footer } from './components/Footer';
import { UrgentHelpModal } from './components/UrgentHelpModal';
import { ReportModal } from './components/ReportModal';
import { SupportModal } from './components/SupportModal';
import { LandingView } from './views/LandingView';
import { AuthConsentView } from './views/AuthConsentView';
import { TalkerSpaceView } from './views/TalkerSpaceView';
import { ListenerPortalView } from './views/ListenerPortalView';
import { HelpDirectoryView } from './views/HelpDirectoryView';
import { ModeratorConsoleView } from './views/ModeratorConsoleView';
import { ProfilePrivacyView } from './views/ProfilePrivacyView';

function SafeCirculeShell() {
  const { route, toast, dismissToast } = useSafeCircule();

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8FA] text-[#1B1B1D]">
      <TopNav />

      {route === 'landing' && <LandingView />}
      {route === 'auth' && <AuthConsentView />}
      {route === 'talker' && <TalkerSpaceView />}
      {route === 'listener' && <ListenerPortalView />}
      {route === 'help' && <HelpDirectoryView />}
      {route === 'moderator' && <ModeratorConsoleView />}
      {route === 'profile' && <ProfilePrivacyView />}

      <Footer />

      {/* Modals */}
      <UrgentHelpModal />
      <ReportModal />
      <SupportModal />

      {/* Live Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-lg border shadow-lg flex items-center justify-between gap-3 text-xs font-medium ${
            toast.tone === 'error'
              ? 'bg-[#FFDAD6] border-[#BA1A1A] text-[#93000A]'
              : toast.tone === 'success'
              ? 'bg-[#D8F3E9] border-[#156B56] text-[#00382B]'
              : 'bg-white border-[#D8CED6] text-[#1B1B1D]'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <SafeCirculeProvider>
      <SafeCirculeShell />
    </SafeCirculeProvider>
  );
}
