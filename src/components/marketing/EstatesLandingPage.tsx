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
  LayoutDashboard,
  Smartphone,
} from 'lucide-react';
import {
  BRAND_ICON_SRC,
  BRAND_NAME,
} from '../../utils/branding';
import {
  buildGoodenoughDemoBundle,
  DEMO_PREVIEW_COUNTS,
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
  | 'callouts'
  | 'my-jobs';

interface EstatesLandingPageProps {
  onLaunchGuidedTour: (initialView?: LandingDemoTargetView) => void;
  onOpenSignIn: () => void;
  onOpenRequestAccess: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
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

const ADOPTION_STEPS = [
  {
    number: '01',
    title: 'Explore the live workspace in five seconds',
    detail:
      'Launch the interactive JAM College estate without creating an account. Inspect the Home overview, filter live assets, switch across the 3-view PPM schedule, and download a real compliance PDF or Excel pack.',
  },
  {
    number: '02',
    title: 'Import your existing estate registers',
    detail:
      'Bring across your current plant spreadsheets, planned maintenance schedules, and approved contractor lists using built-in importers—without months of paid consultancy.',
  },
  {
    number: '03',
    title: 'Run daily operations from one vantage point',
    detail:
      'Sign in via Company Code + PIN or Google, isolate multiple estates cleanly, sync changes across desktop and mobile, and rely on immutable change logs and point-in-time cloud backups.',
  },
];

export const EstatesLandingPage: React.FC<EstatesLandingPageProps> = ({
  onLaunchGuidedTour,
  onOpenSignIn,
  onOpenRequestAccess,
  isDarkMode,
  onToggleTheme,
  onOpenOccupantPortal,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [engineerImgFailed, setEngineerImgFailed] = useState(false);
  const [campusImgFailed, setCampusImgFailed] = useState(false);

  const demoBundle = useMemo(() => buildGoodenoughDemoBundle(), []);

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
              onClick={() => onLaunchGuidedTour('table')}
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
                  UK Estates &amp; Facilities Platform · Single-Vantage Control
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
                  Compliance. Connected. Without the legacy clunk.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Move from scattered plant spreadsheets and slow menus to one fast command workspace. Estates CAFM unites your Home overview, SFG20 asset register, 3-view 12-month PPM schedule, contractors, and reactive callouts—ready to test right now.
                </p>

                {/* Primary Coral-Orange CTA + Secondary Actions */}
                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <button
                    id="landing-hero-launch-tour-btn"
                    type="button"
                    onClick={() => onLaunchGuidedTour('table')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm sm:text-base font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Launch Live Guided Tour</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <button
                    id="landing-hero-home-demo-btn"
                    type="button"
                    onClick={() => onLaunchGuidedTour('home')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm sm:text-base font-semibold text-white bg-slate-800/90 hover:bg-slate-800 border border-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <LayoutDashboard className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>Open Home Overview</span>
                  </button>
                </div>

                {/* Unboxed Verifiable Metadata + Occupant PWA Entry */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400 pt-1">
                  <span>Zero account needed for live demo</span>
                  <span aria-hidden="true">·</span>
                  <span>SFG20 &amp; BSRIA compliant</span>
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
                        Estates CAFM · Plant &amp; Compliance Operations
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F172A]/95 via-[#0F172A]/65 to-transparent p-5 sm:p-6">
                    <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                      Built for real London estate operations — plant-room QR passports, statutory SFG20 servicing, specialist SLAs, and 24/7 out-of-hours dispatch.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Verifiable Proof Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-10 border-t border-slate-800">
              <div className="space-y-1.5">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  {DEMO_PREVIEW_COUNTS.assets}
                </div>
                <div className="text-sm font-semibold text-slate-100">
                  Live Sample Plant Assets
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Real JAM College dataset loaded in your browser right now.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  3 PPM Views
                </div>
                <div className="text-sm font-semibold text-slate-100">
                  Board, Calendar &amp; Matrix
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  12-month stacked compliance chart with instant overdue triage.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                  {DEMO_PREVIEW_COUNTS.contractors} &amp; {DEMO_PREVIEW_COUNTS.callouts}
                </div>
                <div className="text-sm font-semibold text-slate-100">
                  Contractors &amp; Callout Logs
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Inspect live SLAs, 24/7 numbers, and reactive breakdown trails.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-orange-400">
                  0 Sign-Ups
                </div>
                <div className="text-sm font-semibold text-slate-100">
                  Verify Before You Commit
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click through every view and export real sample reports first.
                </p>
              </div>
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

        {/* Section 5: How It Works + Deep Navy Closing Conversion */}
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

            {/* Deep Navy Closing Action Block */}
            <div className="rounded-2xl border border-slate-800 bg-[#0F172A] text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs sm:text-sm font-semibold tracking-wide text-orange-400">
                  Ready When You Are · Zero Sales Friction
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Test every screen yourself before you ever talk to anyone.
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Open the JAM College live workspace to explore the Single-Vantage Home overview and 6-step Guided Tour, sign straight into your company account, or request a private workspace.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                <button
                  id="landing-footer-launch-tour-btn"
                  type="button"
                  onClick={() => onLaunchGuidedTour('table')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Launch Live Guided Tour</span>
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
