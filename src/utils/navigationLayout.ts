export type NavSectionId =
  | 'home'
  | 'connected-hub'
  | 'table'
  | 'ppm-schedule'
  | 'reactive'
  | 'audit-trail'
  | 'document-vault'
  | 'job-costing'
  | 'my-jobs'
  | 'risk-intelligence'
  | 'contractors'
  | 'occupant-portal'
  | 'board-presentations'
  | 'helpdesk'
  | 'data-hub'
  | 'changelog'
  | 'users'
  | 'companies';

export type NavZone = 'main' | 'dropdown' | 'hidden';

export interface NavSectionDefinition {
  id: NavSectionId;
  defaultLabel: string;
  description: string;
  category: 'Operations' | 'Compliance & Suppliers' | 'Governance & Admin';
  buttonId: string;
  accentTone: 'orange' | 'teal' | 'rose' | 'cyan' | 'blue' | 'emerald' | 'indigo' | 'slate';
  lockedVisible?: boolean; // Cannot be placed in 'hidden'
  requiresManagerOrAdmin?: boolean;
  requiresAdmin?: boolean;
  requiresSuperAdmin?: boolean;
  hideInDemo?: boolean;
  isAction?: boolean; // Triggers a handler rather than switching directly to a same-named view
}

export interface NavigationLayoutConfig {
  main: NavSectionId[];
  dropdown: NavSectionId[];
  hidden: NavSectionId[];
  customLabels: Partial<Record<NavSectionId, string>>;
  updatedAt: string;
}

export const NAV_SECTIONS: NavSectionDefinition[] = [
  {
    id: 'home',
    defaultLabel: 'Home',
    description: "Single-Vantage Estates Overview & Today's Priorities",
    category: 'Operations',
    buttonId: 'view-home-btn',
    accentTone: 'orange',
    lockedVisible: true,
  },
  {
    id: 'connected-hub',
    defaultLabel: 'Connected Hub',
    description: 'Visual Workstreams, Hover-to-Illuminate Connector Map & 3-Way Paperwork Gate',
    category: 'Operations',
    buttonId: 'view-connected-hub-btn',
    accentTone: 'indigo',
  },
  {
    id: 'table',
    defaultLabel: 'Asset Register',
    description: 'Equipment Asset Register & SFG20 Maintenance Tracker',
    category: 'Operations',
    buttonId: 'view-table-btn',
    accentTone: 'orange',
  },
  {
    id: 'ppm-schedule',
    defaultLabel: 'PPM Schedule',
    description: 'Rolling 12-Month PPM Schedule grouped by servicing company',
    category: 'Operations',
    buttonId: 'view-ppm-schedule-btn',
    accentTone: 'orange',
  },
  {
    id: 'reactive',
    defaultLabel: 'Reactive & Callouts',
    description: 'Unified in-house breakdowns & external contractor callouts, timers & QR intake',
    category: 'Operations',
    buttonId: 'view-reactive-btn',
    accentTone: 'teal',
  },
  {
    id: 'audit-trail',
    defaultLabel: 'Maintenance & Callout Audit Trail',
    description: 'Visual problem-asset ranking across PPM logs, Callouts & Reactives',
    category: 'Compliance & Suppliers',
    buttonId: 'view-audit-trail-btn',
    accentTone: 'rose',
  },
  {
    id: 'document-vault',
    defaultLabel: 'Certificate Vault',
    description: 'Statutory certificates, service sheets, RAMS, insurance & expiry tracking',
    category: 'Compliance & Suppliers',
    buttonId: 'view-document-vault-btn',
    accentTone: 'teal',
  },
  {
    id: 'job-costing',
    defaultLabel: 'Job Costing & POs',
    description: 'Purchase orders, contractor quotes, final invoices, budgets & Asset TCO',
    category: 'Compliance & Suppliers',
    buttonId: 'view-job-costing-btn',
    accentTone: 'emerald',
  },
  {
    id: 'my-jobs',
    defaultLabel: 'My Jobs',
    description: 'Private Personal Job Tracker (Aware, Started, Ongoing, Completed)',
    category: 'Operations',
    buttonId: 'view-my-jobs-btn',
    accentTone: 'slate',
  },
  {
    id: 'risk-intelligence',
    defaultLabel: 'Risk & Compliance',
    description: 'Estate Compliance & Risk Intelligence, BSRIA matrix & SFG20 analytics',
    category: 'Compliance & Suppliers',
    buttonId: 'view-risk-intelligence-btn',
    accentTone: 'cyan',
  },
  {
    id: 'contractors',
    defaultLabel: 'Contractors & Suppliers',
    description: 'Servicing vendor directory & 24/7 SLA contacts',
    category: 'Compliance & Suppliers',
    buttonId: 'view-contractors-btn',
    accentTone: 'blue',
  },
  {
    id: 'occupant-portal',
    defaultLabel: 'Occupant Fault Portal',
    description: 'Public QR fault intake (/report) & live tracker (/track)',
    category: 'Compliance & Suppliers',
    buttonId: 'view-occupant-portal-btn',
    accentTone: 'orange',
    isAction: true,
  },
  {
    id: 'board-presentations',
    defaultLabel: 'Board Presentations',
    description: 'Monthly & Annual Board Compliance Pack Studio, Live Deck & 16:9 PDF',
    category: 'Governance & Admin',
    buttonId: 'view-board-presentations-btn',
    accentTone: 'orange',
    requiresManagerOrAdmin: true,
  },
  {
    id: 'helpdesk',
    defaultLabel: 'Helpdesk & Guides',
    description: 'Full visual manual with screenshots, every button & connection, and Gemini AI help',
    category: 'Governance & Admin',
    buttonId: 'view-helpdesk-btn',
    accentTone: 'orange',
  },
  {
    id: 'data-hub',
    defaultLabel: 'Data Hub',
    description: 'Smart ingestion, templates, scoped exports & compliance audit packs',
    category: 'Governance & Admin',
    buttonId: 'view-data-hub-btn',
    accentTone: 'blue',
  },
  {
    id: 'changelog',
    defaultLabel: 'Change Log',
    description: 'CAFM audit history & shared activity stream',
    category: 'Governance & Admin',
    buttonId: 'view-changelog-btn',
    accentTone: 'blue',
  },
  {
    id: 'users',
    defaultLabel: 'Users & Backups',
    description: 'Company Admin: 3-slot database backups, billing & team access',
    category: 'Governance & Admin',
    buttonId: 'view-admin-users-btn',
    accentTone: 'emerald',
    requiresAdmin: true,
  },
  {
    id: 'companies',
    defaultLabel: 'Super Admin',
    description: 'Platform control, MRR, PIN resets & companies',
    category: 'Governance & Admin',
    buttonId: 'view-superadmin-companies-btn',
    accentTone: 'indigo',
    requiresSuperAdmin: true,
    hideInDemo: true,
  },
];

export const NAV_SECTION_MAP: Record<NavSectionId, NavSectionDefinition> = NAV_SECTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<NavSectionId, NavSectionDefinition>
);

export const DEFAULT_MAIN_BAR_IDS: NavSectionId[] = [
  'home',
  'connected-hub',
  'table',
  'ppm-schedule',
  'reactive',
  'board-presentations',
];

export const DEFAULT_DROPDOWN_IDS: NavSectionId[] = [
  'document-vault',
  'job-costing',
  'audit-trail',
  'my-jobs',
  'risk-intelligence',
  'contractors',
  'occupant-portal',
  'helpdesk',
  'data-hub',
  'changelog',
  'users',
  'companies',
];

export const DEFAULT_HIDDEN_IDS: NavSectionId[] = [];

const VALID_NAV_IDS = new Set<NavSectionId>(NAV_SECTIONS.map((s) => s.id));
const STORAGE_PREFIX = 'estates_cafm_nav_layout_v3_';

export function createDefaultNavigationLayout(): NavigationLayoutConfig {
  return {
    main: [...DEFAULT_MAIN_BAR_IDS],
    dropdown: [...DEFAULT_DROPDOWN_IDS],
    hidden: [...DEFAULT_HIDDEN_IDS],
    customLabels: {},
    updatedAt: new Date().toISOString(),
  };
}

export function createCompactNavigationLayout(): NavigationLayoutConfig {
  return {
    main: ['home', 'connected-hub', 'table', 'ppm-schedule', 'reactive', 'board-presentations'],
    dropdown: [
      'document-vault',
      'job-costing',
      'audit-trail',
      'my-jobs',
      'risk-intelligence',
      'contractors',
      'occupant-portal',
      'helpdesk',
      'data-hub',
      'changelog',
      'users',
      'companies',
    ],
    hidden: [],
    customLabels: {},
    updatedAt: new Date().toISOString(),
  };
}

export function getNavSectionLabel(
  id: NavSectionId,
  customLabels?: Partial<Record<NavSectionId, string>>
): string {
  const override = customLabels?.[id]?.trim();
  if (override) return override;
  return NAV_SECTION_MAP[id]?.defaultLabel || id;
}

export function isNavSectionAvailable(
  id: NavSectionId,
  ctx: {
    isAdmin: boolean;
    isManagerOrAdmin?: boolean;
    isSuperAdmin: boolean;
    isDemoMode: boolean;
    hasUser: boolean;
    hasOccupantPortal?: boolean;
    hasBoardPack?: boolean;
  }
): boolean {
  const def = NAV_SECTION_MAP[id];
  if (!def) return false;
  if (def.hideInDemo && ctx.isDemoMode) return false;
  if (def.requiresSuperAdmin && (!ctx.hasUser || !ctx.isSuperAdmin)) return false;
  if (def.requiresManagerOrAdmin && !ctx.isManagerOrAdmin && !ctx.isAdmin && !ctx.isDemoMode) return false;
  if (def.requiresAdmin && !ctx.isAdmin && !ctx.isDemoMode) return false;
  if (id === 'occupant-portal' && ctx.hasOccupantPortal === false) return false;
  if (id === 'board-presentations' && ctx.hasBoardPack === false) return false;
  return true;
}

/**
 * Ensures every valid NavSectionId appears in exactly one zone, protects 'home'
 * from being hidden, and sanitizes custom label strings.
 */
export function normalizeNavigationLayout(
  raw: Partial<NavigationLayoutConfig> | null | undefined
): NavigationLayoutConfig {
  if (!raw || typeof raw !== 'object') {
    return createDefaultNavigationLayout();
  }

  const seen = new Set<NavSectionId>();
  const sanitizeList = (list: unknown): NavSectionId[] => {
    if (!Array.isArray(list)) return [];
    const result: NavSectionId[] = [];
    for (const item of list) {
      if (typeof item === 'string' && VALID_NAV_IDS.has(item as NavSectionId)) {
        const id = item as NavSectionId;
        if (!seen.has(id)) {
          seen.add(id);
          result.push(id);
        }
      }
    }
    return result;
  };

  const main = sanitizeList(raw.main);
  const dropdown = sanitizeList(raw.dropdown);
  const hidden = sanitizeList(raw.hidden).filter((id) => {
    if (NAV_SECTION_MAP[id]?.lockedVisible) {
      main.unshift(id);
      return false;
    }
    return true;
  });

  // Ensure any newly introduced or missing sections are placed in their default zone
  for (const id of DEFAULT_MAIN_BAR_IDS) {
    if (!seen.has(id)) {
      seen.add(id);
      main.push(id);
    }
  }
  for (const id of DEFAULT_DROPDOWN_IDS) {
    if (!seen.has(id)) {
      seen.add(id);
      dropdown.push(id);
    }
  }

  // Guarantee at least one item stays in the Main Navigation Bar
  if (main.length === 0) {
    const homeIdxDropdown = dropdown.indexOf('home');
    if (homeIdxDropdown >= 0) {
      dropdown.splice(homeIdxDropdown, 1);
      main.push('home');
    } else if (dropdown.length > 0) {
      main.push(dropdown.shift()!);
    } else if (hidden.length > 0) {
      main.push(hidden.shift()!);
    } else {
      main.push('home');
    }
  }

  const customLabels: Partial<Record<NavSectionId, string>> = {};
  if (raw.customLabels && typeof raw.customLabels === 'object') {
    for (const [key, val] of Object.entries(raw.customLabels)) {
      if (VALID_NAV_IDS.has(key as NavSectionId) && typeof val === 'string') {
        const trimmed = val.trim().slice(0, 28);
        if (trimmed && trimmed !== NAV_SECTION_MAP[key as NavSectionId].defaultLabel) {
          customLabels[key as NavSectionId] = trimmed;
        }
      }
    }
  }

  return {
    main,
    dropdown,
    hidden,
    customLabels,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function getStorageKey(userScopeKey: string): string {
  const safe = (userScopeKey || 'default').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return `${STORAGE_PREFIX}${safe}`;
}

export function loadNavigationLayout(userScopeKey: string): NavigationLayoutConfig {
  try {
    if (typeof localStorage === 'undefined') {
      return createDefaultNavigationLayout();
    }
    const raw = localStorage.getItem(getStorageKey(userScopeKey));
    if (!raw) {
      return createDefaultNavigationLayout();
    }
    return normalizeNavigationLayout(JSON.parse(raw));
  } catch {
    return createDefaultNavigationLayout();
  }
}

export function saveNavigationLayout(userScopeKey: string, config: NavigationLayoutConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(getStorageKey(userScopeKey), JSON.stringify(config));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/**
 * Pure helper to move or reorder a section across or within navigation zones.
 */
export function moveNavSection(
  config: NavigationLayoutConfig,
  sectionId: NavSectionId,
  targetZone: NavZone,
  targetIndex?: number
): NavigationLayoutConfig {
  const def = NAV_SECTION_MAP[sectionId];
  if (!def) return config;

  // Prevent hiding locked sections (Home)
  if (targetZone === 'hidden' && def.lockedVisible) {
    return config;
  }

  const next: NavigationLayoutConfig = {
    main: [...config.main],
    dropdown: [...config.dropdown],
    hidden: [...config.hidden],
    customLabels: { ...config.customLabels },
    updatedAt: new Date().toISOString(),
  };

  // Determine source zone & index
  const zones: NavZone[] = ['main', 'dropdown', 'hidden'];
  let sourceZone: NavZone | null = null;
  let sourceIndex = -1;
  for (const z of zones) {
    const idx = next[z].indexOf(sectionId);
    if (idx !== -1) {
      sourceZone = z;
      sourceIndex = idx;
      break;
    }
  }
  if (!sourceZone) return config;

  // Prevent emptying the Main Navigation Bar completely
  if (sourceZone === 'main' && targetZone !== 'main' && next.main.length <= 1) {
    return config;
  }

  // Remove from source
  next[sourceZone].splice(sourceIndex, 1);

  // Compute safe insertion index in target zone
  const destList = next[targetZone];
  let insertAt = targetIndex === undefined ? destList.length : targetIndex;
  if (sourceZone === targetZone && targetIndex !== undefined && sourceIndex < targetIndex) {
    insertAt = Math.max(0, targetIndex - 1);
  }
  insertAt = Math.max(0, Math.min(destList.length, insertAt));

  destList.splice(insertAt, 0, sectionId);
  return next;
}

export function isDefaultNavigationLayout(config: NavigationLayoutConfig): boolean {
  const hasCustomLabels = Object.keys(config.customLabels || {}).length > 0;
  if (hasCustomLabels) return false;
  if (config.hidden.length !== DEFAULT_HIDDEN_IDS.length) return false;
  if (config.main.length !== DEFAULT_MAIN_BAR_IDS.length) return false;
  if (config.dropdown.length !== DEFAULT_DROPDOWN_IDS.length) return false;
  for (let i = 0; i < DEFAULT_MAIN_BAR_IDS.length; i++) {
    if (config.main[i] !== DEFAULT_MAIN_BAR_IDS[i]) return false;
  }
  for (let i = 0; i < DEFAULT_DROPDOWN_IDS.length; i++) {
    if (config.dropdown[i] !== DEFAULT_DROPDOWN_IDS[i]) return false;
  }
  return true;
}
