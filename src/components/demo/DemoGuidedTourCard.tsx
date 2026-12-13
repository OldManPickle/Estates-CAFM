import React, { useEffect, useState, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
  Compass,
  CheckCircle2,
  Play,
  ArrowRight,
  Sparkles,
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
  'risk-intelligence': 'view-more-menu-btn',
  contractors: 'view-more-menu-btn',
  callouts: 'view-callouts-btn',
  'my-jobs': 'view-my-jobs-btn',
  changelog: 'view-more-menu-btn',
};

const TARGET_TAB_POINTER_LABELS: Record<DemoTourTargetView, string> = {
  home: 'Home Dashboard',
  table: 'Asset Register',
  'ppm-schedule': 'PPM Schedule',
  'risk-intelligence': 'More → Risk & Compliance',
  contractors: 'More → Contractors',
  callouts: 'Reactive Callouts',
  'my-jobs': 'My Jobs Board',
  changelog: 'More → Audit Change Log',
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
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const step = steps[currentStepIndex];

  const updateAnchorPosition = useCallback(() => {
    if (!isOpen || !step || typeof window === 'undefined') {
      setAnchorRect(null);
      return;
    }

    setViewportWidth(window.innerWidth);
    const targetId = TARGET_TAB_ELEMENT_IDS[step.targetView];
    const el = targetId ? document.getElementById(targetId) : null;

    if (!el) {
      setAnchorRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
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
        onClose();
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
  }, [isOpen, currentStepIndex, steps.length, onClose, onNext, onPrev]);

  if (!isOpen || !step) return null;

  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === steps.length - 1;

  const isWideViewport = viewportWidth >= 768;
  const cardWidth = Math.min(460, Math.max(320, viewportWidth - 32));
  const horizontalMargin = 16;

  let cardStyle: React.CSSProperties | undefined;
  let arrowOffsetLeft = 36;
  let useAnchoredPopover = false;

  if (anchorRect && isWideViewport && anchorRect.top >= 0 && anchorRect.top < 280) {
    useAnchoredPopover = true;
    const anchorCenterX = anchorRect.left + anchorRect.width / 2;
    const idealLeft = anchorCenterX - cardWidth / 2;
    const clampedLeft = Math.max(
      horizontalMargin,
      Math.min(viewportWidth - cardWidth - horizontalMargin, idealLeft)
    );
    const cardTop = Math.max(12, anchorRect.top + anchorRect.height + 16);
    arrowOffsetLeft = Math.max(24, Math.min(cardWidth - 24, anchorCenterX - clampedLeft));

    cardStyle = {
      position: 'fixed',
      top: `${cardTop}px`,
      left: `${clampedLeft}px`,
      width: `${cardWidth}px`,
      maxHeight: `calc(100vh - ${Math.ceil(cardTop) + 20}px)`,
    };
  }

  const pointerLabel = TARGET_TAB_POINTER_LABELS[step.targetView];

  const activeTryActionId =
    !isDemoMode && step.signedInTryActionId ? step.signedInTryActionId : step.tryActionId;
  const activeTryActionLabel =
    !isDemoMode && step.signedInTryActionLabel
      ? step.signedInTryActionLabel
      : step.tryActionLabel;

  return (
    <>
      {/* Focused Spotlight Ring around the active navigation tab */}
      {useAnchoredPopover && anchorRect && (
        <div
          aria-hidden="true"
          className="fixed z-40 pointer-events-none rounded-lg border-2 border-[#EA580C] dark:border-orange-400 shadow-[0_0_0_4px_rgba(234,88,12,0.16)] transition-all duration-200"
          style={{
            left: `${anchorRect.left - 3}px`,
            top: `${anchorRect.top - 3}px`,
            width: `${anchorRect.width + 6}px`,
            height: `${anchorRect.height + 6}px`,
          }}
        />
      )}

      {/* Anchored / Mobile-docked Guided Walkthrough Card */}
      <aside
        aria-label="JAM College interactive guided walkthrough"
        style={cardStyle}
        className={
          useAnchoredPopover
            ? 'z-40 flex flex-col animate-fadeIn'
            : 'fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[450px] z-40 max-h-[84vh] flex flex-col animate-fadeIn'
        }
      >
        <div className="relative bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Upward Pointer Caret directly beneath the highlighted Header tab */}
          {useAnchoredPopover && (
            <div
              aria-hidden="true"
              className="w-3.5 h-3.5 bg-[#0F172A] border-t border-l border-slate-700 rotate-45 absolute -top-[7px] z-10 pointer-events-none"
              style={{ left: `${arrowOffsetLeft - 7}px` }}
            />
          )}

          {/* Header Strip — Deep Navy + Coral-Orange */}
          <div className="px-4 py-3 bg-[#0F172A] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                <Compass className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-semibold tracking-tight truncate">
                {isDemoMode ? 'JAM College Guided Tour' : 'Estates CAFM Walkthrough'}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-orange-300 shrink-0">
                {step.stepNumber} / 0{steps.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Hide guided walkthrough"
              className="p-1 text-slate-300 hover:text-white rounded transition-colors cursor-pointer shrink-0"
              title="Hide walkthrough (reopen anytime from the top bar)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Clickable 8-Section Jump Strip */}
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 shrink-0">
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1">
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
          <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
            {/* Section Pointer Context */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-[#EA580C] dark:text-orange-400 truncate">
                {pointerLabel}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                {isDemoMode ? 'JAM College Sandbox' : companyName || 'Workspace'}
              </span>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                {step.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.goal}
              </p>
            </div>

            {/* Key Capabilities */}
            <div className="space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
              {step.highlights.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2.5">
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
                Why teams choose this:{' '}
              </span>
              {step.outcome}
            </div>

            {/* Interactive "Try It Live" Actions */}
            {(activeTryActionId && activeTryActionLabel) ||
            (step.secondaryTryActionId && step.secondaryTryActionLabel) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                {activeTryActionId && activeTryActionLabel && (
                  <button
                    type="button"
                    onClick={() => onTryAction(activeTryActionId)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white transition-colors cursor-pointer ${
                      !step.secondaryTryActionId ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span className="truncate">{activeTryActionLabel}</span>
                  </button>
                )}

                {step.secondaryTryActionId && step.secondaryTryActionLabel && (
                  <button
                    type="button"
                    onClick={() => onTryAction(step.secondaryTryActionId!)}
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
                Full interactive sandbox: try completing PPMs, moving jobs, or logging a test callout—all demo changes stay in your browser and reset cleanly on exit.
              </p>
            )}
          </div>

          {/* Footer Navigation Controls */}
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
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
      </aside>
    </>
  );
};
