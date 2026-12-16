import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Minus,
  Sun,
  Moon,
  Menu,
  X,
  Building2,
  Smartphone,
  QrCode,
  FileSpreadsheet,
  BookOpen,
  PhoneCall,
  KeyRound,
  Compass,
} from 'lucide-react';
import {
  BRAND_ICON_SRC,
  BRAND_NAME,
} from '../../utils/branding';
import {
  buildGoodenoughDemoBundle,
  computeDemoPreviewCounts,
  DEMO_TOUR_STEPS,
  type DemoPreviewCounts,
  type GoodenoughDemoBundle,
} from '../../data/liveDemoData';
import { LiveSpeedSandbox } from './LiveSpeedSandbox';
import { ModulesShowcase } from './ModulesShowcase';
import heroPlantRoomImg from '../../assets/images/hero_estates_facility_1797022830609.jpg';
import campusArchitectureImg from '../../assets/images/estate_campus_architecture_1797022832859.jpg';
import engineerPlantRoomImg from '../../assets/images/engineer_tablet_plantroom_1797022829850.jpg';

export type LandingDemoTargetView =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'my-jobs'
  | 'changelog';

interface EstatesLandingPageProps {
  onLaunchGuidedTour: (initialView?: LandingDemoTargetView) => void;
  onOpenSignIn: () => void;
  onOpenRequestAccess: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
  demoBundle?: GoodenoughDemoBundle;
  demoPreviewCounts?: DemoPreviewCounts;
}

interface ComparisonRow {
  area: string;
  legacyCafm: string;
  estatesCafm: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    area: 'Daily Visibility & Triage',
    legacyCafm:
      'Buried across nested modules so estates managers check five different screens just to see what is overdue today.',
    estatesCafm:
      'Single-vantage Home overview surfaces statutory compliance, overdue PPMs, active callouts, and building health in one calm view.',
  },
  {
    area: 'Filtering & Navigation Speed',
    legacyCafm:
      'Every filter click posts back to a slow server, reloading whole screens across deep legacy menus.',
    estatesCafm:
      'Single-page workspace with instant in-browser filtering across buildings, systems, SFG20 tiers, and contractors.',
  },
  {
    area: 'Monthly PPM Scheduling',
    legacyCafm:
      'Flat tables and chained popups where engineers manually recalculate every next due date one work order at a time.',
    estatesCafm:
      'Switchable Contractor Board, Calendar Grid, and 12-Month Matrix with stacked compliance bars and one-click batch sign-off.',
  },
  {
    area: 'Compliance & Board Reporting',
    legacyCafm:
      'Clunky report builders, IT tickets, or extra licence charges just to get clean PDF and Excel summaries.',
    estatesCafm:
      'One-click filtered Excel workbooks, CSV exports, printable QR sticker sheets, and formatted PDF audit packs built in.',
  },
  {
    area: 'Plant-Room Equipment Access',
    legacyCafm:
      'Paper binders in plant rooms that fall out of date the moment a boiler or servicing contractor changes.',
    estatesCafm:
      'Print A4 QR asset stickers directly from the register linking straight to each live Asset Passport.',
  },
  {
    area: 'Reactive Breakdowns & Mobile Dispatch',
    legacyCafm:
      'Breakdowns arrive via scattered emails, phone calls, and paper job dockets with no live work timers or clear queue ownership.',
    estatesCafm:
      'Company QR code & pop-out breakdown page let customers and staff pick Type of Breakdown and Priority—feeding Reported → Ongoing → Completed plus an installable Engineer Mobile app.',
  },
  {
    area: '24/7 Emergency Escalation',
    legacyCafm:
      'Contact lists trapped in shared drives and email threads with no link to which contractor owns which plant.',
    estatesCafm:
      'Dedicated 24/7 Emergency Directory filtered by trade, linked directly to every asset and reactive callout log.',
  },
  {
    area: 'Evaluating Before Buying',
    legacyCafm:
      'Locked behind mandatory discovery calls, slide decks, and weeks of waiting before you ever touch the UI.',
    estatesCafm:
      'Open the full interactive JAM College estate right now with zero sign-up and test every view yourself.',
  },
];

const INCLUDED_CAPABILITIES = [
  {
    icon: Smartphone,
    title: 'Pop-Out Breakdown Intake, Company QR & Engineer Mobile',
    detail:
      'Share a branded pop-out breakdown page or QR poster so customers and staff log Type of Breakdown and Priority straight into Reported. Managers dispatch or engineers self-claim and run live timers, pause reasons, and notes from their phone.',
    targetView: 'reactive' as LandingDemoTargetView,
    actionLabel: 'Explore Reactive & Pop-Out Form',
  },
  {
    icon: QrCode,
    title: 'Printable A4 QR Plant Stickers & Digital Passports',
    detail:
      'Print QR labels straight from the register for every boiler, lift, AHU, and panel. Engineers scan on mobile to open service history, compliance status, and contractor contacts immediately.',
    targetView: 'table' as LandingDemoTargetView,
    actionLabel: 'Preview in Asset Register',
  },
  {
    icon: FileSpreadsheet,
    title: 'Board-Ready PDF, Excel & CSV Audit Packs',
    detail:
      'Download formatted compliance PDF reports, 12-month Excel PPM workbooks, and filtered CSV extracts anytime—with zero extra reporting licences or IT wait times.',
    targetView: 'risk-intelligence' as LandingDemoTargetView,
    actionLabel: 'Explore Compliance Reporting',
  },
  {
    icon: BookOpen,
    title: 'Built-In SFG20 & BSRIA Standards + SOP Handbook',
    detail:
      'Keep UK statutory tiers, BSRIA risk scoring tables, and interactive Estates SOP walkthroughs embedded inside the app so new engineers follow consistent standards from day one.',
    targetView: 'changelog' as LandingDemoTargetView,
    actionLabel: 'Inspect Standards & Audit Trail',
  },
  {
    icon: PhoneCall,
    title: '24/7 Emergency Escalation & Contractor Handover',
    detail:
      'Filter approved servicing contractors by trade for instant out-of-hours dispatch, then log attendance updates, parts-on-order notes, and verified resolution straight onto the asset.',
    targetView: 'contractors' as LandingDemoTargetView,
    actionLabel: 'View Contractors & 24/7 Directory',
  },
  {
    icon: KeyRound,
    title: 'Multi-Company Isolation, Roles & Staff PIN Sign-In',
    detail:
      'Manage multiple campuses or client portfolios in isolated workspaces with Admin, Manager, Engineer, and Standard roles—using Google Sign-In or fast Company Code + 6-digit PINs.',
    targetView: 'my-jobs' as LandingDemoTargetView,
    actionLabel: 'See Personal Job Boards',
  },
];

const ADOPTION_STEPS = [
  {
    number: '01',
    title: 'Walk through the live JAM College estate in five seconds',
    detail:
      'Launch the interactive 9-step JAM College Guided Walkthrough with zero sign-up. Complete a sample PPM, test the Pop-Out Breakdown Form and Engineer Mobile timers, move Kanban jobs, and export a real compliance PDF.',
  },
  {
    number: '02',
    title: 'Import your existing estate registers & contractors',
    detail:
      'Bring across your current plant spreadsheets, planned maintenance schedules, and approved supplier lists using built-in importers—without months of paid consultancy.',
  },
  {
    number: '03',
    title: 'Run daily operations from one calm workspace',
    detail:
      'Sign in via Company Code + PIN or Google, isolate multiple estates cleanly, sync changes across desktop and mobile, and rely on immutable change logs and cloud backups.',
  },
];

export const EstatesLandingPage: React.FC<EstatesLandingPageProps> = ({
  onLaunchGuidedTour,
  onOpenSignIn,
  onOpenRequestAccess,
  isDarkMode,
  onToggleTheme,
  onOpenOccupantPortal,
  demoBundle: externalDemoBundle,
  demoPreviewCounts: externalDemoPreviewCounts,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [engineerImgFailed, setEngineerImgFailed] = useState(false);
  const [campusImgFailed, setCampusImgFailed] = useState(false);

  const demoBundle = useMemo(
    () => externalDemoBundle ?? buildGoodenoughDemoBundle(),
    [externalDemoBundle]
  );
  const previewCounts = useMemo(
    () => externalDemoPreviewCounts ?? computeDemoPreviewCounts(demoBundle),
    [externalDemoPreviewCounts, demoBundle]
  );

  return (
    <div
      id="estates-landing-page"
      className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased transition-colors duration-150"
    >
      {/* Strict 3-Zone Top Bar Contract — Deep Navy Editorial Header */}
      <header className="sticky top-0 z-40 bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-800/90 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-7 h-7 rounded-md object-contain bg-white p-0.5 shrink-0"
            />
            <span>{BRAND_NAME}</span>
          </a>

          {/* Zone 2: 5 Concise Single-Line Text Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#live-speed"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Live Speed
            </a>
            <a
              href="#modules"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#why-switch"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Why Switch
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              id="landing-nav-start-tour-btn"
              type="button"
              onClick={() => onLaunchGuidedTour('home')}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Live Tour
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-800 bg-[#0F172A] px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium text-slate-200">
              <a
                href="#live-speed"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-orange-400"
              >
                Live Speed
              </a>
              <a
                href="#modules"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-orange-400"
              >
                Modules
              </a>
              <a
                href="#why-switch"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-orange-400"
              >
                Why Switch
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-orange-400"
              >
                How It Works
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSignIn();
                }}
                className="py-2 text-left text-orange-400 font-semibold cursor-pointer"
              >
                Sign In to Workspace
              </button>
              {onOpenOccupantPortal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenOccupantPortal('report');
                  }}
                  className="py-2 text-left text-slate-200 hover:text-orange-400 font-medium cursor-pointer"
                >
                  Occupant Fault Portal (/report)
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Deep Navy Architectural Hero + Verifiable Proof Strip */}
        <section className="relative bg-[#0F172A] text-white pt-14 sm:pt-20 lg:pt-24 pb-14 sm:pb-20 border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
            {/* 2-Column Editorial Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Proposition Copy */}
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="text-xs sm:text-sm font-semibold tracking-wide text-orange-400">
                  UK Estates &amp; Facilities Platform · Live JAM College Showcase
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
                  Compliance. Connected. Ready to test live today.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Step inside our live <strong className="text-white font-semibold">JAM College</strong> example estate and experience full usability across all 9 sections—Home dashboard, {previewCounts.assets.toLocaleString()} plant assets, 3-view 12-month PPM schedule, BSRIA risk heatmap, contractors, reactive breakdown dispatch with QR/pop-out reporting &amp; engineer mobile, callouts, Kanban jobs, and audit trail.
                </p>

                {/* Primary Coral-Orange CTA + Secondary Action */}
                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <button
                    id="landing-hero-launch-tour-btn"
                    type="button"
                    onClick={() => onLaunchGuidedTour('home')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm sm:text-base font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>Start JAM College Guided Tour</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <button
                    id="landing-hero-reactive-demo-btn"
                    type="button"
                    onClick={() => onLaunchGuidedTour('reactive')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm sm:text-base font-semibold text-white bg-slate-800/90 hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>Test Reactive &amp; Breakdowns</span>
                  </button>
                </div>

                {/* Unboxed Verifiable Metadata + Occupant PWA Entry */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400 pt-1">
                  <span>Full interactive sandbox · Zero login needed</span>
                  <span aria-hidden="true">·</span>
                  <span>9-step Guided Walkthrough</span>
                  <span aria-hidden="true">·</span>
                  <span>Pop-Out QR Breakdowns &amp; Engineer Mobile</span>
                  {onOpenOccupantPortal && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        id="landing-open-occupant-portal-btn"
                        type="button"
                        onClick={() => onOpenOccupantPortal('report')}
                        className="inline-flex items-center gap-1.5 font-semibold text-orange-300 hover:text-orange-200 underline underline-offset-4 cursor-pointer transition-colors"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Mobile Occupant Portal (/report &amp; /track)</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Dominant Architectural Focal Visual */}
              <div className="lg:col-span-6">
                <div className="relative w-full h-full min-h-[300px] sm:min-h-[390px] rounded-xl overflow-hidden border border-slate-700/80 bg-[#162238]">
                  {!heroImgFailed ? (
                    <img
                      src={heroPlantRoomImg}
                      alt="Modern commercial building mechanical plant room managed with Estates CAFM"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 bg-gradient-to-br from-[#162238] to-[#0F172A] text-slate-300">
                      <Building2 className="w-10 h-10 text-orange-400" />
                      <span className="text-sm font-semibold">
                        Estates CAFM · JAM College Live Showcase
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F172A]/95 via-[#0F172A]/70 to-transparent p-5 sm:p-6 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-orange-400">
                      Featured Live Estate · JAM College ({previewCounts.buildings} Buildings)
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                      Complete a live PPM, inspect boiler QR passports, move daily Kanban jobs, and export formatted PDF or Excel audit packs directly in your browser.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Interactive JAM College Proof & Quick-Jump Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 pt-10 border-t border-slate-800">
              <button
                type="button"
                onClick={() => onLaunchGuidedTour('table')}
                className="text-left p-4 rounded-xl border border-slate-800 hover:border-orange-500/60 bg-slate-900/50 hover:bg-slate-900 transition-colors space-y-1.5 cursor-pointer group"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  {previewCounts.assets.toLocaleString()}
                </div>
                <div className="text-sm font-semibold text-slate-100 group-hover:text-orange-300 transition-colors">
                  JAM College Plant Assets →
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {previewCounts.statutoryAssets.toLocaleString()} statutory SFG20 items across {previewCounts.buildings} buildings with QR passports.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onLaunchGuidedTour('ppm-schedule')}
                className="text-left p-4 rounded-xl border border-slate-800 hover:border-orange-500/60 bg-slate-900/50 hover:bg-slate-900 transition-colors space-y-1.5 cursor-pointer group"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  3 PPM Views
                </div>
                <div className="text-sm font-semibold text-slate-100 group-hover:text-orange-300 transition-colors">
                  Board, Calendar &amp; Matrix →
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Test live PPM sign-off and watch Next Due Dates roll forward automatically.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onLaunchGuidedTour('reactive')}
                className="text-left p-4 rounded-xl border border-slate-800 hover:border-orange-500/60 bg-slate-900/50 hover:bg-slate-900 transition-colors space-y-1.5 cursor-pointer group"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  {previewCounts.reactiveJobs} Jobs
                </div>
                <div className="text-sm font-semibold text-slate-100 group-hover:text-orange-300 transition-colors">
                  Reactive &amp; Pop-Out QR →
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Log breakdowns with Type &amp; Priority, track Reported → Ongoing → Completed, and run Engineer Mobile timers.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onLaunchGuidedTour('home')}
                className="text-left p-4 rounded-xl border border-slate-800 hover:border-orange-500/60 bg-slate-900/50 hover:bg-slate-900 transition-colors space-y-1.5 cursor-pointer group"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-orange-400">
                  9 Sections
                </div>
                <div className="text-sm font-semibold text-slate-100 group-hover:text-orange-300 transition-colors">
                  Guided Interactive Tour →
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Try every workflow hands-on—from Home dashboard and Reactive dispatch to My Jobs &amp; Audit Trail.
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive Live Speed & Filter Proof */}
        <LiveSpeedSandbox
          assets={demoBundle.assets}
          onLaunchDemoAtView={(view) => onLaunchGuidedTour(view || 'table')}
        />

        {/* Section 3: Complete Interactive Explorer of Home Overview + All 6 Operational Modules */}
        <ModulesShowcase
          demoBundle={demoBundle}
          onLaunchDemoAtView={(view) => onLaunchGuidedTour(view)}
        />

        {/* Section 4: Honest Side-by-Side Comparison Against Clunky Legacy CAFM */}
        <section
          id="why-switch"
          className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {/* Editorial Split Header */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
                <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                  Why Teams Switch · Straight Comparison
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                  Built to remove everything estates teams dread about traditional CAFM.
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Traditional CAFM suites were designed decades ago for back-office filing, not busy facilities teams walking plant rooms. Slow server round-trips, cluttered 40-field forms, and locked-down exports push real engineers back into side spreadsheets. Estates CAFM keeps the statutory rigour—SFG20, BSRIA risk, immutable logs—and replaces the drag with clarity.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onLaunchGuidedTour('home')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 transition-colors cursor-pointer"
                  >
                    <span>See the difference in the live JAM College workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative w-full h-full min-h-[250px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F172A]">
                  {!engineerImgFailed ? (
                    <img
                      src={engineerPlantRoomImg}
                      alt="Facilities engineer reviewing plant room switchgear data on a tablet"
                      referrerPolicy="no-referrer"
                      onError={() => setEngineerImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 bg-slate-800 text-slate-300 text-sm font-medium">
                      Designed for fast plant-room and office workflows
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Clean Editorial Comparison Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#0F172A] text-xs font-semibold text-slate-300">
                      <th className="py-3.5 px-5 w-1/5 text-white">Workflow Area</th>
                      <th className="py-3.5 px-5 w-2/5 text-slate-400">Typical Legacy CAFM Software</th>
                      <th className="py-3.5 px-5 w-2/5 text-orange-400">
                        Estates CAFM
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {COMPARISON_ROWS.map((row) => (
                      <tr
                        key={row.area}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-4 px-5 font-semibold text-slate-900 dark:text-white align-top">
                          {row.area}
                        </td>
                        <td className="py-4 px-5 text-slate-600 dark:text-slate-400 align-top">
                          <div className="flex items-start gap-2.5">
                            <Minus className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                            <span>{row.legacyCafm}</span>
                          </div>
                        </td>
                        <td className="py-4 px-5 text-slate-900 dark:text-slate-100 align-top">
                          <div className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>{row.estatesCafm}</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3B: Commercial Capabilities Included Out of the Box */}
        <section className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                Built to Run Your Entire Estate · Zero Add-On Traps
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                Every operational tool estates teams usually pay extra for—included as standard.
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                From plant-room QR labels and instant committee PDF packs to 24/7 emergency escalation and cloud backups, test every capability live inside the JAM College workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8 border-t border-slate-200 dark:border-slate-800 pt-10">
              {INCLUDED_CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="flex items-start gap-4 pb-8 border-b border-slate-200/80 dark:border-slate-800"
                  >
                    <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-slate-800 text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-2 min-w-0">
                      <h3 className="text-base sm:text-lg font-semibold text-slate-950 dark:text-white leading-snug">
                        {cap.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {cap.detail}
                      </p>
                      <button
                        type="button"
                        onClick={() => onLaunchGuidedTour(cap.targetView)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 transition-colors cursor-pointer pt-0.5"
                      >
                        <span>{cap.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 5: How It Works + Deep Navy Closing Conversion with 8-Step Launcher */}
        <section
          id="how-it-works"
          className="py-20 sm:py-24 bg-[#F8FAFC] dark:bg-slate-950"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-5">
                <div className="relative w-full h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F172A]">
                  {!campusImgFailed ? (
                    <img
                      src={campusArchitectureImg}
                      alt="Historic and modern multi-building collegiate estate architecture"
                      referrerPolicy="no-referrer"
                      onError={() => setCampusImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 bg-slate-800 text-slate-300 text-sm font-medium">
                      Multi-building collegiate and commercial estate management
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
                <div className="space-y-2.5">
                  <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                    How It Works · From Evaluation to Live Operations
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                    Live in minutes, not after a six-month consultancy rollout.
                  </h2>
                </div>

                <div className="space-y-6">
                  {ADOPTION_STEPS.map((step) => (
                    <div
                      key={step.number}
                      className="flex items-start gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0 last:pb-0"
                    >
                      <span className="font-mono text-sm font-bold tabular-nums text-[#EA580C] dark:text-orange-400 pt-0.5 shrink-0">
                        {step.number}.
                      </span>
                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-semibold text-slate-950 dark:text-white">
                          {step.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {step.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Deep Navy Closing Action Block with Direct 9-Step JAM College Tour Map */}
            <div className="rounded-2xl border border-slate-800 bg-[#0F172A] text-white p-8 sm:p-12 space-y-8">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                <div className="max-w-2xl space-y-3">
                  <p className="text-xs sm:text-sm font-semibold tracking-wide text-orange-400">
                    Live JAM College Interactive Walkthrough · Zero Sales Friction
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                    Test every section hands-on before you ever talk to anyone.
                  </h2>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    Start at Step 01 on the JAM College Home dashboard or jump straight into any of the 9 guided sections below—including the new Reactive &amp; Breakdowns dispatch board, Customer &amp; Staff Pop-Out Form, and Engineer Mobile timers.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                  <button
                    id="landing-footer-launch-tour-btn"
                    type="button"
                    onClick={() => onLaunchGuidedTour('home')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4 shrink-0" />
                    <span>Launch 9-Step Guided Tour</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenSignIn}
                      className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={onOpenRequestAccess}
                      className="flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-200 hover:text-white bg-transparent hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Request Workspace
                    </button>
                  </div>
                </div>
              </div>

              {/* 9-Step Interactive Tour Jump Grid (Balanced 3x3) */}
              <div className="pt-6 border-t border-slate-800">
                <div className="text-xs font-semibold text-slate-400 mb-3">
                  Jump directly to any JAM College walkthrough step:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {DEMO_TOUR_STEPS.map((tourStep) => (
                    <button
                      key={tourStep.id}
                      type="button"
                      onClick={() => onLaunchGuidedTour(tourStep.targetView)}
                      className="text-left px-3.5 py-2.5 rounded-lg border border-slate-800 hover:border-orange-500/70 bg-slate-900/70 hover:bg-slate-900 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold tabular-nums text-orange-400">
                          {tourStep.stepNumber}
                        </span>
                        <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-orange-400 transition-colors" />
                      </div>
                      <div className="text-xs font-semibold text-slate-100 mt-1 truncate">
                        {tourStep.viewLabel}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-sm object-contain bg-white p-0.5 border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {BRAND_NAME}
            </span>
            <span aria-hidden="true">·</span>
            <span>Facility Management Software</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#live-speed" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Live Speed
            </a>
            <a href="#modules" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Modules
            </a>
            <a href="#why-switch" className="hover:text-slate-900 dark:hover:text-white transition-colors">
              Why Switch
            </a>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onOpenRequestAccess}
              className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Request Workspace
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDarkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
