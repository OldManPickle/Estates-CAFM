import type { CompanyBrandingConfig } from '../types';
import type {
  OnboardingDraftUser,
  OnboardingHandoverSummary,
} from '../utils/companyOnboarding';

const DEFAULT_ONBOARDING_ENDPOINTS = {
  checkCompanyCodeAvailability:
    'https://checkcompanycodeavailability-dyqmh5r3oa-nw.a.run.app',
  startSelfServeCompanySignup:
    'https://startselfservecompanysignup-dyqmh5r3oa-nw.a.run.app',
  getOnboardingStatus: 'https://getonboardingstatus-dyqmh5r3oa-nw.a.run.app',
} as const;

function readEnv(key: string): string | undefined {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  const val = metaEnv?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
}

export function getOnboardingEndpoints() {
  return {
    checkCompanyCodeAvailability:
      readEnv('VITE_ONBOARDING_CHECK_CODE_URL') ||
      DEFAULT_ONBOARDING_ENDPOINTS.checkCompanyCodeAvailability,
    startSelfServeCompanySignup:
      readEnv('VITE_ONBOARDING_START_SIGNUP_URL') ||
      DEFAULT_ONBOARDING_ENDPOINTS.startSelfServeCompanySignup,
    getOnboardingStatus:
      readEnv('VITE_ONBOARDING_STATUS_URL') || DEFAULT_ONBOARDING_ENDPOINTS.getOnboardingStatus,
  };
}

export interface CodeAvailabilityResult {
  available: boolean;
  normalizedCode: string;
  suggestion?: string;
  reason?: string;
}

export async function checkCompanyCodeAvailabilityApi(
  code: string
): Promise<CodeAvailabilityResult> {
  const { checkCompanyCodeAvailability } = getOnboardingEndpoints();
  const response = await fetch(checkCompanyCodeAvailability, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = (await response.json().catch(() => ({}))) as CodeAvailabilityResult & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || 'Unable to verify company code availability.');
  }
  return data;
}

export interface StartSelfServeSignupInput {
  companyName: string;
  companyCode: string;
  sector: string;
  billingEmail: string;
  vatNumber?: string;
  poPrefix?: string;
  branding?: CompanyBrandingConfig;
  buildings: string[];
  includeStarterPack: boolean;
  users: OnboardingDraftUser[];
  acceptedTerms: boolean;
}

export interface StartSelfServeSignupResult {
  signupId: string;
  checkoutUrl: string;
  companyName: string;
  companyCode: string;
  userCount: number;
  monthlyTotalGbp: number;
}

export async function startSelfServeCompanySignupApi(
  input: StartSelfServeSignupInput
): Promise<StartSelfServeSignupResult> {
  const { startSelfServeCompanySignup } = getOnboardingEndpoints();
  const returnOrigin = typeof window !== 'undefined' ? window.location.origin : undefined;

  const response = await fetch(startSelfServeCompanySignup, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      companyName: input.companyName,
      companyCode: input.companyCode,
      sector: input.sector,
      billingEmail: input.billingEmail,
      vatNumber: input.vatNumber || undefined,
      poPrefix: input.poPrefix || undefined,
      branding: input.branding || undefined,
      buildings: input.buildings,
      includeStarterPack: input.includeStarterPack,
      users: input.users.map((u) => ({
        name: u.name.trim(),
        username: u.username.trim().toLowerCase(),
        role: u.role,
        jobTitle: u.jobTitle.trim() || undefined,
        initialPin: u.initialPin.trim() || undefined,
      })),
      acceptedTerms: input.acceptedTerms,
      returnOrigin,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as StartSelfServeSignupResult & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || `Unable to start onboarding checkout (HTTP ${response.status}).`);
  }
  return data;
}

export async function getOnboardingStatusApi(
  signupId: string,
  sessionId: string
): Promise<OnboardingHandoverSummary> {
  const { getOnboardingStatus } = getOnboardingEndpoints();
  const response = await fetch(getOnboardingStatus, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ signupId, sessionId }),
  });

  const data = (await response.json().catch(() => ({}))) as OnboardingHandoverSummary & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || `Unable to check workspace provisioning (HTTP ${response.status}).`);
  }
  return data;
}
