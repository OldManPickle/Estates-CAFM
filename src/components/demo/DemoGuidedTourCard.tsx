import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  ArrowUp,
} from 'lucide-react';
import { DemoTourStep, DemoTourTryActionId } from '../../data/liveDemoData';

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

const TARGET_TAB_ELEMENT_IDS: Record<DemoTourStep['targetView'], string> = {
  table: 'view-table-btn',
  'ppm-schedule': 'view-ppm-schedule-btn',
  'risk-intelligence': 'view-risk-intelligence-btn',
  contractors: 'view-contractors-btn',
  callouts: 'view-callouts-btn',
  'my-jobs': 'view-my-jobs-btn',
};

const TARGET_TAB_POINTER_LABELS: Record<DemoTourStep['targetView'], string> = {
  table: 'Assets Register',
  'ppm-schedule': 'PPM Schedule',
  'risk-intelligence': 'Risk & Compliance',
  contractors: 'Contractors',
  callouts: 'Reactive Callouts',
  'my-jobs': 'My Jobs Board',
};

interface SpotlightRect {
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
  const prevStepIndexRef = useRef<number>(currentStepIndex);
  const [slideDirection, setSlideDirection] = useState<'forward' | 'backward'>('forward');
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);

  const step = steps[currentStepIndex] || steps[0];
  const isFirst = currentStepIndex === 0;
  const isLast = currentStepIndex === steps.length - 1;

  // Determine slide direction whenever the active step changes
  useEffect(() => {
    if (currentStepIndex > prevStepIndexRef.current) {
      setSlideDirection('forward');
    } else if (currentStepIndex < prevStepIndexRef.current) {
      setSlideDirection('backward');
    }
    prevStepIndexRef.current = currentStepIndex;
  }, [currentStepIndex]);

  // Keyboard navigation (Left/Right arrow keys) when tour card is open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowRight' && !isLast) {
        event.preventDefault();
        onNext();
      } else if (event.key === 'ArrowLeft' && !isFirst) {
        event.preventDefault();
        onPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isFirst, isLast, onNext, onPrev]);

  // Measure and track the active operational tab button in the header for the pulsating spotlight & pointer
  useEffect(() => {
    if (!isOpen || !step) {
      setSpotlightRect(null);
      return;
    }

    const targetId = TARGET_TAB_ELEMENT_IDS[step.targetView];
    let rafId = 0;

    const updateRect = () => {
      const el =
        document.getElementById(targetId) ||
        (step.targetView === 'risk-intelligence' || step.targetView === 'contractors'
          ? document.getElementById('view-more-menu-btn')
          : null);
      if (!el) {
        setSpotlightRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      const isVisible =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < window.innerHeight &&
        rect.right > 0 &&
        rect.left < window.innerWidth;

      if (!isVisible) {
        setSpotlightRect(null);
        return;
      }

      setSpotlightRect({
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      });
    };

    const scheduleUpdate = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateRect);
    };

    // Measure immediately and once after layout settles
    scheduleUpdate();
    const settleTimer = window.setTimeout(scheduleUpdate, 120);

    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, true);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, true);
    };
  }, [isOpen, step]);

  if (!isOpen || steps.length === 0 || !step) return null;

  const progressRatio = (currentStepIndex + 1) / steps.length;
  const pointerLabel = TARGET_TAB_POINTER_LABELS[step.targetView];
  const slideAnimationClass =
    slideDirection === 'forward' ? 'animate-demo-slide-right' : 'animate-demo-slide-left';

  // Clamp pointer callout horizontally so it never clips off the left or right viewport edges
  const pointerCenterX = spotlightRect
    ? Math.max(92, Math.min(window.innerWidth - 92, spotlightRect.left + spotlightRect.width / 2))
    : 0;

  return (
    <>
      {/* Gliding Pulsating Spotlight Ring & Upward Pointer on the Active Operational Tab */}
      {spotlightRect && (
        <div
          id="demo-tour-tab-spotlight"
          aria-hidden="true"
          className="fixed inset-0 z-40 pointer-events-none overflow-hidden"
        >
          {/* Gliding Halo & Pulsating Beacon Ring around the active header tab */}
          <div
            style={{
              transform: `translate3d(${spotlightRect.left - 4}px, ${spotlightRect.top - 4}px, 0)`,
              width: `${spotlightRect.width + 8}px`,
              height: `${spotlightRect.height + 8}px`,
              transition:
                'transform 280ms cubic-bezier(0.16, 1, 0.3, 1), width 280ms cubic-bezier(0.16, 1, 0.3, 1), height 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="fixed top-0 left-0 rounded-lg"
          >
            {/* Outer expanding pulsating ring */}
            <span className="absolute inset-0 rounded-lg border-2 border-blue-500 dark:border-sky-400 animate-demo-pulse-ring" />
            {/* Secondary staggered pulsating glow */}
            <span
              style={{ animationDelay: '0.55s' }}
              className="absolute inset-0 rounded-lg border-2 border-sky-400/80 dark:border-blue-400/80 animate-demo-pulse-ring"
            />
            {/* Crisp steady focus outline */}
            <span className="absolute inset-0 rounded-lg ring-2 ring-blue-600/85 dark:ring-sky-400/90 shadow-[0_0_0_3px_rgba(37,99,235,0.16)] dark:shadow-[0_0_0_3px_rgba(56,189,248,0.2)]" />
          </div>

          {/* Gently Bobbing Pointer Callout Pointing Straight Up at the Highlighted Tab */}
          <div
            style={{
              transform: `translate3d(${pointerCenterX}px, ${spotlightRect.top + spotlightRect.height + 10}px, 0)`,
              transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="fixed top-0 left-0 -translate-x-1/2 hidden md:flex flex-col items-center"
          >
            <div className="animate-demo-pointer-bob flex flex-col items-center">
              <div className="w-2.5 h-2.5 rotate-45 bg-blue-700 dark:bg-sky-500 -mb-1.5 border-t border-l border-blue-500 dark:border-sky-300" />
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-700 dark:bg-sky-500 text-white dark:text-slate-950 text-[11px] font-semibold shadow-lg whitespace-nowrap">
                <ArrowUp className="w-3 h-3 shrink-0" />
                <span className="font-mono tabular-nums opacity-85">{step.stepNumber}</span>
                <span>{pointerLabel}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Interactive Guided Tour Card */}
      <aside
        id="demo-guided-tour-card"
        aria-label="Interactive Product Tour"
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-40 sm:w-[440px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden animate-demo-tour-enter"
      >
        {/* Smooth Compositor-Only Top Progress Bar */}
        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            style={{
              transform: `scaleX(${progressRatio})`,
              transformOrigin: 'left center',
              transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="h-full w-full bg-blue-700 dark:bg-sky-400"
          />
        </div>

        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-blue-700 dark:text-sky-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              Guided Walkthrough
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
              {step.stepNumber} / {String(steps.length).padStart(2, '0')}
            </span>
          </div>

          <button
            id="demo-tour-close-btn"
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Dismiss guided walkthrough"
            title="Dismiss walkthrough (you can reopen it from the top demo bar)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Directionally Animated Step Body */}
        <div className="overflow-y-auto max-h-[calc(100vh-13.5rem)]">
          <div key={step.id} className={`p-4 space-y-3 ${slideAnimationClass}`}>
            <div>
              <div className="text-xs font-medium text-blue-700 dark:text-sky-400">
                {step.viewLabel} · {isDemoMode ? 'Goodenough College' : companyName || 'Estates Workspace'}
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white mt-0.5 leading-snug">
                {step.title}
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">Goal: </span>
              {step.goal}
            </p>

            {/* Concise Key Workflow Bullets */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Key workflows in this section
              </div>
              <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {step.highlights.map((item) => (
                  <li key={item.label} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-sky-400 shrink-0"
                    />
                    <span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.label}:{' '}
                      </span>
                      {item.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs leading-relaxed text-slate-700 dark:text-slate-200 flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{step.outcome}</span>
            </div>

            {(() => {
              const activeTryId =
                !isDemoMode && step.signedInTryActionId
                  ? step.signedInTryActionId
                  : step.tryActionId;
              const activeTryLabel =
                !isDemoMode && step.signedInTryActionLabel
                  ? step.signedInTryActionLabel
                  : step.tryActionLabel;
              if (!activeTryId || !activeTryLabel) return null;
              return (
                <button
                  id={`demo-tour-try-${activeTryId}`}
                  type="button"
                  onClick={() => onTryAction(activeTryId)}
                  className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-blue-800 dark:text-sky-300 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200 dark:border-blue-800 transition-colors cursor-pointer"
                >
                  <span>{activeTryLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              );
            })()}
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2">
          {/* Step Selector Dots */}
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Tour steps">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === currentStepIndex}
                aria-label={`Step ${idx + 1}: ${s.title}`}
                onClick={() => onSelectStep(idx)}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                  idx === currentStepIndex
                    ? 'w-6 bg-blue-700 dark:bg-sky-400'
                    : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400 dark:hover:bg-slate-500'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="demo-tour-prev-btn"
              type="button"
              onClick={onPrev}
              disabled={isFirst}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                isFirst
                  ? 'text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800 cursor-not-allowed'
                  : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700 cursor-pointer'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {isLast ? (
              isDemoMode ? (
                <button
                  id="demo-tour-finish-cta-btn"
                  type="button"
                  onClick={onOpenRequestAccess}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Request Access</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  id="demo-tour-finish-cta-btn"
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Finish Tour</span>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
              )
            ) : (
              <button
                id="demo-tour-next-btn"
                type="button"
                onClick={onNext}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
