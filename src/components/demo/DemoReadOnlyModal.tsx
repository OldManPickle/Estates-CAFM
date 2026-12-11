import React from 'react';
import { Lock, X, ArrowRight, ShieldCheck } from 'lucide-react';

interface DemoReadOnlyModalProps {
  isOpen: boolean;
  attemptedAction: string;
  onClose: () => void;
  onRequestAccess: () => void;
}

export const DemoReadOnlyModal: React.FC<DemoReadOnlyModalProps> = ({
  isOpen,
  attemptedAction,
  onClose,
  onRequestAccess,
}) => {
  if (!isOpen) return null;

  return (
    <div
      id="demo-readonly-guard-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-readonly-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="demo-readonly-title"
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                Read-Only Interactive Demo
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Goodenough College sample environment
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            You clicked to <span className="font-semibold text-slate-900 dark:text-white">{attemptedAction}</span>. To keep this live Goodenough College showcase pristine for every visitor, editing and saving changes are disabled in demo mode.
          </p>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>
              In a private Estates CAFM tenant workspace, your estates team receives full read/write control, isolated company data, role-based PIN login, real-time cloud sync, and audit change logs.
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            You can continue searching, filtering, inspecting QR Asset Passports, and downloading sample PDF or Excel compliance reports freely.
          </p>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex items-center justify-end gap-2.5">
          <button
            id="demo-readonly-continue-btn"
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Continue Exploring
          </button>
          <button
            id="demo-readonly-request-access-btn"
            type="button"
            onClick={() => {
              onClose();
              onRequestAccess();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Request Access</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
