import React from 'react';
import { Compass, ArrowRight, LogOut, Eye } from 'lucide-react';

interface DemoShowcaseBannerProps {
  currentTourStepIndex: number;
  totalTourSteps: number;
  isTourOpen: boolean;
  onToggleTour: () => void;
  onOpenRequestAccess: () => void;
  onExitDemo: () => void;
}

export const DemoShowcaseBanner: React.FC<DemoShowcaseBannerProps> = ({
  currentTourStepIndex,
  totalTourSteps,
  isTourOpen,
  onToggleTour,
  onOpenRequestAccess,
  onExitDemo,
}) => {
  const stepDisplay = String(currentTourStepIndex + 1).padStart(2, '0');
  const totalDisplay = String(totalTourSteps).padStart(2, '0');

  return (
    <div
      id="live-demo-top-banner"
      role="region"
      aria-label="Interactive Live Demo Controls"
      className="bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 transition-colors"
    >
      <div className="max-w-[1920px] w-full mx-auto px-3 sm:px-5 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 text-xs">
          <Eye className="w-4 h-4 text-sky-400 shrink-0" />
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="font-semibold text-white whitespace-nowrap shrink-0">
              Interactive Live Demo
            </span>
            <span className="text-slate-500 hidden sm:inline">/</span>
            <span className="text-slate-300 truncate">
              Goodenough College Sample Estate · Read-Only Preview
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            id="demo-banner-tour-btn"
            type="button"
            onClick={onToggleTour}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isTourOpen
                ? 'bg-slate-800 border-slate-600 text-white'
                : 'bg-slate-800/70 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>{isTourOpen ? 'Hide Tour' : 'Guided Tour'}</span>
            <span className="font-mono tabular-nums text-[11px] text-slate-400">
              {stepDisplay}/{totalDisplay}
            </span>
          </button>

          <button
            id="demo-banner-request-access-btn"
            type="button"
            onClick={onOpenRequestAccess}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Request Access</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>

          <button
            id="demo-banner-exit-btn"
            type="button"
            onClick={onExitDemo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Exit Live Demo and return to the Sign-In screen"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Exit Demo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
