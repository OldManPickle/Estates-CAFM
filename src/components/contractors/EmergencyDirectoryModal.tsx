import React, { useState } from 'react';
import { ContractorSupplier } from '../../types';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import {
  X,
  PhoneCall,
  Search,
  User,
  Copy,
  Check,
  Maximize2,
  Minimize2,
} from 'lucide-react';

interface EmergencyDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  contractors: ContractorSupplier[];
}

export const EmergencyDirectoryModal: React.FC<EmergencyDirectoryModalProps> = ({
  isOpen,
  onClose,
  contractors,
}) => {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);

  if (!isOpen) return null;

  const handleCopyNumber = (id: string, number: string) => {
    navigator.clipboard.writeText(number);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filtered = contractors
    .filter((c) => {
      const q = search.toLowerCase().trim();
      if (!q) return true;
      return (
        c.companyName.toLowerCase().includes(q) ||
        c.tradeCategory.toLowerCase().includes(q) ||
        c.primaryContactName.toLowerCase().includes(q) ||
        c.emergencyPhone.toLowerCase().includes(q) ||
        c.accountNumber.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.status === 'Active' && b.status !== 'Active') return -1;
      if (a.status !== 'Active' && b.status === 'Active') return 1;
      return a.tradeCategory.localeCompare(b.tradeCategory);
    });

  return (
    <SlideOverDrawer
      panelId="emergency-directory-container"
      size="3xl"
      isMaximized={isMaximized}
      ariaLabelledBy="emergency-directory-title"
      onClose={onClose}
    >
      {/* Unified Dark Drawer Header */}
      <header className="shrink-0 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 px-5 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 flex items-center justify-center shrink-0 mt-0.5">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] font-mono text-slate-400">
                <span className="font-semibold text-rose-400">
                  24/7 OUT-OF-HOURS ESCALATION
                </span>
                <span className="text-slate-600">·</span>
                <span className="tabular-nums text-slate-300">
                  {filtered.length} emergency line{filtered.length === 1 ? '' : 's'}
                </span>
              </div>
              <h2
                id="emergency-directory-title"
                className="text-base font-bold tracking-tight text-white leading-snug"
              >
                Emergency Contractor Directory
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
              aria-label={isMaximized ? 'Restore drawer width' : 'Expand drawer'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              id="close-emergency-directory-btn"
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Search Toolbar */}
      <div className="shrink-0 px-5 sm:px-6 py-3 bg-slate-50/70 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            id="emergency-directory-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trade (HVAC, Lift, Plumbing) or company..."
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-600/15 outline-none transition-colors"
          />
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 shrink-0">
          <span className="font-mono tabular-nums">{filtered.length} shown</span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="font-medium text-emerald-700 dark:text-emerald-400">
            Active contracts first
          </span>
        </div>
      </div>

      {/* Directory List */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6 py-5 space-y-3 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300">
        {filtered.length === 0 ? (
          <div className="p-8 text-center bg-slate-50/70 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No emergency contacts found matching &ldquo;{search}&rdquo;.
            </p>
          </div>
        ) : (
          filtered.map((c) => {
            const isSuspended = c.status === 'Suspended';
            const isInactive = c.status === 'Inactive';

            return (
              <div
                key={c.id}
                id={`emergency-card-${c.id}`}
                className={`rounded-xl p-4 border transition-colors ${
                  isSuspended
                    ? 'bg-amber-50/50 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/80 opacity-85'
                    : isInactive
                    ? 'bg-slate-50/80 dark:bg-slate-800/30 border-slate-200 dark:border-slate-800 opacity-75'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  {/* Left Details */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-xs">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {c.companyName}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        {c.tradeCategory}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {c.accountNumber}
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={`font-semibold ${
                          c.status === 'Active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : c.status === 'Suspended'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{c.primaryContactName}</span>
                      </span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span>
                        Office:{' '}
                        <strong className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                          {c.officePhone}
                        </strong>
                      </span>
                      {c.slaLevel && (
                        <>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-slate-700 dark:text-slate-300">{c.slaLevel}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: 24/7 Line & Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="px-3 py-1.5 rounded-lg bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 text-right">
                      <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 block leading-tight">
                        24/7 Emergency
                      </span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-rose-950 dark:text-rose-100 block">
                        {c.emergencyPhone}
                      </span>
                    </div>

                    <a
                      id={`call-emergency-btn-${c.id}`}
                      href={`tel:${c.emergencyPhone.replace(/\s+/g, '')}`}
                      className="px-3.5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                      title={`Call 24/7 Emergency Line: ${c.emergencyPhone}`}
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleCopyNumber(c.id, c.emergencyPhone)}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                      title="Copy phone number"
                      aria-label="Copy phone number"
                    >
                      {copiedId === c.id ? (
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Sticky Footer — matching CAFM Editor */}
      <footer className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex items-center justify-between gap-3">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Estates Duty Desk · Out-of-Hours Emergency Protocol
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          Close Directory
        </button>
      </footer>
    </SlideOverDrawer>
  );
};
