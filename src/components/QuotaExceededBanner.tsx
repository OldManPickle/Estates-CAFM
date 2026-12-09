import React, { useState } from 'react';
import { AlertCircle, ExternalLink, X, Database, CheckCircle2 } from 'lucide-react';

interface QuotaExceededBannerProps {
  projectId?: string;
  databaseId?: string;
  onDismiss?: () => void;
}

export const QuotaExceededBanner: React.FC<QuotaExceededBannerProps> = ({
  projectId = 'local-alchemy-b07pf',
  databaseId = 'ai-studio-goodenoughcolleg-a4fd536f-6929-4f6f-8d21-932e940519ab',
  onDismiss,
}) => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed) return null;

  const upgradeUrl = `https://console.firebase.google.com/project/${projectId}/firestore/databases/${databaseId}/data?openUpgradeDialog=true`;

  const handleClose = () => {
    setIsDismissed(true);
    if (onDismiss) onDismiss();
  };

  return (
    <div
      id="firestore-quota-exceeded-banner"
      className="mb-4 p-4 rounded-xl bg-amber-50/95 border-2 border-amber-300 shadow-sm animate-fadeIn"
      role="alert"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-amber-600 text-white shrink-0 mt-0.5">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-amber-200 text-amber-950 border border-amber-300">
                Cloud Sync Paused
              </span>
              <h4 className="text-xs sm:text-sm font-black text-amber-950 uppercase tracking-tight">
                Free Daily Firestore Read Quota Exceeded
              </h4>
            </div>
            <p className="text-xs text-amber-900 leading-relaxed">
              Your Firebase database has reached the free tier daily read limit. The application has automatically transitioned to <strong>Local Storage Mode</strong>. All assets, PPM schedules, contractors, and changes are fully preserved and functional on this device.
            </p>
            <div className="flex items-center gap-2 text-[11px] text-amber-800 font-medium pt-0.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Free quota resets tomorrow morning, or you can enable pay-as-you-go billing in Firebase.</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <a
            id="btn-upgrade-firestore-quota"
            href={upgradeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-lg transition-colors shadow-2xs cursor-pointer uppercase tracking-wider"
            title="Open Firebase Console to upgrade database or manage quota limits"
          >
            <span>Upgrade in Firebase</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-amber-700 hover:text-amber-950 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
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
