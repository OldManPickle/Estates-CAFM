import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  ArrowRight,
  Loader2,
  AlertCircle,
  Building2,
  Users,
  KeyRound,
  X,
} from 'lucide-react';
import {
  buildStaffWelcomeShareText,
  type OnboardingHandoverSummary,
} from '../../utils/companyOnboarding';
import { getOnboardingStatusApi } from '../../services/companyOnboardingService';
import { formatEstimatedMonthlyTotalGbp } from '../../utils/stripePaymentLinks';

interface OnboardingWelcomeModalProps {
  isOpen: boolean;
  status: 'success' | 'canceled';
  signupId?: string;
  sessionId?: string;
  onClose: () => void;
  onEnterWorkspaceSignIn: (companyCode: string, adminUsername: string) => void;
  onRetryOnboarding?: () => void;
}

export const OnboardingWelcomeModal: React.FC<OnboardingWelcomeModalProps> = ({
  isOpen,
  status,
  signupId,
  sessionId,
  onClose,
  onEnterWorkspaceSignIn,
  onRetryOnboarding,
}) => {
  const [loading, setLoading] = useState(status === 'success');
  const [error, setError] = useState<string | null>(null);
  const [handover, setHandover] = useState<OnboardingHandoverSummary | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedStaffMsg, setCopiedStaffMsg] = useState(false);

  useEffect(() => {
    if (!isOpen || status !== 'success') return;
    if (!signupId || !sessionId) {
      setLoading(false);
      setError('Missing onboarding reference from Stripe return URL.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const poll = async (attempt: number) => {
      try {
        const res = await getOnboardingStatusApi(signupId, sessionId);
        if (cancelled) return;
        if (res.status === 'provisioned') {
          setHandover(res);
          setLoading(false);
          return;
        }
        if (res.status === 'failed') {
          setError('Payment succeeded, but workspace setup hit an error. Please contact support with reference ' + signupId);
          setLoading(false);
          return;
        }
        if (attempt < 5) {
          window.setTimeout(() => void poll(attempt + 1), 1500);
        } else {
          setHandover(res);
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to verify your new workspace right now. Please refresh in a moment.'
        );
        setLoading(false);
      }
    };

    void poll(0);
    return () => {
      cancelled = true;
    };
  }, [isOpen, status, signupId, sessionId]);

  if (!isOpen) return null;

  const handleCopyCode = async () => {
    if (!handover?.companyCode) return;
    try {
      await navigator.clipboard.writeText(handover.companyCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyStaffWelcome = async () => {
    if (!handover) return;
    const text = buildStaffWelcomeShareText({
      companyName: handover.companyName,
      companyCode: handover.companyCode,
      appUrl: typeof window !== 'undefined' ? window.location.origin : 'https://estatescafm.com',
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStaffMsg(true);
      window.setTimeout(() => setCopiedStaffMsg(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div
      id="onboarding-welcome-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
      onClick={loading ? undefined : onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-5 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {status === 'canceled' ? (
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
            ) : loading ? (
              <Loader2 className="w-5 h-5 text-blue-400 animate-spin shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <h2 className="text-base font-bold tracking-tight">
              {status === 'canceled'
                ? 'Stripe Checkout Canceled'
                : loading
                  ? 'Activating Your Private Workspace...'
                  : 'Your Estates CAFM Workspace Is Ready!'}
            </h2>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </header>

        <div className="p-5 space-y-4">
          {status === 'canceled' ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                No payment was taken and no workspace was charged. You can restart sign-up whenever your team is ready.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  Close
                </button>
                {onRetryOnboarding && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRetryOnboarding();
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                  >
                    Return to Sign-Up Wizard
                  </button>
                )}
              </div>
            </div>
          ) : loading ? (
            <div className="py-6 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Verifying Stripe payment &amp; provisioning your isolated database...
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Creating your company workspace, team accounts, and UK Estates starter pack. This takes just a few seconds.
              </p>
            </div>
          ) : error ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                {error}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-800 rounded-lg cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : handover ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Payment confirmed for <strong className="text-slate-900 dark:text-white">{handover.companyName}</strong>. Your isolated tenant workspace, {handover.usersCount}{' '}
                {handover.usersCount === 1 ? 'user seat' : 'user seats'} (
                <strong className="font-mono">{formatEstimatedMonthlyTotalGbp(handover.seatCount)}/mo</strong>
                ){handover.starterPackLoaded ? ', and 6 UK Finance Cost Codes' : ''} are live now.
              </p>

              {/* Credentials Handover Box */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Private Company Code</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-sm text-blue-800 dark:text-blue-300 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800">
                      {handover.companyCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 cursor-pointer"
                      title="Copy Company Code"
                    >
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-slate-500">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Primary Admin Handle</span>
                  </div>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {handover.adminUsername}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Users className="w-3.5 h-3.5 text-slate-500" />
                    <span>Active Paid Seats</span>
                  </div>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {handover.seatCount} {handover.seatCount === 1 ? 'seat' : 'seats'} · Active
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyStaffWelcome}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 rounded-lg transition cursor-pointer"
                >
                  {copiedStaffMsg ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Welcome Message Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Staff Welcome Message</span>
                    </>
                  )}
                </button>

                <button
                  id="onboarding-enter-workspace-btn"
                  type="button"
                  onClick={() =>
                    onEnterWorkspaceSignIn(handover.companyCode, handover.adminUsername)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition shadow-2xs cursor-pointer"
                >
                  <span>Sign In to My Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
