import React, { useEffect, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  X,
  Compass,
  CheckCircle2,
  Play,
  ArrowRight,
  Sparkles,
  PanelLeft,
  PanelRight,
} from 'lucide-react';
import {
  DemoTourStep,
  DemoTourTargetView,
  DemoTourTryActionId,
} from '../../data/liveDemoData';

interface DemoGuidedTourCardProps {
  isOpen: boolean;
  steps: DemoTourStep[];
  currentStepIndex: number;
  onSelectStep: (index: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
  onTryAction: (actionId: DemoTourTryActionId) => void;
  onOpenRequestAccess: () => void;
  isDemoMode?: boolean;
  companyName?: string;
}

const TARGET_TAB_ELEMENT_IDS: Record<DemoTourTargetView, string> = {
  home: 'view-home-btn',
  table: 'view-table-btn',
  'ppm-schedule': 'view-ppm-schedule-btn',
  'risk-intelligence': 'view-risk-intelligence-btn',
  contractors: 'view-contractors-btn',
  reactive: 'view-reactive-btn',
  callouts: 'view-callouts-btn',
  'my-jobs': 'view-my-jobs-btn',
  'data-hub': 'view-data-hub-btn',
  'customize-nav': 'view-more-menu-btn',
  changelog: 'view-changelog-btn',
};

const TARGET_TAB_POINTER_LABELS: Record<DemoTourTargetView, string> = {
  home: 'Home Dashboard',
  table: 'Asset Register',
  'ppm-schedule': 'PPM Schedule',
  'risk-intelligence': 'Risk & Compliance',
  contractors: 'Contractors & 24/7 Emergency',
  reactive: 'Reactive & Breakdowns',
  callouts: 'Contractor Callouts',
  'my-jobs': 'My Jobs Board',
  'data-hub': 'Data Hub',
  'customize-nav': 'More → Customize Navigation',
  changelog: 'Audit Change Log & Standards',
};

interface AnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const DemoGuidedTourCard: React.FC<DemoGuidedTourCardProps> = ({
  isOpen,
  steps,
  currentStepIndex,
  onSelectStep,
  onNext,
  onPrev,
  onClose,
  onTryAction,
  onOpenRequestAccess,
  isDemoMode = true,
  companyName,
}) => {
  // Always open collapsed as an unobtrusive interactive floating tab so the site is never covered
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [dockPosition, setDockPosition] = useState<'center' | 'left'>('center');
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);

  const step = steps[currentStepIndex];

  // Reset to compact floating tab whenever the tour is reopened
  useEffect(() => {
    if (!isOpen) {
      setIsExpanded(false);
    }
  }, [isOpen]);

  const updateAnchorPosition = useCallback(() => {
    if (!isOpen || !step || typeof window === 'undefined') {
      setAnchorRect(null);
      return;
    }

    const primaryId = TARGET_TAB_ELEMENT_IDS[step.targetView];
    const el =
      (primaryId ? document.getElementById(primaryId) : null) ||
      document.getElementById('view-more-menu-btn');

    if (!el) {
      setAnchorRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0 || rect.top < 0 || rect.top > 240) {
      setAnchorRect(null);
      return;
    }

    setAnchorRect({
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    });
  }, [isOpen, step]);

  useEffect(() => {
    if (!isOpen) {
      setAnchorRect(null);
      return;
    }

    updateAnchorPosition();

    const rafId = window.requestAnimationFrame(updateAnchorPosition);
    const timerId = window.setTimeout(updateAnchorPosition, 180);

    window.addEventListener('resize', updateAnchorPosition);
    window.addEventListener('scroll', updateAnchorPosition, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', updateAnchorPosition);
      window.removeEventListener('scroll', updateAnchorPosition, true);
    };
  }, [isOpen, currentStepIndex, updateAnchorPosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isExpanded) {
          setIsExpanded(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight' && currentStepIndex < steps.length - 1) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          onNext();
        }
      } else if (e.key === 'ArrowLeft' && currentStepIndex > 0) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          onPrev();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExpanded, currentStepIndex, steps.length, onClose, onNext, onPrev]);

  if (!isOpen || !step) return null;

  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === steps.length - 1;
  const pointerLabel = TARGET_TAB_POINTER_LABELS[step.targetView];

  const activeTryActionId =
    !isDemoMode && step.signedInTryActionId ? step.signedInTryActionId : step.tryActionId;
  const activeTryActionLabel =
    !isDemoMode && step.signedInTryActionLabel
      ? step.signedInTryActionLabel
      : step.tryActionLabel;

  const handleRunTryAction = (actionId: DemoTourTryActionId) => {
    // Automatically tuck back into the floating tab so opened modals or views stay completely clear
    setIsExpanded(false);
    onTryAction(actionId);
  };

  const dockPositionClass =
    dockPosition === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-3 sm:left-5 right-3 sm:right-auto';

  return (
    <>
      {/* Non-blocking Spotlight Ring around the active navigation tab */}
      {anchorRect && (
        <div
          aria-hidden="true"
          className="fixed z-30 pointer-events-none rounded-lg border-2 border-[#EA580C] dark:border-orange-400 shadow-[0_0_0_3px_rgba(234,88,12,0.16)] transition-all duration-200 hidden md:block"
          style={{
            left: `${anchorRect.left - 3}px`,
            top: `${anchorRect.top - 3}px`,
            width: `${anchorRect.width + 6}px`,
            height: `${anchorRect.height + 6}px`,
          }}
        />
      )}

      {/* Docked Interactive Floating Tab (bottom centre — stays clear of the bottom-right AI Helpdesk button) */}
      <aside
        aria-label="JAM College interactive guided tour tab"
        className={`fixed bottom-0 ${dockPositionClass} z-40 flex flex-col animate-fadeIn ${
          isExpanded
            ? 'w-[calc(100vw-1.5rem)] sm:w-[410px] max-h-[72vh]'
            : 'w-[calc(100vw-1.5rem)] sm:w-auto sm:max-w-[calc(100vw-14rem)]'
        }`}
      >
        {!isExpanded ? (
          /* Compact Interactive Floating Tab Bar */
          <div className="bg-[#0F172A] text-white border border-b-0 border-slate-700/90 rounded-t-xl shadow-2xl overflow-hidden">
            {/* Linear Progress Hairline */}
            <div className="h-0.5 w-full bg-slate-800">
              <div
                className="h-full bg-[#EA580C] transition-all duration-200"
                style={{ width: `${((currentStepIndex + 1) / steps.length) * 100}%` }}
              />
            </div>
            <div className="px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2">
              {/* Expandable Tab Trigger */}
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="flex items-center gap-2 min-w-0 text-left hover:bg-slate-800/80 rounded-lg px-2 py-1 -ml-1 transition-colors cursor-pointer group"
                title={`Expand full step guide & ${steps.length}-step jump bar`}
              >
                <div className="w-6 h-6 rounded-md bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                  <Compass className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono font-bold tabular-nums text-orange-300 shrink-0">
                      {step.stepNumber}/{String(steps.length).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-bold text-white truncate max-w-[140px] sm:max-w-[200px]">
                      {step.viewLabel}
                    </span>
                    <span className="hidden lg:inline text-[10px] text-slate-400 shrink-0">
                      · {step.pillar}
                    </span>
                  </div>
                  <span className="hidden sm:block text-[10px] text-slate-300 truncate max-w-[260px]">
                    {step.speedCue}
                  </span>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-orange-300 group-hover:text-orange-200 bg-slate-800/90 border border-slate-700 px-1.5 py-0.5 rounded shrink-0">
                  <span>Guide</span>
                  <ChevronUp className="w-3 h-3" />
                </span>
              </button>

              {/* Interactive Controls right inside the Floating Tab */}
              <div className="flex items-center gap-1.5 shrink-0">
                {activeTryActionId && activeTryActionLabel && (
                  <button
                    type="button"
                    onClick={() => handleRunTryAction(activeTryActionId)}
                    className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                    title={activeTryActionLabel}
                  >
                    <Play className="w-3 h-3 fill-current shrink-0" />
                    <span className="max-w-[175px] truncate">{activeTryActionLabel}</span>
                  </button>
                )}

                <div className="inline-flex items-center bg-slate-800/90 border border-slate-700 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={onPrev}
                    disabled={isFirst}
                    aria-label="Previous tour step"
                    title="Previous step"
                    className="p-1 rounded text-slate-200 hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={isLast ? (isDemoMode ? onOpenRequestAccess : onClose) : onNext}
                    aria-label={isLast ? 'Finish tour' : 'Next tour step'}
                    title={
                      isLast
                        ? isDemoMode
                          ? 'Request Workspace'
                          : 'Finish Tour'
                        : `Next: ${steps[currentStepIndex + 1]?.viewLabel}`
                    }
                    className="px-2 py-1 rounded text-[11px] font-semibold text-white hover:bg-slate-700 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span className="hidden sm:inline">
                      {isLast
                        ? isDemoMode
                          ? 'Request'
                          : 'Done'
                        : steps[currentStepIndex + 1]?.shortLabel}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close guided tour tab"
                  title="Hide tour (reopen anytime from the top bar)"
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Expanded Docked Floating Tab Drawer */
          <div className="bg-white dark:bg-slate-900 border border-b-0 border-slate-300 dark:border-slate-700 rounded-t-xl shadow-2xl flex flex-col overflow-hidden max-h-[75vh]">
            {/* Header Tab Strip — Deep Navy + Coral-Orange */}
            <div className="px-3.5 py-2.5 bg-[#0F172A] text-white flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="flex items-center gap-2 min-w-0 text-left cursor-pointer hover:opacity-90 transition-opacity"
                title="Minimize back to compact floating tab"
              >
                <div className="w-6 h-6 rounded-md bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                  <Compass className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-semibold tracking-tight truncate">
                  {isDemoMode ? 'Guided Workflow Tour' : 'Estates CAFM Walkthrough'}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-orange-300 shrink-0">
                  {step.stepNumber} / {String(steps.length).padStart(2, '0')}
                </span>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setDockPosition((prev) => (prev === 'center' ? 'left' : 'center'))}
                  aria-label={dockPosition === 'center' ? 'Dock tab to bottom left' : 'Dock tab to bottom centre'}
                  title={dockPosition === 'center' ? 'Move tab to bottom-left' : 'Move tab to bottom-centre'}
                  className="hidden sm:inline-flex p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
                >
                  {dockPosition === 'center' ? (
                    <PanelLeft className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRight className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  aria-label="Minimize to floating tab"
                  title="Minimize to floating tab"
                  className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close guided walkthrough"
                  className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors cursor-pointer"
                  title="Hide walkthrough (reopen anytime from the top bar)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Linear Progress Hairline */}
            <div className="h-1 w-full bg-slate-200 dark:bg-slate-800 shrink-0">
              <div
                className="h-full bg-[#EA580C] transition-all duration-200"
                style={{ width: `${((currentStepIndex + 1) / steps.length) * 100}%` }}
              />
            </div>

            {/* Clickable 11-Step Section Jump Strip */}
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="grid grid-cols-4 gap-1">
                {steps.map((s, idx) => {
                  const isActive = idx === currentStepIndex;
                  const isPast = idx < currentStepIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectStep(idx)}
                      aria-label={`Jump to step ${s.stepNumber}: ${s.viewLabel}`}
                      title={`${s.stepNumber}. ${s.viewLabel}`}
                      className={`px-1.5 py-1 rounded text-[10px] font-semibold transition-colors cursor-pointer truncate text-center ${
                        isActive
                          ? 'bg-[#EA580C] text-white shadow-2xs'
                          : isPast
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700'
                          : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {s.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Step Content */}
            <div className="p-4 space-y-3 overflow-y-auto">
              {/* Unboxed Section + Workflow Pillar Metadata */}
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5 min-w-0 truncate">
                  <span className="font-semibold text-[#EA580C] dark:text-orange-400 shrink-0">
                    {step.pillar}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{pointerLabel}</span>
                </div>
                <span className="shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {step.speedCue}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {step.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.goal}
                </p>
              </div>

              {/* Key Capabilities */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {step.highlights.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {item.label}:
                      </span>{' '}
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>

              {/* Outcome Summary */}
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Workflow impact:{' '}
                </span>
                {step.outcome}
              </div>

              {/* Interactive "Try It Live" Actions */}
              {(activeTryActionId && activeTryActionLabel) ||
              (step.secondaryTryActionId && step.secondaryTryActionLabel) ? (
                <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                  {activeTryActionId && activeTryActionLabel && (
                    <button
                      type="button"
                      onClick={() => handleRunTryAction(activeTryActionId)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span className="truncate">{activeTryActionLabel}</span>
                    </button>
                  )}

                  {step.secondaryTryActionId && step.secondaryTryActionLabel && (
                    <button
                      type="button"
                      onClick={() => handleRunTryAction(step.secondaryTryActionId!)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400 shrink-0" />
                      <span className="truncate">{step.secondaryTryActionLabel}</span>
                    </button>
                  )}
                </div>
              ) : null}

              {isDemoMode && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Interactive {companyName || 'JAM College'} sandbox: complete PPMs, test QR breakdowns, drag-and-drop your navigation bar, or export reports—everything resets cleanly on exit.
                </p>
              )}
            </div>

            {/* Footer Navigation Controls */}
            <div className="px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={onPrev}
                disabled={isFirst}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {currentStepIndex + 1} of {steps.length}
              </span>

              {isLast ? (
                isDemoMode ? (
                  <button
                    type="button"
                    onClick={onOpenRequestAccess}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                  >
                    <span>Request Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 transition-colors cursor-pointer"
                  >
                    <span>Finish Tour</span>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <span>Next: {steps[currentStepIndex + 1]?.shortLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
