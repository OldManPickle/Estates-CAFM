import React from 'react';
import {
  ArrowRight,
  CalendarCheck2,
  ClipboardCheck,
  CreditCard,
  KeyRound,
  QrCode,
  Receipt,
  SlidersHorizontal,
  WifiOff,
} from 'lucide-react';

interface LandingFeatureGridProps {
  onOpenTourAtStep: (stepIndex: number) => void;
}

interface FeatureItem {
  number: string;
  pillar: 'Fast' | 'Clean' | 'Solid Workflow';
  title: string;
  description: string;
  tourStepIndex: number;
  tourLabel: string;
  spanClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CORE_MODULES: FeatureItem[] = [
  {
    number: '01',
    pillar: 'Fast',
    title: 'SFG20 52-Week PPM Scheduling & Collapsible Filters',
    description:
      'Automated compliance planning aligned to UK statutory standards. Deep filter panels stay collapsed by default so your register stays uncluttered and rolls next due dates forward in one click.',
    tourStepIndex: 0,
    tourLabel: 'Preview 52-week planner',
    spanClass: 'lg:col-span-7',
    icon: CalendarCheck2,
  },
  {
    number: '02',
    pillar: 'Fast',
    title: 'QR-Code Public Fault Reporting',
    description:
      'Anyone on site can scan and log a reactive job in seconds—no login or app install required. Building and asset IDs auto-fill directly from the sticker.',
    tourStepIndex: 1,
    tourLabel: 'Try mobile QR form',
    spanClass: 'lg:col-span-5',
    icon: QrCode,
  },
  {
    number: '03',
    pillar: 'Solid Workflow',
    title: 'Offline Engineer Job Cards (PWA)',
    description:
      'Technicians work seamlessly in basements and plant rooms with instant local sync when back online. Complete checklists, run timers, and close jobs without signal drops.',
    tourStepIndex: 2,
    tourLabel: 'Test offline sync',
    spanClass: 'lg:col-span-5',
    icon: WifiOff,
  },
  {
    number: '04',
    pillar: 'Fast',
    title: '6-Digit PIN Technician Login',
    description:
      'Frictionless field access without forcing password resets or SSO headaches—while estates managers and administrators keep Google Sign-In governance.',
    tourStepIndex: 2,
    tourLabel: 'Try 6-digit PIN keypad',
    spanClass: 'lg:col-span-7',
    icon: KeyRound,
  },
  {
    number: '05',
    pillar: 'Solid Workflow',
    title: 'Visual Job Status Steppers & Remedial Lifecycles',
    description:
      'Track every reactive job, PPM, callout, and remedial work order cleanly from initial flag through to verified sign-off with minimalist horizontal steppers and an immutable audit trail.',
    tourStepIndex: 3,
    tourLabel: 'Step through lifecycle',
    spanClass: 'lg:col-span-6',
    icon: ClipboardCheck,
  },
  {
    number: '06',
    pillar: 'Clean',
    title: 'Drag-and-Drop Navigation Customizer',
    description:
      'Keep your workspace focused: drag and drop sections between the Main Top Bar and the More Dropdown Menu so every role sees only the daily tools they need.',
    tourStepIndex: 4,
    tourLabel: 'Try custom nav preview',
    spanClass: 'lg:col-span-6',
    icon: SlidersHorizontal,
  },
  {
    number: '07',
    pillar: 'Solid Workflow',
    title: 'Purchase Order (PO) Tracking',
    description:
      'Link contractor spend directly to jobs without juggling separate spreadsheets. Monitor committed budgets, pending approvals, and invoiced variance in one ledger.',
    tourStepIndex: 4,
    tourLabel: 'Inspect PO ledger',
    spanClass: 'lg:col-span-6',
    icon: Receipt,
  },
  {
    number: '08',
    pillar: 'Clean',
    title: 'Transparent Per-Seat Billing & Self-Serve Data Hub',
    description:
      'Simple Stripe-powered pricing with no hidden implementation consultants or annual lock-in—plus built-in Excel/CSV importers and board-ready audit exports.',
    tourStepIndex: 4,
    tourLabel: 'Explore cost control',
    spanClass: 'lg:col-span-6',
    icon: CreditCard,
  },
];

export const LandingFeatureGrid: React.FC<LandingFeatureGridProps> = ({
  onOpenTourAtStep,
}) => {
  return (
    <section
      id="features"
      className="py-20 sm:py-24 bg-[#F8FAFC] border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs sm:text-sm font-medium text-slate-500">
            Fast · Clean · Solid Workflow
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
            Everything required to stay compliant, nothing that slows down the day.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {CORE_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.title}
                className={`${mod.spanClass} bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                      {mod.number}. · {mod.pillar}
                    </span>
                    <Icon className="w-5 h-5 text-slate-900 shrink-0" />
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-950">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                      {mod.description}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenTourAtStep(mod.tourStepIndex)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    <span>{mod.tourLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
