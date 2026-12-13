import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  QrCode,
  Wrench,
} from 'lucide-react';
import {
  PublicTrackedTicket,
  QrLocationPreset,
} from '../../types/occupantPortal';
import {
  lookupPublicTrackedTicket,
  resolveQrPreset,
  SAMPLE_TRACKED_TICKETS,
  subscribeToPublicTracker,
} from '../../services/occupantPortalService';
import { OccupantFaultReportScreen } from './OccupantFaultReportScreen';
import { OccupantJobTrackerScreen } from './OccupantJobTrackerScreen';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

export type OccupantPortalMode = 'report' | 'track';

interface OccupantPortalAppProps {
  initialMode: OccupantPortalMode;
  initialLocCode?: string | null;
  initialAssetTag?: string | null;
  initialToken?: string | null;
  onExitPortal?: () => void;
}

export const OccupantPortalApp: React.FC<OccupantPortalAppProps> = ({
  initialMode,
  initialLocCode,
  initialAssetTag,
  initialToken,
  onExitPortal,
}) => {
  const [mode, setMode] = useState<OccupantPortalMode>(initialMode);
  const [qrPreset, setQrPreset] = useState<QrLocationPreset | null>(() =>
    resolveQrPreset(initialLocCode, initialAssetTag)
  );
  const [activeTicket, setActiveTicket] = useState<PublicTrackedTicket>(
    SAMPLE_TRACKED_TICKETS[0]
  );

  // Sync URL cleanly for mobile shareability & demo QR preset simulation
  const syncBrowserUrl = (
    nextMode: OccupantPortalMode,
    options?: { loc?: string | null; asset?: string | null; token?: string | null }
  ) => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (nextMode === 'report') {
      if (options?.loc) params.set('loc', options.loc);
      if (options?.asset) params.set('asset', options.asset);
      const qs = params.toString();
      window.history.replaceState({}, '', `/report${qs ? `?${qs}` : ''}`);
    } else {
      if (options?.token) params.set('token', options.token);
      const qs = params.toString();
      window.history.replaceState({}, '', `/track${qs ? `?${qs}` : ''}`);
    }
  };

  // Load initial token from URL query if present
  useEffect(() => {
    if (!initialToken) return;
    let cancelled = false;
    void lookupPublicTrackedTicket(initialToken).then((found) => {
      if (!cancelled && found) {
        setActiveTicket(found);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialToken]);

  // Real-time Firestore subscription when viewing a cloud-backed public tracker token
  useEffect(() => {
    if (mode !== 'track' || !activeTicket?.trackingToken) return;
    const unsubscribe = subscribeToPublicTracker(activeTicket.trackingToken, (updated) => {
      setActiveTicket(updated);
    });
    return () => unsubscribe();
  }, [mode, activeTicket?.trackingToken]);

  const handleSwitchMode = (nextMode: OccupantPortalMode) => {
    setMode(nextMode);
    if (nextMode === 'report') {
      syncBrowserUrl('report', {
        loc: qrPreset?.locationCode,
        asset: qrPreset?.defaultAssetTag,
      });
    } else {
      syncBrowserUrl('track', { token: activeTicket.trackingToken });
    }
  };

  const handleSimulateQrScan = () => {
    const preset = resolveQrPreset('LH-B2-BOILER', 'BLR-01');
    setQrPreset(preset);
    setMode('report');
    syncBrowserUrl('report', { loc: 'LH-B2-BOILER', asset: 'BLR-01' });
  };

  const handleClearQrPreset = () => {
    setQrPreset(null);
    syncBrowserUrl('report');
  };

  const handleOpenTrackerWithTicket = (ticket: PublicTrackedTicket) => {
    setActiveTicket(ticket);
    setMode('track');
    syncBrowserUrl('track', { token: ticket.trackingToken });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectTicketInTracker = (ticket: PublicTrackedTicket) => {
    setActiveTicket(ticket);
    syncBrowserUrl('track', { token: ticket.trackingToken });
  };

  const isBoilerQrActive =
    mode === 'report' && qrPreset?.locationCode === 'LH-B2-BOILER';

  return (
    <div className="min-h-dvh w-full bg-slate-50 sm:bg-slate-200/80 sm:py-6 sm:px-4 text-slate-900">
      {/* Smartphone Viewport Container (max-w-md centered, cleanly framed on desktop) */}
      <div
        id="occupant-portal-pwa-shell"
        className="max-w-md mx-auto min-h-dvh sm:min-h-[820px] flex flex-col bg-slate-50 sm:rounded-[28px] sm:shadow-2xl sm:border sm:border-slate-300/90 sm:overflow-hidden"
      >
        {/* Top Utility Strip & Compact Mode Switcher */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {onExitPortal && (
                <button
                  type="button"
                  id="btn-exit-occupant-portal"
                  onClick={onExitPortal}
                  className="w-9 h-9 -ml-1 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center shrink-0 transition cursor-pointer"
                  title="Return to Estates CAFM"
                  aria-label="Return to Estates CAFM"
                >
                  <ArrowLeft className="w-4.5 h-4.5" />
                </button>
              )}
              <div className="min-w-0">
                <div className="text-xs font-extrabold tracking-tight text-slate-900 truncate">
                  Estates CAFM
                </div>
                <div className="text-[11px] font-medium text-slate-500 truncate">
                  Occupant Self-Service PWA
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton compact />
            </div>
          </div>

          {/* Compact Demo Preview Mode Switcher + Simulated QR Scan Preset */}
          <div className="px-4 pb-3 flex items-center gap-1.5">
            <div
              className="flex-1 grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200"
              role="tablist"
              aria-label="Occupant portal screens"
            >
              <button
                type="button"
                role="tab"
                id="tab-portal-report"
                aria-selected={mode === 'report'}
                onClick={() => handleSwitchMode('report')}
                className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  mode === 'report'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Report Fault</span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-portal-track"
                aria-selected={mode === 'track'}
                onClick={() => handleSwitchMode('track')}
                className={`h-10 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  mode === 'track'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Track Ticket</span>
              </button>
            </div>

            <button
              type="button"
              id="btn-simulate-qr-scan"
              onClick={handleSimulateQrScan}
              title="Simulate scanning QR code (?loc=LH-B2-BOILER&asset=BLR-01)"
              className={`h-12 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                isBoilerQrActive
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <QrCode className="w-4 h-4" />
              <span>QR Scan</span>
            </button>
          </div>
        </header>

        {/* Active Mobile Screen */}
        <main className="flex-1 flex flex-col">
          {mode === 'report' ? (
            <OccupantFaultReportScreen
              qrPreset={qrPreset}
              onClearQrPreset={handleClearQrPreset}
              onOpenTracker={handleOpenTrackerWithTicket}
              onTicketCreated={(ticket) => setActiveTicket(ticket)}
            />
          ) : (
            <OccupantJobTrackerScreen
              activeTicket={activeTicket}
              onSelectTicket={handleSelectTicketInTracker}
            />
          )}
        </main>

        {/* Minimal Footer */}
        <footer className="px-4 py-3 border-t border-slate-200 bg-white text-center text-[11px] text-slate-500">
          <span>JAM College Estates Helpdesk · </span>
          <span className="font-mono text-slate-600">
            {mode === 'report' ? '/report' : '/track'}
          </span>
        </footer>
      </div>
    </div>
  );
};
