import React from 'react';
import { ArrowRight, Check, Play } from 'lucide-react';
import { PRODUCT_TOUR_STEPS } from '../tour/tourData';

interface LandingProofAndPricingProps {
  onStartTrial: () => void;
  onSignIn: () => void;
  onOpenTourAtStep: (stepIndex: number) => void;
  onLaunchLiveSandbox: () => void;
}

const PRICING_INCLUDED = [
  'Unlimited buildings, plant assets, and printable A4 QR stickers',
  'Full 52-week SFG20 PPM planner & visual job status steppers',
  'Public QR fault intake with zero seat cost for building occupants',
  'Offline PWA engineer job cards with 6-digit PIN field login',
  'Drag-and-drop navigation bar customizer & self-serve Data Hub',
  'Self-serve Stripe per-seat billing—cancel or adjust anytime',
];

export const LandingProofAndPricing: React.FC<LandingProofAndPricingProps> = ({
  onStartTrial,
  onSignIn,
  onOpenTourAtStep,
  onLaunchLiveSandbox,
}) => {
  return (
    <>
      <section
        id="tour-preview"
        className="py-20 sm:py-24 bg-white border-b border-slate-200"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs sm:text-sm font-medium text-slate-500">
                Interactive Product Tour · 5 Screens · 60 Seconds
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Click through the real workflows before you sign up.
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                No gated demo calls or slide decks. Jump straight into any of the five interactive preview screens below, or open the full live sandbox estate.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenTourAtStep(0)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white shrink-0" />
              <span>Start 60-Second Tour</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {PRODUCT_TOUR_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onOpenTourAtStep(idx)}
                className="text-left p-5 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-slate-400 transition-colors flex flex-col justify-between gap-5 cursor-pointer group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
                    <span>0{step.stepNumber} · {step.pillar}</span>
                    <span>{step.durationHint}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-950 leading-snug">
                    {step.title}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 group-hover:text-slate-950 transition-colors">
                  <span>Open preview</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="pricing" className="py-20 sm:py-24 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <p className="text-xs sm:text-sm font-medium text-slate-500">
                  Transparent Per-Seat Billing · Powered by Stripe
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                  Simple seat pricing. Zero implementation consultants.
                </h2>
                <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                  Pay only for your active estates managers and field technicians. Occupants scanning QR codes to log faults never cost a seat, and you are never locked into multi-year enterprise contracts.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 pt-6 border-t border-slate-200">
                {PRICING_INCLUDED.map((line) => (
                  <div key={line} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <Check className="w-4 h-4 text-slate-950 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-950 text-white rounded-xl p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <div className="text-xs font-medium text-slate-400">All-Inclusive Workspace</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight text-white">
                    Per-Seat
                  </span>
                  <span className="text-sm text-slate-400">monthly via Stripe</span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Import your existing spreadsheets via Data Hub, print QR stickers in minutes, and invite technicians with 6-digit PINs on day one.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  id="landing-pricing-start-trial-btn"
                  type="button"
                  onClick={onStartTrial}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-white hover:bg-slate-100 text-slate-950 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Start Free Trial</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onLaunchLiveSandbox}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>Try Full Live Sandbox</span>
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Already have a workspace? Sign In →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
