import React from 'react';
import { ArrowLeft, ArrowRight, Compass, RotateCcw } from 'lucide-react';

export type DemoRbacPreviewMode = 'admin' | 'engineer' | 'standard_user' | 'client_approver';

interface DemoShowcaseBannerProps {
  currentTourStepIndex: number;
  totalTourSteps: number;
  isTourOpen: boolean;
  onToggleTour: () => void;
  onResetDemo?: () => void;
  onOpenRequestAccess: () => void;
  onExitDemo: () => void;
  // Unified RBAC preview controls (collapsed into one slim 36px top ribbon)
  demoRbacPreview?: DemoRbacPreviewMode;
  onSwitchDemoRbac?: (mode: DemoRbacPreviewMode) => void;
  demoAllowSelfAssign?: boolean;
  onToggleEngineerSelfAssign?: (next: boolean) => void;
}

const ROLE_OPTIONS: Array<{ id: DemoRbacPreviewMode; label: string; shortLabel: string }> = [
  { id: 'admin', label: 'Admin', shortLabel: 'Admin' },
  { id: 'engineer', label: 'Engineer', shortLabel: 'Engineer' },
  { id: 'standard_user', label: 'Standard User', shortLabel: 'Standard' },
  { id: 'client_approver', label: 'Standard + Client Approver', shortLabel: 'Client Approver' },
];

export const DemoShowcaseBanner: React.FC<DemoShowcaseBannerProps> = ({
  currentTourStepIndex,
  totalTourSteps,
  isTourOpen,
  onToggleTour,
  onResetDemo,
  onOpenRequestAccess,
  onExitDemo,
  demoRbacPreview = 'admin',
  onSwitchDemoRbac,
  demoAllowSelfAssign = false,
  onToggleEngineerSelfAssign,
}) => {
  return (
    <div
      id="demo-showcase-banner"
      className="bg-[#F3F4F6] dark:bg-slate-950 text-[#111827] dark:text-slate-200 border-b border-[#E5E7EB] dark:border-slate-800 shrink-0"
    >
      <div
        id="demo-rbac-role-bar"
        className="max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-6 min-h-[36px] py-1 flex flex-wrap items-center justify-between gap-2 text-[11px]"
      >
        {/* Left: Sandbox Label + Inline RBAC Role Preview Switcher */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827] dark:text-white whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span>JAM College · Live Demo</span>
          </span>

          {onSwitchDemoRbac && (
            <>
              <span className="text-[#D1D5DB] dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                |
              </span>
              <div className="inline-flex items-center gap-1 flex-wrap" role="group" aria-label="RBAC Role Preview">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280] dark:text-slate-400 mr-0.5 hidden xl:inline">
                  Role:
                </span>
                {ROLE_OPTIONS.map((opt) => {
                  const isSelected = demoRbacPreview === opt.id;
                  return (
                    <button
                      key={opt.id}
                      id={`demo-rbac-switch-${opt.id}`}
                      type="button"
                      onClick={() => onSwitchDemoRbac(opt.id)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#111827] dark:bg-white text-white dark:text-slate-950 border-[#111827] dark:border-white'
                          : 'bg-white dark:bg-slate-900 text-[#4B5563] dark:text-slate-300 border-[#E5E7EB] dark:border-slate-700 hover:text-[#111827] dark:hover:text-white'
                      }`}
                    >
                      <span className="hidden 2xl:inline">{opt.label}</span>
                      <span className="2xl:hidden">{opt.shortLabel}</span>
                    </button>
                  );
                })}

                {onToggleEngineerSelfAssign && (
                  <button
                    id="demo-rbac-toggle-self-assign"
                    type="button"
                    onClick={() => onToggleEngineerSelfAssign(!demoAllowSelfAssign)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      demoAllowSelfAssign
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                        : 'bg-white dark:bg-slate-900 text-[#6B7280] dark:text-slate-400 border-[#E5E7EB] dark:border-slate-700 hover:text-[#111827] dark:hover:text-white'
                    }`}
                    title="Toggle tenant-level allowEngineerSelfAssign setting (default OFF)"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        demoAllowSelfAssign ? 'bg-amber-500' : 'bg-slate-400'
                      }`}
                    />
                    <span>
                      Self-Assign: <strong>{demoAllowSelfAssign ? 'ON' : 'OFF'}</strong>
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right: Compact Tour, Reset, Request Workspace & Exit */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onToggleTour}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer border ${
              isTourOpen
                ? 'bg-[#EA580C] text-white border-[#EA580C] hover:bg-[#C2410C]'
                : 'bg-white dark:bg-slate-900 text-[#374151] dark:text-slate-200 border-[#E5E7EB] dark:border-slate-700 hover:bg-[#F8F9FA] dark:hover:bg-slate-800'
            }`}
          >
            <Compass className="w-3 h-3 shrink-0" />
            <span>
              {isTourOpen
                ? `Tour (${currentTourStepIndex + 1}/${totalTourSteps})`
                : `Tour (${currentTourStepIndex + 1}/${totalTourSteps})`}
            </span>
          </button>

          {onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset JAM College sandbox back to its fresh starting state"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-[#4B5563] dark:text-slate-300 hover:text-[#111827] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenRequestAccess}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#111827] hover:bg-black dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Request Workspace</span>
            <ArrowRight className="w-3 h-3 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onExitDemo}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-[#4B5563] dark:text-slate-300 hover:text-[#111827] dark:hover:text-white hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
};
