import type { CompanyMemberRole } from '../types';
import {
  DEFAULT_STRIPE_PRICE_PER_SEAT_GBP,
  formatEstimatedMonthlyTotalGbp,
} from './stripePaymentLinks';

export const UK_ESTATE_SECTORS = [
  'Independent School / College',
  'Multi-Academy Trust (MAT)',
  'Heritage & Residential Estate',
  'Charity & Almshouse',
  'Hotel & Hospitality',
  'Commercial Property Portfolio',
  'Healthcare & Care Home',
  'Other UK Estates & Facilities',
] as const;

export interface OnboardingDraftUser {
  id: string;
  name: string;
  username: string;
  hasEditedUsername?: boolean;
  role: CompanyMemberRole;
  jobTitle: string;
  initialPin: string;
}

export interface OnboardingReturnParams {
  status: 'success' | 'canceled';
  signupId?: string;
  sessionId?: string;
}

export interface OnboardingHandoverSummary {
  status: 'pending_payment' | 'provisioning' | 'provisioned' | 'failed';
  companyId: string | null;
  companyName: string;
  companyCode: string;
  adminName: string;
  adminUsername: string;
  adminHasPin: boolean;
  usersCount: number;
  seatCount: number;
  starterPackLoaded: boolean;
  buildings: string[];
  billingEmail: string;
}

export function normalizeOnboardingCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function suggestCodeFromCompanyName(companyName: string): string {
  const words = companyName
    .trim()
    .toUpperCase()
    .replace(/['’]/g, '')
    .replace(/[^A-Z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['THE', 'LTD', 'LIMITED', 'PLC', 'UK', 'OF', 'AND'].includes(w));

  if (words.length === 0) return '';
  if (words.length === 1) return normalizeOnboardingCode(words[0].slice(0, 12));
  const combined = words.slice(0, 2).join('-').slice(0, 18);
  return normalizeOnboardingCode(combined);
}

export function formatOnboardingUsername(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s._-]+/g, '')
    .replace(/\s+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 48);
}

export function parseBuildingsList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(/[\n,;]+/)) {
    const clean = part.trim().slice(0, 80);
    if (clean.length < 2) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 25) break;
  }
  return result;
}

export function validateStep1Company(input: {
  companyName: string;
  companyCode: string;
  billingEmail: string;
}): string | null {
  const name = input.companyName.trim();
  const code = normalizeOnboardingCode(input.companyCode);
  const email = input.billingEmail.trim().toLowerCase();

  if (name.length < 2) {
    return 'Please enter your Company or Estate name (at least 2 characters).';
  }
  if (code.length < 3 || !/^[A-Z0-9-]+$/.test(code)) {
    return 'Company Code must be 3–32 characters using uppercase letters, numbers, or hyphens (e.g. ST-MARYS).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid work/billing email address for VAT invoices and setup details.';
  }
  return null;
}

export function validateStep2Users(users: OnboardingDraftUser[]): string | null {
  if (users.length < 1) {
    return 'Please add at least 1 Primary Administrator.';
  }
  const seen = new Set<string>();
  for (let i = 0; i < users.length; i += 1) {
    const u = users[i];
    const name = u.name.trim();
    const handle = u.username.trim().toLowerCase();
    const pin = u.initialPin.trim();

    if (name.length < 2) {
      return i === 0
        ? 'Please enter the Primary Administrator’s full name.'
        : `Please enter a full name for Team Member #${i + 1}.`;
    }
    if (!/^[a-z0-9._-]{2,64}$/.test(handle)) {
      return `Sign-in handle "${handle || name}" must use lowercase letters, numbers, dots, underscores, or hyphens.`;
    }
    if (seen.has(handle)) {
      return `Duplicate sign-in handle "${handle}". Each team member needs a unique handle.`;
    }
    seen.add(handle);

    if (i === 0 && !/^\d{6}$/.test(pin)) {
      return 'Please choose a 6-digit PIN for the Primary Administrator so you can sign in immediately after payment.';
    }
    if (i > 0 && pin.length > 0 && !/^\d{6}$/.test(pin)) {
      return `Initial PIN for "${name}" must be 6 digits (or leave blank so they can set it on first sign-in).`;
    }
  }
  return null;
}

export function parseOnboardingReturnFromSearch(search: string): OnboardingReturnParams | null {
  if (!search) return null;
  try {
    const params = new URLSearchParams(search);
    const status = params.get('onboarding');
    if (status === 'success' || status === 'canceled') {
      return {
        status,
        signupId: params.get('signupId') || undefined,
        sessionId: params.get('session_id') || undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildBursarPaymentShareText(params: {
  companyName: string;
  companyCode: string;
  userCount: number;
  checkoutUrl: string;
}): { subject: string; body: string; mailtoHref: string } {
  const total = formatEstimatedMonthlyTotalGbp(
    params.userCount,
    DEFAULT_STRIPE_PRICE_PER_SEAT_GBP
  );
  const subject = `Estates CAFM Subscription Payment — ${params.companyName} (${params.userCount} ${params.userCount === 1 ? 'user' : 'users'})`;
  const body = [
    `Hello,`,
    ``,
    `I have configured our private Estates CAFM workspace for ${params.companyName} (Company Code: ${params.companyCode}).`,
    ``,
    `Subscription Summary:`,
    `- Active Users: ${params.userCount} ${params.userCount === 1 ? 'user' : 'users'}`,
    `- Rate: £${DEFAULT_STRIPE_PRICE_PER_SEAT_GBP} / per user / per month`,
    `- Monthly Total: ${total} / month`,
    ``,
    `Please complete our secure Stripe Checkout using this link (VAT invoice & receipt will be issued automatically):`,
    params.checkoutUrl,
    ``,
    `As soon as payment completes, our isolated Estates CAFM workspace activates immediately.`,
  ].join('\n');

  const mailtoHref = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, mailtoHref };
}

export function buildStaffWelcomeShareText(params: {
  companyName: string;
  companyCode: string;
  appUrl?: string;
}): string {
  const portalUrl = (params.appUrl || 'https://estatescafm.com').replace(/\/+$/, '');
  return [
    `Welcome to ${params.companyName} — Estates CAFM!`,
    ``,
    `Sign in here: ${portalUrl}`,
    `1. Click "Sign In"`,
    `2. Enter our private Company Code: ${params.companyCode}`,
    `3. Enter your sign-in handle (e.g. firstname.lastname) and 6-digit PIN`,
    ``,
    `Works on desktop and mobile plant-room PWA.`,
  ].join('\n');
}
