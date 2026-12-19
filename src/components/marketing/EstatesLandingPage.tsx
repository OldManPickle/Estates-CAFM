import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Menu,
  Moon,
  Play,
  QrCode,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import {
  buildGoodenoughDemoBundle,
  computeDemoPreviewCounts,
  type DemoPreviewCounts,
  type GoodenoughDemoBundle,
} from '../../data/liveDemoData';
import { LiveSpeedSandbox } from './LiveSpeedSandbox';
import { ModulesShowcase } from './ModulesShowcase';
import { HelpdeskGuideView } from '../helpdesk/HelpdeskGuideView';

export type LandingDemoTargetView =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'my-jobs'
  | 'data-hub'
  | 'customize-nav'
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

const HERO_IMAGE_SRC = '/src/assets/images/hero_estates_facility_1797022830609.jpg';
const PLANTROOM_IMAGE_SRC = '/src/assets/images/engineer_tablet_plantroom_1797022829850.jpg';
const CAMPUS_IMAGE_SRC = '/src/assets/images/estate_campus_architecture_1797022832859.jpg';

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
  const [plantImgFailed, setPlantImgFailed] = useState(false);
  const [campusImgFailed, setCampusImgFailed] = useState(false);

  const demoBundle = useMemo(
    () => externalDemoBundle ?? buildGoodenoughDemoBundle(),
    [externalDemoBundle]
  );

  const previewCounts = useMemo(
    () => externalDemoPreviewCounts ?? computeDemoPreviewCounts(demoBundle),
    [externalDemoPreviewCounts, demoBundle]
  );

  const handleLaunchTour = (targetView: LandingDemoTargetView = 'home') => {
    setMobileMenuOpen(false);
    onLaunchGuidedTour(targetView);
  };

  const handleSignIn = () => {
    setMobileMenuOpen(false);
    onOpenSignIn();
  };

  const handleRequestAccess = () => {
    setMobileMenuOpen(false);
    onOpenRequestAccess();
  };

  return (
    <div
      id="estates-landing-page"
      className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased"
    >
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-7 h-7 rounded-md object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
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
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Live Speed
            </a>
            <a
              href="#modules"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Modules
            </a>
            <a
              href="#field-proof"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Field Proof
            </a>
            <a
              href="#helpdesk"
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Helpdesk
            </a>
            <button
              type="button"
              onClick={handleSignIn}
              className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              id="landing-nav-launch-demo-btn"
              type="button"
              onClick={() => handleLaunchTour('home')}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Guided Tour
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4">
            <div className="flex flex-col gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              <a
                href="#live-speed"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-slate-950 dark:hover:text-white"
              >
                Live Speed Proof
              </a>
              <a
                href="#modules"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-slate-950 dark:hover:text-white"
              >
                All 10 Modules
              </a>
              <a
                href="#field-proof"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-slate-950 dark:hover:text-white"
              >
                Field &amp; Campus Proof
              </a>
              <a
                href="#helpdesk"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-slate-950 dark:hover:text-white"
              >
                Helpdesk
              </a>
              <button
                type="button"
                onClick={handleRequestAccess}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                Request Company Access
              </button>
              <button
                type="button"
                onClick={handleSignIn}
                className="py-2 text-left font-semibold text-slate-950 dark:text-white cursor-pointer"
              >
                Sign In
              </button>
              {onOpenOccupantPortal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenOccupantPortal('report');
                  }}
                  className="py-2 text-left text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  QR Fault Portal
                </button>
              )}
              <div className="pt-2 mt-1 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-2 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>Switch to {isDarkMode ? 'Light' : 'Dark'} Mode</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* 1. PROPOSITION — Asymmetric 2-Column Hero Split + Full-Width Live Estate Metric Strip */}
        <section className="py-16 sm:py-20 lg:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Proposition Column */}
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                  UK Estates CAFM · SFG20 &amp; BSRIA Aligned · Built for Speed
                </p>

                <h1 className="text-[clamp(2.25rem,4vw,3.75rem)] font-bold tracking-tight leading-[1.08] text-slate-950 dark:text-white [text-wrap:balance]">
                  Estates compliance and maintenance without legacy CAFM drag.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  Manage every plant asset, rolling 12-month SFG20 PPM schedule, reactive breakdown dispatch, contractor callout, and Maintenance Audit Trail—with instant Ctrl+K global search and consistent slide-over inspection sidebars across every module.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    id="landing-hero-launch-tour-btn"
                    type="button"
                    onClick={() => handleLaunchTour('home')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    <span>Launch Live JAM College Tour</span>
                  </button>

                  <button
                    id="landing-hero-request-access-btn"
                    type="button"
                    onClick={handleRequestAccess}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Request Company Workspace</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <span>Zero-login interactive sandbox</span>
                  <span aria-hidden="true">·</span>
                  <span>Ctrl+K instant command search</span>
                  <span aria-hidden="true">·</span>
                  <span>6-digit PIN engineer mobile access</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:underline cursor-pointer"
                  >
                    Already have a workspace? Sign in
                  </button>
                </div>
              </div>

              {/* Right High-Impact Architectural Photography Frame */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[300px] sm:min-h-[380px] lg:h-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE_SRC}
                      alt="Modern university estates plant room and building control facility"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 flex flex-col items-center justify-center p-8 text-center">
                      <Building2 className="w-12 h-12 text-orange-400 mb-3" />
                      <p className="text-base font-semibold text-white">
                        JAM College Live Estates Workspace
                      </p>
                      <p className="text-xs text-slate-300 mt-1 max-w-sm">
                        SFG20 statutory schedules, BSRIA risk intelligence, QR passports, and reactive dispatch.
                      </p>
                    </div>
                  )}

                  {/* Measured Contrast Scrim with Real Estate Summary */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-6 pt-16 text-white">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-orange-300">
                          Interactive Live Showcase · JAM College
                        </p>
                        <p className="text-base sm:text-lg font-semibold leading-snug">
                          Explore real multi-building plant data with zero signup required
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLaunchTour('table')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white text-slate-950 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5 text-[#EA580C]" />
                        <span>Inspect Register</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Live Estate KPI Strip Below Hero Split */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              <button
                type="button"
                onClick={() => handleLaunchTour('table')}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                  {previewCounts.assets}
                </div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                  Live Plant Assets
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {previewCounts.statutoryAssets} Statutory SFG20 items
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleLaunchTour('risk-intelligence')}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                  {previewCounts.buildings}
                </div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                  Managed Buildings
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  BSRIA Risk × Building matrix
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleLaunchTour('contractors')}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                  {previewCounts.contractors}
                </div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                  Specialist Contractors
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Linked SLAs &amp; 24/7 contacts
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleLaunchTour('audit-trail')}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
              >
                <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                  {previewCounts.reactiveJobs + previewCounts.callouts}
                </div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                  Reactive &amp; Callout Logs
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ranked in Maintenance Audit Trail
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* 2. LIVE SPEED PROOF — Interactive Browser Filter Bench & Workflow Comparison */}
        <LiveSpeedSandbox
          assets={demoBundle.assets}
          onLaunchDemoAtView={(view) => handleLaunchTour(view)}
        />

        {/* 3. COMPLETE PLATFORM — Interactive 10-Module Live-Data Showcase */}
        <ModulesShowcase
          demoBundle={demoBundle}
          onLaunchDemoAtView={(view) => handleLaunchTour(view)}
        />

        {/* 4. FIELD & CAMPUS PROOF — Two Editorial Visual Stories */}
        <section
          id="field-proof"
          className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="max-w-3xl space-y-3">
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                Plant Room to Boardroom · Built for Real Estates Teams
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                Fast enough for plant-room engineers. Rigorous enough for statutory audits.
              </h2>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Every workflow bridges on-site technicians and estates leadership without forcing teams into separate apps, consultants, or manual spreadsheet reconciliation.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Card 1: Field & Plant Room */}
              <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col">
                <div className="aspect-[16/10] w-full bg-slate-900 overflow-hidden">
                  {!plantImgFailed ? (
                    <img
                      src={PLANTROOM_IMAGE_SRC}
                      alt="Estates engineer inspecting mechanical plant room equipment on a tablet"
                      referrerPolicy="no-referrer"
                      onError={() => setPlantImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
                      <QrCode className="w-10 h-10 text-orange-400 mb-2" />
                      <span className="text-sm font-semibold text-white">
                        Plant-Room Mobile &amp; QR Passports
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      01 · Plant Room &amp; Field Operations
                    </p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                      Scan a QR sticker, sign in with a 6-digit PIN, and close jobs on site
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Occupants scan a branded QR poster to report faults in seconds with zero login. Engineers claim jobs on mobile with a 6-digit PIN, run live work timers, pause for parts, and capture completion notes straight into the asset history.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 pt-1">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                        <span>Printable A4 QR asset stickers and company fault-reporting posters</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                        <span>Installable PWA mobile job cards with live stopwatch &amp; pause tracking</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                        <span>Every completed repair automatically updates the Asset Passport timeline</span>
                      </li>
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleLaunchTour('reactive')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 transition-colors cursor-pointer"
                    >
                      <span>Explore Reactive Dispatch &amp; QR Flow</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>

              {/* Card 2: Multi-Building Campus Governance */}
              <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col">
                <div className="aspect-[16/10] w-full bg-slate-900 overflow-hidden">
                  {!campusImgFailed ? (
                    <img
                      src={CAMPUS_IMAGE_SRC}
                      alt="Multi-building historic university campus estate"
                      referrerPolicy="no-referrer"
                      onError={() => setCampusImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
                      <ShieldCheck className="w-10 h-10 text-orange-400 mb-2" />
                      <span className="text-sm font-semibold text-white">
                        Multi-Building Statutory Governance
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      02 · Multi-Building Compliance &amp; Audit Readiness
                    </p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                      Spot problem plant early, inspect in slide-over sidebars, and export board packs in one click
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Every module opens records in a consistent right-hand slide-over sidebar so managers never lose table context. Rank repeat-fault equipment in the Maintenance &amp; Callout Audit Trail, search everything via Ctrl+K, and export committee-ready CSV, Excel, and PDF packs.
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 pt-1">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                        <span>Maintenance &amp; Callout Audit Trail ranking problem assets across PPMs, Callouts &amp; Reactives with 0–100 risk scores</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                        <span>Universal slide-over inspection sidebars across every register, contractor, PPM, and callout screen</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                        <span>Compact 5-tab top navigation, Ctrl+K global command palette, clickable BSRIA heatmaps, and cloud backups</span>
                      </li>
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <button
                      type="button"
                      onClick={() => handleLaunchTour('audit-trail')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:text-[#C2410C] dark:hover:text-orange-300 transition-colors cursor-pointer"
                    >
                      <span>Explore Maintenance Audit Trail</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchTour('ppm-schedule')}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <span>12-Month PPM &amp; Risk Tools</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 5. HELPDESK — Complete Section, Button & Dropdown Reference with Screenshots */}
        <section
          id="helpdesk"
          className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <HelpdeskGuideView
              embedded
              onNavigateToSection={(target) => {
                if (target === 'occupant-portal') {
                  if (onOpenOccupantPortal) {
                    onOpenOccupantPortal('report');
                  } else {
                    handleLaunchTour('callouts');
                  }
                  return;
                }
                if (target === 'helpdesk') {
                  const el = document.getElementById('helpdesk');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  return;
                }
                if (target === 'users' || target === 'companies') {
                  handleSignIn();
                  return;
                }
                handleLaunchTour(target);
              }}
              isAdmin={false}
              isSuperAdmin={false}
              isDemoMode={true}
            />
          </div>
        </section>

        {/* 6. CONVERSION — Direct Live Demo & Workspace Onboarding Band */}
        <section className="py-20 sm:py-24 bg-[#0F172A] text-white">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-orange-400">
              Ready in Minutes · Zero Implementation Consultants
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              Walk through the live JAM College estate right now.
            </h2>
            <p className="text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Test every module—from Ctrl+K command search, slide-over Asset Passports, and 12-Month PPM Schedules to Reactive Breakdowns, Contractor Callouts, and the Maintenance &amp; Callout Audit Trail—before onboarding your own sites.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              <button
                id="landing-cta-launch-tour-btn"
                type="button"
                onClick={() => handleLaunchTour('home')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Start Interactive Guided Tour</span>
              </button>

              <button
                type="button"
                onClick={handleRequestAccess}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Request Company Workspace</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold text-slate-200 border border-slate-700 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Sign In</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Minimalist Footer with Light/Dark Theme Toggle */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-sm object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
            />
            <span className="font-semibold text-slate-900 dark:text-white">{BRAND_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>UK Estates &amp; Facilities Management</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#live-speed" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Live Speed
            </a>
            <a href="#modules" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Modules
            </a>
            <a href="#helpdesk" className="hover:text-slate-950 dark:hover:text-white transition-colors">
              Helpdesk
            </a>
            <button
              type="button"
              onClick={() => handleLaunchTour('home')}
              className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Guided Tour
            </button>
            <button
              type="button"
              onClick={handleRequestAccess}
              className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Request Access
            </button>
            <button
              type="button"
              onClick={handleSignIn}
              className="hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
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
