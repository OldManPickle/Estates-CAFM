import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import {
  buildGoodenoughDemoBundle,
  computeDemoPreviewCounts,
  type DemoPreviewCounts,
  type GoodenoughDemoBundle,
} from '../../data/liveDemoData';
import { LandingHero } from '../landing/LandingHero';
import { LandingFeatureGrid } from '../landing/LandingFeatureGrid';
import { LandingProofAndPricing } from '../landing/LandingProofAndPricing';
import { InteractiveProductTour } from '../tour/InteractiveProductTour';

export type LandingDemoTargetView =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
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

function isTourPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname === '/tour' || window.location.pathname === '/tour/';
}

export const EstatesLandingPage: React.FC<EstatesLandingPageProps> = ({
  onLaunchGuidedTour,
  onOpenSignIn,
  onOpenRequestAccess,
  onOpenOccupantPortal,
  demoBundle: externalDemoBundle,
  demoPreviewCounts: externalDemoPreviewCounts,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isTourRoute, setIsTourRoute] = useState<boolean>(() => isTourPath());
  const [isTourModalOpen, setIsTourModalOpen] = useState<boolean>(false);
  const [tourStepIndex, setTourStepIndex] = useState<number>(0);

  const demoBundle = useMemo(
    () => externalDemoBundle ?? buildGoodenoughDemoBundle(),
    [externalDemoBundle]
  );
  const previewCounts = useMemo(
    () => externalDemoPreviewCounts ?? computeDemoPreviewCounts(demoBundle),
    [externalDemoPreviewCounts, demoBundle]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const onTour = isTourPath();
      setIsTourRoute(onTour);
      if (!onTour) {
        setIsTourModalOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleOpenTour = useCallback((stepIndex = 0) => {
    setTourStepIndex(stepIndex);
    setMobileMenuOpen(false);
    setIsTourModalOpen(true);
  }, []);

  const handleCloseTour = useCallback(() => {
    setIsTourModalOpen(false);
    if (isTourRoute && typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
      setIsTourRoute(false);
    }
  }, [isTourRoute]);

  const handleTryLive = useCallback(
    (targetView: LandingDemoTargetView = 'home') => {
      setIsTourModalOpen(false);
      if (isTourRoute && typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/');
        setIsTourRoute(false);
      }
      onLaunchGuidedTour(targetView);
    },
    [isTourRoute, onLaunchGuidedTour]
  );

  const handleStartTrial = useCallback(() => {
    setIsTourModalOpen(false);
    setMobileMenuOpen(false);
    onOpenRequestAccess();
  }, [onOpenRequestAccess]);

  const handleSignIn = useCallback(() => {
    setIsTourModalOpen(false);
    setMobileMenuOpen(false);
    onOpenSignIn();
  }, [onOpenSignIn]);

  // Dedicated /tour standalone view when navigated to directly
  if (isTourRoute) {
    return (
      <InteractiveProductTour
        isOpen={true}
        mode="page"
        stepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onClose={handleCloseTour}
        onTryLive={() => handleTryLive('home')}
        onStartTrial={handleStartTrial}
        onSignIn={handleSignIn}
      />
    );
  }

  return (
    <div
      id="estates-landing-page"
      className="min-h-screen bg-white text-slate-950 flex flex-col antialiased"
    >
      {/* Strict 3-Zone Top Bar Contract — Crisp Minimalist Light Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-7 h-7 rounded-md object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
            <span>{BRAND_NAME}</span>
          </a>

          {/* Zone 2: 4 Concise Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#features"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <button
              type="button"
              onClick={() => handleOpenTour(0)}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              60s Tour
            </button>
            <a
              href="#pricing"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <button
              type="button"
              onClick={handleSignIn}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA + Mobile Menu Button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              id="landing-nav-start-trial-btn"
              type="button"
              onClick={handleStartTrial}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-slate-950 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Free Trial
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4">
            <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-slate-950"
              >
                Features
              </a>
              <button
                type="button"
                onClick={() => handleOpenTour(0)}
                className="py-2 text-left hover:text-slate-950 cursor-pointer"
              >
                Take the 60-Second Tour
              </button>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 hover:text-slate-950"
              >
                Pricing
              </a>
              <button
                type="button"
                onClick={handleSignIn}
                className="py-2 text-left font-semibold text-slate-950 cursor-pointer"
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
                  className="py-2 text-left text-slate-600 hover:text-slate-950 cursor-pointer"
                >
                  QR Fault Portal
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        <LandingHero
          onStartTrial={handleStartTrial}
          onSignIn={handleSignIn}
          onOpenTour={handleOpenTour}
          onLaunchLiveSandbox={() => handleTryLive('home')}
          assetCount={previewCounts.assets}
          buildingCount={previewCounts.buildings}
        />

        <LandingFeatureGrid onOpenTourAtStep={handleOpenTour} />

        <LandingProofAndPricing
          onStartTrial={handleStartTrial}
          onSignIn={handleSignIn}
          onOpenTourAtStep={handleOpenTour}
          onLaunchLiveSandbox={(view) => handleTryLive(view || 'home')}
        />
      </main>

      {/* Quiet Minimalist Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <img
              src={BRAND_ICON_SRC}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-sm object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
            <span className="font-semibold text-slate-900">{BRAND_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>UK Estates &amp; Facilities Management</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="hover:text-slate-950 transition-colors">
              Features
            </a>
            <button
              type="button"
              onClick={() => handleOpenTour(0)}
              className="hover:text-slate-950 transition-colors cursor-pointer"
            >
              60-Second Tour
            </button>
            <a href="#pricing" className="hover:text-slate-950 transition-colors">
              Pricing
            </a>
            <button
              type="button"
              onClick={handleSignIn}
              className="hover:text-slate-950 transition-colors cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={handleStartTrial}
              className="hover:text-slate-950 transition-colors cursor-pointer"
            >
              Start Free Trial
            </button>
          </div>
        </div>
      </footer>

      {/* 5-Step Interactive Product Tour Modal */}
      <InteractiveProductTour
        isOpen={isTourModalOpen}
        mode="modal"
        stepIndex={tourStepIndex}
        onStepChange={setTourStepIndex}
        onClose={handleCloseTour}
        onTryLive={() => handleTryLive('home')}
        onStartTrial={handleStartTrial}
        onSignIn={handleSignIn}
      />
    </div>
  );
};
