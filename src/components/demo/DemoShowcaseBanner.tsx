import React from 'react';
import { Compass, ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';

interface DemoShowcaseBannerProps {
  currentTourStepIndex: number;
  totalTourSteps: number;
  isTourOpen: boolean;
  onToggleTour: () => void;
  onResetDemo?: () => void;
  onOpenRequestAccess: () => void;
  onExitDemo: () => void;
}

export const DemoShowcaseBanner: React.FC<DemoShowcaseBannerProps> = ({
  currentTourStepIndex,
  totalTourSteps,
  isTourOpen,
  onToggleTour,
  onResetDemo,
  onOpenRequestAccess,
  onExitDemo,
}) => {
  return (
    <div
      id="demo-showcase-banner"
      className="bg-[#0F172A] text-white border-b border-slate-800"
    >
      <div className="max-w-[1920px] mx-auto px-3 sm:px-5 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Left Context */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-semibold text-white whitespace-nowrap">
            JAM College · Live Interactive Sandbox
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
            |
          </span>
          <span className="text-slate-300 hidden md:inline truncate">
            Fast, clean workflow sandbox — sign off PPMs, test QR breakdowns, drag-and-drop your nav bar, or export PDFs. Changes reset on exit.
          </span>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onToggleTour}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isTourOpen
                ? 'bg-[#EA580C] text-white hover:bg-[#C2410C]'
                : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isTourOpen
                ? `Walkthrough (${currentTourStepIndex + 1}/${totalTourSteps})`
                : `Resume Tour (${currentTourStepIndex + 1}/${totalTourSteps})`}
            </span>
          </button>

          {onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset JAM College sandbox back to its fresh starting state"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenRequestAccess}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-white hover:bg-slate-100 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Request Workspace</span>
            <ArrowRight className="w-3 h-3 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onExitDemo}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Overview</span>
          </button>
        </div>
      </div>
    </div>
  );
};
