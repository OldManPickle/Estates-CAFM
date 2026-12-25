import React, { StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { migrateLegacyLocalStorageToJamCollege } from './utils/storageMigration';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { parsePortalRouteFromLocation } from './services/tenantPortalService.ts';
import {
  parseContractorPortalRouteFromLocation,
  type ContractorPortalRouteParams,
} from './services/contractorPortalService.ts';
import {
  EngineerRouteParams,
  getEngineerLaunchPreference,
  isRunningAsStandalonePwa,
  parseEngineerRouteFromLocation,
} from './services/reactiveJobsService.ts';
import type { PortalRouteParams } from './types/tenantPortal.ts';
import './index.css';

migrateLegacyLocalStorageToJamCollege();

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      regs.forEach((reg) => {
        if (reg.active?.scriptURL.includes('dev-sw')) {
          void reg.unregister();
        }
      });
    })
    .catch(() => {});
}

const App = lazyWithRetry(() => import('./App.tsx'));
const BrandedPublicPortalPage = lazyWithRetry(() =>
  import('./components/portal/BrandedPublicPortalPage.tsx').then((m) => ({
    default: m.BrandedPublicPortalPage,
  }))
);
const ContractorMagicLinkPage = lazyWithRetry(() =>
  import('./components/contractor-portal/ContractorMagicLinkPage.tsx').then((m) => ({
    default: m.ContractorMagicLinkPage,
  }))
);
const EngineerMobilePage = lazyWithRetry(() =>
  import('./components/reactive/EngineerMobilePage.tsx').then((m) => ({
    default: m.EngineerMobilePage,
  }))
);

const RootLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
    <div className="flex items-center gap-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
      <span className="w-5 h-5 border-2 border-blue-200 dark:border-blue-900 border-t-blue-700 dark:border-t-blue-400 rounded-full animate-spin" />
      <span>Loading workspace...</span>
    </div>
  </div>
);

const RootRouter: React.FC = () => {
  const [contractorRoute, setContractorRoute] = useState<ContractorPortalRouteParams | null>(() =>
    parseContractorPortalRouteFromLocation()
  );
  const [portalRoute, setPortalRoute] = useState<PortalRouteParams | null>(() =>
    parsePortalRouteFromLocation()
  );
  const [engineerRoute, setEngineerRoute] = useState<EngineerRouteParams | null>(() => {
    const parsed = parseEngineerRouteFromLocation();
    if (parsed) return parsed;
    if (
      !parsePortalRouteFromLocation() &&
      !parseContractorPortalRouteFromLocation() &&
      isRunningAsStandalonePwa() &&
      getEngineerLaunchPreference()
    ) {
      return { enabled: true };
    }
    return null;
  });

  useEffect(() => {
    const syncRoute = () => {
      setContractorRoute(parseContractorPortalRouteFromLocation());
      setPortalRoute(parsePortalRouteFromLocation());
      setEngineerRoute(parseEngineerRouteFromLocation());
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  // Completely isolated zero-login Magic-Link Contractor Portal:
  // scoped strictly to a single PO, Callout, or Compliance Renewal request.
  if (contractorRoute) {
    return (
      <Suspense fallback={<RootLoadingFallback />}>
        <ContractorMagicLinkPage token={contractorRoute.token} />
      </Suspense>
    );
  }

  // Completely isolated white-labeled public reporting shell:
  // hides the internal CAFM top navigation bar, engineer login, and all other tenants.
  if (portalRoute) {
    return (
      <Suspense fallback={<RootLoadingFallback />}>
        <BrandedPublicPortalPage routeParams={portalRoute} />
      </Suspense>
    );
  }

  // Dedicated installable Engineer Mobile App route (/?engineer=1 or /?engineer=<companyCode>)
  if (engineerRoute?.enabled) {
    return (
      <Suspense fallback={<RootLoadingFallback />}>
        <EngineerMobilePage
          routeParams={engineerRoute}
          onSwitchToDesktop={() => {
            window.history.pushState({}, '', '/');
            setEngineerRoute(null);
          }}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<RootLoadingFallback />}>
      <App />
    </Suspense>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <RootRouter />
    </ErrorBoundary>
  </StrictMode>
);
