import type {
  CompanyRecord,
  PlatformAuditLogEntry,
  PlatformBackgroundJob,
  SessionChangeLogEntry,
  StripeWebhookEventLog,
} from '../types';
import { DEFAULT_STRIPE_PRICE_PER_SEAT_GBP } from './stripePaymentLinks';

export interface PlatformUserRow {
  id: string;
  companyId: string;
  companyName: string;
  companyCode: string;
  companyStatus: 'active' | 'suspended';
  username: string;
  name: string;
  email?: string;
  authMethod?: 'Google' | '6-Digit PIN' | 'Email/Password';
  role: string;
  jobTitle?: string;
  status: string;
  authUid?: string;
  hasPinConfigured: boolean;
  activeDeviceLabel?: string | null;
  activeSessionUpdatedAt?: string | null;
  lastActiveAt?: string | null;
  updatedAt?: string;
}

export interface CompanyAdoptionMetrics {
  companyId: string;
  usersCount: number;
  activeUsersCount: number;
  assetsCount: number;
  contractorsCount: number;
  calloutsCount: number;
  openWorkOrdersCount?: number;
  urgentWorkOrdersCount?: number;
  documentsCount: number;
}

export interface PendingSignupLead {
  signupId: string;
  status: 'pending_payment' | 'provisioning' | 'provisioned' | 'failed';
  companyName: string;
  companyCode: string;
  sector: string;
  billingEmail: string;
  usersCount: number;
  monthlyTotalGbp: number;
  createdAt: string;
  expiresAt: string;
  provisionedCompanyId: string | null;
  provisionedAt: string | null;
}

export interface PlatformSnapshotResponse {
  generatedAt: string;
  stripeMode?: 'live' | 'test';
  companiesMetrics: Record<string, CompanyAdoptionMetrics>;
  users: PlatformUserRow[];
  pendingSignups: PendingSignupLead[];
  webhookLogs?: StripeWebhookEventLog[];
  backgroundJobs?: PlatformBackgroundJob[];
  recentAuditLogs?: PlatformAuditLogEntry[];
  failedJobs24hCount?: number;
}

export interface PlatformKpiSummary {
  totalCompanies: number;
  activeCompanies: number;
  trialCompanies: number;
  suspendedCompanies: number;
  payingCompanies: number;
  pastDueCompanies: number;
  totalBilledSeats: number;
  totalMrrGbp: number;
  totalActiveUsers: number;
  totalAssetsLogged: number;
  openWorkOrders: number;
  urgentWorkOrders: number;
  failedJobs24hCount: number;
  mismatchedSeatCompanyIds: string[];
  pendingLeadsCount: number;
  pendingPipelineMrrGbp: number;
  activeDevicesCount: number;
}

export function computePlatformKpis(
  companies: CompanyRecord[],
  snapshot?: PlatformSnapshotResponse | null,
  pricePerSeatGbp = DEFAULT_STRIPE_PRICE_PER_SEAT_GBP
): PlatformKpiSummary {
  let activeCompanies = 0;
  let trialCompanies = 0;
  let suspendedCompanies = 0;
  let payingCompanies = 0;
  let pastDueCompanies = 0;
  let totalBilledSeats = 0;
  let totalActiveUsers = 0;
  let totalAssetsLogged = 0;
  let openWorkOrders = 0;
  let urgentWorkOrders = 0;
  const mismatchedSeatCompanyIds: string[] = [];

  for (const company of companies) {
    const subStatus = company.subscriptionStatus;
    const isTrial =
      company.status !== 'suspended' &&
      (subStatus === 'trialing' ||
        company.planTier === 'trial' ||
        (Boolean(company.trialEndsAt) && subStatus !== 'active'));

    if (company.status === 'suspended') {
      suspendedCompanies += 1;
    } else if (isTrial) {
      trialCompanies += 1;
      activeCompanies += 1;
    } else {
      activeCompanies += 1;
    }

    const isPaying = subStatus === 'active' || subStatus === 'trialing';
    if (isPaying) {
      payingCompanies += 1;
      const seats =
        typeof company.seatCount === 'number' && company.seatCount > 0 ? company.seatCount : 0;
      totalBilledSeats += seats;
    } else if (subStatus === 'past_due' || subStatus === 'unpaid') {
      pastDueCompanies += 1;
    }

    const metrics = snapshot?.companiesMetrics?.[company.id];
    if (metrics) {
      totalActiveUsers += metrics.activeUsersCount;
      totalAssetsLogged += metrics.assetsCount;
      openWorkOrders += metrics.openWorkOrdersCount ?? 0;
      urgentWorkOrders += metrics.urgentWorkOrdersCount ?? 0;
      if (isPaying) {
        const expectedSeats = Math.max(1, metrics.activeUsersCount);
        const billed = typeof company.seatCount === 'number' ? company.seatCount : 0;
        if (billed !== expectedSeats) {
          mismatchedSeatCompanyIds.push(company.id);
        }
      }
    }
  }

  const pendingLeads = (snapshot?.pendingSignups || []).filter(
    (lead) => lead.status === 'pending_payment'
  );
  const pendingPipelineMrrGbp = pendingLeads.reduce(
    (sum, lead) => sum + (lead.monthlyTotalGbp || Math.max(1, lead.usersCount) * pricePerSeatGbp),
    0
  );
  const activeDevicesCount = (snapshot?.users || []).filter((u) =>
    Boolean(u.activeDeviceLabel)
  ).length;

  return {
    totalCompanies: companies.length,
    activeCompanies,
    trialCompanies,
    suspendedCompanies,
    payingCompanies,
    pastDueCompanies,
    totalBilledSeats,
    totalMrrGbp: totalBilledSeats * pricePerSeatGbp,
    totalActiveUsers,
    totalAssetsLogged,
    openWorkOrders,
    urgentWorkOrders,
    failedJobs24hCount: snapshot?.failedJobs24hCount ?? 0,
    mismatchedSeatCompanyIds,
    pendingLeadsCount: pendingLeads.length,
    pendingPipelineMrrGbp,
    activeDevicesCount,
  };
}

const DISALLOWED_TRIVIAL_PINS = new Set([
  '000000',
  '111111',
  '222222',
  '333333',
  '444444',
  '555555',
  '666666',
  '777777',
  '888888',
  '999999',
  '123456',
  '654321',
]);

export function generateRandomSixDigitPin(): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let num: number;
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      num = 100000 + (buf[0] % 900000);
    } else {
      num = 100000 + Math.floor(Math.random() * 900000);
    }
    const pin = String(num);
    if (!DISALLOWED_TRIVIAL_PINS.has(pin)) return pin;
  }
  return '482917';
}

export function buildPinResetHandoverMessage(params: {
  companyName: string;
  companyCode: string;
  memberName: string;
  username: string;
  newPin: string;
  appUrl?: string;
}): string {
  const portalUrl = (params.appUrl || 'https://estatescafm.com').replace(/\/+$/, '');
  return [
    `Hi ${params.memberName},`,
    ``,
    `Your Estates CAFM 6-digit sign-in PIN for ${params.companyName} has been reset.`,
    ``,
    `Sign in here: ${portalUrl}`,
    `• Company Code: ${params.companyCode}`,
    `• Sign-In Handle: ${params.username}`,
    `• New 6-Digit PIN: ${params.newPin}`,
    ``,
    `Any previous device sessions have been signed out automatically.`,
  ].join('\n');
}

export function buildPendingLeadFollowUpMailto(lead: PendingSignupLead): string {
  const subject = `Estates CAFM Workspace Setup — ${lead.companyName}`;
  const body = [
    `Hello,`,
    ``,
    `I noticed you started setting up your private Estates CAFM workspace for ${lead.companyName} (${lead.usersCount} ${lead.usersCount === 1 ? 'user' : 'users'} · £${lead.monthlyTotalGbp.toLocaleString('en-GB')}/month, Code: ${lead.companyCode}).`,
    ``,
    `Let me know if you have any questions, need a walkthrough for your team or Bursar/Finance Director, or would like a fresh Stripe checkout link.`,
    ``,
    `Kind regards,`,
    `Estates CAFM Support`,
  ].join('\n');
  return `mailto:${encodeURIComponent(lead.billingEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export interface TaggedChangeLogEntry extends SessionChangeLogEntry {
  companyId: string;
  companyName: string;
  companyCode: string;
}

export function mergeCrossCompanyChangeLogs(
  groups: Array<{
    companyId: string;
    companyName: string;
    companyCode: string;
    entries: SessionChangeLogEntry[];
  }>
): TaggedChangeLogEntry[] {
  const merged: TaggedChangeLogEntry[] = [];
  for (const group of groups) {
    for (const entry of group.entries) {
      merged.push({
        ...entry,
        companyId: group.companyId,
        companyName: group.companyName,
        companyCode: group.companyCode,
      });
    }
  }
  return merged.sort((a, b) => {
    const aTime = a.isoTimestamp ? Date.parse(a.isoTimestamp) : 0;
    const bTime = b.isoTimestamp ? Date.parse(b.isoTimestamp) : 0;
    return (Number.isNaN(bTime) ? 0 : bTime) - (Number.isNaN(aTime) ? 0 : aTime);
  });
}
