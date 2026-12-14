import React, { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { migrateLegacyLocalStorageToJamCollege } from './utils/storageMigration';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { BrandedPublicPortalPage } from './components/portal/BrandedPublicPortalPage.tsx';
import { parsePortalRouteFromLocation } from './services/tenantPortalService.ts';
import type { PortalRouteParams } from './types/tenantPortal.ts';
import './index.css';

migrateLegacyLocalStorageToJamCollege();

const RootRouter: React.FC = () => {
  const [portalRoute, setPortalRoute] = useState<PortalRouteParams | null>(() =>
    parsePortalRouteFromLocation()
  );

  useEffect(() => {
    const syncRoute = () => {
      setPortalRoute(parsePortalRouteFromLocation());
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  // Completely isolated white-labeled public reporting shell:
  // hides the internal CAFM sidebar, engineer login, and all other tenants.
  if (portalRoute) {
    return <BrandedPublicPortalPage routeParams={portalRoute} />;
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
