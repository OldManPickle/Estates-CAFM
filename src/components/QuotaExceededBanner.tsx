import React, { useState } from 'react';
import { AlertCircle, ExternalLink, X, CheckCircle2, RefreshCw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface QuotaExceededBannerProps {
  projectId?: string;
  databaseId?: string;
  onDismiss?: () => void;
  onRetry?: () => void;
}

export const QuotaExceededBanner: React.FC<QuotaExceededBannerProps> = ({
  projectId = firebaseConfig.projectId,
  databaseId = firebaseConfig.firestoreDatabaseId,
  onDismiss,
  onRetry,
}) => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) return null;

  const upgradeUrl = `https://console.firebase.google.com/project/${projectId}/firestore/databases/${databaseId}/data?openUpgradeDialog=true`;
  const pricingUrl = 'https://firebase.google.com/pricing#cloud-firestore';

  const handleClose = () => {
    setIsDismissed(true);
    if (onDismiss) onDismiss();
  };

  return (
    <div
      id="firestore-quota-exceeded-banner"
      className="mb-4 p-4 rounded-xl bg-amber-50/95 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 shadow-xs animate-fadeIn"
      role="alert"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-600 text-white shrink-0 mt-0.5">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100 tracking-tight">
                Free Daily Firestore Read Quota Reached
              </h4>
              <span className="text-xs text-amber-800 dark:text-amber-300">· Cloud Sync Paused</span>
            </div>
            <p className="text-xs text-amber-900 dark:text-amber-200/90 leading-relaxed">
              Your Firebase database has hit its free daily read limit. Cloud listeners are paused automatically and the app is running smoothly in <strong>Local Storage Mode</strong> with all cached data preserved on this device.
            </p>
            <div className="flex items-center gap-2 flex-wrap text-[11px] text-amber-800 dark:text-amber-300 font-medium pt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Free daily quota resets at midnight Pacific Time (see{' '}
                <a
                  href={pricingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold hover:text-amber-950 dark:hover:text-amber-100"
                >
                  Spark Enterprise limits
                </a>
                ), or upgrade in Firebase Console.
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {onRetry && (
            <button
              id="btn-retry-firestore-quota"
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-100 bg-white dark:bg-slate-900 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300 dark:border-amber-700 rounded-lg transition-colors cursor-pointer"
              title="Retry connecting to Firestore"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Sync</span>
            </button>
          )}

          <a
            id="btn-upgrade-firestore-quota"
            href={upgradeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors shadow-2xs cursor-pointer"
            title="Open Firebase Console to upgrade database or manage quota limits"
          >
            <span>Upgrade in Firebase</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg transition-colors cursor-pointer"
            aria-label="Dismiss quota notice"
            title="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
