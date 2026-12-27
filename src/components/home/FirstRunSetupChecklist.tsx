import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Sparkles,
  ArrowRight,
  X,
  Building2,
  Users,
  Wrench,
  FileCheck2,
  Receipt,
} from 'lucide-react';
import type { WorkspaceViewId } from './HomeOverviewView';

interface FirstRunSetupChecklistProps {
  companyId: string;
  companyName: string;
  assetsCount: number;
  contractorsCount: number;
  documentsCount: number;
  onNavigateView: (view: WorkspaceViewId) => void;
  onOpenNewAsset: () => void;
}

const DISMISS_STORAGE_PREFIX = 'estates_cafm_first_run_checklist_dismissed_v1:';

export const FirstRunSetupChecklist: React.FC<FirstRunSetupChecklistProps> = ({
  companyId,
  companyName,
  assetsCount,
  contractorsCount,
  documentsCount,
  onNavigateView,
  onOpenNewAsset,
}) => {
  const storageKey = `${DISMISS_STORAGE_PREFIX}${companyId}`;
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });

  // Only show for genuinely new/sparse workspaces (avoid cluttering mature estates)
  if (dismissed || (assetsCount >= 5 && contractorsCount >= 2 && documentsCount >= 1)) {
    return null;
  }

  const steps = [
    {
      id: 'asset',
      title: 'Add your first plant asset (or import Excel/CSV)',
      detail: 'Populate your Asset Register & generate printable plant-room QR stickers.',
      done: assetsCount > 0,
      actionLabel: 'Add First Asset',
      icon: Building2,
      onClick: onOpenNewAsset,
    },
    {
      id: 'contractors',
      title: 'Add your key maintenance contractors',
      detail: 'Store 24/7 emergency callout numbers for HVAC, Fire, Lifts & Water Hygiene.',
      done: contractorsCount > 0,
      actionLabel: 'Open Contractors',
      icon: Wrench,
      onClick: () => onNavigateView('contractors'),
    },
    {
      id: 'vault',
      title: 'Upload your first statutory certificate',
      detail: 'Store Gas Safe, EICR, LOLER, or Legionella PDFs in the Document Vault.',
      done: documentsCount > 0,
      actionLabel: 'Open Vault',
      icon: FileCheck2,
      onClick: () => onNavigateView('document-vault'),
    },
    {
      id: 'team',
      title: 'Share your private Company Code with staff',
      detail: 'Review team handles, 6-digit PIN access, and live per-user Stripe billing.',
      done: false,
      actionLabel: 'Users & Billing',
      icon: Users,
      onClick: () => onNavigateView('users'),
    },
    {
      id: 'finance',
      title: 'Review UK Finance Cost Code budgets',
      detail: 'Customise your annual maintenance budgets and delegated PO spend limits.',
      done: false,
      actionLabel: 'Job Costing',
      icon: Receipt,
      onClick: () => onNavigateView('job-costing'),
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <section
      id="first-run-setup-checklist"
      className="bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/70 rounded-xl p-4 sm:p-5 shadow-2xs space-y-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-700 dark:text-blue-300 shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Get {companyName} Ready in 5 Minutes
              </h3>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800">
                {completedCount}/{steps.length} done
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Quick setup steps to get your compliance register, contractors, and team operational.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
          aria-label="Dismiss setup checklist"
          title="Dismiss checklist"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <button
              key={step.id}
              type="button"
              onClick={step.onClick}
              className={`group text-left p-3 rounded-lg border transition cursor-pointer flex flex-col justify-between gap-2.5 ${
                step.done
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
                  : 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200/80 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700 hover:bg-white dark:hover:bg-slate-900'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Icon
                    className={`w-4 h-4 ${
                      step.done
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-blue-700 dark:text-blue-400'
                    }`}
                  />
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                  {step.title}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {step.detail}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                <span>{step.done ? 'Completed' : step.actionLabel}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
