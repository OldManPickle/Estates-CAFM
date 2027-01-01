import {
  NAV_SECTIONS,
  NAV_SECTION_MAP,
  type NavSectionDefinition,
  type NavSectionId,
  type NavigationLayoutConfig,
  createDefaultNavigationLayout,
  getNavSectionLabel,
  isNavSectionAvailable,
} from './navigationLayout';
import { canActorAccessNavSection, type RbacActorContext } from './rbac';

export type SidebarGroupId = 'operations' | 'compliance' | 'governance';

export type SidebarSubTarget =
  | { kind: 'connected-hub'; tab: 'workstreams' | 'connector-map' | 'paperwork-gate' }
  | { kind: 'assets'; action: 'all' | 'asset-360' | 'qr-stickers' }
  | { kind: 'ppm'; viewMode: 'action' | 'matrix' | 'calendar' | 'board' }
  | { kind: 'reactive'; subTab: 'pipeline' | 'board' | 'list' | 'timeline' | 'qr-page' }
  | { kind: 'contractors'; action: 'directory' | 'ptw-gate' | 'attendance-ledger' | 'magic-inbox' | 'emergency' }
  | { kind: 'job-costing'; tab: 'pos' | 'quotes' | 'spares' | 'customer' }
  | { kind: 'risk'; tab: 'overview' | 'sfg20-governance' | 'sfg20-resources' };

export interface SidebarSubItem {
  id: string;
  label: string;
  target: SidebarSubTarget;
  requiresAdminOrManager?: boolean;
  hideForEngineer?: boolean;
}

export interface SidebarNavItem {
  id: NavSectionId;
  label: string;
  description: string;
  buttonId: string;
  groupId: SidebarGroupId;
  subItems: SidebarSubItem[];
  badge?: {
    count: number;
    tone: 'neutral' | 'amber' | 'rose';
  };
}

export interface SidebarNavGroup {
  id: SidebarGroupId;
  label: string;
  items: SidebarNavItem[];
}

export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'estates_cafm_sidebar_collapsed_v1';
export const SIDEBAR_EXPANDED_ITEMS_STORAGE_KEY = 'estates_cafm_sidebar_expanded_items_v1';
export const SIDEBAR_COLLAPSED_GROUPS_STORAGE_KEY = 'estates_cafm_sidebar_collapsed_groups_v1';

const SUB_ITEMS_BY_SECTION: Partial<Record<NavSectionId, SidebarSubItem[]>> = {
  'connected-hub': [
    {
      id: 'sub-hub-workstreams',
      label: 'Workstream Canvas',
      target: { kind: 'connected-hub', tab: 'workstreams' },
    },
    {
      id: 'sub-hub-connector-map',
      label: 'Connector Map',
      target: { kind: 'connected-hub', tab: 'connector-map' },
    },
    {
      id: 'sub-hub-paperwork-gate',
      label: 'Paperwork Gate',
      target: { kind: 'connected-hub', tab: 'paperwork-gate' },
    },
  ],
  table: [
    {
      id: 'sub-assets-all',
      label: 'All Assets',
      target: { kind: 'assets', action: 'all' },
    },
    {
      id: 'sub-assets-360',
      label: 'Asset 360° & Groups',
      target: { kind: 'assets', action: 'asset-360' },
    },
    {
      id: 'sub-assets-qr',
      label: 'QR Sticker Studio',
      target: { kind: 'assets', action: 'qr-stickers' },
      hideForEngineer: true,
    },
  ],
  'ppm-schedule': [
    {
      id: 'sub-ppm-action',
      label: 'Action Board',
      target: { kind: 'ppm', viewMode: 'action' },
    },
    {
      id: 'sub-ppm-matrix',
      label: '52-Week Matrix',
      target: { kind: 'ppm', viewMode: 'matrix' },
    },
    {
      id: 'sub-ppm-calendar',
      label: 'Calendar View',
      target: { kind: 'ppm', viewMode: 'calendar' },
    },
    {
      id: 'sub-ppm-board',
      label: 'Contractor Board',
      target: { kind: 'ppm', viewMode: 'board' },
      hideForEngineer: true,
    },
  ],
  reactive: [
    {
      id: 'sub-reactive-pipeline',
      label: 'Visual Job Pipeline',
      target: { kind: 'reactive', subTab: 'pipeline' },
    },
    {
      id: 'sub-reactive-board',
      label: 'Kanban & Dispatch',
      target: { kind: 'reactive', subTab: 'board' },
    },
    {
      id: 'sub-reactive-list',
      label: 'Jobs & Callouts',
      target: { kind: 'reactive', subTab: 'list' },
    },
    {
      id: 'sub-reactive-timeline',
      label: 'Dispatch Timeline',
      target: { kind: 'reactive', subTab: 'timeline' },
      hideForEngineer: true,
    },
    {
      id: 'sub-reactive-qr',
      label: 'Occupant QR Portal',
      target: { kind: 'reactive', subTab: 'qr-page' },
      hideForEngineer: true,
    },
  ],
  contractors: [
    {
      id: 'sub-contractors-ptw',
      label: 'Permits & Sign-In Gate',
      target: { kind: 'contractors', action: 'ptw-gate' },
    },
    {
      id: 'sub-contractors-attendance',
      label: 'On-Site Log & Cost Guide',
      target: { kind: 'contractors', action: 'attendance-ledger' },
      requiresAdminOrManager: true,
    },
    {
      id: 'sub-contractors-dir',
      label: 'Vendor Directory',
      target: { kind: 'contractors', action: 'directory' },
    },
    {
      id: 'sub-contractors-inbox',
      label: 'Magic Link Inbox',
      target: { kind: 'contractors', action: 'magic-inbox' },
      requiresAdminOrManager: true,
    },
    {
      id: 'sub-contractors-emergency',
      label: '24/7 Emergency Contacts',
      target: { kind: 'contractors', action: 'emergency' },
    },
  ],
  'job-costing': [
    {
      id: 'sub-costing-pos',
      label: 'Purchase Orders',
      target: { kind: 'job-costing', tab: 'pos' },
    },
    {
      id: 'sub-costing-quotes',
      label: 'Quotes & RFQs',
      target: { kind: 'job-costing', tab: 'quotes' },
    },
    {
      id: 'sub-costing-spares',
      label: 'Spares & Stock',
      target: { kind: 'job-costing', tab: 'spares' },
    },
    {
      id: 'sub-costing-customer',
      label: 'Client Commercial View',
      target: { kind: 'job-costing', tab: 'customer' },
    },
  ],
  'risk-intelligence': [
    {
      id: 'sub-risk-overview',
      label: 'Risk Heatmap & KPIs',
      target: { kind: 'risk', tab: 'overview' },
    },
    {
      id: 'sub-risk-sfg20-gov',
      label: 'SFG20 Governance & Tailoring',
      target: { kind: 'risk', tab: 'sfg20-governance' },
    },
    {
      id: 'sub-risk-sfg20-res',
      label: 'SFG20 Resource & Sign-Off',
      target: { kind: 'risk', tab: 'sfg20-resources' },
    },
  ],
};

function mapCategoryToGroupId(category: NavSectionDefinition['category']): SidebarGroupId {
  if (category === 'Operations') return 'operations';
  if (category === 'Compliance & Suppliers') return 'compliance';
  return 'governance';
}

export interface BuildSidebarGroupsInput {
  navigationLayout?: NavigationLayoutConfig;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isDemoMode: boolean;
  rbacActor?: RbacActorContext;
  openReactiveCount?: number;
  activeCalloutsCount?: number;
  overdueAndSoonCount?: number;
  expiringDocsCount?: number;
  personalJobsOpenCount?: number;
}

/**
 * Builds the 3 collapsible sidebar navigation groups with all visible Estates CAFM modules,
 * honouring Navigation Customiser visibility/labels/order, RBAC role rules, and Super Admin gates.
 */
export function buildSidebarNavGroups(input: BuildSidebarGroupsInput): SidebarNavGroup[] {
  const layout = input.navigationLayout || createDefaultNavigationLayout();
  const hiddenSet = new Set<NavSectionId>(layout.hidden || []);

  // Preserve custom ordering from main -> dropdown -> remaining defaults
  const orderedIds: NavSectionId[] = [];
  const seen = new Set<NavSectionId>();
  const pushUnique = (id: NavSectionId) => {
    if (!seen.has(id) && NAV_SECTION_MAP[id]) {
      seen.add(id);
      orderedIds.push(id);
    }
  };
  for (const id of layout.main || []) pushUnique(id);
  for (const id of layout.dropdown || []) pushUnique(id);
  for (const def of NAV_SECTIONS) pushUnique(def.id);

  const isEngineer = input.rbacActor?.baseRole === 'engineer';
  const canManage = input.isAdmin || input.isDemoMode || input.rbacActor?.baseRole === 'admin';

  const groupBuckets: Record<SidebarGroupId, SidebarNavItem[]> = {
    operations: [],
    compliance: [],
    governance: [],
  };

  for (const id of orderedIds) {
    // Occupant QR Portal is surfaced cleanly as a direct sub-item inside Reactive & Callouts
    // so the sidebar stays tidy without losing 1-click access.
    if (id === 'occupant-portal') continue;

    const def = NAV_SECTION_MAP[id];
    if (!def) continue;

    if (hiddenSet.has(id) && !def.lockedVisible) continue;
    if (
      !isNavSectionAvailable(id, {
        isAdmin: input.isAdmin,
        isManagerOrAdmin: canManage,
        isSuperAdmin: input.isSuperAdmin,
        isDemoMode: input.isDemoMode,
        hasUser: !input.isDemoMode,
      })
    ) {
      continue;
    }
    if (input.rbacActor && !canActorAccessNavSection(id, input.rbacActor)) {
      continue;
    }

    const rawSubItems = SUB_ITEMS_BY_SECTION[id] || [];
    const subItems = rawSubItems.filter((sub) => {
      if (sub.hideForEngineer && isEngineer) return false;
      if (sub.requiresAdminOrManager && !canManage) return false;
      return true;
    });

    let badge: SidebarNavItem['badge'];
    if (id === 'reactive') {
      const count = (input.openReactiveCount || 0) + (input.activeCalloutsCount || 0);
      if (count > 0) badge = { count, tone: 'neutral' };
    } else if (id === 'document-vault') {
      if ((input.expiringDocsCount || 0) > 0) {
        badge = { count: input.expiringDocsCount || 0, tone: 'amber' };
      }
    } else if (id === 'ppm-schedule') {
      if ((input.overdueAndSoonCount || 0) > 0) {
        badge = { count: input.overdueAndSoonCount || 0, tone: 'rose' };
      }
    } else if (id === 'my-jobs') {
      if ((input.personalJobsOpenCount || 0) > 0) {
        badge = { count: input.personalJobsOpenCount || 0, tone: 'neutral' };
      }
    }

    const groupId = mapCategoryToGroupId(def.category);
    groupBuckets[groupId].push({
      id,
      label: getNavSectionLabel(id, layout.customLabels),
      description: def.description,
      buttonId: def.buttonId,
      groupId,
      subItems,
      badge,
    });
  }

  const allGroups: SidebarNavGroup[] = [
    { id: 'operations', label: 'Operations', items: groupBuckets.operations },
    { id: 'compliance', label: 'Compliance & Suppliers', items: groupBuckets.compliance },
    { id: 'governance', label: 'Governance & Admin', items: groupBuckets.governance },
  ];

  return allGroups.filter((g) => g.items.length > 0);
}

export function getTopBarPageMeta(
  activeView: string,
  navigationLayout?: NavigationLayoutConfig,
  counts?: {
    totalAssetsCount?: number;
    currentMonthPpmCount?: number;
    openReactiveCount?: number;
    activeCalloutsCount?: number;
    documentVaultCount?: number;
    contractorsCount?: number;
    purchaseOrdersCount?: number;
    personalJobsOpenCount?: number;
  }
): { title: string; countBadge?: string } {
  const layout = navigationLayout || createDefaultNavigationLayout();
  const labels = layout.customLabels;
  switch (activeView) {
    case 'home':
      return { title: 'Estates Overview' };
    case 'connected-hub':
      return { title: getNavSectionLabel('connected-hub', labels) };
    case 'table':
      return {
        title: getNavSectionLabel('table', labels),
        countBadge:
          typeof counts?.totalAssetsCount === 'number'
            ? `${counts.totalAssetsCount} Assets`
            : undefined,
      };
    case 'asset-360':
      return { title: 'Asset 360° & Groups' };
    case 'ppm-schedule':
      return {
        title: getNavSectionLabel('ppm-schedule', labels),
        countBadge:
          typeof counts?.currentMonthPpmCount === 'number' && counts.currentMonthPpmCount > 0
            ? `${counts.currentMonthPpmCount} Due This Month`
            : undefined,
      };
    case 'reactive':
    case 'callouts':
    case 'engineer-workspace': {
      const openTotal = (counts?.openReactiveCount || 0) + (counts?.activeCalloutsCount || 0);
      return {
        title:
          activeView === 'engineer-workspace'
            ? 'Engineer Workspace'
            : getNavSectionLabel('reactive', labels),
        countBadge: openTotal > 0 ? `${openTotal} Active` : undefined,
      };
    }
    case 'audit-trail':
      return { title: getNavSectionLabel('audit-trail', labels) };
    case 'document-vault':
      return {
        title: getNavSectionLabel('document-vault', labels),
        countBadge:
          typeof counts?.documentVaultCount === 'number'
            ? `${counts.documentVaultCount} Files`
            : undefined,
      };
    case 'job-costing':
      return {
        title: getNavSectionLabel('job-costing', labels),
        countBadge:
          typeof counts?.purchaseOrdersCount === 'number'
            ? `${counts.purchaseOrdersCount} POs`
            : undefined,
      };
    case 'my-jobs':
      return {
        title: getNavSectionLabel('my-jobs', labels),
        countBadge:
          typeof counts?.personalJobsOpenCount === 'number' && counts.personalJobsOpenCount > 0
            ? `${counts.personalJobsOpenCount} Open`
            : undefined,
      };
    case 'risk-intelligence':
      return { title: getNavSectionLabel('risk-intelligence', labels) };
    case 'contractors':
      return {
        title: getNavSectionLabel('contractors', labels),
        countBadge:
          typeof counts?.contractorsCount === 'number'
            ? `${counts.contractorsCount} Suppliers`
            : undefined,
      };
    case 'board-presentations':
      return { title: getNavSectionLabel('board-presentations', labels) };
    case 'helpdesk':
      return { title: getNavSectionLabel('helpdesk', labels) };
    case 'data-hub':
      return { title: getNavSectionLabel('data-hub', labels) };
    case 'changelog':
      return { title: getNavSectionLabel('changelog', labels) };
    case 'users':
      return { title: getNavSectionLabel('users', labels) };
    case 'companies':
      return { title: 'Super Admin Platform Console' };
    case 'customize-nav':
      return { title: 'Customise Navigation' };
    default:
      return { title: 'Estates CAFM' };
  }
}
