import React, { useState } from 'react';
import { ContractorSupplier } from '../../types';
import { 
  X, 
  PhoneCall, 
  AlertTriangle, 
  Building2, 
  ShieldAlert, 
  Search, 
  Phone, 
  User, 
  Copy, 
  Check, 
  ExternalLink 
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

  if (!isOpen) return null;

  const handleCopyNumber = (id: string, number: string) => {
    navigator.clipboard.writeText(number);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Only display contractors that are active or have an emergency phone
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
      // Put Active first, then by company name
      if (a.status === 'Active' && b.status !== 'Active') return -1;
      if (a.status !== 'Active' && b.status === 'Active') return 1;
      return a.tradeCategory.localeCompare(b.tradeCategory);
    });

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex justify-end animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-directory-title"
    >
      <div 
        id="emergency-directory-container"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 border-l border-red-400/70 dark:border-red-900/80 shadow-2xl max-w-3xl w-full h-full flex flex-col animate-drawer-slide-in overflow-hidden"
      >
        {/* Header - Distinct High Visibility Alert Styling */}
        <div className="bg-red-900 text-white px-5 py-4 flex items-center justify-between border-b-2 border-red-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-800 text-white animate-pulse">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="emergency-directory-title" className="text-base font-black uppercase tracking-wider">
                  24/7 Out-of-Hours Emergency Directory
                </h2>
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-red-700 text-red-100 border border-red-600">
                  Estate Duty Escalation
                </span>
              </div>
              <p className="text-[11px] text-red-200 font-medium mt-0.5">
                Immediate dispatch lines for urgent estate incidents, plant breakdowns, and safety callouts
              </p>
            </div>
          </div>
          <button
            id="close-emergency-directory-btn"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-red-300 hover:text-white hover:bg-red-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Search Bar */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b-2 border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-2.5" />
            <input
              id="emergency-directory-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search trade (HVAC, Lift, Plumbing) or company..."
              className="w-full pl-9 pr-3 py-1.5 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-red-600 outline-none"
            />
          </div>
          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-2">
            <span>Showing {filtered.length} emergency lines</span>
            <span>•</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-black">All active contracts</span>
          </div>
        </div>

        {/* Directory Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {filtered.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-sm font-bold text-slate-500 dark:text-slate-400">No emergency contacts found matching "{search}".</p>
            </div>
          ) : (
            filtered.map((c) => {
              const isSuspended = c.status === 'Suspended';
              const isInactive = c.status === 'Inactive';

              return (
                <div
                  key={c.id}
                  id={`emergency-card-${c.id}`}
                  className={`rounded-xl p-4 transition-all ${
                    isSuspended 
                      ? 'bg-amber-50/50 dark:bg-amber-950/30 border-2 border-amber-300 dark:border-amber-800 opacity-80' 
                      : isInactive 
                      ? 'bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 opacity-70'
                      : 'bg-white dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 hover:border-red-300 dark:hover:border-red-700 hover:shadow-md'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    
                    {/* Left details */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                          {c.companyName}
                        </span>
                        <span className="px-2 py-0.5 rounded font-black text-[10px] uppercase bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
                          {c.tradeCategory}
                        </span>
                        <span className="px-1.5 py-0.2 rounded font-mono text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {c.accountNumber}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          c.status === 'Active'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                            : c.status === 'Suspended'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                        }`}>
                          {c.status}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 font-medium flex-wrap">
                        <span className="flex items-center gap-1 font-bold text-slate-800 dark:text-slate-200">
                          <User className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                          {c.primaryContactName}
                        </span>
                        <span>•</span>
                        <span>Office: <strong className="font-mono text-slate-800 dark:text-slate-200">{c.officePhone}</strong></span>
                        {c.slaLevel && (
                          <>
                            <span>•</span>
                            <span className="text-blue-900 dark:text-blue-300 font-bold">{c.slaLevel}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right: Emergency Hotline Action */}
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 rounded-lg px-3 py-2 text-right">
                        <span className="text-[9px] font-black uppercase text-red-800 dark:text-red-300 tracking-wider block">
                          24/7 Out-of-Hours Line
                        </span>
                        <span className="font-mono text-sm sm:text-base font-black text-red-900 dark:text-red-200 block">
                          {c.emergencyPhone}
                        </span>
                      </div>

                      {/* 1-Click Call Button */}
                      <a
                        id={`call-emergency-btn-${c.id}`}
                        href={`tel:${c.emergencyPhone.replace(/\s+/g, '')}`}
                        className="px-3.5 py-2.5 rounded-lg bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
                        title={`Call 24/7 Emergency Line: ${c.emergencyPhone}`}
                      >
                        <PhoneCall className="w-4 h-4 animate-bounce" />
                        <span>Call</span>
                      </a>

                      {/* Copy Number */}
                      <button
                        type="button"
                        onClick={() => handleCopyNumber(c.id, c.emergencyPhone)}
                        className="p-2.5 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Copy phone number to clipboard"
                      >
                        {copiedId === c.id ? (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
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

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/90 border-t-2 border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            College Security Duty Desk &bull; Out-of-Hours Emergency Protocol
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold uppercase transition hover:bg-slate-900 dark:hover:bg-slate-600 cursor-pointer"
          >
            Close Directory
          </button>
        </div>
      </div>
    </div>
  );
};
