import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';
import { ReportCategory } from '../types/safecircule';

const CATEGORIES: ReportCategory[] = [
  'Boundary violation or unsolicited clinical advice',
  'Harassment or disrespectful conduct',
  'Off-platform contact solicitation',
  'Immediate safety concern',
];

export function ReportModal() {
  const { reportModalTarget, closeReportModal, submitSafetyReport, setUrgentHelpOpen } =
    useSafeCircule();
  const [category, setCategory] = useState<ReportCategory>(CATEGORIES[0]);
  const [details, setDetails] = useState('');
  const [alsoBlocked, setAlsoBlocked] = useState(true);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  if (!reportModalTarget) return null;

  const handleClose = () => {
    setSubmittedId(null);
    setDetails('');
    setCategory(CATEGORIES[0]);
    setAlsoBlocked(true);
    closeReportModal();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitSafetyReport({
      sessionId: reportModalTarget.sessionId,
      subjectId: reportModalTarget.subjectId,
      subjectAlias: reportModalTarget.subjectAlias,
      category,
      details,
      alsoBlocked,
    });
    setSubmittedId(res.reportId);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1B1B1D]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#D8CED6] rounded-xl max-w-md w-full p-6 flex flex-col gap-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="report-modal-title" className="font-display text-xl font-semibold text-[#1B1B1D]">
              Block & Submit Safety Report
            </h2>
            <p className="text-xs text-[#4D444D] mt-0.5">
              Subject: {reportModalTarget.subjectAlias} · Session {reportModalTarget.sessionId}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close report modal"
            className="w-9 h-9 rounded-md bg-[#F6F3F5] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-[#1B1B1D]">Report category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory)}
            disabled={!!submittedId}
            className="rounded-md border border-[#7F747E] bg-white px-3 py-2.5 text-sm text-[#1B1B1D]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        {category === 'Immediate safety concern' && (
          <div className="p-3 rounded-md bg-[#FFDAD6] text-[#93000A] text-xs flex flex-col gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Immediate safety disclosure</span>
            </div>
            <p>
              SafeCircule moderators review urgent reports within SLA, but we cannot dispatch emergency services. Share or call Tele-MANAS (14416) or Emergency (112) immediately if someone is in danger.
            </p>
            <button
              type="button"
              onClick={() => setUrgentHelpOpen(true)}
              className="self-start font-semibold underline cursor-pointer"
            >
              Open Verified Helplines
            </button>
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-[#1B1B1D]">Optional details</span>
          <textarea
            rows={3}
            maxLength={400}
            disabled={!!submittedId}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Share only what helps our Trust & Safety team review this case."
            className="rounded-md border border-[#7F747E] bg-white px-3 py-2 text-sm text-[#1B1B1D]"
          />
        </label>

        <label className="flex items-start gap-2.5 p-3 rounded-md bg-[#F6F3F5] border border-[#D8CED6] cursor-pointer">
          <input
            type="checkbox"
            checked={alsoBlocked}
            disabled={!!submittedId}
            onChange={(e) => setAlsoBlocked(e.target.checked)}
            className="mt-0.5 rounded border-[#7F747E] text-[#481D53]"
          />
          <span className="text-xs text-[#1B1B1D] leading-relaxed">
            <strong>Block this peer</strong> from future matching with my account (FR-CORE-08).
          </span>
        </label>

        {submittedId && (
          <div className="p-3.5 rounded-md bg-[#D8F3E9] text-[#00382B] text-sm">
            Report received (Case #{submittedId}){alsoBlocked ? ' and pair blocked' : ''}. Expected review SLA: within 2 hours during staffed coverage.
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D8CED6]">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 min-h-[40px] rounded-md border border-[#D8CED6] bg-white text-sm font-semibold text-[#1B1B1D] cursor-pointer"
          >
            {submittedId ? 'Done' : 'Cancel'}
          </button>
          {!submittedId && (
            <button
              type="submit"
              className="px-4 py-2 min-h-[40px] rounded-md bg-[#BA1A1A] text-white hover:bg-[#93000A] text-sm font-semibold cursor-pointer"
            >
              Submit & Block
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
