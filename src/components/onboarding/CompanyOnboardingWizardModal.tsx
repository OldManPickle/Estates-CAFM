import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Building2,
  Users,
  Layers,
  CreditCard,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  Loader2,
  Copy,
  Check,
  Mail,
  Palette,
  Sparkles,
} from 'lucide-react';
import type { CompanyBrandingConfig, CompanyMemberRole } from '../../types';
import {
  DEFAULT_STRIPE_PRICE_LABEL,
  formatEstimatedMonthlyTotalGbp,
} from '../../utils/stripePaymentLinks';
import {
  UK_ESTATE_SECTORS,
  buildBursarPaymentShareText,
  formatOnboardingUsername,
  normalizeOnboardingCode,
  parseBuildingsList,
  suggestCodeFromCompanyName,
  validateStep1Company,
  validateStep2Users,
  type OnboardingDraftUser,
} from '../../utils/companyOnboarding';
import {
  checkCompanyCodeAvailabilityApi,
  startSelfServeCompanySignupApi,
  type StartSelfServeSignupResult,
} from '../../services/companyOnboardingService';
import {
  createDefaultCompanyBranding,
  sanitizeCompanyBrandingInput,
} from '../../utils/companyBranding';
import { BRAND_ICON_SRC } from '../../utils/branding';
import { CompanyBrandingCustomizer } from '../shared/CompanyBrandingCustomizer';
import { SlideOverDrawer } from '../shared/SlideOverDrawer';

interface CompanyOnboardingWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInquiryFallback?: () => void;
}

const STEPS = [
  { id: 1, label: 'Company', icon: Building2 },
  { id: 2, label: 'Logo & Branding', icon: Palette },
  { id: 3, label: 'Team & Seats', icon: Users },
  { id: 4, label: 'Estate Setup', icon: Layers },
  { id: 5, label: 'Review & Pay', icon: CreditCard },
] as const;

function createInitialAdminUser(): OnboardingDraftUser {
  return {
    id: 'user-admin-1',
    name: '',
    username: '',
    hasEditedUsername: false,
    role: 'company_admin',
    jobTitle: 'Estates Manager',
    initialPin: '',
  };
}

export const CompanyOnboardingWizardModal: React.FC<CompanyOnboardingWizardModalProps> = ({
  isOpen,
  onClose,
  onOpenInquiryFallback,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Company & Billing
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [hasEditedCode, setHasEditedCode] = useState(false);
  const [sector, setSector] = useState<string>(UK_ESTATE_SECTORS[0]);
  const [billingEmail, setBillingEmail] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [poPrefix, setPoPrefix] = useState('');
  const [codeCheckState, setCodeCheckState] = useState<
    | { status: 'idle' }
    | { status: 'checking' }
    | { status: 'available'; code: string }
    | { status: 'taken'; code: string; suggestion?: string; reason?: string }
  >({ status: 'idle' });

  // Step 2: Logo & Brand Customisation
  const [branding, setBranding] = useState<CompanyBrandingConfig>(() =>
    createDefaultCompanyBranding('')
  );

  // Step 3: Team Roster
  const [users, setUsers] = useState<OnboardingDraftUser[]>([createInitialAdminUser()]);

  // Step 4: Estate Setup
  const [buildingsText, setBuildingsText] = useState('');
  const [includeStarterPack, setIncludeStarterPack] = useState(true);

  // Step 5: Review & Payment
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bursarCheckout, setBursarCheckout] = useState<StartSelfServeSignupResult | null>(null);
  const [copiedBursarLink, setCopiedBursarLink] = useState(false);

  useEffect(() => {
    if (!hasEditedCode) {
      setCompanyCode(suggestCodeFromCompanyName(companyName));
      setCodeCheckState({ status: 'idle' });
    }
  }, [companyName, hasEditedCode]);

  const parsedBuildings = useMemo(() => parseBuildingsList(buildingsText), [buildingsText]);
  const monthlyTotalGbp = useMemo(
    () => formatEstimatedMonthlyTotalGbp(Math.max(1, users.length)),
    [users.length]
  );

  const bursarShare = useMemo(() => {
    if (!bursarCheckout) return null;
    return buildBursarPaymentShareText({
      companyName: bursarCheckout.companyName,
      companyCode: bursarCheckout.companyCode,
      userCount: bursarCheckout.userCount,
      checkoutUrl: bursarCheckout.checkoutUrl,
    });
  }, [bursarCheckout]);

  if (!isOpen) return null;

  const verifyCodeAvailability = async (rawCode: string): Promise<boolean> => {
    const normalized = normalizeOnboardingCode(rawCode);
    if (normalized.length < 3) {
      setCodeCheckState({
        status: 'taken',
        code: normalized,
        reason: 'Code must be at least 3 characters (letters, numbers, or hyphens).',
      });
      return false;
    }
    setCodeCheckState({ status: 'checking' });
    try {
      const res = await checkCompanyCodeAvailabilityApi(normalized);
      if (res.available) {
        setCompanyCode(res.normalizedCode);
        setCodeCheckState({ status: 'available', code: res.normalizedCode });
        return true;
      }
      setCodeCheckState({
        status: 'taken',
        code: res.normalizedCode,
        suggestion: res.suggestion,
        reason: res.reason || 'That Company Code is already taken.',
      });
      return false;
    } catch {
      // Allow proceeding if availability check hits transient network issue (server re-checks on submit)
      setCodeCheckState({ status: 'idle' });
      return true;
    }
  };

  const handleNextStep = async () => {
    setErrorMsg(null);
    if (step === 1) {
      const err = validateStep1Company({ companyName, companyCode, billingEmail });
      if (err) {
        setErrorMsg(err);
        return;
      }
      const isAvailable = await verifyCodeAvailability(companyCode);
      if (!isAvailable) {
        setErrorMsg('Please choose an available Company Code to continue.');
        return;
      }
      setBranding((prev) => ({
        ...prev,
        displayName: prev.displayName || companyName.trim(),
        poPrefix: prev.poPrefix || poPrefix.trim().toUpperCase(),
      }));
      setStep(2);
      return;
    }
    if (step === 2) {
      if (branding.poPrefix && !poPrefix.trim()) {
        setPoPrefix(branding.poPrefix);
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      const err = validateStep2Users(users);
      if (err) {
        setErrorMsg(err);
        return;
      }
      setStep(4);
      return;
    }
    if (step === 4) {
      setStep(5);
    }
  };

  const handleAddUserRow = () => {
    if (users.length >= 100) return;
    setUsers((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}-${prev.length + 1}`,
        name: '',
        username: '',
        hasEditedUsername: false,
        role: 'engineer',
        jobTitle: '',
        initialPin: '',
      },
    ]);
  };

  const handleUpdateUser = (
    id: string,
    patch: Partial<OnboardingDraftUser>
  ) => {
    setUsers((prev) =>
      prev.map((u, idx) => {
        if (u.id !== id) return u;
        const next: OnboardingDraftUser = { ...u, ...patch };
        if (patch.name !== undefined && !next.hasEditedUsername) {
          next.username = formatOnboardingUsername(patch.name);
        }
        if (idx === 0) {
          next.role = 'company_admin';
        }
        return next;
      })
    );
  };

  const handleRemoveUser = (id: string) => {
    setUsers((prev) => prev.filter((u, idx) => idx === 0 || u.id !== id));
  };

  const handleSubmitOnboarding = async (mode: 'redirect' | 'share_with_finance') => {
    setErrorMsg(null);
    const err1 = validateStep1Company({ companyName, companyCode, billingEmail });
    if (err1) {
      setStep(1);
      setErrorMsg(err1);
      return;
    }
    const err2 = validateStep2Users(users);
    if (err2) {
      setStep(3);
      setErrorMsg(err2);
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('Please confirm the Terms of Service & UK GDPR checkbox before proceeding.');
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanBranding = sanitizeCompanyBrandingInput(branding, companyName.trim());
      const res = await startSelfServeCompanySignupApi({
        companyName: companyName.trim(),
        companyCode: normalizeOnboardingCode(companyCode),
        sector,
        billingEmail: billingEmail.trim().toLowerCase(),
        vatNumber: vatNumber.trim() || undefined,
        poPrefix: (cleanBranding.poPrefix || poPrefix).trim() || undefined,
        branding: cleanBranding,
        buildings: parsedBuildings,
        includeStarterPack,
        users,
        acceptedTerms: true,
      });

      if (mode === 'redirect') {
        window.location.href = res.checkoutUrl;
        return;
      }

      setBursarCheckout(res);
      setIsSubmitting(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to create your Stripe checkout session. Please try again.'
      );
      setIsSubmitting(false);
    }
  };

  const handleCopyBursarLink = async () => {
    if (!bursarCheckout) return;
    try {
      await navigator.clipboard.writeText(bursarCheckout.checkoutUrl);
      setCopiedBursarLink(true);
      window.setTimeout(() => setCopiedBursarLink(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <SlideOverDrawer
      id="company-onboarding-wizard-modal"
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      closeOnBackdropClick={!isSubmitting}
      closeOnEscape={!isSubmitting}
      size="3xl"
      ariaLabelledBy="onboarding-wizard-title"
    >
        {/* Header */}
        <header className="px-5 py-4 bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-300 shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-mono text-blue-300 font-semibold">
                <span>SELF-SERVE WORKSPACE SIGN-UP</span>
                <span aria-hidden="true">·</span>
                <span>{DEFAULT_STRIPE_PRICE_LABEL}</span>
              </div>
              <h2
                id="onboarding-wizard-title"
                className="text-base font-bold text-white tracking-tight truncate"
              >
                Launch Your Private Estates CAFM Workspace
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer disabled:opacity-50"
            aria-label="Close sign-up wizard"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Step Indicator */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.id;
              const isDone = step > s.id;
              return (
                <button
                  key={s.id}
                  id={`onboarding-step-pill-${s.id}`}
                  type="button"
                  disabled={isSubmitting || s.id > step}
                  onClick={() => {
                    if (s.id < step) {
                      setErrorMsg(null);
                      setStep(s.id as 1 | 2 | 3 | 4 | 5);
                    }
                  }}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-left transition ${
                    isCurrent
                      ? 'bg-white dark:bg-slate-900 border-blue-500 text-blue-800 dark:text-blue-300 shadow-2xs'
                      : isDone
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 cursor-pointer'
                        : 'bg-transparent border-slate-200/70 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-default'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-[11px] font-bold ${
                      isCurrent
                        ? 'bg-blue-700 text-white'
                        : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isDone ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0 hidden sm:block">
                    <div className="text-[10px] font-mono uppercase opacity-70">Step {s.id}</div>
                    <div className="text-xs font-semibold truncate">{s.label}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {errorMsg && (
            <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-900 dark:text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: Company & Billing */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="onboard-company-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Company / Estate Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="onboard-company-name"
                    type="text"
                    maxLength={128}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. St Mary's College Estates"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboard-company-code"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Private Company Sign-In Code <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="onboard-company-code"
                      type="text"
                      maxLength={32}
                      value={companyCode}
                      onChange={(e) => {
                        setHasEditedCode(true);
                        setCompanyCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                        setCodeCheckState({ status: 'idle' });
                      }}
                      onBlur={() => {
                        if (companyCode.trim().length >= 3) {
                          void verifyCodeAvailability(companyCode);
                        }
                      }}
                      placeholder="e.g. ST-MARYS"
                      className="flex-1 px-3 py-2 text-sm font-mono uppercase tracking-wider bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                    />
                  </div>
                  {codeCheckState.status === 'checking' && (
                    <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Checking code availability...
                    </p>
                  )}
                  {codeCheckState.status === 'available' && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {codeCheckState.code} is available!
                    </p>
                  )}
                  {codeCheckState.status === 'taken' && (
                    <div className="text-[11px] text-rose-700 dark:text-rose-400 mt-1 flex flex-wrap items-center gap-1.5">
                      <span>{codeCheckState.reason}</span>
                      {codeCheckState.suggestion && (
                        <button
                          type="button"
                          onClick={() => {
                            setHasEditedCode(true);
                            setCompanyCode(codeCheckState.suggestion!);
                            void verifyCodeAvailability(codeCheckState.suggestion!);
                          }}
                          className="underline font-mono font-bold text-blue-700 dark:text-blue-400 cursor-pointer"
                        >
                          Use {codeCheckState.suggestion}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="onboard-sector"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Estate / Sector Type
                  </label>
                  <select
                    id="onboard-sector"
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  >
                    {UK_ESTATE_SECTORS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="onboard-billing-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Primary Admin &amp; Billing Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="onboard-billing-email"
                    type="email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    placeholder="estates.director@organisation.co.uk"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Stripe VAT invoices, payment receipts, and billing notifications will be sent here.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="onboard-vat-number"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    UK VAT Number <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboard-vat-number"
                    type="text"
                    maxLength={32}
                    value={vatNumber}
                    onChange={(e) => setVatNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. GB123456789"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboard-po-prefix"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    Preferred PO Prefix <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboard-po-prefix"
                    type="text"
                    maxLength={16}
                    value={poPrefix}
                    onChange={(e) =>
                      setPoPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                    }
                    placeholder="e.g. SMC-PO"
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Company Logo & Brand Customisation */}
          {step === 2 && (
            <div id="onboarding-step-branding" className="space-y-4">
              <CompanyBrandingCustomizer
                compact
                value={branding}
                companyName={companyName}
                companyCode={normalizeOnboardingCode(companyCode) || 'ESTATES-HQ'}
                onChange={setBranding}
              />
            </div>
          )}

          {/* STEP 3: Team Roster & Live Per-Seat Price */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Branded Workspace Inheritance Pill */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                    <img
                      src={(branding.logoUrl || '').trim() || BRAND_ICON_SRC}
                      alt=""
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111827] dark:text-white truncate">
                      Branded Staff Invites Active — {branding.displayName || companyName || 'Your Organisation'}
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-slate-400">
                      Every team member added below automatically inherits your logo &amp; brand colour on their Sign-In card.
                    </div>
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold text-white shrink-0"
                  style={{ backgroundColor: branding.primaryColor || '#111827' }}
                >
                  {branding.primaryColor || '#111827'}
                </span>
              </div>

              {/* Live Monthly Total Banner */}
              <div className="p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-blue-950 dark:text-blue-200">
                    Live Per-User Subscription Total
                  </div>
                  <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80">
                    Add your team below — Stripe Checkout locks to this exact user count and pro-rates automatically whenever staff join or leave.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-extrabold text-blue-900 dark:text-blue-200 font-mono tabular-nums">
                    {monthlyTotalGbp} <span className="text-xs font-semibold">/ month</span>
                  </div>
                  <div className="text-[11px] font-mono text-blue-700 dark:text-blue-300 tabular-nums">
                    {users.length} {users.length === 1 ? 'user' : 'users'} × £166/mo
                  </div>
                </div>
              </div>

              {/* User Rows */}
              <div className="space-y-3">
                {users.map((u, idx) => {
                  const isPrimaryAdmin = idx === 0;
                  return (
                    <div
                      key={u.id}
                      className={`p-3.5 rounded-xl border space-y-3 ${
                        isPrimaryAdmin
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/70'
                          : 'bg-slate-50/70 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                              isPrimaryAdmin
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {isPrimaryAdmin ? 'User #1 · Primary Admin' : `User #${idx + 1}`}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">£166 / mo</span>
                        </div>
                        {!isPrimaryAdmin && (
                          <button
                            type="button"
                            onClick={() => handleRemoveUser(u.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Full Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={u.name}
                            onChange={(e) => handleUpdateUser(u.id, { name: e.target.value })}
                            placeholder={isPrimaryAdmin ? 'e.g. Sarah Jones' : 'e.g. David Patel'}
                            className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Sign-In Handle <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={u.username}
                            onChange={(e) =>
                              handleUpdateUser(u.id, {
                                username: e.target.value
                                  .toLowerCase()
                                  .replace(/[^a-z0-9._-]+/g, ''),
                                hasEditedUsername: true,
                              })
                            }
                            placeholder="sarah.jones"
                            className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Role
                          </label>
                          <select
                            value={u.role}
                            disabled={isPrimaryAdmin}
                            onChange={(e) =>
                              handleUpdateUser(u.id, {
                                role: e.target.value as CompanyMemberRole,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 disabled:opacity-75"
                          >
                            <option value="company_admin">Admin</option>
                            <option value="manager">Manager</option>
                            <option value="engineer">Engineer</option>
                            <option value="standard">Standard User</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1">
                            <KeyRound className="w-3 h-3 text-slate-400" />
                            <span>
                              6-Digit PIN{' '}
                              {isPrimaryAdmin ? (
                                <span className="text-rose-500">*</span>
                              ) : (
                                <span className="font-normal text-slate-400">(Opt)</span>
                              )}
                            </span>
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            maxLength={6}
                            autoComplete="new-password"
                            value={u.initialPin}
                            onChange={(e) =>
                              handleUpdateUser(u.id, {
                                initialPin: e.target.value.replace(/\D/g, '').slice(0, 6),
                              })
                            }
                            placeholder={isPrimaryAdmin ? '6 digits (required)' : 'Optional 6 digits'}
                            className="w-full px-2.5 py-1.5 text-xs font-mono tracking-widest bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                id="onboarding-add-user-btn"
                type="button"
                onClick={handleAddUserRow}
                className="w-full py-2.5 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Team Member (+£166 / month)</span>
              </button>
            </div>
          )}

          {/* STEP 4: Optional Quick Estate Setup */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="onboard-buildings-input"
                    className="text-xs font-bold text-slate-900 dark:text-white"
                  >
                    Your Buildings or Sites{' '}
                    <span className="font-normal text-slate-400">(Optional — you can add later)</span>
                  </label>
                  <span className="text-[11px] font-mono text-slate-500">
                    {parsedBuildings.length}/25 sites
                  </span>
                </div>
                <textarea
                  id="onboard-buildings-input"
                  rows={3}
                  value={buildingsText}
                  onChange={(e) => setBuildingsText(e.target.value)}
                  placeholder="Enter one building per line or comma-separated, e.g.&#10;Main Hall, Science Block, Sports Centre, Boiler House"
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                />
                {parsedBuildings.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {parsedBuildings.map((b) => (
                      <span
                        key={b}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border border-blue-200 dark:border-blue-800"
                      >
                        <Building2 className="w-3 h-3" />
                        {b}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 cursor-pointer hover:border-blue-300 transition">
                <input
                  type="checkbox"
                  checked={includeStarterPack}
                  onChange={(e) => setIncludeStarterPack(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Pre-load UK Estates Starter Pack (Recommended)</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Automatically creates 6 standard UK Finance Cost Codes (Statutory PPM, HVAC, Fire &amp; Life Safety, Water Hygiene, Lifts, and Building Fabric) so your Job Costing &amp; Purchase Order module is ready immediately — with zero fake demo assets.
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* STEP 5: Review & Immediate Stripe Payment */}
          {step === 5 && (
            <div className="space-y-4">
              {bursarCheckout && bursarShare ? (
                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                        Secure Finance / Bursar Payment Link Ready!
                      </h3>
                      <p className="text-xs text-emerald-800 dark:text-emerald-200 mt-0.5">
                        Your workspace draft for <strong>{bursarCheckout.companyName}</strong> ({bursarCheckout.userCount}{' '}
                        {bursarCheckout.userCount === 1 ? 'user' : 'users'} ·{' '}
                        <strong>{formatEstimatedMonthlyTotalGbp(bursarCheckout.userCount)}/mo</strong>) is reserved for 24 hours. As soon as Finance completes payment via this Stripe link, your workspace activates automatically.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCopyBursarLink}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-emerald-900 dark:text-emerald-100 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 transition cursor-pointer"
                    >
                      {copiedBursarLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Payment Link Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Stripe Checkout Link</span>
                        </>
                      )}
                    </button>

                    <a
                      href={bursarShare.mailtoHref}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Open Email to Finance / Bursar</span>
                    </a>

                    <a
                      href={bursarCheckout.checkoutUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 transition"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Or Pay Now Myself</span>
                    </a>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        Workspace &amp; Billing Summary
                      </span>
                      <span className="text-sm font-extrabold text-blue-700 dark:text-blue-300 font-mono tabular-nums">
                        {monthlyTotalGbp} / month
                      </span>
                    </div>
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-lg bg-white border border-[#E5E7EB] flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                          <img
                            src={(branding.logoUrl || '').trim() || BRAND_ICON_SRC}
                            alt=""
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-400">Company / Estate Brand</div>
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {branding.displayName || companyName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span>{sector}</span>
                            <span>·</span>
                            <span
                              className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold"
                              style={{ color: branding.primaryColor || '#111827' }}
                            >
                              <span
                                className="w-2 h-2 rounded-full inline-block"
                                style={{ backgroundColor: branding.primaryColor || '#111827' }}
                              />
                              {branding.primaryColor || '#111827'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Private Sign-In Code</div>
                        <div className="font-mono font-bold text-blue-700 dark:text-blue-300">
                          {normalizeOnboardingCode(companyCode)}
                        </div>
                        <div className="text-[11px] text-slate-500">{billingEmail}</div>
                      </div>
                      <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="text-[11px] text-slate-400 mb-1.5">
                          Initial Team Roster ({users.length}{' '}
                          {users.length === 1 ? 'paid seat' : 'paid seats'} × £166/mo)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {users.map((u) => (
                            <span
                              key={u.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px]"
                            >
                              <span className="font-semibold">{u.name}</span>
                              <span className="font-mono text-slate-500">@{u.username}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>
                          Starter Pack:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {includeStarterPack ? '6 UK Cost Codes included' : 'Clean empty workspace'}
                          </strong>
                        </span>
                        <span>
                          Sites listed:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {parsedBuildings.length > 0 ? parsedBuildings.length : 'Add after login'}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      id="onboarding-accept-terms"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span className="leading-relaxed">
                      I agree to the Estates CAFM Terms of Service &amp; UK GDPR data processing terms, and authorise immediate monthly per-user billing via Stripe (<strong>{monthlyTotalGbp}/month</strong> for {users.length}{' '}
                      {users.length === 1 ? 'user' : 'users'}, automatically pro-rated when users are added or removed).
                    </span>
                  </label>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {step > 1 && !bursarCheckout ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setErrorMsg(null);
                  setStep((step - 1) as 1 | 2 | 3 | 4);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              onOpenInquiryFallback && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInquiryFallback();
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
                >
                  Need a custom quote or demo first?
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {step < 5 ? (
              <button
                id="onboarding-next-step-btn"
                type="button"
                onClick={() => void handleNextStep()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg transition shadow-2xs cursor-pointer"
                style={{ backgroundColor: branding.primaryColor || '#1D4ED8' }}
              >
                <span>
                  {step === 2
                    ? 'Continue to Add Team & Users'
                    : step === 4
                    ? 'Review Summary'
                    : 'Continue'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : bursarCheckout ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 transition cursor-pointer"
              >
                Done
              </button>
            ) : (
              <>
                <button
                  id="onboarding-share-finance-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleSubmitOnboarding('share_with_finance')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer disabled:opacity-60"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-500" />
                  <span>Send Link to Finance / Bursar</span>
                </button>

                <button
                  id="onboarding-pay-now-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleSubmitOnboarding('redirect')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition shadow-2xs cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Preparing Stripe Checkout...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Pay Now via Stripe ({monthlyTotalGbp}/mo)</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </footer>
    </SlideOverDrawer>
  );
};
