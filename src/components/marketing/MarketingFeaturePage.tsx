import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  FolderOpen,
  Gauge,
  GitBranch,
  Layers,
  Lock,
  Network,
  Play,
  PoundSterling,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type { GoodenoughDemoBundle } from '../../data/liveDemoData';
import type { LandingDemoTargetView } from './EstatesLandingPage';
import { LiveSpeedSandbox } from './LiveSpeedSandbox';
import { ScreenshotShowcase } from './ScreenshotShowcase';
import { SeoLandingPages } from './SeoLandingPages';
import {
  ASSET_360_PAGE_SCREENSHOTS,
  DOCUMENT_VAULT_PAGE_SCREENSHOTS,
  MARKETING_MODULE_PAGES,
  VISUAL_MAP_PAGE_SCREENSHOTS,
  getMarketingModuleBySlug,
  routeToPath,
  type MarketingModulePageData,
  type MarketingRoute,
  type MarketingScreenshotSpec,
} from './marketingRoutes';

interface MarketingFeaturePageProps {
  route: Exclude<MarketingRoute, { kind: 'home' }>;
  demoBundle: GoodenoughDemoBundle;
  onNavigateRoute: (route: MarketingRoute) => void;
  onLaunchTour: (view: LandingDemoTargetView) => void;
  onRequestAccess: () => void;
  onOpenOnboardingWizard?: () => void;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
}

const LIVE_SPEED_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/command-palette.png',
    alt: 'Global Cmd+K Command Palette open over the Estates CAFM workspace',
    caption: 'Global ⌘K Command Palette locates any asset, regime, certificate, or contractor in milliseconds.',
    urlLabel: 'estatescafm.com/app — Instant Quick Jump (⌘K)',
    device: 'desktop',
    highlights: [
      'Zero modal-loading spinners—search runs locally against hydrated tenant state',
      'Multi-token fuzzy matching across Asset Codes, Buildings, Certificate Refs, and Trades',
      'Jump straight into Mark PPM Done or Asset Passports without touching the mouse',
    ],
  },
  {
    src: '/screenshots/asset-register.png',
    alt: 'Estates CAFM Visual Asset Register displaying spacious plant cards with pastel system icons, system category filter pills, traffic-light status badges, and Cards/Table switcher',
    caption: 'Visual Asset Register with spacious plant cards, category filter pills, and 1-click switch to the full BSRIA compliance table.',
    urlLabel: 'estatescafm.com/app/assets',
    device: 'desktop',
    highlights: [
      'Calm visual plant cards with pastel UK building-services icons and single traffic-light compliance pills',
      'Instant 1-click toggle between Visual Cards and high-density BSRIA Compliance Table',
      'Slide-over Asset Passports open from any card without losing your scroll or filter state',
    ],
  },
];

const FIELD_PROOF_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/engineer-mobile.png',
    alt: 'Estates CAFM Engineer Mobile Console PWA running in a 390x844 mobile viewport',
    caption: 'Installable Engineer Mobile PWA with 6-digit PIN login, live work timers, and one-thumb sign-off.',
    urlLabel: 'estatescafm.com/mobile',
    device: 'mobile',
    highlights: [
      'Designed specifically for basements, plant rooms, and rooftops with offline-resilient PWA caching',
      '6-digit Company PIN sign-in gets technicians onto active jobs in under 3 seconds',
      'Live stopwatch, pause-for-parts holds, and completion photos sync straight to Asset Passports',
    ],
  },
  {
    src: '/screenshots/reactive-dispatch.png',
    alt: 'Reactive Breakdowns visual 3-column Kanban board with Emergency/Urgent/Routine priority pills, left colour stripes, and assignee avatars',
    caption: 'Visual 3-column Kanban Dispatch Board (New & Reported → In Progress → Completed) with priority stripes, fault photos, and live timers.',
    urlLabel: 'estatescafm.com/app/reactive',
    device: 'desktop',
    highlights: [
      'Default 3-column Kanban board with Emergency/Urgent/Routine filter pills and 4px priority stripes',
      'Inline fault photo thumbnails, SLA warning pills, and circular engineer/contractor initials avatars',
      'Switch to dense Table View or generate branded QR fault posters in one click',
    ],
  },
  {
    src: '/screenshots/ppm-checklist-modal.png',
    alt: 'Interactive SFG20 Task Checklist execution during PPM sign-off with numeric readings and certificate upload',
    caption: 'Field engineers complete SFG20 checklists, record numeric test readings, and upload PDFs on site.',
    urlLabel: 'estatescafm.com/app/ppm-schedule — Field Sign-Off',
    device: 'desktop',
    highlights: [
      'Live min/max threshold validation catches L8 temperature or boiler pressure breaches on the spot',
      'Failed statutory checks auto-flag Remedial Action Required with pre-filled defect escalation',
      'Attach Gas Safe, LOLER, BAFE, or EICR certificates directly from phone or tablet',
    ],
  },
];

const COMPLIANCE_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/certificate-vault.png',
    alt: 'Compliance Certificate & Document Vault showing Expired, Expiring within 30 Days, and Valid statutory certificates',
    caption: 'Central Compliance Certificate & Document Vault tracking CP15, LOLER, L8, BS 5839, EICR, Insurance, and RAMS.',
    urlLabel: 'estatescafm.com/app/document-vault',
    device: 'desktop',
    highlights: [
      'Live RAG expiry tracking flags lapsed and 30-day expiring certificates across every building',
      'Tenant-isolated Firebase Storage paths enforce strict multi-company security boundaries',
      'Export complete CSV certificate indexes for trustees, insurers, and HSE inspectors',
    ],
  },
  {
    src: '/screenshots/risk-compliance.png',
    alt: 'BSRIA Risk and Building Compliance Distribution Grid heatmap',
    caption: 'Clickable BSRIA Risk × Building heatmap showing statutory exposure across your entire estate.',
    urlLabel: 'estatescafm.com/app/risk-intelligence',
    device: 'desktop',
    highlights: [
      'Separate SFG20 Statutory obligations from Mandatory and Discretionary workloads',
      'Click any building/risk cell to jump straight to the matching plant assets',
      'Generate committee-ready Compliance PDFs and quarterly trend reports in one click',
    ],
  },
  {
    src: '/screenshots/audit-trail.png',
    alt: 'Maintenance and Callout Audit Trail showing Problem Asset Radar and repeat breakdown rankings',
    caption: 'Immutable Maintenance & Callout Audit Trail with Problem Asset Radar for capital planning.',
    urlLabel: 'estatescafm.com/app/audit-trail',
    device: 'desktop',
    highlights: [
      'Unites PPM sign-offs, SFG20 checklist readings, callouts, and reactive repairs in one timeline',
      'Automated 0–100 Problem Asset Risk Score justifies lifecycle CapEx replacements',
      'Built-in Row-Level Security (RLS) audit suite verifies multi-tenant data isolation',
    ],
  },
  {
    src: '/screenshots/company-backups-slots.png',
    alt: 'Company Admin Database Backups card showing 3 rolling cloud backup slots with Auto Daily and Manual Backup badges, record counts, and Download and Roll Back actions',
    caption: '3 Rolling Full-Database Cloud Backups right on your Company Admin page—download anytime or roll back in clicks.',
    urlLabel: 'estatescafm.com/app/users — Company Backups',
    device: 'desktop',
    highlights: [
      'Backs up all 13 operational modules: Assets, PPM Regimes, Contractors, POs & Budgets, Compliance Docs, Reactive Jobs & Team Roster',
      'Stored in strictly company-isolated Firebase Storage paths (up to 25 MB per snapshot) with automatic daily rotation',
      'One-click JSON download lets Company Admins keep independent offline copies whenever required',
    ],
  },
  {
    src: '/screenshots/company-backups-rollback-modal.png',
    alt: 'Safe Company Rollback modal showing live Before to After Record Preview table, Pre-Rollback Safety Backup checkbox, and typed RESTORE confirmation guardrail',
    caption: 'Guarded Safe Rollback previews exact Before → After record counts and takes an automatic safety backup first.',
    urlLabel: 'estatescafm.com/app/users — Safe Rollback',
    device: 'desktop',
    highlights: [
      'Shows live record count diffs across every module before a single record is changed',
      'Choose Full Company Rollback or Specific Modules Only (e.g., restore Assets & PPMs without touching today’s Reactive Jobs)',
      'Automatically captures a Pre-Rollback Safety Backup first and requires typing RESTORE to prevent accidental clicks',
    ],
  },
  {
    src: '/screenshots/company-isolated-changelog.png',
    alt: 'Estates CAFM Change Log showing Company-Isolated Audit Stream badge, audit KPI metrics, search and user attribution filters, and timestamped modification rows',
    caption: 'Company-Isolated Change Log automatically stamps every user edit across desktop and mobile with strict tenant isolation.',
    urlLabel: 'estatescafm.com/app/changelog',
    device: 'desktop',
    highlights: [
      'Every asset edit, PPM sign-off, PO approval, document upload, and reactive update is logged with user identity and timestamp',
      'Database security rules enforce strict company isolation so no organisation can ever view another company’s activity',
      'Export filtered CSV or TXT audit reports in one click for external auditors and trustees',
    ],
  },
];

const UK_STATUTORY_PILLARS = [
  {
    code: 'HSE L8 / HSG274',
    title: 'Legionella & Water Hygiene',
    detail: 'Monthly sentinel temps (≥50°C hot / ≤20°C cold), 6-Monthly TMV3 fail-safe checks, and annual CWST hygiene.',
  },
  {
    code: 'BS 5839-1 & BS 5266',
    title: 'Fire Alarms & Emergency Lighting',
    detail: 'Weekly In-House call point tests, Monthly flick tests, 6-Monthly BAFE servicing, and Annual 3-hour drain tests.',
  },
  {
    code: 'Gas Safety (CP15)',
    title: 'Commercial Boilers & Combustion',
    detail: 'Monthly plant room pressure & safety checks paired with Annual Gas Safe CP15 certification uploads.',
  },
  {
    code: 'LOLER 1998',
    title: 'Lifts & Lifting Equipment',
    detail: 'Monthly autodialler & door checks alongside 6-Monthly Thorough Examination reports and advisory tracking.',
  },
  {
    code: 'BS 7671 (EICR)',
    title: 'Fixed Wire Electrical',
    detail: '5-Year EICR tracking with C1/C2/C3 remedial logging, switchgear schedules, and linked PDF evidence.',
  },
  {
    code: 'F-Gas & SFG20 HVAC',
    title: 'Cooling & Air Handling Units',
    detail: 'Quarterly AHU filter/belt checks and 6-Monthly F-Gas leak checks with refrigerant charge logging.',
  },
];

export const MarketingFeaturePage: React.FC<MarketingFeaturePageProps> = ({
  route,
  demoBundle,
  onNavigateRoute,
  onLaunchTour,
  onRequestAccess,
  onOpenOnboardingWizard,
  onOpenOccupantPortal,
}) => {
  if (
    route.kind === 'seo-ppm-scheduling' ||
    route.kind === 'seo-reactive-maintenance' ||
    route.kind === 'seo-compliance-asset-register' ||
    route.kind === 'seo-small-teams' ||
    route.kind === 'seo-vs-legacy-cafm' ||
    route.kind === 'seo-pricing' ||
    route.kind === 'seo-faq'
  ) {
    return (
      <SeoLandingPages
        route={route}
        onNavigateRoute={onNavigateRoute}
        onLaunchTour={onLaunchTour}
        onRequestAccess={onRequestAccess}
        onOpenOnboardingWizard={onOpenOnboardingWizard}
        onOpenOccupantPortal={onOpenOccupantPortal}
      />
    );
  }
  const renderPageCtaBanner = (
    title: string,
    subtitle: string,
    demoView: LandingDemoTargetView,
    demoButtonLabel: string
  ) => (
    <section className="py-16 sm:py-20 bg-[#0F172A] text-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
        <p className="text-xs sm:text-sm font-semibold tracking-wide text-orange-400">
          Live Interactive JAM College Sandbox · Zero Signup Required
        </p>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
          {title}
        </h2>
        <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
          {subtitle}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onLaunchTour(demoView)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{demoButtonLabel}</span>
          </button>
          <button
            type="button"
            onClick={onRequestAccess}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <span>Request Company Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );

  // 0A. DEDICATED SIGNATURE PAGE — ESTATESCAFM ASSET 360° (#/asset-360)
  if (route.kind === 'asset-360') {
    const asset360Capabilities = [
      {
        title: 'Automatic Same-Name & Explicit Plant Groups',
        description:
          'Group identical equipment (fire extinguishers, modular boilers, AHUs, risers) automatically by site & normalised name—or build explicit plant groups with autoMatchRules and typo alias merging while preserving every serial number.',
      },
      {
        title: 'Lifecycle & Lifespan CapEx Tracking',
        description:
          'See exact elapsed lifespan %, remaining service years, warranty cut-offs, and mid-life overhaul milestones for any single asset or grouped plant bank so capital replacement bids are backed by hard data.',
      },
      {
        title: 'Risk-Honest Statutory Aggregation',
        description:
          'Additive totals (unit counts, YTD spend, lifetime POs, call-outs) roll up cleanly, while compliance never averages away risk—always surfacing the oldest overdue SFG20 Red/Pink task, soonest expiring certificate, or open remedial.',
      },
      {
        title: 'Per-Asset Pass / Fail / N/A Group Inspections',
        description:
          'Run one PPM schedule against an entire plant group and record individual Pass, Fail, or N/A sign-offs per serial/tag, escalating any failed unit straight into a remedial breakdown.',
      },
      {
        title: 'PPM vs. Reactive vs. Spares Cost Breakdown',
        description:
          'Track exact YTD and lifetime spend across PPM Maintenance, Reactive Repairs, and Spares & Parts with clickable PO chips that jump straight into the underlying commercial record.',
      },
      {
        title: 'Verified Paperwork Vault & SHA-256 Bundles',
        description:
          'Keep CP15, LOLER, L8, OEM manuals, commissioning sheets, and warranties verified by staff—and export a SHA-256 tamper-evident Audit Bundle PDF pre-scoped to any asset or plant group in 1 click.',
      },
    ];

    const asset360Workflow = [
      {
        step: '01',
        title: 'Group Identical Plant or Open Any Unit',
        detail:
          'Switch the Asset Register to Same Name (Site-Scoped) or Explicit Groups—or open any individual boiler, lift, or chiller—to launch Asset 360° with zero manual spreadsheet roll-ups.',
      },
      {
        step: '02',
        title: 'Monitor Lifecycle, SFG20 Compliance & Spend',
        detail:
          'Inspect elapsed lifespan %, warranty/overhaul markers, SFG20 statutory vs. optimal split, verified paperwork, and exact PPM/Reactive/Spares PO spend on one calm screen.',
      },
      {
        step: '03',
        title: 'Pivot to Visual Map or Export Board Proof',
        detail:
          'Jump from any PO or timeline item straight into Estates CAFM Visual Map to trace supplier quotes and budgets, or click Export Audit Bundle for a SHA-256 stamped PDF.',
      },
    ];

    return (
      <div id="marketing-page-asset-360" className="animate-fadeIn">
        {/* Hero */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Estates CAFM Asset 360°
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-900 text-white dark:bg-orange-600">
                    <Layers className="w-3.5 h-3.5" />
                    <span>Estates CAFM Signature Architecture</span>
                  </span>
                  <span className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                    Asset Lifecycle · Smart Grouping · Total Cost of Ownership
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  Asset 360°: Manage every plant unit, grouped system, and pound of lifecycle cost in one view.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Built into the core of <strong className="text-slate-900 dark:text-white">Estates CAFM</strong>, <strong className="text-slate-900 dark:text-white">Asset 360°</strong> turns static asset lists into live lifecycle and costing intelligence—tracking single units, automatic same-name sets, and explicit plant banks from commissioning to end-of-life.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    id="asset-360-page-try-live-btn"
                    type="button"
                    onClick={() => onLaunchTour('asset-360')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Try Asset 360° Live</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'visual-map' })}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Network className="w-4 h-4 text-[#EA580C]" />
                    <span>Explore Visual Map</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRequestAccess}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Request Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Pillar Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              {[
                {
                  label: 'Grouping Modes',
                  value: 'Single · Auto · Explicit',
                  detail: 'Same-name sets & plant banks with serials preserved',
                },
                {
                  label: 'Risk Roll-Up',
                  value: 'Worst-Case Honest',
                  detail: 'Never averages away overdue SFG20 or expiring certs',
                },
                {
                  label: 'Cost Allocation',
                  value: 'PPM · Reactive · Spares',
                  detail: 'YTD & lifetime Asset TCO backed by exact PO splits',
                },
                {
                  label: 'Audit Readiness',
                  value: 'SHA-256 Sealed PDF',
                  detail: '1-click compliance bundles per unit or plant group',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="cafm-surface-card rounded-xl p-4 space-y-1"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {stat.label}
                  </p>
                  <p className="text-base font-bold text-slate-950 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Product Screenshots */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Real Product Screenshots · Click Any View to Expand
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Inside Estates CAFM Asset 360° &amp; Smart Plant Grouping
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Every screenshot below is captured directly from the live JAM College workspace—showing grouped plant lifecycle tracking, automatic same-name clustering, single-unit CapEx drill-down, and verified paperwork &amp; PO costing.
              </p>
            </div>
            <ScreenshotShowcase screenshots={ASSET_360_PAGE_SCREENSHOTS} />
          </div>
        </section>

        {/* Capabilities & Workflow */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Managing Assets &amp; Costing Together
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Built to answer every estates &amp; finance question in seconds.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {asset360Capabilities.map((item) => (
                <div key={item.title} className="cafm-surface-card rounded-xl p-5 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>

            {/* 3-Step Workflow */}
            <div className="space-y-5">
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                How Estates Teams Use Asset 360° Every Week
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {asset360Workflow.map((wf) => (
                  <div
                    key={wf.step}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white text-xs font-mono font-bold">
                      Step {wf.step}
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                      {wf.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {wf.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Cross-Brand Bridge to Visual Map */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="p-3 rounded-xl bg-slate-900 dark:bg-orange-600 text-white shrink-0">
                  <Network className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                    The Other Half of Estates CAFM
                  </p>
                  <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                    Pair Asset 360° with Estates CAFM Visual Map
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Every Purchase Order, contractor quote, nominal budget, in-house job, and certificate shown inside Asset 360° opens live on the interactive 10-module Visual Map—so you can follow any pound across your entire estate in one click.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'visual-map' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>Explore Visual Map Page</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {renderPageCtaBanner(
          'Inspect live grouped plant, lifecycle bars, and Asset TCO right now.',
          'Launch Asset 360° directly inside the JAM College sandbox—toggle between Group View and Single Asset, verify paperwork, and test Automatic Same-Name Grouping with zero signup.',
          'asset-360',
          'Open Asset 360° in Live Demo'
        )}
      </div>
    );
  }

  // 0B. DEDICATED SIGNATURE PAGE — ESTATESCAFM VISUAL MAP (#/visual-map)
  if (route.kind === 'visual-map') {
    const visualMapCapabilities = [
      {
        title: '10-Module Bidirectional Relational Graph',
        description:
          'Connects Assets, PPM Schedules, In-House Jobs, Reactive Breakdowns, Contractor Call-Outs, Suppliers, Quotes, Purchase Orders, UK Nominal Cost Codes, and Compliance Certificates on one interactive canvas.',
      },
      {
        title: 'Multi-Asset PO Cost Allocation Splits',
        description:
          'When one contractor invoice covers two boilers or multiple lifts, split the PO cleanly by exact % or £ share (e.g. 60% / £532.80 & 40% / £355.20) so Asset 360° TCO stays 100% accurate.',
      },
      {
        title: 'Side-by-Side Quotes & 3-Way Invoice Match',
        description:
          'Compare competing contractor bids with RAMS PDFs and accreditation expiry dots, convert the winner to a PO in 1 click, and surface live Quoted vs. PO vs. Invoiced variance alerts right on the map.',
      },
      {
        title: 'Live UK Nominal Cost Code Budget Bars',
        description:
          'Every Purchase Order links directly to its UK nominal code (e.g. 6100 Mechanical, 6200 Reactive Repairs) with live committed vs. invoiced budget utilisation visible on the graph.',
      },
      {
        title: 'Click-to-Pivot Breadcrumb Navigation',
        description:
          'Click any card on the Visual Map to re-centre the entire graph around that record—moving from PO → Asset → Statutory PPM → Contractor → Certificate with persistent Back breadcrumbs.',
      },
      {
        title: 'In-House Escalation & + Link Repair',
        description:
          'Escalate any In-House Job into a Contractor Call-Out or Purchase Order in 1 click, or hit + Link Record on the map to attach missing assets, quotes, or certificates without leaving the canvas.',
      },
    ];

    const visualMapWorkflow = [
      {
        step: '01',
        title: 'Open Visual Map from Any PO, Asset or Job',
        detail:
          'Click the Visual Map button inside any Purchase Order, Asset 360°, Contractor Profile, or Reactive Breakdown to render its live curved-link relationship hub.',
      },
      {
        step: '02',
        title: 'Audit Spend, Splits, Budgets & Compliance',
        detail:
          'Verify proportional multi-asset PO allocations, 3-way match variances, nominal cost code utilisation, and supplier insurance expiry dots in one visual scan.',
      },
      {
        step: '03',
        title: 'Click Any Node to Pivot or Open Full Drawer',
        detail:
          'Click any connected card to pivot the graph across modules—or click ↗ to open its slide-over drawer with the breadcrumb stack preserved.',
      },
    ];

    return (
      <div id="marketing-page-visual-map" className="animate-fadeIn">
        {/* Hero */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Estates CAFM Visual Map
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-900 text-white dark:bg-orange-600">
                    <Network className="w-3.5 h-3.5" />
                    <span>Estates CAFM Signature Architecture</span>
                  </span>
                  <span className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                    10-Module Graph · Multi-Asset PO Costing · Zero Silos
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  Visual Map: Trace every Asset, Job, Contractor, Quote, PO &amp; Budget in one clickable graph.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Exclusive to <strong className="text-slate-900 dark:text-white">Estates CAFM</strong>, <strong className="text-slate-900 dark:text-white">Visual Map</strong> connects your entire estates operation and commercial ledger—so finance and estates managers never ask “which asset was this PO for?” again.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    id="visual-map-page-try-live-btn"
                    type="button"
                    onClick={() => onLaunchTour('visual-map')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Open Visual Map Live</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'asset-360' })}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-[#EA580C]" />
                    <span>Explore Asset 360°</span>
                  </button>
                  <button
                    type="button"
                    onClick={onRequestAccess}
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <span>Request Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Pillar Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              {[
                {
                  label: 'Connected Scope',
                  value: '10 Live Modules',
                  detail: 'Bidirectional links from plant assets to finance POs & certs',
                },
                {
                  label: 'Invoice Cost Split',
                  value: 'Multi-Asset % / £',
                  detail: 'Split shared POs across units so Asset TCO stays exact',
                },
                {
                  label: 'Commercial Control',
                  value: 'Quote → PO → 3-Way',
                  detail: 'Compare bids, catch overruns & toggle Client-Facing view',
                },
                {
                  label: 'Graph Navigation',
                  value: 'Click-to-Pivot',
                  detail: 'Jump across unlimited hops with persistent breadcrumbs',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="cafm-surface-card rounded-xl p-4 space-y-1"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {stat.label}
                  </p>
                  <p className="text-base font-bold text-slate-950 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Product Screenshots */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Real Product Screenshots · Click Any View to Expand
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Inside Estates CAFM Visual Map &amp; Connected Costing
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Inspect real live captures of the PO-Centered Visual Map, Click-to-Pivot Asset Hub, Multi-Asset PO Cost Allocation drawer, and Side-by-Side Quote Comparison matrix.
              </p>
            </div>
            <ScreenshotShowcase screenshots={VISUAL_MAP_PAGE_SCREENSHOTS} />
          </div>
        </section>

        {/* Capabilities & Workflow */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Complete Operational &amp; Cost Traceability
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Every fault, quote, contractor, and pound stays visibly connected.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visualMapCapabilities.map((item) => (
                <div key={item.title} className="cafm-surface-card rounded-xl p-5 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>

            {/* 3-Step Workflow */}
            <div className="space-y-5">
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                How Visual Map Eliminates Silos &amp; Cost Blind Spots
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {visualMapWorkflow.map((wf) => (
                  <div
                    key={wf.step}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white text-xs font-mono font-bold">
                      Step {wf.step}
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                      {wf.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {wf.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Cross-Brand Bridge to Asset 360 */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="p-3 rounded-xl bg-slate-900 dark:bg-orange-600 text-white shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                    The Other Half of Estates CAFM
                  </p>
                  <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                    Pair Visual Map with Estates CAFM Asset 360°
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    See how every multi-asset PO split and linked quote on Visual Map rolls automatically into Asset 360°—driving live lifespan bars, PPM vs. Reactive vs. Spares cost breakdowns, and CapEx planning.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'asset-360' })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span>Explore Asset 360° Page</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {renderPageCtaBanner(
          'Click through the live 10-module Visual Map with real PO splits right now.',
          'Launch the interactive Visual Map centered on PO-2026-0002 inside the JAM College sandbox—click any asset, contractor, quote, or cost code to pivot live.',
          'visual-map',
          'Open Visual Map in Live Demo'
        )}
      </div>
    );
  }

  // 0C. DEDICATED SIGNATURE PAGE — SFG20 COMPLIANCE CERTIFICATE & DOCUMENT VAULT (/document-vault)
  if (route.kind === 'document-vault') {
    const vaultCapabilities = [
      {
        title: '10 UK SFG20 Statutory & Operational Folders',
        description:
          'Automatically organises Fire & Life Safety (RRO 2005), Gas & Boilers (CP15/CP17), Electrical (EICR), Water Hygiene (HSE ACOP L8), Lifting (LOLER), HVAC/F-Gas, Asbestos (CAR 2012), Contractor RAMS/Insurance, POs/Invoices, and O&M Manuals—each explaining in plain English what belongs inside.',
      },
      {
        title: 'Automated SFG20 Legal Upload Reminders',
        description:
          'Cross-checks every SFG20 Red (Statutory) and Pink (Mandatory) plant asset, PPM regime, uploaded certificate, and contractor insurance policy—flagging MISSING, EXPIRED, and EXPIRING paperwork with exact UK legislation.',
      },
      {
        title: '3 Smart Folder Views + Inline Drag-and-Drop',
        description:
          'Switch in one click between SFG20 Discipline, Building / Site, and Document Type folders. Open any folder into a split-pane tree explorer and drag-and-drop PDFs or photos straight in to auto-tag them.',
      },
      {
        title: '100% Downloadable Files & 1-Click ZIP Archives',
        description:
          'Preview or download any individual file in 1 click—or click Download Folder (.zip) / Download All (.zip) to bundle structured SFG20 folders alongside an audit CSV index and manifest.',
      },
      {
        title: 'Configurable 30d / 60d / 90d Alerts & Home Triage Sync',
        description:
          'Choose your organisation’s renewal warning window (30, 60, or 90 days) and surface missing statutory certificates directly in Home Morning Triage and the Live Action Inbox Bell.',
      },
      {
        title: '1-Click Pre-Filled Upload & Contractor Magic Link Chasing',
        description:
          'Click Upload Certificate on any legal reminder to pre-fill the exact Asset, Building, Category, and UK Standard—or click Chase Contractor to send a zero-login Magic Link for direct PDF upload.',
      },
    ];

    const vaultWorkflow = [
      {
        step: '01',
        title: 'Browse SFG20 Folders & Spot Legal Gaps Instantly',
        detail:
          'Open Certificate Vault to inspect SFG20 Red Statutory Coverage %, see plain-English guidance on what belongs in every folder, and review automated Legal Reminders.',
      },
      {
        step: '02',
        title: 'Upload Directly or Chase Contractors in 1 Click',
        detail:
          'Drag and drop PDFs into any folder, click Upload Certificate on a reminder with Asset & Standard pre-filled, or send a Contractor Magic Link so suppliers upload certs themselves.',
      },
      {
        step: '03',
        title: 'Download Any File, Folder ZIP, or Legal Gap PDF',
        detail:
          'Hand HSE inspectors, insurers, or governors a complete structured .zip archive with an SFG20 CSV compliance index or an executive Legal Gap Report PDF in seconds.',
      },
    ];

    return (
      <div id="marketing-page-document-vault" className="animate-fadeIn">
        {/* Hero */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">
                Estates CAFM Document Vault
              </span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-900 text-white dark:bg-orange-600">
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Estates CAFM Signature Architecture</span>
                  </span>
                  <span className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                    SFG20 Folders · Legal Upload Reminders · 1-Click ZIP Audit Packs
                  </span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  Document Vault: SFG20-structured folders, automated legal reminders, and 1-click file &amp; ZIP downloads.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  Built directly into <strong className="text-slate-900 dark:text-white">Estates CAFM</strong> alongside Asset 360° and Visual Map, the <strong className="text-slate-900 dark:text-white">Compliance Certificate &amp; Document Vault</strong> keeps every UK statutory certificate, RAMS PDF, insurance policy, PO, and O&amp;M manual organised—and automatically reminds your team whenever legally required paperwork is missing or nearing expiry.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    id="document-vault-page-try-live-btn"
                    type="button"
                    onClick={() => onLaunchTour('document-vault')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Try Document Vault Live</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'asset-360' })}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-[#EA580C]" />
                    <span>Explore Asset 360°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'visual-map' })}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Network className="w-4 h-4 text-[#EA580C]" />
                    <span>Explore Visual Map</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 4-Pillar Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              {[
                {
                  label: 'SFG20 Folder Tree',
                  value: '10 Statutory Disciplines',
                  detail: 'Group by SFG20 Discipline, Building / Site, or Document Type',
                },
                {
                  label: 'Legal Reminders',
                  value: 'Missing · Expired · 30/60/90d',
                  detail: 'Flags SFG20 Red & Pink gaps synced straight to Home Triage',
                },
                {
                  label: 'Universal Downloads',
                  value: 'Single File + Folder .zip',
                  detail: 'Every file previewable & downloadable with SFG20 CSV audit index',
                },
                {
                  label: 'Zero-Friction Upload',
                  value: 'Drag-Drop + Magic Links',
                  detail: 'Pre-filled Upload Drawer or contractor self-upload portal',
                },
              ].map((stat) => (
                <div key={stat.label} className="cafm-surface-card rounded-xl p-4 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {stat.label}
                  </p>
                  <p className="text-base font-bold text-slate-950 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Live Product Screenshots */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Real Product Screenshots · Click Any View to Expand
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Inside Estates CAFM Compliance Certificate &amp; Document Vault
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Captured directly from the live JAM College workspace—showing the SFG20 Folder Explorer, Split Folder Inspector with inline drag-and-drop &amp; ZIP downloads, automated Legal Paperwork Reminders, and the searchable All Files Register.
              </p>
            </div>
            <ScreenshotShowcase screenshots={DOCUMENT_VAULT_PAGE_SCREENSHOTS} />
          </div>
        </section>

        {/* Capabilities & Workflow */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Built for UK Statutory Compliance &amp; Instant Audits
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Never chase a missing CP15, EICR, LOLER, or L8 certificate the night before an inspection.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {vaultCapabilities.map((item) => (
                <div key={item.title} className="cafm-surface-card rounded-xl p-5 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>

            {/* 3-Step Workflow */}
            <div className="space-y-5">
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                How Estates Teams Stay 100% Audit-Ready Every Month
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {vaultWorkflow.map((wf) => (
                  <div
                    key={wf.step}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white text-xs font-mono font-bold">
                      Step {wf.step}
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                      {wf.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {wf.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Cross-Brand Bridge to Asset 360 & Visual Map */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="p-3 rounded-xl bg-slate-900 dark:bg-orange-600 text-white shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                    The Complete Estates CAFM Trio
                  </p>
                  <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                    Connected live to Asset 360° &amp; Visual Map
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Every statutory certificate, RAMS PDF, and Purchase Order filed in the Document Vault links automatically into Asset 360° lifecycles and the 10-module Visual Map—so compliance paperwork, assets, and spend never drift apart.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'asset-360' })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Asset 360°</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'visual-map' })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Visual Map</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {renderPageCtaBanner(
          'Explore SFG20 folders, legal reminders, and 1-click ZIP downloads live.',
          'Open the Compliance Certificate & Document Vault directly inside the JAM College sandbox—browse SFG20 folders, inspect statutory gaps, and test instant file & ZIP downloads with zero signup.',
          'document-vault',
          'Open Document Vault in Live Demo'
        )}
      </div>
    );
  }

  // 1. LIVE SPEED DEDICATED PAGE
  if (route.kind === 'live-speed') {
    return (
      <div id="marketing-page-live-speed" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">Live Speed</span>
            </nav>

            <div className="max-w-3xl space-y-4">
              <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                <Gauge className="w-4 h-4" />
                <span>Sub-Millisecond Architecture · Built for Daily Speed</span>
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                Legacy CAFM takes 8 clicks and 4 page reloads. Estates CAFM takes 0.05 ms.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                Test the actual browser filtering engine below, compare real everyday estates workflows side by side, and inspect screenshots of the live register and ⌘K Quick Jump palette.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onLaunchTour('table')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Try Full Asset Register Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'modules-hub' })}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span>Explore All 10 Modules</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Live Embedded Interactive Register & Legacy Comparison */}
        <LiveSpeedSandbox
          assets={demoBundle.assets}
          onLaunchDemoAtView={(view) => onLaunchTour(view)}
        />

        {/* Real Annotated Product Screenshots */}
        <section className="py-16 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Real Product Screenshots · Click Any View to Zoom
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Instant navigation across every screen—zero reload drag.
              </h2>
            </div>
            <ScreenshotShowcase screenshots={LIVE_SPEED_SCREENSHOTS} />
          </div>
        </section>

        {renderPageCtaBanner(
          'Feel the speed inside the live JAM College workspace.',
          'Hit ⌘K, filter 26 multi-building plant assets, and inspect slide-over passports with zero login required.',
          'table',
          'Open Asset Register in Live Demo'
        )}
      </div>
    );
  }

  // 2. MODULES HUB PAGE (#/modules)
  if (route.kind === 'modules-hub') {
    return (
      <div id="marketing-page-modules-hub" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">Modules</span>
            </nav>

            <div className="max-w-3xl space-y-4">
              <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                <Sparkles className="w-4 h-4" />
                <span>Complete UK Estates Platform · 10 Integrated Modules</span>
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                Every estates workflow—one unified system with real product walkthroughs.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                Select any module below to explore its dedicated guide, full-resolution product screenshots, step-by-step workflow, and UK statutory compliance coverage.
              </p>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            {/* Flagship Estates CAFM Brand Pillars */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <article className="cafm-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col justify-between">
                <div>
                  <a
                    href={routeToPath({ kind: 'asset-360' })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateRoute({ kind: 'asset-360' });
                    }}
                    className="block relative aspect-[16/10] bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                  >
                    <img
                      src="/screenshots/asset-360-group-overview.png"
                      alt="Estates CAFM Asset 360 Group Overview showing lifecycle bars, SFG20 compliance, and PO spend"
                      className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                        <Layers className="w-3 h-3 text-orange-400" />
                        <span>Signature Pillar</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EA580C] text-white text-[10px] font-bold uppercase tracking-wide">
                        <PoundSterling className="w-3 h-3" />
                        <span>Lifecycle &amp; TCO</span>
                      </span>
                    </div>
                  </a>
                  <div className="p-6 space-y-2.5">
                    <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                      Estates CAFM Asset 360°
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Monitor single units, automatic same-name sets, and explicit plant banks—tracking lifespan bars, worst-case SFG20 compliance, verified certificates, and PPM vs. Reactive vs. Spares PO spend.
                    </p>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white/80 dark:bg-slate-900/80">
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'asset-360' })}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                  >
                    <span>Explore Asset 360°</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchTour('asset-360')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Try Live</span>
                  </button>
                </div>
              </article>

              <article className="cafm-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col justify-between">
                <div>
                  <a
                    href={routeToPath({ kind: 'visual-map' })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateRoute({ kind: 'visual-map' });
                    }}
                    className="block relative aspect-[16/10] bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                  >
                    <img
                      src="/screenshots/connection-map-po-hub.png"
                      alt="Estates CAFM Visual Map centered on PO-2026-0002 linking split assets, contractor, quote, cost code, and certificates"
                      className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                        <Network className="w-3 h-3 text-orange-400" />
                        <span>Signature Pillar</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EA580C] text-white text-[10px] font-bold uppercase tracking-wide">
                        <GitBranch className="w-3 h-3" />
                        <span>10-Module Graph</span>
                      </span>
                    </div>
                  </a>
                  <div className="p-6 space-y-2.5">
                    <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                      Estates CAFM Visual Map
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Trace every Asset, Job, Contractor, Quote, PO, Cost Code &amp; Certificate on one interactive hub-and-spoke graph—complete with multi-asset PO cost splits and click-to-pivot breadcrumbs.
                    </p>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white/80 dark:bg-slate-900/80">
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'visual-map' })}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                  >
                    <span>Explore Visual Map</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchTour('visual-map')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Try Live</span>
                  </button>
                </div>
              </article>

              <article className="cafm-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col justify-between">
                <div>
                  <a
                    href={routeToPath({ kind: 'document-vault' })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateRoute({ kind: 'document-vault' });
                    }}
                    className="block relative aspect-[16/10] bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                  >
                    <img
                      src="/screenshots/certificate-vault.png"
                      alt="Estates CAFM SFG20 Compliance Certificate and Document Vault showing statutory folders, legal upload reminders, and ZIP downloads"
                      className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider">
                        <FolderOpen className="w-3 h-3 text-emerald-400" />
                        <span>Signature Pillar</span>
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wide">
                        <ShieldCheck className="w-3 h-3" />
                        <span>SFG20 Vault</span>
                      </span>
                    </div>
                  </a>
                  <div className="p-6 space-y-2.5">
                    <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                      Compliance Document Vault
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Organise UK statutory certificates in 10 SFG20 folders with plain-English guidance, automated legal upload reminders (30/60/90d), drag-and-drop filing, and 1-click file &amp; ZIP downloads.
                    </p>
                  </div>
                </div>
                <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white/80 dark:bg-slate-900/80">
                  <button
                    type="button"
                    onClick={() => onNavigateRoute({ kind: 'document-vault' })}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                  >
                    <span>Explore Document Vault</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchTour('document-vault')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Try Live</span>
                  </button>
                </div>
              </article>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
              {MARKETING_MODULE_PAGES.map((mod) => {
                const leadShot = mod.screenshots[0];
                const isFeaturedWide = mod.slug === 'contractor-portal';
                return (
                  <article
                    key={mod.slug}
                    className={`cafm-card-lift rounded-2xl border overflow-hidden flex flex-col justify-between ${
                      isFeaturedWide
                        ? 'md:col-span-2 lg:col-span-3 border-teal-200 dark:border-teal-800/80 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900'
                    }`}
                  >
                    <div className={isFeaturedWide ? 'grid grid-cols-1 lg:grid-cols-12 flex-1' : ''}>
                      <a
                        href={routeToPath({ kind: 'module-detail', slug: mod.slug })}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigateRoute({ kind: 'module-detail', slug: mod.slug });
                        }}
                        className={`block relative aspect-[16/10] bg-slate-100 dark:bg-slate-950 overflow-hidden group ${
                          isFeaturedWide
                            ? 'lg:col-span-6 lg:aspect-auto border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800'
                            : 'border-b border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <img
                          src={leadShot.src}
                          alt={leadShot.alt}
                          loading="lazy"
                          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-900/90 text-white text-[11px] font-mono font-bold">
                            {mod.number}
                          </span>
                          {mod.badge && (
                            <span
                              className={`px-2 py-0.5 rounded-md text-white text-[10px] font-bold uppercase tracking-wide ${
                                isFeaturedWide ? 'bg-teal-600' : 'bg-[#EA580C]'
                              }`}
                            >
                              {mod.badge}
                            </span>
                          )}
                        </div>
                      </a>

                      <div className={`p-6 space-y-3 ${isFeaturedWide ? 'lg:col-span-6 sm:p-8 flex flex-col justify-center' : ''}`}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {mod.audiences.map((aud) => (
                            <span
                              key={aud}
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            >
                              {aud}
                            </span>
                          ))}
                        </div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                          {mod.shortLabel}
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {mod.subheadline}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white/70 dark:bg-slate-900/80">
                      <button
                        type="button"
                        onClick={() => onNavigateRoute({ kind: 'module-detail', slug: mod.slug })}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 cursor-pointer"
                      >
                        <span>View Full Guide &amp; Screenshots</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchTour(mod.demoView)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Try Live</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {renderPageCtaBanner(
          'See all 10 modules working together in the live JAM College estate.',
          'Switch seamlessly between Building Health Cards, Asset Register, Multi-Frequency PPMs, Certificate Vault, Job Costing & POs, Zero-Login Contractor Portal, and Mobile Dispatch.',
          'home',
          'Launch Live JAM College Tour'
        )}
      </div>
    );
  }

  // 3. INDIVIDUAL MODULE DETAIL PAGE (#/modules/:slug)
  if (route.kind === 'module-detail') {
    const modIndex = MARKETING_MODULE_PAGES.findIndex((m) => m.slug === route.slug);
    const mod: MarketingModulePageData =
      getMarketingModuleBySlug(route.slug) || MARKETING_MODULE_PAGES[0];
    const prevMod = modIndex > 0 ? MARKETING_MODULE_PAGES[modIndex - 1] : null;
    const nextMod =
      modIndex >= 0 && modIndex < MARKETING_MODULE_PAGES.length - 1
        ? MARKETING_MODULE_PAGES[modIndex + 1]
        : null;

    return (
      <div id={`marketing-page-module-${mod.slug}`} className="animate-fadeIn">
        {/* Hero */}
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'modules-hub' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Modules
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">{mod.shortLabel}</span>
            </nav>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                    {mod.eyebrow}
                  </span>
                  {mod.badge && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                      {mod.badge}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                  {mod.headline}
                </h1>
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                  {mod.subheadline}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Built for:
                  </span>
                  {mod.audiences.map((aud) => (
                    <span
                      key={aud}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                    >
                      {aud}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onLaunchTour(mod.demoView)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Try {mod.shortLabel} Live</span>
                </button>
                <button
                  type="button"
                  onClick={onRequestAccess}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Request Workspace</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Annotated Product Screenshots */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Live Product Screenshots · Click Any Image to Expand
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Inside {mod.shortLabel}
              </h2>
            </div>
            <ScreenshotShowcase screenshots={mod.screenshots} />
          </div>
        </section>

        {/* Capabilities Grid */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                Included Functions &amp; Controls
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Everything your team can do in {mod.shortLabel}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {mod.features.map((feat) => (
                <div
                  key={feat.title}
                  className="cafm-surface-card rounded-xl p-5 space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                      {feat.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>

            {/* 3-Step Workflow */}
            <div className="pt-6 space-y-6">
              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                How It Works in Practice
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {mod.workflow.map((wf) => (
                  <div
                    key={wf.step}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2"
                  >
                    <span className="inline-block px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white text-xs font-mono font-bold">
                      Step {wf.step}
                    </span>
                    <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                      {wf.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {wf.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Statutory Compliance Callout */}
            <div className="rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/60 dark:bg-teal-950/30 p-5 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                  UK Compliance &amp; Governance Note
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {mod.complianceNote}
                </p>
              </div>
            </div>

            {/* Prev / Next Module Pager */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              {prevMod ? (
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'module-detail', slug: prevMod.slug })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600 text-left cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Previous Module
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {prevMod.number} · {prevMod.shortLabel}
                    </div>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'modules-hub' })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>All Modules</span>
                </button>
              )}

              {nextMod ? (
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'module-detail', slug: nextMod.slug })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600 text-right cursor-pointer transition-colors ml-auto"
                >
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Next Module
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {nextMod.number} · {nextMod.shortLabel}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#EA580C] shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateRoute({ kind: 'compliance' })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] hover:underline cursor-pointer ml-auto"
                >
                  <span>Explore Compliance &amp; Security</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {renderPageCtaBanner(
          `Test ${mod.shortLabel} with live multi-building data right now.`,
          'Everything in the screenshots above runs live inside the JAM College interactive sandbox—sign off PPMs, run SFG20 checklists, or inspect passports with zero signup.',
          mod.demoView,
          `Open ${mod.shortLabel} in Live Demo`
        )}
      </div>
    );
  }

  // 4. FIELD PROOF DEDICATED PAGE (#/field-proof)
  if (route.kind === 'field-proof') {
    return (
      <div id="marketing-page-field-proof" className="animate-fadeIn">
        <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onNavigateRoute({ kind: 'home' })}
                className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-slate-900 dark:text-white">Field Proof</span>
            </nav>

            <div className="max-w-3xl space-y-4">
              <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                <Smartphone className="w-4 h-4" />
                <span>Plant Room to Boardroom · Mobile &amp; QR Field Proof</span>
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
                Fast enough for engineers in basement plant rooms. Complete enough for statutory audits.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                See how Estates CAFM connects occupant QR fault reporting, 6-digit PIN mobile job cards, live work stopwatches, and on-site SFG20 checklists directly into your permanent asset history.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onLaunchTour('reactive')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Explore Reactive Dispatch &amp; QR Flow</span>
                </button>
                {onOpenOccupantPortal && (
                  <button
                    type="button"
                    onClick={() => onOpenOccupantPortal('report')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Preview Occupant QR Portal</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Field Operations Screenshots */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Actual Mobile &amp; Desktop Screens · Click to Zoom
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                Built around real technician workflows—zero desktop-shrunk forms.
              </h2>
            </div>
            <ScreenshotShowcase screenshots={FIELD_PROOF_SCREENSHOTS} />
          </div>
        </section>

        {/* 3 Field Proof Pillars */}
        <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="cafm-surface-card rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-700 dark:text-teal-400">
                <QrCode className="w-4.5 h-4.5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                1. Branded QR Posters &amp; Asset Labels
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Print A4 building fault posters or equipment QR stickers straight from the app. Occupants scan and report a breakdown in 20 seconds without an account.
              </p>
            </div>

            <div className="cafm-surface-card rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 flex items-center justify-center text-[#EA580C] dark:text-orange-400">
                <Smartphone className="w-4.5 h-4.5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                2. 6-Digit PIN Engineer PWA
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Installable on iOS and Android home screens. Engineers sign in with a 6-digit PIN, run live work stopwatches, log pause reasons, and capture photos on site.
              </p>
            </div>

            <div className="cafm-surface-card rounded-xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                <FileCheck2 className="w-4.5 h-4.5" />
              </div>
              <h3 className="text-base font-bold text-slate-950 dark:text-white">
                3. Instant Audit-Trail Sync
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Every completed reactive job, SFG20 checklist reading, and uploaded certificate syncs immediately to the Asset Passport and board PDF reports.
              </p>
            </div>
          </div>
        </section>

        {renderPageCtaBanner(
          'Test the QR dispatch board and Engineer Mobile view live.',
          'Open the JAM College sandbox, switch to Reactive & Callouts or click Engineer Mobile in the top bar.',
          'reactive',
          'Open Reactive Dispatch in Live Demo'
        )}
      </div>
    );
  }

  // 5. COMPLIANCE & SECURITY DEDICATED PAGE (#/compliance)
  return (
    <div id="marketing-page-compliance" className="animate-fadeIn">
      <section className="py-12 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => onNavigateRoute({ kind: 'home' })}
              className="hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-slate-900 dark:text-white">
              Compliance &amp; Security
            </span>
          </nav>

          <div className="max-w-3xl space-y-4">
            <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-teal-700 dark:text-teal-400">
              <ShieldCheck className="w-4 h-4" />
              <span>UK Statutory Governance · SFG20, BSRIA &amp; Multi-Tenant Security</span>
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance]">
              Built for UK statutory audits, governing bodies, and insurance inspections.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              Combine SFG20 statutory checklists, BSRIA criticality scoring, a centralised Certificate &amp; Document Vault, and verified tenant-isolated Firebase security rules.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onLaunchTour('document-vault')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Inspect Certificate Vault Live</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchTour('risk-intelligence')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>Open BSRIA Risk Heatmap</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* UK Statutory Standards Grid */}
      <section className="py-14 sm:py-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Built-In UK Statutory Coverage
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Pre-configured for the statutory regimes UK estates teams are audited on.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {UK_STATUTORY_PILLARS.map((pillar) => (
              <div key={pillar.code} className="cafm-surface-card rounded-xl p-5 space-y-2">
                <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                  {pillar.code}
                </span>
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  {pillar.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Screenshots */}
      <section className="py-14 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Audit Evidence &amp; Risk Views · Click Any Screenshot to Zoom
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
              Defensible proof from every plant room to the boardroom.
            </h2>
          </div>
          <ScreenshotShowcase screenshots={COMPLIANCE_SCREENSHOTS} />

          {/* Multi-Tenant Security Box */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="p-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-teal-400 shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-slate-950 dark:text-white">
                  Strict Multi-Tenant Isolation &amp; Live RLS Verification
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Every organisation runs inside isolated Firestore &amp; Firebase Storage paths with role-based permissions (Super Admin, Estates Admin, Manager, Engineer, Viewer), automated daily snapshots, and a built-in Row-Level Security audit tool.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRequestAccess}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>Request Private Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {renderPageCtaBanner(
        'Walk through a full UK statutory compliance workspace right now.',
        'Inspect live certificates, BSRIA risk heatmaps, and Problem Asset Radar in the JAM College sandbox.',
        'document-vault',
        'Open Certificate Vault in Live Demo'
      )}
    </div>
  );
};
