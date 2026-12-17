import React, { useEffect } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import { PRODUCT_TOUR_STEPS } from './tourData';
import {
  TourScreenOfflinePin,
  TourScreenPoTracking,
  TourScreenPpmPlanner,
  TourScreenQrReporter,
  TourScreenRemedialLifecycle,
} from './ProductTourScreens';

interface InteractiveProductTourProps {
  isOpen: boolean;
  mode: 'modal' | 'page';
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
  onTryLive: () => void;
  onStartTrial: () => void;
  onSignIn: () => void;
}

export const InteractiveProductTour: React.FC<InteractiveProductTourProps> = ({
  isOpen,
  mode,
  stepIndex,
  onStepChange,
  onClose,
  onTryLive,
  onStartTrial,
  onSignIn,
}) => {
  const safeIndex = Math.max(0, Math.min(PRODUCT_TOUR_STEPS.length - 1, stepIndex));
  const currentStep = PRODUCT_TOUR_STEPS[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === PRODUCT_TOUR_STEPS.length - 1;
  const progressPercent = ((safeIndex + 1) / PRODUCT_TOUR_STEPS.length) * 100;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === 'Escape' && mode === 'modal') {
        onClose();
      } else if (e.key === 'ArrowRight' && safeIndex < PRODUCT_TOUR_STEPS.length - 1) {
        onStepChange(safeIndex + 1);
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        onStepChange(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, mode, safeIndex, onClose, onStepChange]);

  if (!isOpen) return null;

  const renderActiveScreen = () => {
    switch (safeIndex) {
      case 0:
        return <TourScreenPpmPlanner />;
      case 1:
        return <TourScreenQrReporter />;
      case 2:
        return <TourScreenOfflinePin />;
      case 3:
        return <TourScreenRemedialLifecycle />;
      case 4:
        return <TourScreenPoTracking />;
      default:
        return <TourScreenPpmPlanner />;
    }
  };

  const innerContent = (
    <div className="w-full max-w-6xl mx-auto flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-white">
        <div className="flex items-center gap-3 min-w-0">
          {mode === 'page' && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-950 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Homepage</span>
            </button>
          )}
          {mode === 'page' && <span className="text-slate-300" aria-hidden="true">/</span>}
          <div className="text-xs sm:text-sm font-semibold text-slate-950 truncate">
            60-Second Interactive Product Tour
          </div>
          <span className="hidden sm:inline text-xs text-slate-400" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            Step {currentStep.stepNumber} of {PRODUCT_TOUR_STEPS.length}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onTryLive}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Skip to live sandbox</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          {mode === 'modal' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product tour"
              className="w-8 h-8 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-950 hover:bg-slate-50 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="h-1 w-full bg-slate-100">
        <div
          className="h-full bg-slate-950 transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="px-4 sm:px-6 py-3 border-b border-slate-200 bg-slate-50/70 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-max">
          {PRODUCT_TOUR_STEPS.map((step, idx) => {
            const isActive = idx === safeIndex;
            const isPast = idx < safeIndex;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-950 text-white'
                    : isPast
                    ? 'bg-white text-slate-900 border border-slate-200 hover:border-slate-300'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-white'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full text-[10px] font-mono font-bold tabular-nums inline-flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-white text-slate-950'
                      : isPast
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isPast ? <Check className="w-2.5 h-2.5" /> : step.stepNumber}
                </span>
                <span>{step.shortTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5 sm:p-8 space-y-6 bg-[#F8FAFC]">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs font-medium text-slate-500 font-mono tabular-nums">
            0{currentStep.stepNumber}. {currentStep.pillar} · {currentStep.durationHint} · Sample data only
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
            {currentStep.title}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">{currentStep.subtitle}</p>
        </div>

        <div>{renderActiveScreen()}</div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
          {currentStep.highlights.map((item) => (
            <div key={item} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed pt-2">
              <Check className="w-3.5 h-3.5 text-slate-950 shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 sm:px-6 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onStepChange(safeIndex - 1)}
          disabled={isFirst}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isFirst
              ? 'border-slate-200 text-slate-300 cursor-not-allowed'
              : 'border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer'
          }`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {isLast ? (
            <>
              <button
                type="button"
                onClick={onStartTrial}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Start Free Trial
              </button>
              <button
                id="tour-final-try-live-btn"
                type="button"
                onClick={onTryLive}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Try it live</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              id="tour-next-step-btn"
              type="button"
              onClick={() => onStepChange(safeIndex + 1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Next: {PRODUCT_TOUR_STEPS[safeIndex + 1].shortTitle}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (mode === 'page') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-950 flex flex-col antialiased">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img
                src={BRAND_ICON_SRC}
                alt=""
                aria-hidden="true"
                className="w-7 h-7 rounded-md object-contain border border-slate-200 p-0.5 shrink-0"
              />
              <span>{BRAND_NAME}</span>
            </button>

            <nav aria-label="Tour navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
              <button
                type="button"
                onClick={onClose}
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Overview
              </button>
              <button
                type="button"
                onClick={onTryLive}
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Live Sandbox
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={onStartTrial}
                className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Start Free Trial
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 py-8 sm:py-12 px-4 sm:px-6 lg:px-8">{innerContent}</main>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Estates CAFM 60-Second Interactive Product Tour"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full my-auto py-2 sm:py-4">{innerContent}</div>
    </div>
  );
};
