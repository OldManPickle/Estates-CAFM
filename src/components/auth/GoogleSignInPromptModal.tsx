import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Lock,
  Shield,
  AlertCircle,
  KeyRound,
  Sparkles,
  Building2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileCheck2,
  ShieldCheck,
} from 'lucide-react';
import {
  loginWithPin,
  createAccountWithPin,
  lookupCompanyByCode,
  fetchTeamMembersFromCloud,
} from '../../firebase';
import { CompanyCodeLookup, ManagedTeamMember } from '../../types';
import { DEFAULT_MANAGED_TEAM_MEMBERS, formatCompanyMemberRoleLabel } from '../../utils/userAuth';
import {
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_NAME,
  normalizeCompanyCode,
  getRememberedCompanyCode,
  setRememberedCompanyCode,
} from '../../utils/companyContext';
import {
  BRAND_ICON_SRC,
  BRAND_LOGO_FULL_SRC,
  BRAND_NAME,
  BRAND_TAGLINE,
} from '../../utils/branding';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';
import type { ResolvedWorkspaceBranding } from '../../utils/companyBranding';

interface GoogleSignInPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignInWithPin?: (
    selectedUser: string,
    pin: string,
    companyId: string,
    member?: ManagedTeamMember
  ) => Promise<void>;
  onCreatePin?: (
    selectedUser: string,
    pin: string,
    companyId: string,
    member?: ManagedTeamMember
  ) => Promise<void>;
  actionDescription?: string;
  isFullPage?: boolean;
  teamMembers?: ManagedTeamMember[];
  accessRevokedMessage?: string | null;
  prefillCompanyCode?: string | null;
  prefillUsername?: string | null;
  onEnterDemoMode?: () => void;
  onBackToOverview?: () => void;
  activeBranding?: ResolvedWorkspaceBranding;
  demoPreviewCounts?: {
    assets: number;
    totalAssets?: number;
    buildings?: number;
    statutoryAssets?: number;
    contractors: number;
    callouts: number;
  };
}

export const GoogleSignInPromptModal: React.FC<GoogleSignInPromptModalProps> = ({
  isOpen,
  onClose,
  onSignIn,
  onSignInWithPin,
  onCreatePin,
  actionDescription = 'make changes to the estates database',
  isFullPage = false,
  accessRevokedMessage,
  prefillCompanyCode,
  prefillUsername,
  onEnterDemoMode,
  onBackToOverview,
  activeBranding,
  demoPreviewCounts,
}) => {
  // Step 1: Company Code state
  const [step, setStep] = useState<'company' | 'user'>('company');
  const [companyCodeInput, setCompanyCodeInput] = useState<string>(() => getRememberedCompanyCode());
  const [rememberCode, setRememberCode] = useState<boolean>(() => Boolean(getRememberedCompanyCode()));
  const [isLookingUpCompany, setIsLookingUpCompany] = useState<boolean>(false);
  const [resolvedCompany, setResolvedCompany] = useState<CompanyCodeLookup | null>(null);
  const [companyMembers, setCompanyMembers] = useState<ManagedTeamMember[]>([]);
  const [hasAutoCheckedRemembered, setHasAutoCheckedRemembered] = useState<boolean>(false);

  // Step 2: User & PIN state
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [pin, setPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [isFirstTime, setIsFirstTime] = useState<boolean>(false);
  const [offerCreatePinFallback, setOfferCreatePinFallback] = useState<boolean>(false);
  const [isSubmittingPin, setIsSubmittingPin] = useState<boolean>(false);
  const [isSubmittingGoogle, setIsSubmittingGoogle] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const activeMembers = useMemo(
    () => companyMembers.filter((m) => m.status !== 'suspended'),
    [companyMembers]
  );

  const selectedMember = useMemo(
    () => activeMembers.find((m) => m.username === selectedUser),
    [activeMembers, selectedUser]
  );

  const resolveCompanyAndRoster = useCallback(
    async (rawCode: string, persistChoice: boolean, isAutoAttempt = false) => {
      const normalized = normalizeCompanyCode(rawCode);
      if (normalized.length < 2) {
        if (!isAutoAttempt) {
          setErrorMessage('Please enter your private Company Code to continue.');
        }
        return;
      }

      setIsLookingUpCompany(true);
      if (!isAutoAttempt) {
        setErrorMessage(null);
        setSuccessNotice(null);
      }

      try {
        let lookup = await lookupCompanyByCode(normalized);

        // Graceful fallback for primary default company before first Super Admin bootstrap
        if (!lookup && normalized === normalizeCompanyCode(DEFAULT_COMPANY_CODE)) {
          lookup = {
            code: DEFAULT_COMPANY_CODE,
            companyId: DEFAULT_COMPANY_ID,
            companyName: DEFAULT_COMPANY_NAME,
            status: 'active',
            updatedAt: new Date().toISOString(),
          };
        }

        if (!lookup) {
          if (!isAutoAttempt) {
            setErrorMessage(
              `No company workspace was found for code "${normalized}". Please double-check the code provided by your administrator.`
            );
          }
          setStep('company');
          return;
        }

        if (lookup.status === 'suspended') {
          setErrorMessage(
            `The "${lookup.companyName}" workspace is currently suspended. Please contact your platform administrator.`
          );
          setStep('company');
          return;
        }

        // Load only this company's active roster
        let members: ManagedTeamMember[] = [];
        try {
          members = await fetchTeamMembersFromCloud(lookup.companyId);
        } catch {
          members = [];
        }

        // Only the primary default company falls back to built-in default staff if not yet seeded
        if (members.length === 0 && lookup.companyId === DEFAULT_COMPANY_ID) {
          members = DEFAULT_MANAGED_TEAM_MEMBERS.map((m) => ({
            ...m,
            companyId: DEFAULT_COMPANY_ID,
            role: m.role || 'standard',
          }));
        }

        if (persistChoice) {
          setRememberedCompanyCode(normalized);
        } else {
          setRememberedCompanyCode('');
        }

        setResolvedCompany(lookup);
        setCompanyMembers(members);
        const firstActive = members.find((m) => m.status !== 'suspended');
        setSelectedUser((prev) => firstActive?.username || prev || '');
        setPin('');
        setConfirmPin('');
        setIsFirstTime(false);
        setStep('user');
      } catch (err: unknown) {
        if (!isAutoAttempt) {
          const msg =
            err instanceof Error ? err.message : 'Unable to verify company code right now. Please try again.';
          setErrorMessage(msg);
        }
      } finally {
        setIsLookingUpCompany(false);
      }
    },
    []
  );

  // Apply explicit prefill from post-onboarding welcome handover when provided
  useEffect(() => {
    if (!isOpen || !prefillCompanyCode) return;
    const normalized = normalizeCompanyCode(prefillCompanyCode);
    if (!normalized) return;
    setCompanyCodeInput(normalized);
    setRememberCode(true);
    if (prefillUsername) {
      setSelectedUser(prefillUsername.trim().toLowerCase());
    }
    setHasAutoCheckedRemembered(true);
    void resolveCompanyAndRoster(normalized, true, true);
  }, [isOpen, prefillCompanyCode, prefillUsername, resolveCompanyAndRoster]);

  // Auto-resolve remembered company code once when modal opens
  useEffect(() => {
    if (!isOpen || hasAutoCheckedRemembered || prefillCompanyCode) return;
    setHasAutoCheckedRemembered(true);
    const savedCode = getRememberedCompanyCode();
    if (savedCode) {
      setCompanyCodeInput(savedCode);
      setRememberCode(true);
      void resolveCompanyAndRoster(savedCode, true, true);
    }
  }, [isOpen, hasAutoCheckedRemembered, prefillCompanyCode, resolveCompanyAndRoster]);

  useEffect(() => {
    if (activeMembers.length === 0) {
      return;
    }
    if (!activeMembers.some((m) => m.username === selectedUser)) {
      setSelectedUser(activeMembers[0].username);
    }
  }, [activeMembers, selectedUser]);

  useEffect(() => {
    if (accessRevokedMessage) {
      setErrorMessage(accessRevokedMessage);
    }
  }, [accessRevokedMessage]);

  if (!isOpen) return null;

  const currentMemberName = selectedMember?.name || 'Team Member';

  const handleCompanySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await resolveCompanyAndRoster(companyCodeInput, rememberCode, false);
  };

  const handleSwitchCompany = () => {
    setStep('company');
    setResolvedCompany(null);
    setCompanyMembers([]);
    setSelectedUser('');
    setPin('');
    setConfirmPin('');
    setIsFirstTime(false);
    setErrorMessage(null);
    setSuccessNotice(null);
  };

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const numericOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPin(numericOnly);
    if (errorMessage) setErrorMessage(null);
  };

  const handleConfirmPinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const numericOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setConfirmPin(numericOnly);
    if (errorMessage) setErrorMessage(null);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!resolvedCompany) {
      setStep('company');
      setErrorMessage('Please enter your Company Code first.');
      return;
    }

    if (!selectedUser) {
      setErrorMessage('Please select your user profile from this company roster.');
      return;
    }

    if (pin.length !== 6) {
      setErrorMessage('Please enter a full 6-digit numeric PIN.');
      return;
    }

    if (isFirstTime) {
      if (confirmPin.length !== 6) {
        setErrorMessage('Please confirm your 6-digit numeric PIN.');
        return;
      }
      if (pin !== confirmPin) {
        setErrorMessage('PINs do not match. Please ensure both 6-digit entries are identical.');
        return;
      }
    }

    setIsSubmittingPin(true);
    setErrorMessage(null);
    setOfferCreatePinFallback(false);

    try {
      if (isFirstTime) {
        if (onCreatePin) {
          await onCreatePin(selectedUser, pin, resolvedCompany.companyId, selectedMember);
        } else {
          await createAccountWithPin(selectedUser, pin, resolvedCompany.companyId);
        }
      } else {
        if (onSignInWithPin) {
          await onSignInWithPin(selectedUser, pin, resolvedCompany.companyId, selectedMember);
        } else {
          await loginWithPin(selectedUser, pin, resolvedCompany.companyId);
        }
      }

      setPin('');
      setConfirmPin('');
      onClose();
    } catch (err: unknown) {
      const errorObj = err as { code?: string; message?: string };
      const code = errorObj?.code || '';
      const msg = errorObj?.message || '';

      if (code === 'auth/user-not-found' || msg.includes('user-not-found')) {
        setIsFirstTime(true);
        setConfirmPin('');
        setSuccessNotice(
          `No existing PIN found for ${currentMemberName}. Please confirm your new 6-digit PIN below.`
        );
      } else if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
        setIsFirstTime(false);
        setErrorMessage(
          `An account already exists for ${currentMemberName}. Please enter your existing 6-digit PIN to sign in.`
        );
      } else if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password')
      ) {
        setOfferCreatePinFallback(!isFirstTime);
        setErrorMessage(
          `Invalid PIN for ${currentMemberName}. Check your 6-digit PIN and try again, or set up a new PIN if this is your first time signing in.`
        );
      } else if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
        setErrorMessage(
          'Too many failed attempts. Login is temporarily locked for security. Please wait a few minutes before trying again.'
        );
      } else if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
        setErrorMessage(
          'Firebase Email/Password provider is not yet enabled in the Firebase Console. Please enable Email/Password under Authentication > Sign-in method.'
        );
      } else {
        setErrorMessage(msg || 'Authentication failed. Please verify your PIN and try again.');
      }
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    setIsSubmittingGoogle(true);
    setErrorMessage(null);
    try {
      await onSignIn();
      onClose();
    } catch (err: unknown) {
      console.error('Google Admin Sign-in error:', err);
      const errorObj = err as { message?: string };
      setErrorMessage(errorObj?.message || 'Google Admin sign-in failed. Please try again.');
    } finally {
      setIsSubmittingGoogle(false);
    }
  };

  const toggleAuthMode = () => {
    setIsFirstTime((prev) => !prev);
    setOfferCreatePinFallback(false);
    setErrorMessage(null);
    setSuccessNotice(null);
    setPin('');
    setConfirmPin('');
  };

  const showDemoShowcase = Boolean(isFullPage && onEnterDemoMode);

  const renderContainer = (content: React.ReactNode) => {
    if (!isFullPage) {
      return (
        <SlideOverDrawer
          id="signin-prompt-modal"
          isOpen={isOpen}
          onClose={onClose}
          size="lg"
          ariaLabel="Authentication and Access Control"
        >
          {content}
        </SlideOverDrawer>
      );
    }

    return (
      <div
        id="login-gate-screen"
        className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-10"
      >
        {onBackToOverview && (
          <div
            className={`w-full mb-4 flex items-center justify-between ${
              showDemoShowcase ? 'max-w-5xl' : 'max-w-lg'
            }`}
          >
            <button
              id="login-back-to-overview-btn"
              type="button"
              onClick={onBackToOverview}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Product Overview</span>
            </button>
          </div>
        )}
        <div
          className={
            showDemoShowcase
              ? 'w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'
              : 'w-full max-w-lg'
          }
        >
          {showDemoShowcase && onEnterDemoMode && (
            <section
              id="login-live-demo-showcase"
              aria-label="Interactive Live Demo Showcase"
              className="lg:col-span-6 bg-slate-900 dark:bg-slate-900 text-white rounded-2xl border border-slate-800 shadow-xl p-6 sm:p-8 flex flex-col justify-between gap-6"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="inline-flex items-center bg-white rounded-xl px-3.5 py-2 border border-slate-700/80 shadow-xs">
                    <img
                      src={BRAND_LOGO_FULL_SRC}
                      alt={`${BRAND_NAME} — ${BRAND_TAGLINE}`}
                      className="h-12 sm:h-14 w-auto object-contain"
                    />
                  </div>
                  <div className="text-xs font-medium text-sky-400">
                    Interactive Live Demo · No Sign-Up Required
                  </div>
                </div>

                <div className="space-y-3">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
                    Explore a Live Estate Register Using JAM College
                  </h1>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Test how Estates CAFM unifies every JAM College asset across{' '}
                    {demoPreviewCounts?.buildings ?? 2} campus buildings—complete with SFG20 statutory maintenance, BSRIA risk analytics, approved specialist contractors, and reactive breakdown callouts—without creating an account.
                  </p>
                </div>

                {/* Quantitative Showcase Scope */}
                <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-800">
                  <div>
                    <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                      {(demoPreviewCounts?.assets ?? 28).toLocaleString()}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Estate Assets
                    </div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                      {(demoPreviewCounts?.contractors ?? 12).toLocaleString()}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Contractors
                    </div>
                  </div>
                  <div>
                    <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                      {(demoPreviewCounts?.callouts ?? 80).toLocaleString()}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Callout Logs
                    </div>
                  </div>
                </div>

                {/* Mechanism-to-Outcome Capabilities */}
                <div className="space-y-3 text-xs text-slate-300">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white font-semibold">SFG20 &amp; BSRIA Risk Intelligence:</strong> Inspect statutory compliance health, risk matrices, and the 52-week PPM planner.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Eye className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white font-semibold">QR Asset Passports &amp; Callouts:</strong> Open live equipment records, contractor SLAs, and active breakdown defects.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FileCheck2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white font-semibold">Instant Live Reports:</strong> Download real JAM College PDF compliance audits and Excel workbooks across the entire register.
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  id="launch-live-demo-btn"
                  type="button"
                  onClick={onEnterDemoMode}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors shadow-sm cursor-pointer active:scale-[0.99]"
                >
                  <span>Launch Interactive Live Demo</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <p className="text-[11px] text-slate-400 text-center">
                  Full interactive sandbox · Uses all live JAM College estate data · 8-step guided product tour
                </p>
              </div>
            </section>
          )}

          <div
            className={`bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full overflow-hidden animate-scaleUp text-slate-900 dark:text-slate-100 flex flex-col ${
              showDemoShowcase ? 'lg:col-span-6' : ''
            }`}
          >
            {content}
          </div>
        </div>
      </div>
    );
  };

  return renderContainer(
    <>
        {/* Header */}
        <header
          className="bg-slate-900 dark:bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-800 shrink-0"
          style={
            resolvedCompany?.brandingPrimaryColor
              ? { backgroundColor: resolvedCompany.brandingPrimaryColor }
              : activeBranding?.applyToPortals && activeBranding.isCustomised
              ? { backgroundColor: activeBranding.primaryColor }
              : undefined
          }
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                resolvedCompany?.brandingLogoUrl ||
                (activeBranding?.applyToPortals && activeBranding.hasCustomLogo
                  ? activeBranding.logoSrc
                  : BRAND_ICON_SRC)
              }
              alt={
                resolvedCompany?.brandingDisplayName ||
                resolvedCompany?.name ||
                (activeBranding?.applyToPortals && activeBranding.isCustomised
                  ? activeBranding.displayName
                  : BRAND_NAME)
              }
              className="w-9 h-9 rounded-lg object-contain p-1 border border-slate-700 bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-white/80 font-semibold truncate">
                {(
                  resolvedCompany?.brandingDisplayName ||
                  resolvedCompany?.name ||
                  (activeBranding?.applyToPortals && activeBranding.isCustomised
                    ? activeBranding.displayName
                    : BRAND_NAME)
                ).toUpperCase()}{' '}
                · {BRAND_TAGLINE.toUpperCase()}
              </div>
              <h2 className="text-base font-bold tracking-tight text-white leading-snug truncate">
                {isFullPage ? 'Company & User Sign-In' : 'Authentication & Access Control'}
              </h2>
            </div>
          </div>
          {!isFullPage && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
              aria-label="Close"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </header>

        {/* Step Indicator */}
        <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                step === 'company'
                  ? 'bg-blue-700 text-white'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              {step === 'user' ? <CheckCircle2 className="w-3.5 h-3.5" /> : '1'}
            </span>
            <span
              className={
                step === 'company'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-emerald-700 dark:text-emerald-400'
              }
            >
              Company Code
            </span>
          </div>
          <div className="h-px flex-1 mx-3 bg-slate-200 dark:bg-slate-800" />
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold ${
                step === 'user'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              2
            </span>
            <span
              className={
                step === 'user'
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-400 dark:text-slate-500'
              }
            >
              User &amp; 6-Digit PIN
            </span>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Context Notice */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2">
            <Lock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>
              {step === 'company'
                ? 'Each company workspace is strictly isolated. Enter your private Company Code first to load your team roster.'
                : isFullPage
                ? 'Select your user account within your company workspace and enter your 6-digit PIN.'
                : `Sign in with your company user profile and 6-digit PIN to ${actionDescription}.`}
            </span>
          </div>

          {/* Success Notice */}
          {successNotice && !errorMessage && (
            <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl text-blue-900 dark:text-blue-200 text-xs flex items-start gap-2.5 animate-fadeIn">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{successNotice}</div>
            </div>
          )}

          {/* Error Message Area */}
          {errorMessage && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl text-rose-900 dark:text-rose-200 text-xs flex items-start gap-2.5 animate-fadeIn">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <div className="font-medium leading-relaxed">{errorMessage}</div>
                {offerCreatePinFallback && !isFirstTime && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsFirstTime(true);
                      setOfferCreatePinFallback(false);
                      setErrorMessage(null);
                      setConfirmPin('');
                      setSuccessNotice(
                        `Create a new 6-digit PIN for ${currentMemberName} below to activate your account.`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-rose-900/50 border border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900 text-[11px] font-semibold transition cursor-pointer"
                  >
                    <span>First time signing in? Create a new PIN</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 1: Private Company Code Entry */}
          {step === 'company' ? (
            <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-blue-700 text-white flex items-center justify-center">
                    <Building2 className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Step 1: Enter Company Code
                  </h3>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  Private Access
                </span>
              </div>

              <form onSubmit={handleCompanySubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="company-code-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Company Code
                  </label>
                  <input
                    id="company-code-input"
                    type="text"
                    autoFocus
                    autoComplete="organization"
                    maxLength={32}
                    value={companyCodeInput}
                    onChange={(e) => {
                      setCompanyCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="e.g., ESTATES-HQ"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold tracking-wider uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:normal-case focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    Provided by your Company Admin or Platform Super Admin. Company names are never listed publicly.
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberCode}
                    onChange={(e) => setRememberCode(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Remember my Company Code on this browser</span>
                </label>

                <button
                  id="verify-company-code-btn"
                  type="submit"
                  disabled={isLookingUpCompany || companyCodeInput.trim().length < 2}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                    companyCodeInput.trim().length >= 2 && !isLookingUpCompany
                      ? 'bg-blue-700 hover:bg-blue-800 text-white active:scale-[0.99]'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isLookingUpCompany ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Verifying Company Workspace...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to User Sign-In</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            /* STEP 2: Verified Company + User Selection & 6-Digit PIN */
            <div className="p-5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 space-y-4">
              {/* Verified Company Banner */}
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-slate-700">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {resolvedCompany?.companyName}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      Code: {resolvedCompany?.code}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchCompany}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800 border border-blue-200 dark:border-slate-700 rounded-md transition cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Switch</span>
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center">
                    <KeyRound className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isFirstTime ? 'Create New Security PIN' : 'Step 2: User PIN Sign-In'}
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                    isFirstTime
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                      : selectedMember?.role === 'company_admin'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                      : selectedMember?.role === 'manager'
                      ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800'
                      : selectedMember?.role === 'engineer'
                      ? 'bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-800'
                      : 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                  }`}
                >
                  {isFirstTime
                    ? 'First-Time Setup'
                    : formatCompanyMemberRoleLabel(selectedMember?.role || 'standard')}
                </span>
              </div>

              <form onSubmit={handlePinSubmit} className="space-y-3.5">
                {/* User Dropdown (when roster available) OR Private Sign-In Handle Input */}
                {activeMembers.length > 0 ? (
                  <div>
                    <label
                      htmlFor="pin-user-select"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Select User in {resolvedCompany?.companyName}
                    </label>
                    <select
                      id="pin-user-select"
                      value={selectedUser}
                      onChange={(e) => {
                        setSelectedUser(e.target.value);
                        setPin('');
                        setConfirmPin('');
                        if (errorMessage) setErrorMessage(null);
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                    >
                      {activeMembers.map((member) => (
                        <option key={member.username} value={member.username}>
                          {member.name} ({formatCompanyMemberRoleLabel(member.role)})
                          {member.jobTitle ? ` — ${member.jobTitle}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="pin-user-manual-input"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Your Sign-In Handle in {resolvedCompany?.companyName}
                    </label>
                    <input
                      id="pin-user-manual-input"
                      type="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      value={selectedUser}
                      onChange={(e) => {
                        setSelectedUser(e.target.value.toLowerCase().replace(/[^a-z0-9._-]+/g, ''));
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="e.g. sarah.jones"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                      required
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Enter the handle created during onboarding (e.g. <span className="font-mono">firstname.lastname</span>). Staff directories remain private until you sign in.
                    </p>
                  </div>
                )}

                  {/* First-Time Setup vs Sign-In Field(s) */}
                  {isFirstTime ? (
                    <>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="create-pin-input"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Create 6-Digit PIN
                          </label>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {pin.length}/6 digits
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            id="create-pin-input"
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            pattern="[0-9]*"
                            autoComplete="new-password"
                            value={pin}
                            onChange={handlePinChange}
                            placeholder="Choose a 6-digit numeric PIN"
                            className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                          />
                          <div className="absolute right-3 top-2.5 flex items-center gap-1">
                            {[0, 1, 2, 3, 4, 5].map((index) => (
                              <span
                                key={index}
                                className={`w-1.5 h-1.5 rounded-full transition-all ${
                                  index < pin.length
                                    ? 'bg-amber-500 scale-125'
                                    : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label
                            htmlFor="confirm-pin-input"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Confirm 6-Digit PIN
                          </label>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {confirmPin.length}/6 digits
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            id="confirm-pin-input"
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            pattern="[0-9]*"
                            autoComplete="new-password"
                            value={confirmPin}
                            onChange={handleConfirmPinChange}
                            placeholder="Re-enter your 6-digit PIN"
                            className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                          />
                          <div className="absolute right-3 top-2.5 flex items-center gap-1">
                            {[0, 1, 2, 3, 4, 5].map((index) => (
                              <span
                                key={index}
                                className={`w-1.5 h-1.5 rounded-full transition-all ${
                                  index < confirmPin.length
                                    ? 'bg-amber-500 scale-125'
                                    : 'bg-slate-300 dark:bg-slate-600'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="pin-password-input"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          6-Digit Security PIN
                        </label>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {pin.length}/6 digits
                        </span>
                      </div>
                      <div className="relative">
                        <input
                          id="pin-password-input"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          pattern="[0-9]*"
                          autoComplete="current-password"
                          value={pin}
                          onChange={handlePinChange}
                          placeholder="Enter 6-digit numeric PIN"
                          className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:text-slate-400 placeholder:tracking-normal placeholder:font-sans focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                        />
                        <div className="absolute right-3 top-2.5 flex items-center gap-1">
                          {[0, 1, 2, 3, 4, 5].map((index) => (
                            <span
                              key={index}
                              className={`w-1.5 h-1.5 rounded-full transition-all ${
                                index < pin.length
                                  ? 'bg-blue-600 scale-125'
                                  : 'bg-slate-300 dark:bg-slate-600'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={
                      !selectedUser ||
                      (isFirstTime
                        ? pin.length !== 6 || confirmPin.length !== 6 || isSubmittingPin
                        : pin.length !== 6 || isSubmittingPin)
                    }
                    className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                      selectedUser &&
                      (isFirstTime ? pin.length === 6 && confirmPin.length === 6 : pin.length === 6) &&
                      !isSubmittingPin
                        ? isFirstTime
                          ? 'bg-amber-600 hover:bg-amber-700 text-white active:scale-[0.99]'
                          : 'bg-blue-600 hover:bg-blue-700 text-white active:scale-[0.99]'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {isSubmittingPin ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        <span>
                          {isFirstTime ? 'Creating PIN & Setting Up...' : 'Authenticating PIN...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>{isFirstTime ? 'Create PIN & Sign In' : 'Sign In with PIN'}</span>
                      </>
                    )}
                  </button>

                  {/* Mode Toggle Link */}
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={toggleAuthMode}
                      className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300 underline cursor-pointer"
                    >
                      {isFirstTime
                        ? 'Already have an existing PIN? Click here to sign in'
                        : 'First time signing in? Click here to create a new PIN'}
                    </button>
                  </div>
                </form>
            </div>
          )}

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
            <span className="bg-white dark:bg-slate-900 px-3 text-[10px] font-bold tracking-wider text-slate-400 uppercase shrink-0">
              OR PLATFORM ADMIN ACCESS
            </span>
            <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
          </div>

          {/* SECTION 2: Google Super Admin Sign-In */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Platform Administrator Sign-In
                </span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                Super Admin
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sign in with your authorized Google account to create companies, manage company codes, and switch across workspaces.
            </p>

            <button
              type="button"
              onClick={handleGoogleSignInClick}
              disabled={isSubmittingGoogle}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 rounded-xl text-xs font-bold tracking-wide transition shadow-xs cursor-pointer active:scale-[0.99]"
            >
              {isSubmittingGoogle ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white dark:border-slate-900/30 dark:border-t-slate-900 rounded-full animate-spin" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Sign In with Google (Super Admin)</span>
                </>
              )}
            </button>
          </div>

          {/* Footer Action */}
          {isFullPage ? (
            <div className="pt-1 text-center text-[11px] font-medium text-slate-500">
              Protected Multi-Tenant Portal &bull; Authorized Personnel Only
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
    </>
  );
};
