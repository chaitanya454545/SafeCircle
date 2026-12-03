import React, { useState } from 'react';
import { LifeBuoy, X } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';

export function SupportModal() {
  const { supportModalOpen, setSupportModalOpen, submitSupportTicket, setUrgentHelpOpen } =
    useSafeCircule();
  const [category, setCategory] = useState('Account or login recovery');
  const [message, setMessage] = useState('');
  const [ticketId, setTicketId] = useState<string | null>(null);

  if (!supportModalOpen) return null;

  const handleClose = () => {
    setTicketId(null);
    setMessage('');
    setSupportModalOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const id = submitSupportTicket(category, message.trim());
    setTicketId(id);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1B1B1D]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#D8CED6] rounded-xl max-w-md w-full p-6 flex flex-col gap-4 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-[#481D53]">
            <LifeBuoy className="w-5 h-5 shrink-0" />
            <h2 id="support-modal-title" className="font-display text-xl font-semibold text-[#1B1B1D]">
              Platform Support Route
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close support dialog"
            className="w-9 h-9 rounded-md bg-[#F6F3F5] inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#4D444D] bg-[#F6F3F5] p-3 rounded-md border border-[#D8CED6]">
          Separate from emergency help (FR-SAFE-05). Submit only technical, account, or feedback context—do not paste private chat transcripts here. Expected response: 1 business day during staffed hours.{' '}
          <button
            type="button"
            onClick={() => {
              handleClose();
              setUrgentHelpOpen(true);
            }}
            className="text-[#BA1A1A] font-semibold underline cursor-pointer"
          >
            Need urgent help instead?
          </button>
        </p>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-[#1B1B1D]">Support topic</span>
          <select
            value={category}
            disabled={!!ticketId}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-[#7F747E] bg-white px-3 py-2 text-sm text-[#1B1B1D]"
          >
            <option>Account or login recovery</option>
            <option>Data export or deletion inquiry</option>
            <option>Technical bug or connection issue</option>
            <option>Listener application inquiry</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-[#1B1B1D]">Selected context</span>
          <textarea
            rows={3}
            required
            disabled={!!ticketId}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your account or technical question..."
            className="rounded-md border border-[#7F747E] bg-white px-3 py-2 text-sm text-[#1B1B1D]"
          />
        </label>

        {ticketId && (
          <div className="p-3 rounded-md bg-[#D8F3E9] text-[#00382B] text-sm">
            Support request #{ticketId} received. Neutral email acknowledgement queued.
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D8CED6]">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 min-h-[40px] rounded-md border border-[#D8CED6] bg-white text-sm font-semibold cursor-pointer"
          >
            {ticketId ? 'Close' : 'Cancel'}
          </button>
          {!ticketId && (
            <button
              type="submit"
              className="px-4 py-2 min-h-[40px] rounded-md bg-[#481D53] text-white hover:bg-[#61346B] text-sm font-semibold cursor-pointer"
            >
              Submit Support Request
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
