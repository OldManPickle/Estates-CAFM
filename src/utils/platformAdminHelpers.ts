import type {
  CompanyRecord,
  PlatformAssetBlueprint,
  PlatformBroadcast,
  PlatformGlobalSettings,
  PlatformPpmTemplate,
  PlatformRoleTemplate,
  RoleTemplatePermissionKey,
  TenantFeatureFlags,
} from '../types';

export type TenantLifecycleBadge = 'Active' | 'Trial' | 'Past Due' | 'Suspended';

export function deriveTenantLifecycleStatus(company: CompanyRecord): TenantLifecycleBadge {
  if (company.status === 'suspended') return 'Suspended';
  if (company.subscriptionStatus === 'past_due' || company.subscriptionStatus === 'unpaid') {
    return 'Past Due';
  }
  if (
    company.subscriptionStatus === 'trialing' ||
    company.planTier === 'trial' ||
    (Boolean(company.trialEndsAt) && company.subscriptionStatus !== 'active')
  ) {
    return 'Trial';
  }
  return 'Active';
}

export function getEffectiveSeatCapacity(company: CompanyRecord, nowMs = Date.now()): {
  paidSeats: number;
  activeGraceSeats: number;
  totalCapacity: number;
  graceExpired: boolean;
} {
  const paidSeats = typeof company.seatCount === 'number' && company.seatCount > 0 ? company.seatCount : 0;
  const rawGrace =
    typeof company.graceSeatOverride === 'number' && company.graceSeatOverride > 0
      ? company.graceSeatOverride
      : 0;
  let graceExpired = false;
  let activeGraceSeats = rawGrace;

  if (rawGrace > 0 && company.graceSeatOverrideExpiresAt) {
    const expMs = Date.parse(company.graceSeatOverrideExpiresAt);
    if (!Number.isNaN(expMs) && expMs < nowMs) {
      graceExpired = true;
      activeGraceSeats = 0;
    }
  }

  return {
    paidSeats,
    activeGraceSeats,
    totalCapacity: paidSeats + activeGraceSeats,
    graceExpired,
  };
}

export function buildStripeCustomerDashboardUrl(
  stripeCustomerId?: string | null,
  stripeMode: 'live' | 'test' = 'test'
): string | null {
  const id = (stripeCustomerId || '').trim();
  if (!id || !id.startsWith('cus_')) return null;
  return stripeMode === 'live'
    ? `https://dashboard.stripe.com/customers/${encodeURIComponent(id)}`
    : `https://dashboard.stripe.com/test/customers/${encodeURIComponent(id)}`;
}

export function bumpTemplateMinorVersion(version: string): string {
  const cleaned = (version || 'v1.0').trim();
  const match = cleaned.match(/^v?(\d+)\.(\d+)$/i);
  if (!match) return 'v1.1';
  const major = Number(match[1]);
  const minor = Number(match[2]) + 1;
  return `v${major}.${minor}`;
}

export function filterActiveBroadcastsForContext(
  broadcasts: PlatformBroadcast[],
  context: {
    companyId?: string | null;
    isCompanyAdmin: boolean;
    nowMs?: number;
  }
): PlatformBroadcast[] {
  const now = context.nowMs ?? Date.now();
  return broadcasts.filter((b) => {
    if (!b.isActive) return false;
    if (b.startsAt) {
      const startMs = Date.parse(b.startsAt);
      if (!Number.isNaN(startMs) && startMs > now) return false;
    }
    if (b.endsAt) {
      const endMs = Date.parse(b.endsAt);
      if (!Number.isNaN(endMs) && endMs < now) return false;
    }
    if (b.targetType === 'all') return true;
    if (b.targetType === 'tenant_admins') return context.isCompanyAdmin;
    if (b.targetType === 'specific_tenant') {
      return Boolean(context.companyId && b.targetTenantId === context.companyId);
    }
    return false;
  });
}

export const FEATURE_FLAG_CATALOG: Array<{
  key: keyof TenantFeatureFlags;
  label: string;
  description: string;
  defaultEnabled: boolean;
}> = [
  {
    key: 'qrReactivePortal',
    label: 'QR Reactive Fault Portal',
    description: 'Branded occupant QR fault reporting & public tracking links',
    defaultEnabled: true,
  },
  {
    key: 'poModule',
    label: 'Purchase Orders & Job Costing',
    description: 'PO approvals, cost-code budgets, quotes & invoice variance',
    defaultEnabled: true,
  },
  {
    key: 'contractorPortal',
    label: 'Contractor Magic-Link Portal',
    description: 'Zero-login contractor certificate, RAMS, quote & ETA uploads',
    defaultEnabled: true,
  },
  {
    key: 'documentVault',
    label: 'Certificate & Document Vault',
    description: 'Cloud statutory certificate register & expiry compliance tracking',
    defaultEnabled: true,
  },
  {
    key: 'betaModules',
    label: 'Beta Modules & AI Forecasting',
    description: 'Early-access lifecycle cost forecasting and experimental views',
    defaultEnabled: false,
  },
];

export function resolveEffectiveFeatureFlags(
  globalSettings: PlatformGlobalSettings | null | undefined,
  company: CompanyRecord | null | undefined
): Record<keyof TenantFeatureFlags, boolean> {
  const result = {} as Record<keyof TenantFeatureFlags, boolean>;
  for (const item of FEATURE_FLAG_CATALOG) {
    const tenantOverride = company?.featureFlags?.[item.key];
    if (typeof tenantOverride === 'boolean') {
      result[item.key] = tenantOverride;
      continue;
    }
    const globalCfg = globalSettings?.featureFlags?.[item.key];
    if (globalCfg) {
      result[item.key] =
        Boolean(globalCfg.enabledGlobally) ||
        Boolean(company?.id && globalCfg.canaryTenantId === company.id);
    } else {
      result[item.key] = item.defaultEnabled;
    }
  }
  return result;
}

export interface StagedImportRow {
  rowNumber: number;
  assetCode: string;
  assetDescription: string;
  building: string;
  location: string;
  assetSystem: string;
  ppmFrequency: string;
  sfg20Code: string;
  valid: boolean;
  errors: string[];
}

export interface StagedImportResult {
  rows: StagedImportRow[];
  validCount: number;
  invalidCount: number;
  parseError?: string;
}

function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

export function parseAndValidateStagingImport(
  rawText: string,
  format: 'csv' | 'json'
): StagedImportResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { rows: [], validCount: 0, invalidCount: 0, parseError: 'Input file is empty.' };
  }

  let rawObjects: Array<Record<string, unknown>> = [];
  try {
    if (format === 'json') {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.assets)
          ? parsed.assets
          : null;
      if (!list) {
        return {
          rows: [],
          validCount: 0,
          invalidCount: 0,
          parseError: 'JSON must be an array of asset objects or an object containing an "assets" array.',
        };
      }
      rawObjects = list as Array<Record<string, unknown>>;
    } else {
      const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        return {
          rows: [],
          validCount: 0,
          invalidCount: 0,
          parseError: 'CSV must contain a header row and at least one data row.',
        };
      }
      const headers = splitCsvLine(lines[0]).map((h) =>
        h.toLowerCase().replace(/[^a-z0-9]/g, '')
      );
      for (let i = 1; i < lines.length; i += 1) {
        const values = splitCsvLine(lines[i]);
        const obj: Record<string, unknown> = {};
        headers.forEach((h, idx) => {
          obj[h] = values[idx] ?? '';
        });
        rawObjects.push(obj);
      }
    }
  } catch (err) {
    return {
      rows: [],
      validCount: 0,
      invalidCount: 0,
      parseError: err instanceof Error ? err.message : 'Unable to parse input.',
    };
  }

  const seenCodes = new Set<string>();
  const rows: StagedImportRow[] = rawObjects.slice(0, 500).map((item, idx) => {
    const pick = (...keys: string[]): string => {
      for (const k of keys) {
        const direct = item[k];
        if (typeof direct === 'string' && direct.trim()) return direct.trim();
        const lowerKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
        const normalized = item[lowerKey];
        if (typeof normalized === 'string' && normalized.trim()) return normalized.trim();
      }
      return '';
    };

    const assetCode = pick('assetCode', 'asset_code', 'code', 'tag');
    const assetDescription = pick('assetDescription', 'asset_description', 'description', 'name');
    const building = pick('building', 'site', 'block');
    const location = pick('location', 'room', 'floor') || 'General Plant';
    const assetSystem = pick('assetSystem', 'asset_system', 'system', 'category') || 'Mechanical';
    const ppmFrequency = pick('ppmFrequency', 'ppm_frequency', 'frequency') || 'Annual';
    const sfg20Code = pick('sfg20Code', 'sfg20_code', 'sfg20');

    const errors: string[] = [];
    if (!assetCode) errors.push('Missing assetCode');
    if (!assetDescription) errors.push('Missing assetDescription');
    if (!building) errors.push('Missing building/location');
    if (assetCode) {
      const upper = assetCode.toUpperCase();
      if (seenCodes.has(upper)) errors.push(`Duplicate assetCode (${upper})`);
      seenCodes.add(upper);
    }

    return {
      rowNumber: idx + 1,
      assetCode,
      assetDescription,
      building,
      location,
      assetSystem,
      ppmFrequency,
      sfg20Code,
      valid: errors.length === 0,
      errors,
    };
  });

  const validCount = rows.filter((r) => r.valid).length;
  return {
    rows,
    validCount,
    invalidCount: rows.length - validCount,
  };
}

export const ROLE_PERMISSION_LABELS: Array<{
  key: RoleTemplatePermissionKey;
  label: string;
  shortLabel: string;
}> = [
  { key: 'viewAssets', label: 'View Assets & Compliance', shortLabel: 'View' },
  { key: 'editAssets', label: 'Create & Edit Assets', shortLabel: 'Edit Assets' },
  { key: 'completePpms', label: 'Complete PPM Checklists', shortLabel: 'PPMs' },
  { key: 'manageReactiveJobs', label: 'Dispatch Reactive Jobs', shortLabel: 'Jobs' },
  { key: 'manageContractors', label: 'Manage Contractors', shortLabel: 'Contractors' },
  { key: 'managePurchaseOrders', label: 'Approve POs & Budgets', shortLabel: 'POs' },
  { key: 'manageDocuments', label: 'Upload & Delete Certs', shortLabel: 'Vault' },
  { key: 'manageUsers', label: 'Manage Team & Billing', shortLabel: 'Users' },
  { key: 'exportData', label: 'Export Audits & Backups', shortLabel: 'Export' },
];

export const DEFAULT_ROLE_TEMPLATES: PlatformRoleTemplate[] = [
  {
    id: 'company_admin',
    displayName: 'Admin',
    internalRole: 'company_admin',
    description: 'Full tenant control including users, Stripe seats, POs, assets, and exports.',
    permissions: {
      viewAssets: true,
      editAssets: true,
      completePpms: true,
      manageReactiveJobs: true,
      manageContractors: true,
      managePurchaseOrders: true,
      manageDocuments: true,
      manageUsers: true,
      exportData: true,
    },
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'manager',
    displayName: 'Supervisor',
    internalRole: 'manager',
    description: 'Estates Supervisor / Manager overseeing PPM schedules, work orders, and contractors.',
    permissions: {
      viewAssets: true,
      editAssets: true,
      completePpms: true,
      manageReactiveJobs: true,
      manageContractors: true,
      managePurchaseOrders: true,
      manageDocuments: true,
      manageUsers: false,
      exportData: true,
    },
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'engineer',
    displayName: 'Technician',
    internalRole: 'engineer',
    description: 'Field Engineer / Technician completing PPMs, reactive callouts, and uploading certificates.',
    permissions: {
      viewAssets: true,
      editAssets: false,
      completePpms: true,
      manageReactiveJobs: true,
      manageContractors: false,
      managePurchaseOrders: false,
      manageDocuments: true,
      manageUsers: false,
      exportData: false,
    },
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'standard',
    displayName: 'Requester',
    internalRole: 'standard',
    description: 'Standard staff / requester with read visibility and reactive issue logging.',
    permissions: {
      viewAssets: true,
      editAssets: false,
      completePpms: false,
      manageReactiveJobs: false,
      manageContractors: false,
      managePurchaseOrders: false,
      manageDocuments: false,
      manageUsers: false,
      exportData: false,
    },
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_MASTER_PPM_TEMPLATES: PlatformPpmTemplate[] = [
  {
    id: 'tpl-l8-legionella-monthly',
    code: 'L8-HSG274-M',
    title: 'Statutory L8 Legionella Sentinel Temperature Checks',
    category: 'Statutory Water (L8 / HSG274)',
    sfg20Tier: 'Statutory',
    frequency: 'Monthly',
    version: 'v1.0',
    estimatedMinutes: 45,
    checklistItems: [
      'Verify hot water sentinel outlet reaches >= 50°C within 1 minute (55°C in healthcare)',
      'Verify cold water sentinel outlet remains <= 20°C after 2 minutes running',
      'Check calorifier flow >= 60°C and return >= 50°C',
      'Record thermometer calibration ID and log any non-conformances for remedial flush',
    ],
    regulatoryNotes: 'HSE ACOP L8 & HSG274 Part 2 statutory duty of care.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tpl-bs5839-fire-alarm-weekly',
    code: 'BS5839-1-W',
    title: 'BS 5839-1 Weekly Fire Alarm Call-Point Test',
    category: 'Fire Safety (BS 5839-1)',
    sfg20Tier: 'Statutory',
    frequency: 'Weekly',
    version: 'v1.0',
    estimatedMinutes: 20,
    checklistItems: [
      'Notify ARC / monitoring station and building occupants prior to activation',
      'Operate rotating Manual Call Point (MCP) using test key',
      'Confirm panel zone indication, sounder audibility, and door mag-lock release',
      'Reset panel, verify normal quiescent green state, and sign Fire Log Book',
    ],
    regulatoryNotes: 'Regulatory Reform (Fire Safety) Order 2005 & BS 5839-1:2017.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tpl-cp12-gas-safety-annual',
    code: 'CP12-GAS-A',
    title: 'Annual Commercial Gas Safety Inspection & Flue Analysis (CP12 / CP16)',
    category: 'Gas Safety (CP12 / IGEM)',
    sfg20Tier: 'Statutory',
    frequency: 'Annual',
    version: 'v1.0',
    estimatedMinutes: 90,
    checklistItems: [
      'Verify Gas Safe Register ID & commercial competency endorsements',
      'Carry out gas tightness test, burner pressure & flue gas combustion analysis',
      'Test emergency shut-off valve (ESOV), gas interlock & plantroom ventilation',
      'Upload signed CP12 / CP16 Commercial Gas Safety Certificate to Document Vault',
    ],
    regulatoryNotes: 'Gas Safety (Installation and Use) Regulations 1998.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'tpl-sfg20-ahu-quarterly',
    code: 'SFG20-03-01',
    title: 'SFG20 Air Handling Unit (AHU) Filter, Belt & Coil Service',
    category: 'HVAC / SFG20',
    sfg20Tier: 'Mandatory',
    frequency: 'Quarterly',
    version: 'v1.0',
    estimatedMinutes: 60,
    checklistItems: [
      'Isolate AHU safely and inspect panel/bag filter differential pressure gauges',
      'Check fan drive belts, pulley alignment, and bearing noise/vibration',
      'Inspect condensate drip tray & drain trap; clear debris and check for standing water',
      'Verify frost coil, actuator damper travel, and BMS setpoints',
    ],
    regulatoryNotes: 'Aligned to SFG20-03 Air Handling Units core maintenance regime.',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_ASSET_BLUEPRINTS: PlatformAssetBlueprint[] = [
  {
    id: 'bp-ahu',
    name: 'Air Handling Unit (AHU)',
    categoryCode: 'AHU',
    assetSystem: 'HVAC / Ventilation',
    defaultSfg20Code: '03-01',
    defaultSfg20Tier: 'Mandatory',
    expectedLifespanYears: 20,
    customFields: [
      { key: 'airflowM3s', label: 'Design Airflow', type: 'number', unit: 'm³/s' },
      { key: 'filterGrade', label: 'Filter Grade', type: 'text', required: true },
      { key: 'heatRecoveryType', label: 'Heat Recovery Type', type: 'text' },
    ],
    notes: 'Standard CIBSE Guide M 20-year economic life.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bp-boiler',
    name: 'Commercial Gas Boiler',
    categoryCode: 'BLR',
    assetSystem: 'Heating & Hot Water',
    defaultSfg20Code: '05-01',
    defaultSfg20Tier: 'Statutory',
    expectedLifespanYears: 15,
    customFields: [
      { key: 'thermalOutputKw', label: 'Thermal Output', type: 'number', unit: 'kW', required: true },
      { key: 'fuelType', label: 'Fuel Type', type: 'text', required: true },
      { key: 'flueType', label: 'Flue Arrangement', type: 'text' },
    ],
    notes: 'Requires annual Gas Safe CP12/CP16 certification.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bp-pump',
    name: 'Boosted Cold Water / Heating Pump',
    categoryCode: 'PMP',
    assetSystem: 'Water Systems',
    defaultSfg20Code: '39-01',
    defaultSfg20Tier: 'Mandatory',
    expectedLifespanYears: 15,
    customFields: [
      { key: 'dutyConfig', label: 'Duty / Standby Config', type: 'text', required: true },
      { key: 'motorRatingKw', label: 'Motor Power', type: 'number', unit: 'kW' },
      { key: 'headBar', label: 'Operating Pressure', type: 'number', unit: 'bar' },
    ],
    notes: 'Verify mechanical seals and inverter fault logs quarterly.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'bp-fire-panel',
    name: 'Addressable Fire Alarm Control Panel',
    categoryCode: 'FACP',
    assetSystem: 'Fire & Life Safety',
    defaultSfg20Code: '16-01',
    defaultSfg20Tier: 'Statutory',
    expectedLifespanYears: 12,
    customFields: [
      { key: 'loopCount', label: 'Addressable Loops', type: 'number', required: true },
      { key: 'categoryStandard', label: 'BS 5839 Category (L1-L5/M)', type: 'text', required: true },
      { key: 'batteryInstallDate', label: 'Standby Battery Replaced', type: 'date' },
    ],
    notes: 'Subject to weekly call-point test and bi-annual BS 5839-1 servicing.',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_GLOBAL_SETTINGS: PlatformGlobalSettings = {
  id: 'global',
  maintenanceMode: false,
  maintenanceMessage:
    'Scheduled platform maintenance is in progress. Estates CAFM is temporarily in read-only mode — your data is safe and editing will resume shortly.',
  featureFlags: {
    qrReactivePortal: { enabledGlobally: true, canaryTenantId: null },
    poModule: { enabledGlobally: true, canaryTenantId: null },
    contractorPortal: { enabledGlobally: true, canaryTenantId: null },
    documentVault: { enabledGlobally: true, canaryTenantId: null },
    betaModules: { enabledGlobally: false, canaryTenantId: null },
  },
  updatedAt: '2026-01-01T00:00:00.000Z',
};
