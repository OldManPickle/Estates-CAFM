import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  FileCheck2,
  HelpCircle,
  Layers,
  Minus,
  Play,
  QrCode,
  Scale,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import type { LandingDemoTargetView } from './EstatesLandingPage';
import { ScreenshotShowcase } from './ScreenshotShowcase';
import {
  routeToPath,
  type MarketingRoute,
  type MarketingScreenshotSpec,
} from './marketingRoutes';
import { DEFAULT_STRIPE_PRICE_LABEL } from '../../utils/stripePaymentLinks';
import { DEDICATED_FAQ_PAGE_ITEMS } from '../../utils/marketingSeo';

export type SeoDedicatedRoute = Extract<
  MarketingRoute,
  | { kind: 'seo-ppm-scheduling' }
  | { kind: 'seo-reactive-maintenance' }
  | { kind: 'seo-compliance-asset-register' }
  | { kind: 'seo-small-teams' }
  | { kind: 'seo-vs-legacy-cafm' }
  | { kind: 'seo-pricing' }
  | { kind: 'seo-faq' }
>;

interface SeoLandingPagesProps {
  route: SeoDedicatedRoute;
  onNavigateRoute: (route: MarketingRoute) => void;
  onLaunchTour: (view: LandingDemoTargetView) => void;
  onRequestAccess: () => void;
  onOpenOnboardingWizard?: () => void;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
}

const PPM_SEO_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/ppm-schedule.png',
    alt: 'Estates CAFM 52-week SFG20 PPM scheduling board displaying overdue, due this week, and upcoming statutory maintenance regimes',
    caption:
      'Action-focused SFG20 PPM scheduling board with statutory criticality indicators, building filters, and 1-click sign-off.',
    urlLabel: 'estatescafm.com/app/ppm-schedule',
    device: 'desktop',
    highlights: [
      'Aligns every asset regime to UK SFG20 Red (Statutory), Pink (Mandatory), Amber (Optimal), and Green (Discretionary) tiers',
      'Automated frequency roll-over calculates the next due date on weekly, monthly, quarterly, 6-monthly, and annual cycles',
      'Switch instantly between Action Board and the full 52-Week Compliance Matrix for board and auditor reviews',
    ],
  },
  {
    src: '/screenshots/ppm-checklist-modal.png',
    alt: 'Estates CAFM digital SFG20 task checklist slide-over capturing numeric test readings, Pass or Fail outcomes, and statutory PDF certificate uploads',
    caption:
      'Engineers record numeric readings, Pass/Fail/N/A outcomes per grouped unit, and attach PDF certificates in one workflow.',
    urlLabel: 'estatescafm.com/app/ppm-schedule — SFG20 Sign-Off',
    device: 'desktop',
    highlights: [
      'Min/max threshold validation flags out-of-range HSE L8 water temperatures or boiler pressures immediately',
      'Failed statutory checks raise a pre-linked remedial work order so defects never slip through the cracks',
      'Attach Gas Safe CP15, LOLER, BAFE, or EICR certificates directly during task completion',
    ],
  },
];

const REACTIVE_SEO_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/reactive-dispatch.png',
    alt: 'Estates CAFM reactive maintenance tracking Kanban board showing New & Reported, In Progress, and Completed tickets with priority stripes and SLA badges',
    caption:
      'Visual 3-column reactive maintenance Kanban board with Emergency, Urgent, and Routine priority lanes and live SLA timers.',
    urlLabel: 'estatescafm.com/app/reactive',
    device: 'desktop',
    highlights: [
      'Occupants scan room or plant QR posters to log faults in under 20 seconds without needing a login',
      'Dispatch in-house engineers or escalate directly to specialist contractors with linked Quotes and Purchase Orders',
      'Built-in duplicate-fault deflection alerts staff if an issue in the same room or asset was already reported today',
    ],
  },
  {
    src: '/screenshots/engineer-mobile.png',
    alt: 'Estates CAFM mobile engineer Progressive Web App showing 6-digit PIN sign-in, assigned reactive tickets, live job stopwatch, and completion photos',
    caption:
      'Mobile-first engineer PWA built for basements and plant rooms with 6-digit PIN login and offline sync queueing.',
    urlLabel: 'estatescafm.com/mobile',
    device: 'mobile',
    highlights: [
      'Engineers sign in with a 6-digit PIN on shared workshop tablets or personal phones in under 3 seconds',
      'Large thumb-friendly Start Job, Hold for Parts, and Complete Job buttons minimise clicks in the field',
      'Offline IndexedDB queue holds updates and photos until mobile signal returns',
    ],
  },
];

const COMPLIANCE_SEO_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/certificate-vault.png',
    alt: 'Estates CAFM statutory compliance certificate vault listing valid, expiring within 30 days, and expired UK certificates including CP15, LOLER, L8, and BS 5839',
    caption:
      'Central UK Statutory Certificate Vault tracking CP15, LOLER, HSE L8, BS 5839, EICR, contractor insurance, and RAMS.',
    urlLabel: 'estatescafm.com/app/document-vault',
    device: 'desktop',
    highlights: [
      'Automated traffic-light expiry tracking highlights expired and 30-day renewal certificates across every building',
      'Link every certificate directly to its parent asset, plant group, contractor, and Purchase Order',
      'Export SHA-256 tamper-evident Compliance Audit Bundles in PDF or CSV format in one click',
    ],
  },
  {
    src: '/screenshots/asset-360-group-overview.png',
    alt: 'Estates CAFM Asset 360 grouped asset register showing plant lifecycle progress bar, SFG20 compliance split, open remedials, and YTD PO spend',
    caption:
      'Asset 360° links single assets and grouped plant banks with BSRIA risk scores, lifecycle bars, and verified paperwork.',
    urlLabel: 'estatescafm.com/app/asset-360',
    device: 'desktop',
    highlights: [
      'Group identical plant automatically by site and name (boilers, fire extinguishers, AHUs) while keeping serial-level records',
      'Risk-honest roll-ups never average away danger—always surfacing the soonest expiring cert or oldest overdue SFG20 task',
      'Track installed-to-end-of-life progression alongside PPM, reactive, and spares spend for CapEx planning',
    ],
  },
];

const SMALL_TEAMS_SEO_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/home-overview.png',
    alt: 'Estates CAFM Visual Home Overview for small maintenance teams showing 4 KPI tiles, building compliance rings, and Needs Attention Today feed',
    caption:
      'Calm daily command centre built so a 2-to-15 person estates team sees every overdue task and fault in seconds.',
    urlLabel: 'estatescafm.com/app/home',
    device: 'desktop',
    highlights: [
      'Import your existing Excel or CSV asset register and go live in days—zero implementation consultant fees',
      'Role-tailored views keep Admins focused on exceptions, Engineers focused on today’s shift, and Staff on simple fault reporting',
      'Built-in 3 rolling self-service database backups with 1-click JSON export and safe rollback',
    ],
  },
  {
    src: '/screenshots/connected-hub-paperwork-gate.png',
    alt: 'Estates CAFM Split-Pane Connected Hub Paperwork Gate showing RAMS, Certificate, Purchase Order, and Invoice matching with live Hover-Peek Card',
    caption:
      'Stop chasing spreadsheets and email attachments—verify RAMS, certificates, quotes, and POs on one split-pane screen.',
    urlLabel: 'estatescafm.com/app/connected-hub',
    device: 'desktop',
    highlights: [
      'Every job displays [RAMS], [CERT], [PO], and [INV] completeness badges so missing paperwork is spotted instantly',
      'Hover any Asset, Contractor, or PO chip anywhere in the app to preview live compliance and spend without leaving the page',
      'Contractors upload RAMS, certificates, and invoices via zero-login magic links straight into your workspace',
    ],
  },
];

interface LegacyComparisonRow {
  criterion: string;
  estatesCafm: string;
  legacyCafm: string;
}

const LEGACY_CAFM_COMPARISON_ROWS: LegacyComparisonRow[] = [
  {
    criterion: 'Setup time',
    estatesCafm: 'Days — import your Excel/CSV asset register and go live immediately',
    legacyCafm: '3 to 6 months of scoping workshops, custom fields, and paid consultants',
  },
  {
    criterion: 'Field engineer usability (clicks to close a job)',
    estatesCafm: '3–4 thumb-friendly taps via 6-digit PIN mobile PWA with photo & checklist sign-off',
    legacyCafm: '10–15+ nested desktop-style form fields that engineers avoid using on site',
  },
  {
    criterion: 'Training required',
    estatesCafm: 'Minimal — role-tailored views for Admins, Engineers, and Standard Users',
    legacyCafm: 'Multi-day formal admin courses and ongoing paid refresher sessions',
  },
  {
    criterion: 'Pricing transparency (per-seat vs enterprise quotes)',
    estatesCafm: `Published GBP per-seat pricing (${DEFAULT_STRIPE_PRICE_LABEL}) with all 10 modules included`,
    legacyCafm: 'Opaque sales quotes, mandatory onboarding fees, and separate module add-ons',
  },
  {
    criterion: 'Mobile friendliness',
    estatesCafm: 'Installable mobile PWA with offline queue, QR fault portal, and live work timers',
    legacyCafm: 'Legacy desktop menus wrapped in dated mobile apps or costly paid companion add-ons',
  },
  {
    criterion: 'SFG20 / compliance workflows',
    estatesCafm: 'Built-in UK SFG20 tiers, BSRIA risk scoring, certificate vault & 1-click audit packs',
    legacyCafm: 'Often requires expensive third-party compliance connectors or manual spreadsheet exports',
  },
  {
    criterion: 'Contract flexibility',
    estatesCafm: 'Flexible per-seat adjustments via Stripe and 1-click full JSON data export anytime',
    legacyCafm: 'Multi-year lock-in contracts with annual price escalators and costly data-exit fees',
  },
];

const INTERNAL_EXPLORE_LINKS: Array<{
  route: MarketingRoute;
  label: string;
  summary: string;
}> = [
  {
    route: { kind: 'seo-ppm-scheduling' },
    label: 'SFG20 PPM Scheduling',
    summary: '52-week compliance matrix, digital checklists & auto roll-overs',
  },
  {
    route: { kind: 'seo-reactive-maintenance' },
    label: 'Reactive Maintenance Tracking',
    summary: 'QR fault reporting, Kanban dispatch & mobile 6-digit PIN sign-off',
  },
  {
    route: { kind: 'seo-compliance-asset-register' },
    label: 'Compliance & Asset Register',
    summary: 'HSE L8, BS 5839, CP15, LOLER & Asset 360° lifecycle tracking',
  },
  {
    route: { kind: 'seo-small-teams' },
    label: 'Small Maintenance Teams',
    summary: 'Built for UK schools, colleges, charities & lean estates teams',
  },
  {
    route: { kind: 'seo-vs-legacy-cafm' },
    label: 'Estates CAFM vs Legacy CAFM',
    summary: 'Objective side-by-side comparison across 7 practical buyer criteria',
  },
  {
    route: { kind: 'seo-pricing' },
    label: 'Transparent GBP Pricing',
    summary: 'Clear per-seat UK pricing with all core CAFM modules included',
  },
  {
    route: { kind: 'seo-faq' },
    label: 'Estates CAFM FAQ',
    summary: 'Straight answers on SFG20, statutory audits, mobile UX & GBP pricing',
  },
];

export const SeoLandingPages: React.FC<SeoLandingPagesProps> = ({
  route,
  onNavigateRoute,
  onLaunchTour,
  onRequestAccess,
  onOpenOnboardingWizard,
  onOpenOccupantPortal,
}) => {
  const [openFaqIndices, setOpenFaqIndices] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(DEDICATED_FAQ_PAGE_ITEMS.map((_, idx) => [idx, true]))
  );

  const toggleFaqIndex = (idx: number) => {
    setOpenFaqIndices((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const allFaqsExpanded = DEDICATED_FAQ_PAGE_ITEMS.every((_, idx) => openFaqIndices[idx] !== false);

  const toggleAllFaqs = () => {
    const nextState = !allFaqsExpanded;
    setOpenFaqIndices(
      Object.fromEntries(DEDICATED_FAQ_PAGE_ITEMS.map((_, idx) => [idx, nextState]))
    );
  };

  const renderNavLink = (
    target: MarketingRoute,
    children: React.ReactNode,
    className: string
  ) => (
    <a
      href={routeToPath(target)}
      onClick={(e) => {
        e.preventDefault();
        onNavigateRoute(target);
      }}
      className={className}
    >
      {children}
    </a>
  );

  const renderRelatedLinksBand = (currentKind: MarketingRoute['kind']) => (
    <section className="py-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Explore Estates CAFM
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
              Connected UK facilities management guides
            </h2>
          </div>
          {renderNavLink(
            { kind: 'modules-hub' },
            <>
              <span>View all 10 modules</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </>,
            'inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline'
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {INTERNAL_EXPLORE_LINKS.filter((item) => item.route.kind !== currentKind).map(
            (item) => (
              <React.Fragment key={item.route.kind}>
                {renderNavLink(
                  item.route,
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors">
                        {item.label}
                      </h3>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#EA580C] transition-colors shrink-0" />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                      {item.summary}
                    </p>
                  </>,
                  'group cafm-surface-card rounded-xl p-4 block hover:border-slate-300 dark:hover:border-slate-700 transition-colors'
                )}
              </React.Fragment>
            )
          )}
        </div>
      </div>
    </section>
  );

  // -------------------------------------------------------------------------
  // 0. /faq — Dedicated UK Estates CAFM FAQ Page
  // -------------------------------------------------------------------------
  if (route.kind === 'seo-faq') {
    return (
      <div id="seo-page-faq" className="animate-fadeIn">
        {/* Header / Hero */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-white">FAQ</span>
            </nav>

            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-900/60">
                <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>UK Facilities Management · Practical Answers</span>
              </span>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                Estates CAFM FAQ
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Clear, practical answers for UK facilities managers and small-to-medium maintenance teams evaluating lightweight CAFM software—covering SFG20 maintenance schedules, statutory compliance audits, mobile engineer usability, GBP pricing, and getting started.
              </p>
            </div>
          </div>
        </section>

        {/* Accessible Q&A Accordion List (Expanded by Default; Answers Always in DOM) */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                Common questions from UK estates &amp; maintenance teams
              </h2>
              <button
                type="button"
                onClick={toggleAllFaqs}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 transition-colors cursor-pointer"
              >
                {allFaqsExpanded ? 'Collapse all' : 'Expand all'}
              </button>
            </div>

            <div className="space-y-4">
              {DEDICATED_FAQ_PAGE_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndices[idx] !== false;
                const buttonId = `faq-question-btn-${idx + 1}`;
                const panelId = `faq-answer-panel-${idx + 1}`;

                return (
                  <article
                    key={item.question}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-950/60 overflow-hidden transition-colors"
                  >
                    <h3 className="m-0">
                      <button
                        id={buttonId}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleFaqIndex(idx)}
                        className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-900/80 transition-colors cursor-pointer"
                      >
                        <span className="flex items-start gap-3">
                          <span className="font-mono text-xs font-bold text-[#EA580C] dark:text-orange-400 mt-0.5 shrink-0">
                            0{idx + 1}
                          </span>
                          <span className="text-base font-bold text-slate-950 dark:text-white leading-snug">
                            {item.question}
                          </span>
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                        isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-5 sm:px-6 pb-5 pt-1 pl-12 sm:pl-14 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80">
                          {item.answer}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Concise Bottom CTA Card */}
            <div className="mt-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Ready to see how Estates CAFM fits your organisation?
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Review our transparent GBP per-seat pricing, compare Estates CAFM against traditional legacy CAFM suites, or explore the live JAM College sandbox.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {renderNavLink(
                  { kind: 'seo-pricing' },
                  <>
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>View GBP Pricing</span>
                  </>,
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors'
                )}
                {renderNavLink(
                  { kind: 'seo-vs-legacy-cafm' },
                  <>
                    <Scale className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>Estates CAFM vs Legacy CAFM</span>
                  </>,
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors'
                )}
                <button
                  type="button"
                  onClick={() => onLaunchTour('home')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white underline-offset-4 hover:underline cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-[#EA580C]" aria-hidden="true" />
                  <span>Try Live Sandbox</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {renderRelatedLinksBand(route.kind)}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 1. /features/ppm-scheduling
  // -------------------------------------------------------------------------
  if (route.kind === 'seo-ppm-scheduling') {
    const capabilities = [
      {
        title: 'UK SFG20 Statutory Criticality Tiers',
        description:
          'Categorise every planned task by SFG20 Red (Statutory), Pink (Mandatory), Amber (Optimal), or Green (Discretionary) so legal obligations always stay at the top of your work queue.',
      },
      {
        title: 'Automated Multi-Frequency Roll-Over Engine',
        description:
          'Run weekly fire alarm calls, monthly HSE L8 sentinel checks, quarterly AHU filter changes, 6-monthly LOLER inspections, and annual CP15 boiler services on the same asset without duplicate records.',
      },
      {
        title: '52-Week PPM Compliance Matrix',
        description:
          'Inspect an entire estate year at a glance with RAG status indicators, site filters, and instant drill-down into any week’s scheduled visits.',
      },
      {
        title: 'Digital SFG20 Checklists & Numeric Readings',
        description:
          'Capture exact temperatures, pressures, and pass/fail checks on mobile or desktop with automatic min/max threshold validation.',
      },
      {
        title: 'Grouped Plant Multi-Asset Inspections',
        description:
          'Inspect a bank of boilers, AHUs, or fire extinguishers under one schedule with individual Pass / Fail / N/A sign-offs per serial number.',
      },
      {
        title: '1-Click Remedial Escalation & Certificate Capture',
        description:
          'Failed statutory checks raise a pre-linked reactive job automatically, while uploaded PDFs land straight inside your Compliance Certificate Vault.',
      },
    ];

    return (
      <div id="seo-page-ppm-scheduling" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-white">SFG20 PPM Scheduling</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-900/60">
                  <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>UK Planned Preventative Maintenance · SFG20 Aligned</span>
                </span>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  SFG20 PPM scheduling software without spreadsheet chaos.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Plan, schedule, and evidence statutory and optimal planned preventative maintenance (PPM) across every UK building. Estates CAFM automates multi-frequency roll-overs, digital SFG20 checklists, and 52-week compliance reporting in one lightweight workspace.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchTour('ppm-schedule')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Try Live PPM Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={onRequestAccess}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span>Request Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Live Product Preview
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Built for UK estates teams managing statutory compliance every week
              </h2>
            </div>
            <ScreenshotShowcase screenshots={PPM_SEO_SCREENSHOTS} />
          </div>
        </section>

        <section className="py-12 sm:py-16 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Everything you need to keep SFG20 PPM compliance audit-ready
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Replace fragile Excel trackers and slow enterprise menus with a fast UK PPM scheduler engineers actually complete on time.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {capabilities.map((item) => (
                <div key={item.title} className="cafm-surface-card rounded-xl p-6 space-y-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {renderRelatedLinksBand(route.kind)}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 2. /features/reactive-maintenance
  // -------------------------------------------------------------------------
  if (route.kind === 'seo-reactive-maintenance') {
    const capabilities = [
      {
        title: 'Zero-Login QR Fault Reporting Portal',
        description:
          'Place branded QR posters in plant rooms, classrooms, corridors, and offices. Staff scan, choose plain-language impact, attach a photo, and log a ticket in under 20 seconds.',
      },
      {
        title: 'Visual Kanban Dispatch & Priority SLAs',
        description:
          'Triage Emergency, Urgent, and Routine breakdowns across a clean 3-column Kanban board with dual SLA progress indicators and live status counters.',
      },
      {
        title: '6-Digit PIN Mobile Engineer PWA',
        description:
          'Give in-house technicians fast thumb-friendly controls (Start Job, Hold for Parts, Complete Job) with offline sync queueing for basements and low-signal plant rooms.',
      },
      {
        title: 'Optional Controlled Open Pool Self-Assign',
        description:
          'Enable atomic job claiming for routine, non-statutory jobs matched to each engineer’s trade tags and sites while keeping statutory and emergency work strictly admin-dispatched.',
      },
      {
        title: 'Seamless Contractor Call-Out & PO Escalation',
        description:
          'Escalate specialist breakdowns straight to an approved contractor with linked Quotes, RAMS checks, Purchase Orders, and multi-asset cost allocation.',
      },
      {
        title: 'Requester Status Stepper & 1-Tap Sign-Off',
        description:
          'Keep building occupants informed with a simple 4-step tracker (Logged → Assigned → In Progress → Completed) and 1-tap Fixed / Still an issue feedback—without exposing internal notes or costs.',
      },
    ];

    return (
      <div id="seo-page-reactive-maintenance" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Reactive Maintenance Tracking
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-900/60">
                  <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reactive Ticketing · QR Portal · Mobile Engineer Workflows</span>
                </span>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  Reactive maintenance tracking from QR report to sign-off in minutes.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Capture breakdowns cleanly without email chains or lost radio calls. Estates CAFM connects occupant QR fault reports, visual Kanban dispatch, 6-digit PIN mobile engineers, and contractor POs into one connected reactive workflow.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchTour('reactive')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Try Live Reactive Desk</span>
                </button>
                {onOpenOccupantPortal && (
                  <button
                    type="button"
                    onClick={() => onOpenOccupantPortal('report')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>Preview QR Fault Portal</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Desk &amp; Field Views
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Calm dispatch for managers, fast 3-tap closure for engineers
              </h2>
            </div>
            <ScreenshotShowcase screenshots={REACTIVE_SEO_SCREENSHOTS} />
          </div>
        </section>

        <section className="py-12 sm:py-16 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Built around real UK maintenance team workflows
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Every reactive ticket automatically links back to the underlying asset, maintenance history, and commercial spend.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {capabilities.map((item) => (
                <div key={item.title} className="cafm-surface-card rounded-xl p-6 space-y-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {renderRelatedLinksBand(route.kind)}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 3. /features/compliance-asset-register
  // -------------------------------------------------------------------------
  if (route.kind === 'seo-compliance-asset-register') {
    const statutoryAreas = [
      {
        code: 'HSE L8 / HSG274',
        title: 'Legionella & Water Hygiene',
        detail: 'Monthly sentinel temperature checks, TMV servicing, calorifier blowdowns, and UKAS water sample certificates.',
      },
      {
        code: 'BS 5839 & BS 5266',
        title: 'Fire Safety & Emergency Lighting',
        detail: 'Weekly call-point tests, 6-monthly BAFE panel servicing, and annual 3-hour emergency lighting duration logs.',
      },
      {
        code: 'Gas Safe CP15',
        title: 'Commercial Heating & Boilers',
        detail: 'Annual Gas Safe CP15 inspection certificates linked directly to modular boiler banks and Asset 360° lifespan bars.',
      },
      {
        code: 'LOLER & EICR',
        title: 'Lifts, Lifting & Fixed Wiring',
        detail: '6-monthly LOLER thorough examinations, 5-year EICR electrical safety reports, and PAT testing records.',
      },
    ];

    return (
      <div id="seo-page-compliance-asset-register" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Compliance &amp; Asset Register
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>UK Statutory Compliance · BSRIA Asset Register · Asset 360°</span>
                </span>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  UK asset register &amp; statutory compliance vault—always audit-ready.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Track every plant item, BSRIA risk score, lifecycle milestone, and statutory certificate in one connected register. Estates CAFM warns your team 30 days before renewals lapse and generates tamper-evident SHA-256 compliance bundles in one click.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchTour('document-vault')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Inspect Live Compliance Vault</span>
                </button>
                {renderNavLink(
                  { kind: 'asset-360' },
                  <>
                    <Layers className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>Explore Asset 360°</span>
                  </>,
                  'inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors'
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Live Vault &amp; Asset 360°
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Every certificate verified and tied directly to your plant register
              </h2>
            </div>
            <ScreenshotShowcase screenshots={COMPLIANCE_SEO_SCREENSHOTS} />
          </div>
        </section>

        <section className="py-12 sm:py-16 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Pre-mapped to UK statutory estates frameworks
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Protected by immutable audit guardrails—completed SFG20 audit logs, verified statutory certificates, and approved POs cannot be silently deleted.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {statutoryAreas.map((area) => (
                <div key={area.code} className="cafm-surface-card rounded-xl p-6 space-y-2">
                  <span className="inline-block text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                    {area.code}
                  </span>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">{area.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {area.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {renderRelatedLinksBand(route.kind)}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 4. /solutions/small-maintenance-teams
  // -------------------------------------------------------------------------
  if (route.kind === 'seo-small-teams') {
    const sectors = [
      {
        title: 'Independent Schools & Colleges',
        detail:
          'Keep ISI/Ofsted statutory evidence, term-time reactive jobs, and monthly Governor Compliance Packs ready without a dedicated CAFM administrator.',
      },
      {
        title: 'Charities, Heritage & Faith Estates',
        detail:
          'Control maintenance budgets across older buildings with Asset 360° lifecycle tracking, multi-asset PO cost splits, and clear trustee reporting.',
      },
      {
        title: 'Care Homes & Supported Living',
        detail:
          'Stay ahead of CQC inspections with verified HSE L8 water hygiene logs, LOLER hoist/lift checks, and fire alarm weekly records.',
      },
      {
        title: 'Commercial & Multi-Site SMEs',
        detail:
          'Give lean 2-to-15 person facilities teams one workspace for in-house technicians, external specialist contractors, and invoice reconciliation.',
      },
    ];

    return (
      <div id="seo-page-small-teams" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Small Maintenance Teams
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-900/60">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lightweight UK CAFM · Schools, Colleges &amp; Lean Estates Teams</span>
                </span>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  Lightweight CAFM software built for small UK maintenance teams.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  You shouldn’t need a 6-month IT implementation or a full-time system administrator just to stay compliant. Estates CAFM gives lean estates teams, colleges, and charities fast SFG20 PPMs, reactive ticketing, and clear job costing from day one.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchTour('home')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Explore Live College Sandbox</span>
                </button>
                {renderNavLink(
                  { kind: 'seo-vs-legacy-cafm' },
                  <>
                    <Scale className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>Compare vs Legacy CAFM</span>
                  </>,
                  'inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors'
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Calm, Fast, Zero-Bloat Interface
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Designed for teams who spend their day on site—not buried in menus
              </h2>
            </div>
            <ScreenshotShowcase screenshots={SMALL_TEAMS_SEO_SCREENSHOTS} />
          </div>
        </section>

        <section className="py-12 sm:py-16 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Who thrives with Estates CAFM across the UK
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Import your asset register in minutes, invite engineers with 6-digit PINs, and share 1-click Governor or Board Compliance Packs every month.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {sectors.map((sector) => (
                <div key={sector.title} className="cafm-surface-card rounded-xl p-6 space-y-2">
                  <Building2 className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">{sector.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {sector.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {renderRelatedLinksBand(route.kind)}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 5. /vs/legacy-cafm
  // -------------------------------------------------------------------------
  if (route.kind === 'seo-vs-legacy-cafm') {
    const chooseEstatesReasons = [
      'You run a small-to-medium UK estate, school, college, charity, or commercial portfolio and want to go live in days rather than months.',
      'Your field engineers need a fast, thumb-friendly mobile workflow with 6-digit PIN access instead of complicated desktop forms.',
      'You want UK SFG20 PPM scheduling, statutory certificates, reactive QR tracking, and Purchase Order costing included in one transparent per-seat GBP price.',
      'You want full data ownership with 3 rolling self-service database backups and 1-click JSON exports—never locked into multi-year contracts.',
    ];

    const chooseLegacyReasons = [
      'You manage a global multi-country property portfolio requiring bespoke ERP integrations into SAP, Oracle, or custom HR/payroll systems.',
      'You already employ a dedicated full-time CAFM systems administrator and have budget for a 6-to-12-month consultant-led deployment.',
      'You require specialised enterprise space-planning CAD/BIM floorplate modules or complex lease-accounting workflows outside core maintenance operations.',
    ];

    return (
      <div id="seo-page-vs-legacy-cafm" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Estates CAFM vs Legacy CAFM
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-900/60">
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Legacy CAFM Alternative UK · Lightweight CMMS vs Enterprise CAFM</span>
                </span>
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  Estates CAFM vs Legacy CAFM Systems: a practical UK comparison.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Looking for a simple alternative to complex CAFM software? Here is an honest, side-by-side look at how lightweight, modern Estates CAFM compares against traditional enterprise CAFM platforms across setup speed, mobile adoption, SFG20 compliance, and pricing transparency.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchTour('home')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Test the Live Sandbox</span>
                </button>
                {renderNavLink(
                  { kind: 'seo-pricing' },
                  <>
                    <CreditCard className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>See Transparent GBP Pricing</span>
                  </>,
                  'inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors'
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Side-by-Side Comparison Table */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Side-by-Side Buyer Comparison
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                How Estates CAFM compares to traditional legacy CAFM software
              </h2>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
                    <th scope="col" className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-1/4">
                      Evaluation Criterion
                    </th>
                    <th scope="col" className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400 w-[37.5%] bg-orange-50/40 dark:bg-orange-950/20">
                      Estates CAFM (Modern UK Lightweight CAFM)
                    </th>
                    <th scope="col" className="py-4 px-5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 w-[37.5%]">
                      Traditional / Legacy CAFM Systems
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {LEGACY_CAFM_COMPARISON_ROWS.map((row) => (
                    <tr key={row.criterion} className="align-top">
                      <th scope="row" className="py-4 px-5 font-semibold text-slate-950 dark:text-white">
                        {row.criterion}
                      </th>
                      <td className="py-4 px-5 text-slate-800 dark:text-slate-100 bg-orange-50/20 dark:bg-orange-950/10">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{row.estatesCafm}</span>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-slate-600 dark:text-slate-300">
                        <div className="flex items-start gap-2.5">
                          <Minus className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{row.legacyCafm}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Objective Decision Guide */}
        <section className="py-12 sm:py-16 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Objective Fit Guide
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Choosing the right architecture for your estate
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="cafm-surface-card rounded-2xl p-6 sm:p-8 space-y-4 border-l-4 border-l-[#EA580C]">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Best Fit</span>
                </div>
                <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                  When to choose Estates CAFM
                </h3>
                <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {chooseEstatesReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="cafm-surface-card rounded-2xl p-6 sm:p-8 space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  <span>Enterprise Scope</span>
                </div>
                <h3 className="text-xl font-bold text-slate-950 dark:text-white">
                  When a legacy enterprise suite makes sense
                </h3>
                <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {chooseLegacyReasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {renderRelatedLinksBand(route.kind)}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // 6. /pricing
  // -------------------------------------------------------------------------
  const includedEverywhere = [
    'All 10 connected CAFM modules included as standard',
    'SFG20 PPM scheduling & 52-week compliance matrix',
    'Reactive maintenance Kanban & zero-login QR fault portal',
    'UK Asset Register, Asset 360° & automatic same-name grouping',
    'Visual Map & multi-asset Purchase Order cost splits',
    'Compliance Certificate Vault with 30-day expiry alerts',
    'Zero-login Contractor Magic Link Portal & Quote Comparison',
    'Installable Mobile Engineer PWA with 6-digit PIN & offline queue',
    '3 rolling full-database cloud backups + 1-click JSON export',
    'Strict UK multi-tenant isolation & immutable compliance audit trail',
  ];

  const pricingTiers = [
    {
      name: 'Standard Per-Seat Plan',
      badge: 'Most Popular · Self-Serve',
      price: '£166',
      unit: 'per user / month (excl. UK VAT)',
      description:
        'Transparent all-inclusive UK CAFM pricing for small-to-medium estates teams, schools, colleges, and charities. Adjust seats anytime via Stripe.',
      highlights: [
        'All 10 CAFM modules, Asset 360° & Visual Map included',
        'Unlimited QR fault reporters (occupants & staff log faults free)',
        'Unlimited contractor magic links (contractors upload RAMS/invoices free)',
        'Zero implementation consultant fees — self-serve Excel/CSV import',
      ],
      primary: true,
    },
    {
      name: 'Multi-Site & Trust Portfolio',
      badge: '10+ Seats · Volume Pricing',
      price: 'Custom GBP',
      unit: 'tailored multi-campus annual agreement',
      description:
        'Designed for Multi-Academy Trusts (MATs), charity property groups, and larger estates wanting consolidated annual invoicing and assisted data migration.',
      highlights: [
        'Everything in Standard Per-Seat Plan across unlimited buildings',
        'Dedicated assisted Excel/SFG20 onboarding & data verification',
        'Annual Purchase Order / BACS invoicing option in GBP',
        'Priority UK support & quarterly Governor/Board Pack review setup',
      ],
      primary: false,
    },
  ];

  return (
    <div id="seo-page-pricing" className="animate-fadeIn">
      <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            {renderNavLink({ kind: 'home' }, 'Home', 'hover:text-slate-900 dark:hover:text-white')}
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-semibold text-slate-900 dark:text-white">Pricing</span>
          </nav>

          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-900/60">
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Transparent UK GBP Pricing · Zero Hidden Module Add-Ons</span>
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
              Simple, transparent UK CAFM pricing in GBP.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              Pay only for active estates staff seats. Occupant QR fault reporters and external contractors using Magic Links are always free—and every workspace includes all 10 Estates CAFM modules as standard.
            </p>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {pricingTiers.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 border ${
                  tier.primary
                    ? 'bg-white dark:bg-slate-950 border-[#EA580C] shadow-md ring-1 ring-[#EA580C]/20'
                    : 'cafm-surface-card'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-bold text-slate-950 dark:text-white">{tier.name}</h2>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        tier.primary
                          ? 'bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400 border border-orange-200 dark:border-orange-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tier.badge}
                    </span>
                  </div>

                  <div>
                    <div className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {tier.price}
                    </div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                      {tier.unit}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {tier.description}
                  </p>

                  <ul className="space-y-2.5 pt-2 text-sm text-slate-700 dark:text-slate-200">
                    {tier.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  {tier.primary ? (
                    <>
                      <button
                        type="button"
                        onClick={onOpenOnboardingWizard || onRequestAccess}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                        <span>Create Workspace &amp; Subscribe</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchTour('home')}
                        className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <Play className="w-4 h-4" aria-hidden="true" />
                        <span>Try Free Sandbox First</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onRequestAccess}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <span>Request Portfolio Quote</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="cafm-surface-card rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                Included in every Estates CAFM workspace
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No surprise charges for statutory compliance, mobile access, or PDF audit exports.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700 dark:text-slate-200">
              {includedEverywhere.map((item) => (
                <div key={item} className="flex items-start gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>All prices shown in GBP (excl. UK VAT). Scale seats up or down anytime in Stripe.</span>
              </span>
              {renderNavLink(
                { kind: 'seo-vs-legacy-cafm' },
                <>
                  <span>See how our pricing compares to legacy CAFM</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </>,
                'inline-flex items-center gap-1 font-semibold text-[#EA580C] dark:text-orange-400 hover:underline'
              )}
            </div>
          </div>
        </div>
      </section>

      {renderRelatedLinksBand(route.kind)}
    </div>
  );
};
