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
}

interface ComparisonRow {
  area: string;
  legacyCafm: string;
  estatesCafm: string;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    area: 'Filtering & Navigation Speed',
    legacyCafm:
      'Every filter click posts back to a slow server, reloading whole screens across deep nested menus.',
    estatesCafm:
      'Single-page workspace with instant in-browser filtering across buildings, systems, SFG20 tiers, and contractors.',
  },
  {
    area: 'Onboarding & Daily Usability',
    legacyCafm:
      'Steep training curves where engineers abandon the tool and fall back to personal spreadsheets.',
    estatesCafm:
      'Clean layout anyone on the estates team can learn in minutes, backed by a 6-step Guided Walkthrough and searchable in-app manual.',
  },
  {
    area: 'Monthly PPM Sign-Off',
    legacyCafm:
      'Open each work order individually through chained popups and manually recalculate every next due date.',
    estatesCafm:
      'Sign off a single asset, a contractor visit group, or an entire month at once with automatic due-date roll-forward.',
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
      'Paper binders in plant rooms that fall out of date the moment a boiler or contractor changes.',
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
      'Open the full interactive JAM College estate right now with zero sign-up and test every section yourself.',
  },
];

const ADOPTION_STEPS = [
  {
    number: '01',
    title: 'Test the real software in five seconds',
    detail:
      'Launch the interactive JAM College estate without creating an account. Filter assets, walk through all six modules with the Guided Walkthrough, and download a real compliance PDF or Excel pack.',
  },
  {
    number: '02',
    title: 'Import your existing estate registers',
    detail:
      'Bring across your current plant spreadsheets, planned maintenance schedules, and approved contractor lists using built-in importers—without months of paid consultancy.',
  },
  {
    number: '03',
    title: 'Run daily operations with full accountability',
    detail:
      'Sign in via Company Code + PIN or Google, isolate multiple estates cleanly, sync changes across desktop and mobile, and rely on shared change logs and point-in-time cloud backups.',
  },
];

export const EstatesLandingPage: React.FC<EstatesLandingPageProps> = ({
  onLaunchGuidedTour,
  onOpenSignIn,
  onOpenRequestAccess,
  isDarkMode,
  onToggleTheme,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [engineerImgFailed, setEngineerImgFailed] = useState(false);
  const [campusImgFailed, setCampusImgFailed] = useState(false);

  const demoBundle = useMemo(() => buildGoodenoughDemoBundle(), []);

  return (
    <div
      id="estates-landing-page"
      className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased transition-colors duration-150"
    >
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-7 h-7 rounded-md object-contain bg-white p-0.5 border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <span>{BRAND_NAME}</span>
          </a>

          {/* Zone 2: 5 Concise Single-Line Text Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#live-speed"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Live Speed
            </a>
            <a
              href="#modules"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#why-switch"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Why Switch
            </a>
            <a
              href="#how-it-works"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={onOpenSignIn}
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Live Tour
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <a
                href="#live-speed"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-blue-700 dark:hover:text-blue-400"
              >
                Live Speed
              </a>
              <a
                href="#modules"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-blue-700 dark:hover:text-blue-400"
              >
                Modules
              </a>
              <a
                href="#why-switch"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-blue-700 dark:hover:text-blue-400"
              >
                Why Switch
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-blue-700 dark:hover:text-blue-400"
              >
                How It Works
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSignIn();
                }}
                className="py-2 text-left text-blue-700 dark:text-blue-400 font-semibold cursor-pointer"
              >
                Sign In to Workspace
              </button>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Hero Proposition + Architectural Focal Anchor */}
        <section className="pt-12 sm:pt-16 lg:pt-20 pb-12 sm:pb-16 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {/* 2-Column Balanced Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Proposition Copy */}
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  UK Estates &amp; Facilities Software · Zero Training Overhead
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] [text-wrap:balance]">
                  CAFM software without the clunky menus and slow page loads.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  Most facility management platforms slow down the people actually keeping buildings running. Estates CAFM brings your asset register, 12-month PPM schedule, SFG20 &amp; BSRIA compliance, approved contractors, reactive callouts, and personal job board into one fast workspace you can test right now.
                </p>

                {/* Primary CTA + Quiet Secondary Links */}
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    id="landing-hero-launch-tour-btn"
                    type="button"
                    onClick={() => onLaunchGuidedTour('table')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm sm:text-base font-semibold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Launch Live Guided Tour</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <button
                    id="landing-hero-signin-btn"
                    type="button"
                    onClick={onOpenSignIn}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Sign In to Workspace</span>
                  </button>
                </div>

                {/* Unboxed Verifiable Metadata */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <span>No account needed for live demo</span>
                  <span aria-hidden="true">·</span>
                  <span>SFG20 &amp; BSRIA compliant</span>
                  <span aria-hidden="true">·</span>
                  <span>Excel, CSV &amp; PDF exports included</span>
                </div>
              </div>

              {/* Dominant Architectural Focal Visual */}
              <div className="lg:col-span-6">
                <div className="relative w-full h-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                  {!heroImgFailed ? (
                    <img
                      src={heroPlantRoomImg}
                      alt="Modern commercial building mechanical plant room managed with Estates CAFM"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full lg:h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 bg-gradient-to-br from-slate-800 to-slate-950 text-slate-300">
                      <Building2 className="w-10 h-10 text-blue-400" />
                      <span className="text-sm font-semibold">
                        Estates CAFM · Plant &amp; Compliance Operations
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-5 sm:p-6">
                    <p className="text-xs sm:text-sm font-medium text-white leading-snug">
                      Built around real London estate workflows — mechanical plant rooms, statutory inspections, specialist contractors, and out-of-hours callouts.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Verifiable Capability Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-200 dark:border-slate-800">
              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {DEMO_PREVIEW_COUNTS.assets}
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Live Sample Plant Assets
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real JAM College dataset loaded in the demo right now.
                </p>
              </div>

              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  6 Modules
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  One Fast Browser Workspace
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Register, PPM, Risk, Contractors, Callouts, and My Jobs unified.
                </p>
              </div>

              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {DEMO_PREVIEW_COUNTS.contractors} &amp; {DEMO_PREVIEW_COUNTS.callouts}
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Contractors &amp; Callout Logs
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inspect live SLAs, 24/7 numbers, and reactive breakdown trails.
                </p>
              </div>

              <div className="space-y-1">
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  0 Sign-Ups
                </div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Verify Before You Commit
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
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

        {/* Section 3: Complete Interactive Explorer of All 6 Software Sections */}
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
                <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  Why Teams Switch · Straight Comparison
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  Built to fix everything estates teams hate about traditional CAFM.
                </h2>
                <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  Traditional CAFM suites were designed decades ago for back-office administrators, not busy facilities managers walking plant rooms. Slow server round-trips, cluttered 40-field forms, and locked-down exports push real teams back into side spreadsheets. Estates CAFM keeps the statutory rigour—SFG20, BSRIA risk, immutable logs—and strips away the drag.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onLaunchGuidedTour('table')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 transition-colors cursor-pointer"
                  >
                    <span>See the difference yourself in the Live Guided Tour</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative w-full h-full min-h-[240px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                  {!engineerImgFailed ? (
                    <img
                      src={engineerPlantRoomImg}
                      alt="Facilities engineer reviewing plant room switchgear data on a tablet"
                      referrerPolicy="no-referrer"
                      onError={() => setEngineerImgFailed(true)}
                      className="w-full h-full lg:h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-6 bg-slate-800 text-slate-300 text-sm font-medium">
                      Designed for fast plant-room and office workflows
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Clean Comparison Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3.5 px-5 w-1/5">Workflow Area</th>
                      <th className="py-3.5 px-5 w-2/5">Typical Legacy CAFM Software</th>
                      <th className="py-3.5 px-5 w-2/5 text-blue-700 dark:text-blue-400">
                        Estates CAFM
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    {COMPARISON_ROWS.map((row) => (
                      <tr
                        key={row.area}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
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
                        <td className="py-4 px-5 text-slate-800 dark:text-slate-200 align-top">
                          <div className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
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

        {/* Section 5: How It Works + Honest Closing Conversion */}
        <section
          id="how-it-works"
          className="py-20 sm:py-24 bg-slate-50 dark:bg-slate-950"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-5">
                <div className="relative w-full h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                  {!campusImgFailed ? (
                    <img
                      src={campusArchitectureImg}
                      alt="Historic and modern multi-building collegiate estate architecture"
                      referrerPolicy="no-referrer"
                      onError={() => setCampusImgFailed(true)}
                      className="w-full h-full lg:h-full object-cover"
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
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                    How It Works · From Evaluation to Live Operations
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                    Start in minutes, not after a six-month rollout.
                  </h2>
                </div>

                <div className="space-y-6">
                  {ADOPTION_STEPS.map((step) => (
                    <div
                      key={step.number}
                      className="flex items-start gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 last:border-b-0 last:pb-0"
                    >
                      <span className="font-mono text-sm font-bold tabular-nums text-blue-700 dark:text-blue-400 pt-0.5 shrink-0">
                        {step.number}.
                      </span>
                      <div className="space-y-1">
                        <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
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

            {/* Closing Action Block */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 dark:bg-slate-900 text-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl space-y-3">
                <p className="text-sm font-semibold text-sky-400">
                  Ready When You Are · Zero Pressure
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Test every screen yourself before you ever talk to sales.
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Open the JAM College live workspace to walk through all six modules with the Guided Tour, sign straight into your company account, or prepare a private workspace inquiry brief.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                <button
                  id="landing-footer-launch-tour-btn"
                  type="button"
                  onClick={() => onLaunchGuidedTour('table')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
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
