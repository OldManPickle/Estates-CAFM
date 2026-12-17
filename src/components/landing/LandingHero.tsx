import React from 'react';
import { ArrowRight, Check, Play } from 'lucide-react';

interface LandingHeroProps {
  onStartTrial: () => void;
  onSignIn: () => void;
  onOpenTour: (stepIndex?: number) => void;
  onLaunchLiveSandbox: () => void;
  assetCount: number;
  buildingCount: number;
}

const PREVIEW_ROWS = [
  { code: 'SFG20 05-01', name: 'Main Gas Boilers (North Wing)', status: 'Compliant', done: 4, total: 4 },
  { code: 'SFG20 12-01', name: 'Addressable Fire Alarm System', status: 'Compliant', done: 4, total: 4 },
  { code: 'SFG20 30-02', name: 'Legionella Sentinel Taps & Tanks', status: 'Due W25', done: 6, total: 7 },
  { code: 'SFG20 22-03', name: 'Passenger Lift B (LOLER)', status: 'Compliant', done: 2, total: 2 },
];

export const LandingHero: React.FC<LandingHeroProps> = ({
  onStartTrial,
  onSignIn,
  onOpenTour,
  onLaunchLiveSandbox,
  assetCount,
  buildingCount,
}) => {
  return (
    <section className="bg-white border-b border-slate-200 pt-14 sm:pt-20 lg:pt-24 pb-16 sm:pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-7">
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              Fast · Clean · Solid Workflow · UK SFG20 Ready
            </p>

            <h1 className="text-[clamp(2.25rem,4.5vw,3.75rem)] font-bold tracking-tight text-slate-950 leading-[1.06] [text-wrap:balance]">
              Facilities management that gets out of your way.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Run 52-week SFG20 compliance, zero-login QR fault reporting, offline engineer job cards, visual job status steppers, drag-and-drop navigation, and contractor POs in one fast workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                id="landing-hero-start-trial-btn"
                type="button"
                onClick={onStartTrial}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Start Free Trial</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                id="landing-hero-60s-tour-btn"
                type="button"
                onClick={() => onOpenTour(0)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-slate-900 shrink-0" />
                <span>Take the 60-Second Tour</span>
              </button>

              <button
                id="landing-hero-signin-btn"
                type="button"
                onClick={onSignIn}
                className="px-3 py-3 text-sm font-semibold text-slate-600 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 pt-1">
              <span>Google Sign-In for managers</span>
              <span aria-hidden="true">·</span>
              <span>6-digit PIN login for engineers</span>
              <span aria-hidden="true">·</span>
              <span>Transparent Stripe per-seat billing</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  52-Week SFG20 Compliance · Live Workspace Preview
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTour(0)}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open full tour →
                </button>
              </div>

              <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200">
                <div className="p-4">
                  <div className="text-[11px] text-slate-500">Statutory Rate</div>
                  <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-950">
                    97.4%
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-slate-500">QR Intake Speed</div>
                  <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-950">
                    18 sec
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-[11px] text-slate-500">Offline Sync</div>
                  <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700">
                    PWA
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {PREVIEW_ROWS.map((row) => (
                  <div
                    key={row.code}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">{row.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                        {row.code} · {row.done}/{row.total} visits signed off
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        row.status === 'Compliant' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {row.status === 'Compliant' && <Check className="w-3.5 h-3.5" />}
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>

              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-slate-600 font-mono tabular-nums">
                  {assetCount.toLocaleString()} live assets across {buildingCount} buildings ready to test
                </span>
                <button
                  type="button"
                  onClick={onLaunchLiveSandbox}
                  className="font-semibold text-slate-950 hover:text-blue-700 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Try full live sandbox
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
