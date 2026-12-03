import React, { useState } from 'react';
import { Check, Copy, Phone, ShieldAlert, X } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';

export function UrgentHelpModal() {
  const { urgentHelpOpen, setUrgentHelpOpen, helpEntries, navigate, showToast } = useSafeCircule();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!urgentHelpOpen) return null;

  const urgentItems = helpEntries
    .filter((h) => h.active && !h.stale && (h.number === '14416' || h.number === '112' || h.number === '18005990019'))
    .slice(0, 3);

  const handleCopy = (id: string, num: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(num).catch(() => {});
    }
    setCopiedId(id);
    showToast(`Copied ${num} to clipboard.`, 'info');
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1B1B1D]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="urgent-help-title"
    >
      <div className="bg-white border border-[#D8CED6] rounded-xl max-w-lg w-full p-6 flex flex-col gap-4 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#BA1A1A]">
            <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 id="urgent-help-title" className="font-display text-xl font-semibold text-[#1B1B1D]">
              Urgent Help & Verified Helplines
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setUrgentHelpOpen(false)}
            aria-label="Close urgent help dialog"
            className="w-9 h-9 rounded-md bg-[#F6F3F5] text-[#1B1B1D] hover:bg-[#EAE7E9] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm bg-[#FFDAD6] text-[#93000A] p-3.5 rounded-md leading-relaxed">
          SafeCircule is a peer-listening service and cannot dispatch emergency responders. If you are in immediate danger, please contact a verified helpline or local emergency service directly.
        </p>

        <div className="flex flex-col gap-2.5">
          {urgentItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md border border-[#D8CED6] bg-[#F6F3F5]"
            >
              <div>
                <p className="text-sm font-bold text-[#1B1B1D]">{item.name}</p>
                <p className="text-xs text-[#4D444D]">
                  {item.source} · Verified {item.verifiedAt}
                </p>
                <p className="font-mono text-sm font-medium text-[#481D53] tabular-nums mt-0.5">
                  {item.displayNumber}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(item.id, item.number)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-md bg-white border border-[#D8CED6] text-[#481D53] hover:bg-[#EDDEEA] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Number</span>
                    </>
                  )}
                </button>
                <a
                  href={`tel:${item.number}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-xs font-semibold whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Call</span>
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-[#D8CED6]">
          <button
            type="button"
            onClick={() => {
              setUrgentHelpOpen(false);
              navigate('help');
            }}
            className="text-sm font-semibold text-[#481D53] hover:underline cursor-pointer"
          >
            View full Help Directory →
          </button>
          <button
            type="button"
            onClick={() => setUrgentHelpOpen(false)}
            className="px-4 py-2 min-h-[40px] rounded-md bg-[#F6F3F5] border border-[#D8CED6] text-sm font-semibold text-[#1B1B1D] hover:bg-[#EAE7E9] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
