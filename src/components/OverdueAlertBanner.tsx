import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  ShieldAlert, 
  AlertTriangle, 
  Bell, 
  BellRing, 
  ChevronRight, 
  X, 
  Calendar, 
  CheckCircle2, 
  SlidersHorizontal,
  Flame,
  ShieldCheck
} from 'lucide-react';
import { AssetItem } from '../types';

interface OverdueAlertBannerProps {
  overdueAssets: AssetItem[];
  onFilterOverdue: () => void;
  onViewSchedule?: () => void;
}

export const OverdueAlertBanner: React.FC<OverdueAlertBannerProps> = React.memo(({
  overdueAssets,
  onFilterOverdue,
}) => {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [notificationNotice, setNotificationNotice] = useState<string | null>(null);
  const hasTriggeredInitialNotification = useRef(false);

  const overdueCount = overdueAssets.length;
  const { statutoryCount, highRiskCount } = useMemo(() => {
    let stat = 0;
    let high = 0;
    for (const a of overdueAssets) {
      if (a.sfg20Tier === 'Statutory') stat++;
      if (a.bsriaRisk === 'Critical' || a.bsriaRisk === 'High') high++;
    }
    return { statutoryCount: stat, highRiskCount: high };
  }, [overdueAssets]);

  // Check notification permission support
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotificationPermission(Notification.permission);
    } else {
      setNotificationPermission('unsupported');
    }
  }, []);

  // Trigger browser notification if permission is already granted and > 5 overdue items
  useEffect(() => {
    if (overdueCount > 5 && !hasTriggeredInitialNotification.current) {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('⚠️ Estates Compliance Alert: Overdue Assets', {
            body: `${overdueCount} assets (${statutoryCount} Statutory / Legal) are past their PPM due dates and require immediate action.`,
            tag: 'jam-college-overdue-alert',
          });
          hasTriggeredInitialNotification.current = true;
        } catch (e) {
          console.warn('Browser notification failed:', e);
        }
      }
    }
  }, [overdueCount, statutoryCount]);

  const handleRequestNotification = async () => {
    setNotificationNotice(null);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      setNotificationNotice('Desktop alerts are not available in this browser view.');
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);

      if (permission === 'granted') {
        new Notification('⚠️ Estates Compliance Alert: Overdue Assets', {
          body: `${overdueCount} assets (${statutoryCount} Statutory) are overdue for maintenance. Immediate attention required.`,
          tag: 'jam-college-overdue-alert-manual',
        });
        hasTriggeredInitialNotification.current = true;
      } else if (permission === 'denied') {
        setNotificationNotice('Browser notifications are blocked in site settings.');
      }
    } catch (e) {
      console.warn('Error requesting notification permission:', e);
      setNotificationNotice('Desktop alerts could not be enabled in this embedded view.');
    }
  };

  // Only display if there are MORE THAN 5 overdue assets
  if (overdueCount <= 5 || isDismissed) {
    return null;
  }

  // Minimized floating banner state
  if (isMinimized) {
    return (
      <div 
        id="overdue-alert-minimized"
        className="mb-4 bg-red-900 border border-red-700 text-white px-4 py-2.5 rounded-xl shadow-md flex items-center justify-between gap-3 text-xs animate-fadeIn"
      >
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-60"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
          </span>
          <span className="font-black uppercase tracking-wider tabular-nums">
            {overdueCount} Overdue Assets Requiring Attention
          </span>
          <span className="compliance-status-badge hidden sm:inline bg-red-800 text-red-100 text-[10px] px-2 py-0.5 rounded font-bold uppercase tabular-nums">
            {statutoryCount} Statutory
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onFilterOverdue}
            className="bg-white text-red-950 hover:bg-red-50 font-black px-3 py-1 rounded text-[11px] uppercase tracking-wider transition-colors"
          >
            Review Now
          </button>
          <button
            onClick={() => setIsMinimized(false)}
            className="text-red-200 hover:text-white font-bold text-xs uppercase underline px-1"
          >
            Expand Alert
          </button>
          <button
            onClick={() => setIsDismissed(true)}
            className="text-red-300 hover:text-white p-1"
            title="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div 
      id="overdue-compliance-alert-banner"
      className="mb-5 bg-gradient-to-r from-red-900 via-red-950 to-slate-900 text-white rounded-xl border border-red-600/80 shadow-lg overflow-hidden animate-fadeIn"
    >
      {/* Top Banner Alert Bar */}
      <div className="bg-red-600 text-white px-4 py-1 flex items-center justify-between text-[11px] font-black tracking-widest uppercase">
        <div className="flex items-center gap-2">
          <Flame className="w-3.5 h-3.5 animate-pulse" />
          <span>Priority Operational Notice • Immediate Estates Action Required</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsMinimized(true)}
            className="text-red-100 hover:text-white text-[10px] font-bold uppercase tracking-wider hover:underline cursor-pointer"
          >
            Minimize
          </button>
          <button
            onClick={() => setIsDismissed(true)}
            className="text-red-100 hover:text-white hover:bg-red-700 p-0.5 rounded transition-colors"
            title="Dismiss Alert"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Alert Body */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Left info */}
          <div className="flex items-start gap-3.5">
            <div className="p-3 bg-red-600/30 border-2 border-red-500 rounded-lg text-red-300 shrink-0 font-bold mt-0.5 ppm-overdue-banner-pulse">
              <ShieldAlert className="w-7 h-7 text-red-300 ppm-overdue-icon-pulse" />
            </div>
            
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white uppercase tabular-nums">
                  URGENT COMPLIANCE ALERT: {overdueCount} OVERDUE ASSETS
                </h2>
                <span className="ppm-overdue-pulse bg-red-500 text-white text-[10px] px-2 py-0.5 rounded font-black uppercase tracking-wider">
                  Action Required (&gt;5 Overdue)
                </span>
              </div>

              <p className="text-xs text-slate-200 font-medium max-w-2xl leading-relaxed">
                The asset register currently detects <strong className="text-white font-black tabular-nums">{overdueCount} physical assets</strong> past their planned maintenance due dates. This exceeds the acceptable threshold and requires immediate work order scheduling under <strong className="text-amber-300 font-bold">Estates CAFM CLOC &amp; SFG20</strong> compliance guidelines.
              </p>

              {/* Badges Breakdown */}
              <div className="flex items-center gap-2 pt-1 flex-wrap text-[11px] font-bold">
                <span className="compliance-status-badge bg-red-950/80 border border-red-500/80 text-red-200 px-2.5 py-0.5 rounded uppercase flex items-center gap-1.5 tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-red-500 ppm-overdue-icon-pulse"></span>
                  Statutory: {statutoryCount}
                </span>
                <span className="compliance-status-badge bg-orange-950/80 border border-orange-500/80 text-orange-200 px-2.5 py-0.5 rounded uppercase flex items-center gap-1.5 tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                  Critical / High Risk: {highRiskCount}
                </span>
                <span className="compliance-status-badge bg-slate-800 border border-slate-600 text-slate-300 px-2.5 py-0.5 rounded uppercase">
                  Threshold: &gt;5 Overdue Assets
                </span>
              </div>
            </div>
          </div>

          {/* Right Action Buttons */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 lg:min-w-[210px]">
            <button
              id="btn-filter-overdue-banner"
              onClick={onFilterOverdue}
              className="px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-wider rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filter Overdue ({overdueCount})</span>
            </button>

            {/* Desktop Notification Toggle / Trigger */}
            {notificationPermission !== 'unsupported' && (
              <button
                id="btn-enable-browser-notification"
                onClick={handleRequestNotification}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 border ${
                  notificationPermission === 'granted'
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                    : 'bg-amber-950/60 hover:bg-amber-900 border-amber-500 text-amber-200'
                }`}
                title={notificationPermission === 'granted' ? 'Desktop alerts enabled' : 'Enable browser alerts for overdue assets'}
              >
                {notificationPermission === 'granted' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Desktop Alert Active</span>
                  </>
                ) : (
                  <>
                    <BellRing className="w-3.5 h-3.5 text-amber-400" />
                    <span>Enable Desktop Alert</span>
                  </>
                )}
              </button>
            )}
            {notificationNotice && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 border border-amber-500/50 text-[11px] text-amber-200 leading-snug"
              >
                <span>{notificationNotice}</span>
                <button
                  type="button"
                  onClick={() => setNotificationNotice(null)}
                  className="text-amber-300 hover:text-white shrink-0 cursor-pointer"
                  aria-label="Dismiss notification status"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
});

OverdueAlertBanner.displayName = 'OverdueAlertBanner';
