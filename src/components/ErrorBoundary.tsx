import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../utils/branding';
import { isDynamicImportError } from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

interface ParsedFirestoreError {
  error?: string;
  operationType?: string;
  path?: string | null;
}

function parseFirestoreError(message: string): ParsedFirestoreError | null {
  try {
    const parsed = JSON.parse(message);
    if (parsed && typeof parsed === 'object' && ('operationType' in parsed || 'error' in parsed)) {
      return parsed as ParsedFirestoreError;
    }
  } catch {
    // Standard non-JSON runtime error
  }
  return null;
}

const STALE_REACT_RELOAD_KEY = 'estates_cafm_stale_react_reload_ts_v1';

function isStaleReactBundleError(error: Error | null): boolean {
  if (!error) return false;
  const combined = `${error.message || ''} ${error.stack || ''}`.toLowerCase();
  return (
    combined.includes("reading 'usestate'") ||
    combined.includes("reading 'useeffect'") ||
    combined.includes("reading 'usecontext'") ||
    combined.includes("reading 'usememo'") ||
    combined.includes("reading 'useref'") ||
    combined.includes('invalid hook call')
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };
  declare public props: Readonly<ErrorBoundaryProps>;
  declare public setState: (
    state:
      | ErrorBoundaryState
      | Partial<ErrorBoundaryState>
      | ((prevState: Readonly<ErrorBoundaryState>, props: Readonly<ErrorBoundaryProps>) => ErrorBoundaryState | Partial<ErrorBoundaryState> | null)
      | null,
    callback?: () => void
  ) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (isStaleReactBundleError(error) || isDynamicImportError(error)) {
      try {
        const lastReload = Number(sessionStorage.getItem(STALE_REACT_RELOAD_KEY) || '0');
        if (!Number.isFinite(lastReload) || Date.now() - lastReload > 15000) {
          sessionStorage.setItem(STALE_REACT_RELOAD_KEY, String(Date.now()));
          window.location.reload();
          return;
        }
      } catch {
        // Fallback to recovery screen if sessionStorage is unavailable
      }
    }
    console.error('[Estates CAFM] Unhandled application error:', error, errorInfo);
  }

  handleReset = () => {
    if (isDynamicImportError(this.state.error) || isStaleReactBundleError(this.state.error)) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const rawMessage = this.state.error?.message || 'An unexpected interface error occurred.';
    const firestoreInfo = parseFirestoreError(rawMessage);
    const isPermissionError =
      firestoreInfo?.error?.toLowerCase().includes('permission') ||
      rawMessage.toLowerCase().includes('missing or insufficient permissions');
    const isQuotaError =
      firestoreInfo?.error?.toLowerCase().includes('quota') ||
      rawMessage.toLowerCase().includes('resource-exhausted');
    const isChunkError =
      isDynamicImportError(this.state.error) || isStaleReactBundleError(this.state.error);

    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-lg p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className={`p-2.5 rounded-xl shrink-0 border ${
              isPermissionError || isQuotaError || isChunkError
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
            }`}>
              {isPermissionError ? (
                <ShieldAlert className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <img
                  src={BRAND_ICON_SRC}
                  alt={BRAND_NAME}
                  className="w-4 h-4 rounded-xs object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
                />
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {BRAND_NAME} Recovery
                </p>
              </div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {isQuotaError
                  ? 'Cloud Daily Quota Reached'
                  : isPermissionError
                  ? 'Cloud Access Restricted'
                  : isChunkError
                  ? 'Workspace Update Ready'
                  : 'Something went wrong'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                {isQuotaError
                  ? 'The daily cloud database allowance has been reached. Your local data remains safe and you can continue working once you reload.'
                  : isPermissionError
                  ? 'Your current session does not have permission for this cloud action. Try returning to the workspace or signing in again.'
                  : isChunkError
                  ? 'A module could not be loaded because the app was updated or reconnected. Reload to load the latest version safely—your saved data is intact.'
                  : 'The workspace encountered an unexpected error. Your locally saved register data is intact.'}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs font-mono text-slate-600 dark:text-slate-400 break-words">
            {firestoreInfo ? (
              <div className="space-y-1">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">Details:</span>{' '}
                  {firestoreInfo.error || 'Database operation interrupted'}
                </div>
                {firestoreInfo.operationType && (
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Operation:</span>{' '}
                    {firestoreInfo.operationType}
                    {firestoreInfo.path ? ` (${firestoreInfo.path})` : ''}
                  </div>
                )}
              </div>
            ) : (
              rawMessage
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Estates CAFM</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
