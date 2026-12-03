import React, { useState } from 'react';
import { Download, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { useSafeCircule } from '../store/SafeCirculeContext';
import { UserAccount } from '../types/safecircule';

export function ProfilePrivacyView() {
  const {
    currentUser,
    navigate,
    consents,
    updateProfile,
    requestDataExport,
    requestAccountDeletion,
    signOut,
  } = useSafeCircule();

  const [alias, setAlias] = useState(currentUser?.alias || '');
  const [language, setLanguage] = useState<UserAccount['preferredLanguage']>(
    currentUser?.preferredLanguage || 'English'
  );
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [deletionResult, setDeletionResult] = useState<string | null>(null);

  if (!currentUser) {
    return (
      <main className="flex-1 max-w-[760px] w-full mx-auto px-6 py-12">
        <div className="bg-white border border-[#D8CED6] rounded-lg p-8 flex flex-col gap-4">
          <h1 className="font-display text-2xl font-semibold text-[#1B1B1D]">
            Sign in to view Profile & Privacy
          </h1>
          <p className="text-sm text-[#4D444D]">
            Manage your preferences, review consent timestamps, export your data, or request account deletion.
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

  const userConsents = consents.filter((c) => c.userId === currentUser.id);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErr(null);
    const res = updateProfile(alias, language);
    if (!res.ok) setProfileErr(res.error || 'Unable to save.');
  };

  const handleExport = () => {
    const json = requestDataExport();
    setExportPreview(json);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `safecircule-data-${currentUser.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeletion = () => {
    const res = requestAccountDeletion();
    setDeletionResult(res.message);
  };

  return (
    <main className="flex-1 max-w-[920px] w-full mx-auto px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D8CED6] pb-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-semibold text-[#1B1B1D]">
            Profile, Privacy & Data Rights
          </h1>
          <p className="text-sm text-[#4D444D] mt-0.5">
            Update permitted preferences, inspect consent records, or exercise export/deletion rights (FR-PROF-01, FR-AUTH-05).
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#D8CED6] bg-white hover:bg-[#F6F3F5] text-xs font-semibold text-[#1B1B1D] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Permitted Profile Fields */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-4"
        >
          <h2 className="text-lg font-bold text-[#1B1B1D]">Editable Preferences</h2>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[#1B1B1D]">Display Alias</span>
            <input
              type="text"
              maxLength={24}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              className="px-3.5 py-2 min-h-[42px] rounded-md border border-[#7F747E] text-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[#1B1B1D]">Preferred Language</span>
            <select
              value={language}
              onChange={(e) =>
                setLanguage(e.target.value as UserAccount['preferredLanguage'])
              }
              className="px-3.5 py-2 min-h-[42px] rounded-md border border-[#7F747E] text-sm"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Any">Any</option>
            </select>
          </label>
          {profileErr && <p className="text-xs text-[#BA1A1A]">{profileErr}</p>}
          <button
            type="submit"
            className="self-start px-5 py-2 min-h-[40px] rounded-md bg-[#481D53] text-white text-xs font-semibold cursor-pointer"
          >
            Save Preferences
          </button>
        </form>

        {/* Protected Non-Editable System Fields (FR-PROF-01) */}
        <section className="bg-[#F6F3F5] border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[#481D53]">
            <ShieldCheck className="w-5 h-5" />
            <h2 className="text-lg font-bold text-[#1B1B1D]">
              Protected Security Fields (Read-Only)
            </h2>
          </div>
          <dl className="flex flex-col gap-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-[#D8CED6]">
              <dt className="text-[#4D444D]">Account ID</dt>
              <dd className="font-mono font-medium text-[#1B1B1D]">{currentUser.id}</dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#D8CED6]">
              <dt className="text-[#4D444D]">Tenant Boundary</dt>
              <dd className="font-mono font-medium text-[#1B1B1D]">{currentUser.tenantId}</dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#D8CED6]">
              <dt className="text-[#4D444D]">18+ Eligibility</dt>
              <dd className="font-semibold text-[#156B56]">
                {currentUser.age18Verified ? 'Verified' : 'Pending'}
              </dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#D8CED6]">
              <dt className="text-[#4D444D]">Assigned Roles</dt>
              <dd className="font-medium text-[#1B1B1D]">{currentUser.roles.join(', ')}</dd>
            </div>
            <div className="flex justify-between py-1.5">
              <dt className="text-[#4D444D]">Account Status</dt>
              <dd className="font-semibold text-[#1B1B1D] capitalize">
                {currentUser.status.replace('_', ' ')}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Consent Ledger */}
      <section className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-3">
        <h2 className="text-base font-bold text-[#1B1B1D]">Consent & Notice Records</h2>
        {userConsents.length === 0 ? (
          <p className="text-xs text-[#4D444D]">No consent records found yet.</p>
        ) : (
          <div className="divide-y divide-[#D8CED6] text-xs">
            {userConsents.map((c) => (
              <div key={c.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                <span className="font-medium text-[#1B1B1D]">
                  {c.noticeTitle} ({c.version})
                </span>
                <span className="font-mono text-[#4D444D] tabular-nums">{c.acceptedAt}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Data Export & Account Deletion */}
      <section className="bg-white border border-[#D8CED6] rounded-lg p-6 flex flex-col gap-4">
        <h2 className="text-base font-bold text-[#1B1B1D]">Data Export & Account Deletion</h2>
        <p className="text-xs text-[#4D444D] leading-relaxed">
          Request a copy of your account metadata and consent records, or request account deletion. Note: If your account is linked to an open safety report, retention exceptions apply until case resolution (FR-AUTH-05).
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md border border-[#D8CED6] bg-[#F6F3F5] hover:bg-[#EDDEEA] text-xs font-semibold text-[#481D53] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Data Export (JSON)</span>
          </button>

          <button
            type="button"
            onClick={handleDeletion}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-md bg-[#FFDAD6] text-[#93000A] hover:bg-[#BA1A1A] hover:text-white text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Request Account Deletion</span>
          </button>
        </div>

        {deletionResult && (
          <div className="p-3.5 rounded-md bg-[#FEF3C7] text-[#1B1B1D] text-xs">
            <strong>Deletion request status:</strong> {deletionResult}
          </div>
        )}

        {exportPreview && (
          <pre className="p-4 rounded-md bg-[#F6F3F5] border border-[#D8CED6] font-mono text-xs overflow-x-auto max-h-56 text-[#1B1B1D]">
            {exportPreview}
          </pre>
        )}
      </section>
    </main>
  );
}
