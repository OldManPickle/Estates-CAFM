import React, { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { migrateLegacyLocalStorageToJamCollege } from './utils/storageMigration';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { BrandedPublicPortalPage } from './components/portal/BrandedPublicPortalPage.tsx';
import { EngineerMobilePage } from './components/reactive/EngineerMobilePage.tsx';
import { parsePortalRouteFromLocation } from './services/tenantPortalService.ts';
import {
  EngineerRouteParams,
  getEngineerLaunchPreference,
  isRunningAsStandalonePwa,
  parseEngineerRouteFromLocation,
} from './services/reactiveJobsService.ts';
import type { PortalRouteParams } from './types/tenantPortal.ts';
import './index.css';

migrateLegacyLocalStorageToJamCollege();

const RootRouter: React.FC = () => {
  const [portalRoute, setPortalRoute] = useState<PortalRouteParams | null>(() =>
    parsePortalRouteFromLocation()
  );
  const [engineerRoute, setEngineerRoute] = useState<EngineerRouteParams | null>(() => {
    const parsed = parseEngineerRouteFromLocation();
    if (parsed) return parsed;
    if (!parsePortalRouteFromLocation() && isRunningAsStandalonePwa() && getEngineerLaunchPreference()) {
      return { enabled: true };
    }
    return null;
  });

  useEffect(() => {
    const syncRoute = () => {
      setPortalRoute(parsePortalRouteFromLocation());
      setEngineerRoute(parseEngineerRouteFromLocation());
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  // Completely isolated white-labeled public reporting shell:
  // hides the internal CAFM sidebar, engineer login, and all other tenants.
  if (portalRoute) {
    return <BrandedPublicPortalPage routeParams={portalRoute} />;
  }

  // Dedicated installable Engineer Mobile App route (/?engineer=1 or /?engineer=<companyCode>)
  if (engineerRoute?.enabled) {
    return (
      <EngineerMobilePage
        routeParams={engineerRoute}
        onSwitchToDesktop={() => {
          window.history.pushState({}, '', '/');
          setEngineerRoute(null);
        }}
      />
    );
  }

  return <App />;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <RootRouter />
    </ErrorBoundary>
  </StrictMode>
);
