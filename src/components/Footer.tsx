import React from 'react';
import { useSafeCircule } from '../store/SafeCirculeContext';

export function Footer() {
  const { navigate, setSupportModalOpen, resetAllDemoData } = useSafeCircule();

  return (
    <footer className="bg-[#FBF8FA] border-t border-[#D8CED6] py-6 mt-auto">
      <div className="max-w-[1200px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-[#4D444D]">
          SafeCircule Pilot · Peer listening for adults (18+) in India · Not a clinical or emergency service.
        </p>
        <div className="flex flex-wrap items-center gap-5 text-sm font-medium">
          <button
            type="button"
            onClick={() => navigate('help')}
            className="text-[#481D53] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Verified Helplines
          </button>
          <button
            type="button"
            onClick={() => navigate('auth')}
            className="text-[#4D444D] hover:text-[#481D53] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Privacy & Consent
          </button>
          <button
            type="button"
            onClick={() => setSupportModalOpen(true)}
            className="text-[#4D444D] hover:text-[#481D53] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Platform Support
          </button>
          <button
            type="button"
            onClick={() => navigate('moderator')}
            className="text-[#4D444D] hover:text-[#481D53] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Trust & Safety
          </button>
          <button
            type="button"
            onClick={resetAllDemoData}
            className="text-[#4D444D] hover:text-[#BA1A1A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset Demo
          </button>
        </div>
      </div>
    </footer>
  );
}
