import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorPortalSubmission,
  ContractorSiteVisitRecord,
  ContractorSupplier,
  InventorySkuItem,
  PermitToWorkRecord,
  PurchaseOrderRecord,
  TenantNotificationRecord,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { RbacActorContext } from './rbac';
import { getDaysUntilExpiry } from '../services/documentVaultService';
import { isAssetInactiveForPpm } from './ppmCompletion';
import { buildSfg20LegalReminders } from './sfg20DocumentVault';
import { computeFireWatchState } from './permitToWorkEngine';

export type ActionInboxCategory =
  | 'faults'
  | 'ppms'
  | 'approvals'
  | 'compliance'
  | 'alerts'
  | 'notifications';

export type MorningTriageFilter = 'all' | 'faults' | 'ppms' | 'approvals' | 'compliance';
export type ActionInboxFilter = 'all' | 'approvals' | 'alerts' | 'notifications';

export type ActionTriageKind =
  | 'unassigned_fault'
  | 'overdue_ppm'
  | 'pending_po'
  | 'contractor_submission'
  | 'expiring_insurance'
  | 'expiring_cert'
  | 'low_stock'
  | 'gate_blocked'
  | 'ptw_fire_watch'
  | 'notification';

export interface ActionTriageItem {
  id: string;
  kind: ActionTriageKind;
  category: ActionInboxCategory;
  severity: 'critical' | 'warning' | 'info';
  codeChip: string;
  title: string;
  subtitle: string;
  building?: string;
  createdAt?: string;
  sortWeight: number;
  reactiveJob?: ReactiveBreakdownJob;
  asset?: AssetItem;
  ppmRegime?: AssetPpmRegime;
  purchaseOrder?: PurchaseOrderRecord;
  submission?: ContractorPortalSubmission;
  contractor?: ContractorSupplier;
  document?: ComplianceDocument;
  sku?: InventorySkuItem;
  notification?: TenantNotificationRecord;
  permit?: PermitToWorkRecord;
  siteVisit?: ContractorSiteVisitRecord;
}

export interface BuildActionInboxInput {
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  reactiveJobs?: ReactiveBreakdownJob[];
  purchaseOrders?: PurchaseOrderRecord[];
  contractorSubmissions?: ContractorPortalSubmission[];
  contractors?: ContractorSupplier[];
  documents?: ComplianceDocument[];
  inventorySkus?: InventorySkuItem[];
  notifications?: TenantNotificationRecord[];
  permits?: PermitToWorkRecord[];
  siteVisits?: ContractorSiteVisitRecord[];
  selectedBuilding?: string;
  rbacActor?: RbacActorContext;
  referenceDate?: Date;
}

export interface ActionInboxSummary {
  items: ActionTriageItem[];
  triageItems: ActionTriageItem[];
  badgeCount: number;
  counts: {
    all: number;
    triageAll: number;
    faults: number;
    ppms: number;
    approvals: number;
    compliance: number;
    alerts: number;
    notifications: number;
    unreadNotifications: number;
  };
}

function toIsoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86400000);
}

function formatGbpCompact(amount: number): string {
  return `£${(Number(amount) || 0).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function matchesBuilding(building: string | undefined, selectedBuilding?: string): boolean {
  if (!selectedBuilding || selectedBuilding === 'ALL') return true;
  if (!building) return false;
  return building.trim().toLowerCase() === selectedBuilding.trim().toLowerCase();
}

export function buildActionInboxSummary(input: BuildActionInboxInput): ActionInboxSummary {
  const now = input.referenceDate || new Date();
  const todayIso = toIsoDay(now);
  const selectedBuilding = input.selectedBuilding || 'ALL';
  const actor = input.rbacActor;

  const isAdminOrManager = !actor || actor.baseRole === 'admin';
  const isEngineer = actor?.baseRole === 'engineer';
  const isStandardUser = actor?.baseRole === 'standard_user' && !actor.isReadOnlyClientApprover;

  const canManageJobs = isAdminOrManager;
  const canApprovePOs = isAdminOrManager || Boolean(actor?.canApprovePOs);
  const canManageCompliance = isAdminOrManager || Boolean(actor?.canManageCompliance);

  if (isStandardUser) {
    return {
      items: [],
      triageItems: [],
      badgeCount: 0,
      counts: {
        all: 0,
        triageAll: 0,
        faults: 0,
        ppms: 0,
        approvals: 0,
        compliance: 0,
        alerts: 0,
        notifications: 0,
        unreadNotifications: 0,
      },
    };
  }

  const items: ActionTriageItem[] = [];

  // 1. Unassigned Reactive Faults (Urgent/Emergency first, then unassigned Routine)
  if (canManageJobs || isEngineer) {
    const openJobs = (input.reactiveJobs || []).filter((job) => {
      if (job.status === 'completed') return false;
      if (job.id.startsWith('callout-')) return false;
      if (!matchesBuilding(job.site, selectedBuilding)) return false;
      const isUnassigned = !job.assignedEngineerId && !job.assignedEngineerName;
      if (canManageJobs) {
        return isUnassigned || job.urgency === 'Emergency';
      }
      // Engineers only see their own high-priority jobs
      const mine =
        (actor?.memberId && job.assignedEngineerId === actor.memberId) ||
        (actor?.username && job.assignedEngineerUsername === actor.username);
      return Boolean(mine && (job.urgency === 'Emergency' || job.urgency === 'Urgent'));
    });

    for (const job of openJobs.slice(0, 12)) {
      const isUnassigned = !job.assignedEngineerId && !job.assignedEngineerName;
      const isEmergency = job.urgency === 'Emergency';
      const isUrgent = job.urgency === 'Urgent';
      items.push({
        id: `triage-fault-${job.id}`,
        kind: 'unassigned_fault',
        category: 'faults',
        severity: isEmergency ? 'critical' : isUrgent ? 'warning' : 'info',
        codeChip: job.referenceNumber,
        title: `${job.urgency} · ${job.description.trim()}`,
        subtitle: `${job.site}${job.location ? ` · ${job.location}` : ''}${
          isUnassigned ? ' · Unassigned' : ` · Assigned to ${job.assignedEngineerName}`
        }`,
        building: job.site,
        createdAt: job.createdAt,
        sortWeight: isEmergency && isUnassigned ? 10 : isEmergency ? 15 : isUrgent && isUnassigned ? 25 : 45,
        reactiveJob: job,
      });
    }
  }

  // 2. Overdue & Due-Today PPMs (Statutory / Mandatory prioritised first)
  if (canManageJobs || canManageCompliance || isEngineer) {
    const assetById = new Map<string, AssetItem>((input.assets || []).map((a) => [a.id, a]));
    const coveredAssetIds = new Set<string>();

    const dueRegimes = (input.ppmRegimes || [])
      .filter((r) => {
        if (!r.active || r.frequency === 'None' || !r.nextDueDate) return false;
        if (r.nextDueDate > todayIso) return false;
        const asset = assetById.get(r.assetId);
        if (!asset || isAssetInactiveForPpm(asset)) return false;
        if (!matchesBuilding(asset.building, selectedBuilding)) return false;
        return true;
      })
      .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));

    for (const reg of dueRegimes.slice(0, 10)) {
      const asset = assetById.get(reg.assetId);
      if (!asset) continue;
      coveredAssetIds.add(asset.id);
      const overdueDays = daysBetweenIso(reg.nextDueDate, todayIso);
      const isStatutory = reg.sfg20Tier === 'Statutory';
      const isMandatory = reg.sfg20Tier === 'Mandatory';
      items.push({
        id: `triage-ppm-reg-${reg.id}`,
        kind: 'overdue_ppm',
        category: 'ppms',
        severity: overdueDays > 0 && (isStatutory || isMandatory) ? 'critical' : 'warning',
        codeChip: isStatutory ? 'SFG20 Red' : isMandatory ? 'SFG20 Pink' : asset.assetCode,
        title: `${reg.regimeName} — ${asset.assetDescription}`,
        subtitle: `${asset.building}${asset.location ? ` · ${asset.location}` : ''} · ${
          overdueDays > 0 ? `${overdueDays}d overdue` : 'Due today'
        }`,
        building: asset.building,
        createdAt: reg.nextDueDate,
        sortWeight: overdueDays > 0 && isStatutory ? 12 : overdueDays > 0 ? 22 : 35,
        asset,
        ppmRegime: reg,
      });
    }

    // Fallback to asset-level overdue PPMs for assets without explicit regimes
    const dueAssets = (input.assets || [])
      .filter((a) => {
        if (coveredAssetIds.has(a.id) || isAssetInactiveForPpm(a)) return false;
        if (!a.nextDueDate || a.ppmFrequency === 'None') return false;
        if (a.nextDueDate > todayIso) return false;
        return matchesBuilding(a.building, selectedBuilding);
      })
      .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));

    for (const asset of dueAssets.slice(0, 10)) {
      const overdueDays = daysBetweenIso(asset.nextDueDate || todayIso, todayIso);
      const isStatutory = asset.sfg20Tier === 'Statutory';
      items.push({
        id: `triage-ppm-asset-${asset.id}`,
        kind: 'overdue_ppm',
        category: 'ppms',
        severity: overdueDays > 0 && isStatutory ? 'critical' : 'warning',
        codeChip: isStatutory ? 'SFG20 Red' : asset.assetCode,
        title: `${asset.ppmFrequency} PPM — ${asset.assetDescription}`,
        subtitle: `${asset.building}${asset.location ? ` · ${asset.location}` : ''} · ${
          overdueDays > 0 ? `${overdueDays}d overdue` : 'Due today'
        }`,
        building: asset.building,
        createdAt: asset.nextDueDate,
        sortWeight: overdueDays > 0 && isStatutory ? 14 : overdueDays > 0 ? 24 : 38,
        asset,
      });
    }
  }

  // 3. Pending Purchase Order Approvals
  if (canApprovePOs) {
    const pendingPos = (input.purchaseOrders || [])
      .filter((po) => po.status === 'pending_approval')
      .filter((po) => selectedBuilding === 'ALL' || matchesBuilding(po.building, selectedBuilding))
      .sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));

    for (const po of pendingPos.slice(0, 10)) {
      items.push({
        id: `triage-po-${po.id}`,
        kind: 'pending_po',
        category: 'approvals',
        severity: 'warning',
        codeChip: po.poNumber,
        title: `${po.title} — ${formatGbpCompact(po.grossAmount)}`,
        subtitle: `${po.contractorName}${po.building ? ` · ${po.building}` : ''} · Requested by ${po.requestedBy}`,
        building: po.building,
        createdAt: po.requestedAt,
        sortWeight: 20,
        purchaseOrder: po,
      });
    }
  }

  // 4. Contractor Portal Submissions Awaiting Review (Quotes, Certs, PPMs, Invoices)
  if (canManageJobs) {
    const pendingSubs = (input.contractorSubmissions || [])
      .filter((sub) => sub.reviewStatus === 'pending_review')
      .filter((sub) => selectedBuilding === 'ALL' || !sub.building || matchesBuilding(sub.building, selectedBuilding))
      .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));

    for (const sub of pendingSubs.slice(0, 10)) {
      const typeLabel =
        sub.submissionType === 'quote'
          ? `Quote ${typeof sub.quotedGrossAmount === 'number' ? formatGbpCompact(sub.quotedGrossAmount) : ''}`
          : sub.submissionType === 'invoice'
          ? `Invoice ${typeof sub.invoicedGrossAmount === 'number' ? formatGbpCompact(sub.invoicedGrossAmount) : ''}`
          : sub.submissionType === 'ppm_completion'
          ? 'PPM Sign-Off'
          : sub.submissionType === 'certificate'
          ? sub.certificateType || 'Compliance Certificate'
          : 'Attendance Update';

      items.push({
        id: `triage-sub-${sub.id}`,
        kind: 'contractor_submission',
        category: 'approvals',
        severity: sub.outcome === 'Fail' ? 'critical' : 'warning',
        codeChip: 'Contractor Upload',
        title: `${sub.contractorName} submitted ${typeLabel.trim()}`,
        subtitle: `${sub.fileName || sub.poNumber || sub.calloutRef || sub.ppmRegimeName || 'Portal submission'}${
          sub.building ? ` · ${sub.building}` : ''
        }`,
        building: sub.building,
        createdAt: sub.submittedAt,
        sortWeight: sub.outcome === 'Fail' ? 16 : 26,
        submission: sub,
      });
    }
  }

  // 5. Expiring Contractor Public Liability Insurance & Statutory Certs (<= 30 days or expired)
  if (canManageCompliance || canManageJobs) {
    if (selectedBuilding === 'ALL') {
      for (const contractor of input.contractors || []) {
        if (contractor.status === 'Inactive') continue;
        const days = getDaysUntilExpiry(contractor.insuranceExpiry, now);
        if (days === null || days > 30) continue;
        items.push({
          id: `triage-ins-${contractor.id}`,
          kind: 'expiring_insurance',
          category: 'compliance',
          severity: days < 0 ? 'critical' : 'warning',
          codeChip: days < 0 ? 'Insurance Expired' : `Insurance · ${days}d`,
          title: `${contractor.companyName} Public Liability Insurance`,
          subtitle:
            days < 0
              ? `Expired ${Math.abs(days)}d ago (${contractor.insuranceExpiry}) · Dispatch gated`
              : `Expires in ${days} day${days === 1 ? '' : 's'} (${contractor.insuranceExpiry})`,
          createdAt: contractor.insuranceExpiry,
          sortWeight: days < 0 ? 18 : 34,
          contractor,
        });
      }
    }

    const expiringDocs = (input.documents || [])
      .filter((doc) => doc.recordStatus !== 'archived' && doc.recordStatus !== 'voided')
      .filter((doc) => matchesBuilding(doc.building, selectedBuilding))
      .map((doc) => ({ doc, days: getDaysUntilExpiry(doc.expiryDate, now) }))
      .filter((entry): entry is { doc: ComplianceDocument; days: number } => entry.days !== null && entry.days <= 30)
      .sort((a, b) => a.days - b.days);

    for (const { doc, days } of expiringDocs.slice(0, 8)) {
      items.push({
        id: `triage-doc-${doc.id}`,
        kind: 'expiring_cert',
        category: 'compliance',
        severity: days < 0 ? 'critical' : 'warning',
        codeChip: days < 0 ? 'Cert Expired' : `Cert · ${days}d`,
        title: `${doc.certificateType || doc.title}${doc.assetCode ? ` (${doc.assetCode})` : ''}`,
        subtitle: `${doc.building || doc.contractorName || 'Certificate Vault'} · ${
          days < 0 ? `Expired ${Math.abs(days)}d ago` : `Expires in ${days}d (${doc.expiryDate})`
        }`,
        building: doc.building,
        createdAt: doc.expiryDate,
        sortWeight: days < 0 ? 19 : 36,
        document: doc,
      });
    }

    // Also surface legally required MISSING SFG20 Red statutory certificates
    const legalGaps = buildSfg20LegalReminders({
      assets: input.assets || [],
      ppmRegimes: input.ppmRegimes || [],
      documents: input.documents || [],
      contractors: input.contractors || [],
      leadDays: 30,
      referenceDate: now,
    }).reminders.filter(
      (r) => r.status === 'missing' && matchesBuilding(r.building, selectedBuilding)
    );

    for (const gap of legalGaps.slice(0, 4)) {
      items.push({
        id: `triage-missing-cert-${gap.id}`,
        kind: 'expiring_cert',
        category: 'compliance',
        severity: 'critical',
        codeChip: 'Missing Statutory Cert',
        title: `${gap.requiredDocumentTitle}${gap.asset ? ` (${gap.asset.assetCode})` : ''}`,
        subtitle: `${gap.legislation} · ${gap.building || 'Campus'} · Upload required`,
        building: gap.building,
        sortWeight: 17,
        asset: gap.asset,
        contractor: gap.contractor,
      });
    }
  }

  // 6. Low-Stock Spares Reorder Alerts
  if ((canManageJobs || canApprovePOs) && selectedBuilding === 'ALL') {
    const lowStock = (input.inventorySkus || [])
      .filter((sku) => sku.quantityOnHand <= sku.reorderLevel)
      .sort((a, b) => a.quantityOnHand - b.quantityOnHand);

    for (const sku of lowStock.slice(0, 8)) {
      items.push({
        id: `triage-sku-${sku.id}`,
        kind: 'low_stock',
        category: 'alerts',
        severity: sku.quantityOnHand === 0 ? 'critical' : 'warning',
        codeChip: sku.skuCode,
        title: `Low Stock: ${sku.name}`,
        subtitle: `${sku.quantityOnHand} ${sku.unit} left (reorder level ${sku.reorderLevel})${
          sku.preferredSupplierName ? ` · ${sku.preferredSupplierName}` : ''
        }`,
        createdAt: sku.updatedAt,
        sortWeight: sku.quantityOnHand === 0 ? 28 : 42,
        sku,
      });
    }
  }

  // 6B. Permits-to-Work & Contractor Sign-In Gate Alerts (Blocked at Gate + Active Hot Works Fire-Watch)
  if (canManageCompliance || canManageJobs) {
    for (const visit of input.siteVisits || []) {
      if (visit.gateStatus !== 'blocked') continue;
      if (!matchesBuilding(visit.building, selectedBuilding)) continue;
      items.push({
        id: `gate-blocked-${visit.id}`,
        kind: 'gate_blocked',
        category: 'compliance',
        severity: 'critical',
        codeChip: 'Blocked at Gate',
        title: `${visit.contractorName} (${visit.engineerName})`,
        subtitle:
          visit.blockedReasons?.[0] ||
          `${visit.pliStatusLabel || 'Compliance fail'} · ${visit.building}`,
        building: visit.building,
        createdAt: visit.signedInAt,
        sortWeight: 7,
        siteVisit: visit,
      });
    }

    for (const permit of input.permits || []) {
      if (permit.status !== 'fire_watch') continue;
      if (!matchesBuilding(permit.building, selectedBuilding)) continue;
      const fw = computeFireWatchState(permit, now);
      items.push({
        id: `ptw-firewatch-${permit.id}`,
        kind: 'ptw_fire_watch',
        category: 'compliance',
        severity: fw.isComplete ? 'critical' : 'warning',
        codeChip: permit.permitNumber,
        title: fw.isComplete
          ? `Hot Works Fire-Watch Complete — Handback Required (${permit.building})`
          : `Hot Works Fire-Watch Active · ${fw.remainingFormatted} left`,
        subtitle: `${permit.contractorName} (${permit.engineerName}) · ${permit.location}`,
        building: permit.building,
        createdAt: permit.fireWatchStartedAt || permit.updatedAt,
        sortWeight: fw.isComplete ? 9 : 19,
        permit,
      });
    }
  }

  // 7. Tenant Workflow Notifications Feed (unread first, up to 20)
  const visibleNotifications = canManageJobs || isEngineer
    ? (input.notifications || []).slice(0, 20)
    : [];
  const unreadNotifications = visibleNotifications.filter((n) => !n.read);

  for (const notif of visibleNotifications) {
    items.push({
      id: `notif-${notif.id}`,
      kind: 'notification',
      category: 'notifications',
      severity: notif.severity,
      codeChip: notif.entityRef || notif.eventType.replace(/_/g, ' '),
      title: notif.title,
      subtitle: notif.message,
      createdAt: notif.createdAt,
      sortWeight: notif.read ? 90 : notif.severity === 'critical' ? 30 : 50,
      notification: notif,
    });
  }

  items.sort((a, b) => {
    if (a.sortWeight !== b.sortWeight) return a.sortWeight - b.sortWeight;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  // Triage items shown on Home ("Needs Your Action Today") exclude read/generic notification rows
  const triageItems = items.filter((item) => item.category !== 'notifications' && item.category !== 'alerts');

  const counts = {
    all: items.filter((i) => i.category !== 'notifications' || !i.notification?.read).length,
    triageAll: triageItems.length,
    faults: triageItems.filter((i) => i.category === 'faults').length,
    ppms: triageItems.filter((i) => i.category === 'ppms').length,
    approvals: triageItems.filter((i) => i.category === 'approvals').length,
    compliance: triageItems.filter((i) => i.category === 'compliance').length,
    alerts: items.filter((i) => i.category === 'alerts' || i.category === 'faults' || i.category === 'compliance').length,
    notifications: visibleNotifications.length,
    unreadNotifications: unreadNotifications.length,
  };

  // Header bell badge reflects actionable pending items + unread notifications
  const liveActionCount = items.filter(
    (i) =>
      i.kind === 'pending_po' ||
      i.kind === 'contractor_submission' ||
      i.kind === 'low_stock' ||
      i.kind === 'gate_blocked' ||
      i.kind === 'ptw_fire_watch' ||
      (i.kind === 'unassigned_fault' && i.severity === 'critical') ||
      (i.kind === 'expiring_insurance' && i.severity === 'critical') ||
      (i.kind === 'expiring_cert' && i.codeChip === 'Missing Statutory Cert')
  ).length;
  const badgeCount = liveActionCount + unreadNotifications.length;

  return {
    items,
    triageItems,
    badgeCount,
    counts,
  };
}

export function filterMorningTriageItems(
  triageItems: ActionTriageItem[],
  filter: MorningTriageFilter
): ActionTriageItem[] {
  if (filter === 'all') return triageItems;
  return triageItems.filter((item) => item.category === filter);
}

export function filterActionInboxItems(
  items: ActionTriageItem[],
  filter: ActionInboxFilter
): ActionTriageItem[] {
  if (filter === 'all') {
    return items.filter((i) => i.category !== 'notifications' || !i.notification?.read);
  }
  if (filter === 'approvals') {
    return items.filter((i) => i.category === 'approvals');
  }
  if (filter === 'alerts') {
    return items.filter(
      (i) => i.category === 'alerts' || i.category === 'faults' || i.category === 'ppms' || i.category === 'compliance'
    );
  }
  return items.filter((i) => i.category === 'notifications');
}
