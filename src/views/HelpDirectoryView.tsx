import React, { useMemo, useState } from 'react';
import { Check, Copy, LifeBuoy, Phone, Search, ShieldAlert } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';
import { HelpCategory } from '../types/safecircule';

export function HelpDirectoryView() {
  const { helpEntries, navigate, setSupportModalOpen, showToast } = useSafeCircule();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | HelpCategory>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // FR-SAFE-02: Only approved, verified, non-stale entries appear in public directory
  const visibleEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return helpEntries.filter((entry) => {
      if (!entry.active || entry.stale) return false;
      const catMatch = category === 'all' || entry.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.purpose.toLowerCase().includes(q) ||
        entry.geography.toLowerCase().includes(q) ||
        entry.languages.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q)
      );
    });
  }, [helpEntries, query, category]);

  const handleCopy = (id: string, num: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(num).catch(() => {});
    }
    setCopiedId(id);
    showToast(`Copied ${num} to clipboard.`, 'info');
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  return (
    <main className="flex-1 max-w-[1120px] w-full mx-auto px-6 py-8 flex flex-col gap-6">
      {/* Explicit Non-Dispatch Banner */}
      <section className="bg-[#FFDAD6] text-[#93000A] border border-[#BA1A1A]/35 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-2xl">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="text-base font-bold">
              SafeCircule is not an emergency dispatch service
            </h1>
            <p className="text-sm mt-0.5 leading-relaxed">
              All entries below are human-verified from official India sources. Clicking Call opens your device dialer only on user action; Copy Number works on any device (FR-SAFE-03).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('talker')}
          className="px-4 py-2 min-h-[40px] rounded-md bg-white text-[#1B1B1D] border border-[#D8CED6] text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          Back to Talker Space
        </button>
      </section>

      {/* Search & Category Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[#7F747E] absolute left-3.5 top-3.5" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search helpline, language, or purpose..."
            aria-label="Search verified help directory"
            className="w-full pl-10 pr-4 py-2.5 min-h-[44px] rounded-md bg-white border border-[#7F747E] text-sm text-[#1B1B1D]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F6F3F5] border border-[#D8CED6] rounded-lg">
          {[
            { id: 'all' as const, label: 'All Verified' },
            { id: '24x7' as const, label: '24/7 Helplines' },
            { id: 'youth' as const, label: 'Youth & Adults' },
            { id: 'emergency' as const, label: 'Emergency' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setCategory(btn.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                category === btn.id
                  ? 'bg-[#481D53] text-white'
                  : 'text-[#4D444D] hover:text-[#1B1B1D]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Verified Entries Grid */}
      {visibleEntries.length === 0 ? (
        <div className="bg-white border border-[#D8CED6] rounded-lg p-8 text-center flex flex-col items-center gap-2">
          <p className="text-sm font-bold text-[#1B1B1D]">No matching verified entries</p>
          <p className="text-xs text-[#4D444D]">
            Clear your search filter to view all verified India helplines. Stale or unverified entries are hidden automatically.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="mt-2 px-4 py-2 rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {visibleEntries.map((entry) => (
            <article
              key={entry.id}
              className="h-full bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold text-[#1B1B1D]">{entry.name}</h2>
                  <span className="text-xs font-semibold text-[#156B56]">
                    Verified {entry.verifiedAt}
                  </span>
                </div>
                <p className="text-xs text-[#4D444D]">
                  {entry.source} · {entry.geography} · {entry.languages}
                </p>
                <p className="text-sm text-[#1B1B1D] mt-1 leading-relaxed">
                  {entry.purpose}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#D8CED6]">
                <span
                  className={`font-mono text-base font-medium tabular-nums ${
                    entry.category === 'emergency' ? 'text-[#BA1A1A]' : 'text-[#481D53]'
                  }`}
                >
                  {entry.displayNumber}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(entry.id, entry.number)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-md bg-[#F6F3F5] border border-[#D8CED6] text-[#481D53] hover:bg-[#EDDEEA] text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {copiedId === entry.id ? (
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
                    href={`tel:${entry.number}`}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-md text-white text-xs font-semibold whitespace-nowrap ${
                      entry.category === 'emergency'
                        ? 'bg-[#BA1A1A] hover:bg-[#93000A]'
                        : 'bg-[#481D53] hover:bg-[#61346B]'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Separate Platform Support Route (FR-SAFE-05) */}
      <section className="bg-[#F6F3F5] border border-[#D8CED6] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <LifeBuoy className="w-5 h-5 text-[#481D53] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-bold text-[#1B1B1D]">
              Account, privacy, or technical support (not emergency help)
            </h2>
            <p className="text-xs text-[#4D444D] mt-0.5">
              Submit a platform support request without sending chat transcripts.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSupportModalOpen(true)}
          className="px-4 py-2 min-h-[40px] rounded-md bg-white border border-[#D8CED6] text-[#481D53] hover:bg-[#EDDEEA] text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          Contact Platform Support
        </button>
      </section>
    </main>
  );
}
