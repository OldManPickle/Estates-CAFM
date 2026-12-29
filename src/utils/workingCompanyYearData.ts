import type {
  AssetItem,
  AssetPpmRegime,
  BSRIARisk,
  CalloutPriority,
  CalloutRecord,
  CalloutStatus,
  CompanyRecord,
  ComplianceDocument,
  ContractorContract,
  ContractorSupplier,
  ContractorTrade,
  CostCodeBudget,
  MaintenanceLogEntry,
  ManagedTeamMember,
  PPMFrequency,
  PurchaseOrderLineItem,
  PurchaseOrderRecord,
  PurchaseOrderStatus,
  SessionChangeLogEntry,
  SFG20Tier,
} from '../types';
import type { ReactiveBreakdownJob } from '../types/reactiveJob';
import type { PublicFaultCategory } from '../types/tenantPortal';
import { suggestDefaultRegimesForAsset } from '../data/sfg20ChecklistTemplates';
import { syncContractorWithContracts } from './contractorContracts';
import {
  buildRulesCompliantReactiveJob,
  getMonthWindowContext,
  normalizeAssetsPpmList,
} from './jobCompletionRules';
import { calculateNextDueDateFromFrequency, isAssetInactiveForPpm } from './ppmCompletion';
import { sanitizeDocId } from './storage';
import { formatTeamUsernameFromName, teamMemberDocIdFromUsername } from './userAuth';

export interface WorkingCompanyYearInput {
  company: CompanyRecord;
  existingUsers: ManagedTeamMember[];
  existingContractors: ContractorSupplier[];
  existingAssets: AssetItem[];
  existingCallouts: CalloutRecord[];
  existingReactiveJobs: ReactiveBreakdownJob[];
  existingPpmRegimes: AssetPpmRegime[];
  existingPurchaseOrders: PurchaseOrderRecord[];
  existingCostCodes: CostCodeBudget[];
  existingDocuments: ComplianceDocument[];
  existingChangeLogs: SessionChangeLogEntry[];
  referenceDate?: Date;
}

export interface WorkingCompanyYearOutput {
  year: number;
  users: ManagedTeamMember[];
  addedUsers: ManagedTeamMember[];
  contractors: ContractorSupplier[];
  changedContractors: ContractorSupplier[];
  assets: AssetItem[];
  changedAssets: AssetItem[];
  ppmLogsAdded: number;
  ppmRegimes: AssetPpmRegime[];
  addedPpmRegimes: AssetPpmRegime[];
  callouts: CalloutRecord[];
  addedCallouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  addedReactiveJobs: ReactiveBreakdownJob[];
  costCodes: CostCodeBudget[];
  addedCostCodes: CostCodeBudget[];
  purchaseOrders: PurchaseOrderRecord[];
  addedPurchaseOrders: PurchaseOrderRecord[];
  documents: ComplianceDocument[];
  addedDocuments: ComplianceDocument[];
  changeLogs: SessionChangeLogEntry[];
  addedChangeLogs: SessionChangeLogEntry[];
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function companyPrefixFromRecord(company: CompanyRecord): string {
  const cleaned = (company.code || company.name || company.id || 'EST')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  return cleaned.length >= 2 ? cleaned : 'EST';
}

function formatYmd(year: number, month1To12: number, day: number): string {
  const safeMonth = Math.max(1, Math.min(12, month1To12));
  const lastDay = new Date(year, safeMonth, 0).getDate();
  const safeDay = Math.max(1, Math.min(lastDay, day));
  return `${year}-${String(safeMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function addDaysYmd(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate.getTime());
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + deltaDays);
  return formatYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function toIsoAtHour(ymd: string, hourUtc: number, minuteUtc = 15): string {
  return `${ymd}T${String(hourUtc).padStart(2, '0')}:${String(minuteUtc).padStart(2, '0')}:00.000Z`;
}

function formatUkTimestamp(ymd: string, hour = 10, minute = 15): string {
  const dt = new Date(toIsoAtHour(ymd, hour, minute));
  if (Number.isNaN(dt.getTime())) return ymd;
  return dt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildDefaultCostCodesForYear(orgId: string, year: number, nowIso: string): CostCodeBudget[] {
  const defs: Array<{ code: string; name: string; budget: number; notes: string }> = [
    {
      code: '6100',
      name: 'Statutory PPM Contracts',
      budget: 52000,
      notes: `Annual SFG20 statutory & mandatory servicing agreements (${year}).`,
    },
    {
      code: '6200',
      name: 'Reactive Repairs & Callouts',
      budget: 28000,
      notes: 'Unplanned fault callouts, emergency attendances, and breakdown remedials.',
    },
    {
      code: '6300',
      name: 'Heating, Boilers & HVAC',
      budget: 34000,
      notes: 'Commercial boilers, chillers, AHUs, F-Gas compliance, and BMS controls.',
    },
    {
      code: '6400',
      name: 'Fire & Life Safety Systems',
      budget: 22000,
      notes: 'BS 5839 fire panels, AOV smoke vents, dry risers, and emergency lighting.',
    },
    {
      code: '6500',
      name: 'Lifts & Vertical Transport',
      budget: 19500,
      notes: 'Passenger/goods lift servicing, LOLER examinations, and safety remedials.',
    },
    {
      code: '6600',
      name: 'Water Hygiene & L8 Compliance',
      budget: 14500,
      notes: 'ACOP L8 legionella monitoring, TMV3 servicing, and CWST chlorination.',
    },
  ];

  return defs.map((d) => ({
    id: sanitizeDocId(`cc-${d.code}`),
    orgId,
    code: d.code,
    name: d.name,
    annualBudget: d.budget,
    notes: d.notes,
    updatedAt: nowIso,
  }));
}

const DEFAULT_TEAM_POOLS: Array<{
  name: string;
  role: 'company_admin' | 'manager' | 'engineer' | 'standard';
  jobTitle: string;
}> = [
  { name: 'Charlotte Hughes', role: 'company_admin', jobTitle: 'Head of Estates & Facilities' },
  { name: 'Marcus Reid', role: 'manager', jobTitle: 'Estates Operations Manager' },
  { name: 'Devon Patel', role: 'engineer', jobTitle: 'Lead Mechanical & HVAC Engineer' },
  { name: 'Callum Fraser', role: 'engineer', jobTitle: 'Electrical & Life Safety Engineer' },
  { name: 'Hannah Clarke', role: 'standard', jobTitle: 'Compliance & Helpdesk Coordinator' },
];

const DEFAULT_CONTRACTOR_TEMPLATES: Array<{
  suffix: string;
  companyName: string;
  tradeCategory: ContractorTrade;
  primaryContactName: string;
  domain: string;
  address: string;
  slaLevel: string;
  scopeSummary: string;
  notes: string;
}> = [
  {
    suffix: 'HVAC',
    companyName: 'Apex Climate & Heating Services Ltd',
    tradeCategory: 'HVAC',
    primaryContactName: 'Martin Gallagher',
    domain: 'apexclimate-fm.co.uk',
    address: 'Unit 14, Enterprise Park, London E14 9XP',
    slaLevel: 'Gold - 2hr Emergency / 24hr Urgent',
    scopeSummary: 'Commercial boilers, chillers, AHUs, F-Gas leak checks, and Gas Safe CP15.',
    notes: 'Gas Safe & F-Gas registered commercial HVAC maintenance partner.',
  },
  {
    suffix: 'ELEC',
    companyName: 'Thameside Switchgear & Electrical Ltd',
    tradeCategory: 'Electrical',
    primaryContactName: 'Rebecca Vance',
    domain: 'thameside-elec.co.uk',
    address: '42 Bermondsey Trading Estate, London SE16 3LL',
    slaLevel: 'Critical - 2hr Power Loss Response',
    scopeSummary: 'LV/HV switchgear servicing, UPS load testing, emergency lighting, and EICR.',
    notes: 'NICEIC approved commercial electrical & standby power specialist.',
  },
  {
    suffix: 'FIRE',
    companyName: 'Citadel Fire & Life Safety Systems',
    tradeCategory: 'Fire & Security',
    primaryContactName: 'Owen Pritchard',
    domain: 'citadelfiresafety.co.uk',
    address: '88 Clerkenwell Workshops, London EC1R 0AT',
    slaLevel: 'Statutory - 4hr Emergency Callout',
    scopeSummary: 'BS 5839-1 addressable fire alarms, AOV smoke vents, and dry riser testing.',
    notes: 'BAFE SP203-1 accredited life-safety servicing partner.',
  },
  {
    suffix: 'LIFT',
    companyName: 'Vertical Motion Lifts UK',
    tradeCategory: 'Lifts & Escalators',
    primaryContactName: 'Sonia Alverez',
    domain: 'verticalmotion-lifts.co.uk',
    address: 'Unit 6, Park Royal Industrial Hub, London NW10 7PN',
    slaLevel: 'Gold - 1hr Entrapment / 4hr Shutdown',
    scopeSummary: 'Passenger & goods lift monthly servicing, entrapments, and LOLER coordination.',
    notes: 'LEIA member specialist lift engineering contractor.',
  },
  {
    suffix: 'WATR',
    companyName: 'PureFlow Water Hygiene Specialists',
    tradeCategory: 'Water Hygiene & Legionella',
    primaryContactName: 'Callum Reid',
    domain: 'pureflowhygiene.co.uk',
    address: '19 Stratford Enterprise Court, London E15 2GW',
    slaLevel: 'Silver - 24hr Water Quality Response',
    scopeSummary: 'ACOP L8 legionella sampling, TMV3 fail-safe checks, and CWST chlorination.',
    notes: 'Legionella Control Association (LCA) registered water hygiene contractor.',
  },
];

interface StarterAssetSpec {
  shortCode: string;
  description: string;
  buildingIdx: number;
  location: string;
  assetSystem: string;
  sfg20Tier: SFG20Tier;
  sfg20Code: string;
  bsriaRisk: BSRIARisk;
  ppmFrequency: PPMFrequency;
  permitRequired: string;
  estimatedHours: number;
  tradeMatch: ContractorTrade;
  manufacturer: string;
  modelNumber: string;
  expectedLifeYears: number;
  ageYears: number;
  replacementCost: number;
  groupSuffix: string;
  groupName: string;
  maintenanceNotes: string;
}

const STARTER_ASSET_SPECS: StarterAssetSpec[] = [
  {
    shortCode: 'BLR-01',
    description: 'Primary Condensing Gas LTHW Boiler #1 (500kW)',
    buildingIdx: 0,
    location: 'Basement Main Plant Room',
    assetSystem: 'Heating & Boilers',
    sfg20Tier: 'Statutory',
    sfg20Code: 'HEAT',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Gas Safe / Hot Work',
    estimatedHours: 3.5,
    tradeMatch: 'HVAC',
    manufacturer: 'Hamworthy Heating',
    modelNumber: 'Wessex ModuMax 500',
    expectedLifeYears: 18,
    ageYears: 11,
    replacementCost: 34500,
    groupSuffix: 'BOILER-BANK',
    groupName: 'Primary Heating & Boiler Bank',
    maintenanceNotes: 'Flue gas combustion analysis, CP15 gas tightness, and burner safety interlock verification.',
  },
  {
    shortCode: 'BLR-02',
    description: 'Standby Condensing Gas LTHW Boiler #2 (500kW)',
    buildingIdx: 0,
    location: 'Basement Main Plant Room',
    assetSystem: 'Heating & Boilers',
    sfg20Tier: 'Statutory',
    sfg20Code: 'HEAT',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Gas Safe / Hot Work',
    estimatedHours: 3.5,
    tradeMatch: 'HVAC',
    manufacturer: 'Hamworthy Heating',
    modelNumber: 'Wessex ModuMax 500',
    expectedLifeYears: 18,
    ageYears: 11,
    replacementCost: 34500,
    groupSuffix: 'BOILER-BANK',
    groupName: 'Primary Heating & Boiler Bank',
    maintenanceNotes: 'Lead/lag sequence check, expansion vessel pre-charge, and condensate trap flush.',
  },
  {
    shortCode: 'AHU-01',
    description: 'Main Supply & Extract Air Handling Unit AHU-01',
    buildingIdx: 0,
    location: 'Roof Plant Deck North',
    assetSystem: 'Ventilation & Air Handling',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'VENT',
    bsriaRisk: 'High',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Roof Access (WAH)',
    estimatedHours: 3.0,
    tradeMatch: 'HVAC',
    manufacturer: 'Daikin Applied',
    modelNumber: 'D-AHU Modular R-24',
    expectedLifeYears: 20,
    ageYears: 9,
    replacementCost: 48000,
    groupSuffix: 'AHU-SYSTEM',
    groupName: 'Main Supply AHU System',
    maintenanceNotes: 'Replace F7 bag filters, inspect thermal wheel belt, verify inverter ramp and damper actuators.',
  },
  {
    shortCode: 'AHU-02',
    description: 'East Wing Fresh Air Handling Unit AHU-02',
    buildingIdx: 1,
    location: 'Level 4 Plant Room East',
    assetSystem: 'Ventilation & Air Handling',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'VENT',
    bsriaRisk: 'High',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Isolation / LOTO',
    estimatedHours: 2.5,
    tradeMatch: 'HVAC',
    manufacturer: 'Daikin Applied',
    modelNumber: 'D-AHU Modular R-18',
    expectedLifeYears: 20,
    ageYears: 8,
    replacementCost: 39000,
    groupSuffix: 'AHU-SYSTEM',
    groupName: 'Main Supply AHU System',
    maintenanceNotes: 'Differential pressure sensor calibration, coil clean, and frost coil stat test.',
  },
  {
    shortCode: 'CHL-01',
    description: 'Air-Cooled Turbocor Chiller Unit #1 (480kW)',
    buildingIdx: 1,
    location: 'Roof Cooling Compound',
    assetSystem: 'Chillers & Cooling',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ACON',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'F-Gas Certified',
    estimatedHours: 4.0,
    tradeMatch: 'HVAC',
    manufacturer: 'Carrier Commercial',
    modelNumber: 'AquaForce 30XB-480',
    expectedLifeYears: 15,
    ageYears: 7,
    replacementCost: 78000,
    groupSuffix: 'AHU-SYSTEM',
    groupName: 'Main Supply AHU System',
    maintenanceNotes: 'Statutory F-Gas leak check, condenser fin clean, and chilled water glycol check.',
  },
  {
    shortCode: 'FA-01',
    description: 'Main Addressable Fire Detection & Alarm Panel (4-Loop)',
    buildingIdx: 0,
    location: 'Ground Floor Main Reception',
    assetSystem: 'Fire & Life Safety',
    sfg20Tier: 'Statutory',
    sfg20Code: 'FIRE',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'Fire Isolation Notice',
    estimatedHours: 2.0,
    tradeMatch: 'Fire & Security',
    manufacturer: 'Advanced Electronics',
    modelNumber: 'MxPro 5 (4-Loop)',
    expectedLifeYears: 15,
    ageYears: 6,
    replacementCost: 24000,
    groupSuffix: 'LIFE-SAFETY',
    groupName: 'Fire & Life Safety Systems',
    maintenanceNotes: 'BS 5839-1 call point rotation, battery standby load test, and cause-and-effect audit.',
  },
  {
    shortCode: 'EML-01',
    description: 'Central Emergency Escape Lighting System & Self-Test Bus',
    buildingIdx: 0,
    location: 'All Escape Corridors & Stairwells',
    assetSystem: 'Fire & Life Safety',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ELTG',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'None',
    estimatedHours: 2.0,
    tradeMatch: 'Electrical',
    manufacturer: 'Eaton Lighting',
    modelNumber: 'CGLine+ Central Monitor',
    expectedLifeYears: 12,
    ageYears: 5,
    replacementCost: 18500,
    groupSuffix: 'LIFE-SAFETY',
    groupName: 'Fire & Life Safety Systems',
    maintenanceNotes: 'BS 5266-1 monthly flick test and annual 3-hour full battery discharge test.',
  },
  {
    shortCode: 'AOV-01',
    description: 'Stairwell Core A Automatic Opening Smoke Vent (AOV)',
    buildingIdx: 1,
    location: 'Stairwell Core A Roof Head',
    assetSystem: 'Fire & Life Safety',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SMOK',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Roof Access (WAH)',
    estimatedHours: 1.5,
    tradeMatch: 'Fire & Security',
    manufacturer: 'Colt International',
    modelNumber: 'Seefire Louvred AOV',
    expectedLifeYears: 15,
    ageYears: 6,
    replacementCost: 14000,
    groupSuffix: 'LIFE-SAFETY',
    groupName: 'Fire & Life Safety Systems',
    maintenanceNotes: 'Trigger test from fire panel, actuator stroke verification, and backup battery test.',
  },
  {
    shortCode: 'LFT-01',
    description: 'Main Core 10-Passenger Traction Lift #1',
    buildingIdx: 0,
    location: 'Main Core Shaft A',
    assetSystem: 'Vertical Transportation',
    sfg20Tier: 'Statutory',
    sfg20Code: 'LIFT',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'Lift Shaft Access',
    estimatedHours: 2.0,
    tradeMatch: 'Lifts & Escalators',
    manufacturer: 'Otis UK',
    modelNumber: 'Gen2 Comfort 1000kg',
    expectedLifeYears: 20,
    ageYears: 10,
    replacementCost: 92000,
    groupSuffix: 'LIFT-CORE',
    groupName: 'Vertical Transport Core',
    maintenanceNotes: 'Monthly preventative servicing, autodialler test, and 6-monthly LOLER thorough exam.',
  },
  {
    shortCode: 'LFT-02',
    description: 'East Wing Goods & Service Lift #2 (1600kg)',
    buildingIdx: 1,
    location: 'Service Core Shaft B',
    assetSystem: 'Vertical Transportation',
    sfg20Tier: 'Statutory',
    sfg20Code: 'LIFT',
    bsriaRisk: 'High',
    ppmFrequency: 'Monthly',
    permitRequired: 'Lift Shaft Access',
    estimatedHours: 2.0,
    tradeMatch: 'Lifts & Escalators',
    manufacturer: 'KONE UK',
    modelNumber: 'MonoSpace 500 Goods',
    expectedLifeYears: 20,
    ageYears: 9,
    replacementCost: 86000,
    groupSuffix: 'LIFT-CORE',
    groupName: 'Vertical Transport Core',
    maintenanceNotes: 'Door safety curtain check, guide rail lubrication, and LOLER certification tracking.',
  },
  {
    shortCode: 'CAL-01',
    description: 'Domestic Hot Water Calorifier Vessel (500L) & Return Pump',
    buildingIdx: 0,
    location: 'Basement Water Plant Room',
    assetSystem: 'Water Services & Hygiene',
    sfg20Tier: 'Statutory',
    sfg20Code: 'WATR',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'Water Hygiene Permit',
    estimatedHours: 2.0,
    tradeMatch: 'Water Hygiene & Legionella',
    manufacturer: 'Lochinvar',
    modelNumber: 'Squire Indirect 500L',
    expectedLifeYears: 15,
    ageYears: 7,
    replacementCost: 19000,
    groupSuffix: 'WATER-HYGIENE',
    groupName: 'Domestic Water & L8 Hygiene Plant',
    maintenanceNotes: 'ACOP L8 sentinel temperatures (flow >=60C, return >=50C), annual pasteurisation and blowdown.',
  },
  {
    shortCode: 'CWST-01',
    description: 'Sectional Cold Water Storage Tank #1 (12,000L WRAS)',
    buildingIdx: 2,
    location: 'Tank Room Level -1',
    assetSystem: 'Water Services & Hygiene',
    sfg20Tier: 'Statutory',
    sfg20Code: 'WATR',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Confined Space / Hygiene',
    estimatedHours: 3.0,
    tradeMatch: 'Water Hygiene & Legionella',
    manufacturer: 'Tricel Water',
    modelNumber: 'GRP Sectional 12000L',
    expectedLifeYears: 25,
    ageYears: 10,
    replacementCost: 26000,
    groupSuffix: 'WATER-HYGIENE',
    groupName: 'Domestic Water & L8 Hygiene Plant',
    maintenanceNotes: '6-monthly visual & temperature check (<20C), ball valve test, and annual chlorination assessment.',
  },
  {
    shortCode: 'LVSW-01',
    description: 'Main LV Distribution Switchboard (1600A Form 4B)',
    buildingIdx: 2,
    location: 'Basement Primary Switchroom',
    assetSystem: 'Electrical Distribution & Power',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Annual',
    permitRequired: 'Electrical Isolation / LOTO',
    estimatedHours: 4.5,
    tradeMatch: 'Electrical',
    manufacturer: 'Schneider Electric',
    modelNumber: 'PrismaSeT P 1600A',
    expectedLifeYears: 25,
    ageYears: 12,
    replacementCost: 64000,
    groupSuffix: 'HV-LV-POWER',
    groupName: 'Electrical Distribution & Standby Power',
    maintenanceNotes: 'Annual thermographic survey, ACB trip exercise, and 5-year EICR fixed wire inspection.',
  },
  {
    shortCode: 'UPS-01',
    description: 'Modular Online Standby UPS System (80kVA)',
    buildingIdx: 2,
    location: 'Comms & Server Switchroom',
    assetSystem: 'Electrical Distribution & Power',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'UPSP',
    bsriaRisk: 'High',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Electrical Permit',
    estimatedHours: 2.5,
    tradeMatch: 'Electrical',
    manufacturer: 'APC by Schneider',
    modelNumber: 'Symmetra PX 80kVA',
    expectedLifeYears: 12,
    ageYears: 6,
    replacementCost: 31000,
    groupSuffix: 'HV-LV-POWER',
    groupName: 'Electrical Distribution & Standby Power',
    maintenanceNotes: 'Battery cell impedance scan, static bypass transfer test, and thermal check.',
  },
];

function inferGroupForExistingAsset(
  asset: AssetItem,
  companyPrefix: string
): { parentGroupId: string; parentGroupName: string } | null {
  const hay = `${asset.assetCode} ${asset.assetDescription} ${asset.assetSystem}`.toLowerCase();
  const bldgSlug = (asset.building || 'SITE')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 14);
  const bldgLabel = asset.building ? ` — ${asset.building}` : '';

  if (/boiler|lthw|heating|calorifier|chp/.test(hay)) {
    return {
      parentGroupId: sanitizeDocId(`GRP-${companyPrefix}-HEAT-${bldgSlug}`),
      parentGroupName: `Primary Heating & Boiler Plant${bldgLabel}`,
    };
  }
  if (/ahu|chiller|ventilation|hvac|cooling|air handling|fcu/.test(hay)) {
    return {
      parentGroupId: sanitizeDocId(`GRP-${companyPrefix}-HVAC-${bldgSlug}`),
      parentGroupName: `HVAC & Air Handling System${bldgLabel}`,
    };
  }
  if (/fire|alarm|aov|smoke|sprinkler|emergency light/.test(hay)) {
    return {
      parentGroupId: sanitizeDocId(`GRP-${companyPrefix}-FIRE-${bldgSlug}`),
      parentGroupName: `Fire & Life Safety Systems${bldgLabel}`,
    };
  }
  if (/lift|elevator|escalator|hoist/.test(hay)) {
    return {
      parentGroupId: sanitizeDocId(`GRP-${companyPrefix}-LIFT-${bldgSlug}`),
      parentGroupName: `Vertical Transport Core${bldgLabel}`,
    };
  }
  if (/water|cwst|legionella|tmv|booster|pump/.test(hay)) {
    return {
      parentGroupId: sanitizeDocId(`GRP-${companyPrefix}-WATER-${bldgSlug}`),
      parentGroupName: `Domestic Water & L8 Hygiene${bldgLabel}`,
    };
  }
  if (/switchgear|switchboard|ups|generator|transformer|electrical/.test(hay)) {
    return {
      parentGroupId: sanitizeDocId(`GRP-${companyPrefix}-ELEC-${bldgSlug}`),
      parentGroupName: `Electrical & Standby Power${bldgLabel}`,
    };
  }
  return null;
}

function inferLifecycleMeta(asset: AssetItem, year: number): {
  manufacturer: string;
  modelNumber: string;
  installDate: string;
  expectedLifeYears: number;
  warrantyExpiry: string;
  midLifeOverhaulDate: string;
  replacementCost: number;
} {
  const seed = stableHash(`${asset.id}:${asset.assetCode}`);
  const hay = `${asset.assetDescription} ${asset.assetSystem}`.toLowerCase();

  let manufacturer = 'Bosch Commercial';
  let expectedLifeYears = 15;
  let replacementCost = 18500;

  if (/boiler|heating/.test(hay)) {
    manufacturer = 'Hamworthy Heating';
    expectedLifeYears = 18;
    replacementCost = 32000;
  } else if (/chiller|ahu|vent|hvac/.test(hay)) {
    manufacturer = 'Daikin Applied';
    expectedLifeYears = 18;
    replacementCost = 44000;
  } else if (/fire|alarm|smoke/.test(hay)) {
    manufacturer = 'Advanced Electronics';
    expectedLifeYears = 14;
    replacementCost = 22000;
  } else if (/lift|elevator/.test(hay)) {
    manufacturer = 'Otis UK';
    expectedLifeYears = 20;
    replacementCost = 88000;
  } else if (/water|cwst|calorifier/.test(hay)) {
    manufacturer = 'Lochinvar UK';
    expectedLifeYears = 16;
    replacementCost = 21000;
  } else if (/elec|switch|ups|generator/.test(hay)) {
    manufacturer = 'Schneider Electric';
    expectedLifeYears = 22;
    replacementCost = 46000;
  }

  const ageYears = 4 + (seed % Math.max(4, Math.min(10, expectedLifeYears - 4)));
  const installYear = year - ageYears;
  const installMonth = 1 + (seed % 10);
  const installDay = 5 + (seed % 20);
  const installDate = formatYmd(installYear, installMonth, installDay);
  const warrantyExpiry = formatYmd(installYear + 3, installMonth, installDay);
  const midLifeOverhaulDate = formatYmd(
    installYear + Math.round(expectedLifeYears / 2),
    installMonth,
    installDay
  );
  const modelNumber = `${manufacturer.split(' ')[0].toUpperCase().slice(0, 4)}-${200 + (seed % 750)}`;

  return {
    manufacturer,
    modelNumber,
    installDate,
    expectedLifeYears,
    warrantyExpiry,
    midLifeOverhaulDate,
    replacementCost,
  };
}

interface CalloutScenario {
  trade: ContractorTrade;
  assetKeywords: string[];
  priority: CalloutPriority;
  defect: string;
  engineerNotes: string;
  partsRequired: string;
  mitigations: string;
  resolutionNotes: string;
  unresolvedReason: string;
  engineerName: string;
}

const YEAR_CALLOUT_SCENARIOS: CalloutScenario[] = [
  {
    trade: 'HVAC',
    assetKeywords: ['boiler', 'heat', 'lthw'],
    priority: 'Emergency',
    defect: 'Primary gas boiler tripped on flue overheat lockout (E-44) during morning pre-heat cycle.',
    engineerNotes: 'Inspected flue thermistor and burner air-fuel ratio valve; probe resistance drifted out of spec.',
    partsRequired: 'OEM Flue Temperature Sensor Assembly & Burner Gasket Kit',
    mitigations: 'Standby boiler stepped up to 100% duty to maintain full heating & DHW flow.',
    resolutionNotes: 'Installed new flue thermistor, ran combustion analysis (CO2 9.1%), returned boiler to lead duty.',
    unresolvedReason: 'OEM sensor kit dispatched on next-morning courier; standby boiler covering load.',
    engineerName: 'M. Thompson',
  },
  {
    trade: 'Lifts & Escalators',
    assetKeywords: ['lift', 'elevator'],
    priority: 'Emergency',
    defect: 'Passenger lift car doors intermittently re-opening at Ground Floor due to safety light curtain fault.',
    engineerNotes: 'Infrared multi-beam door edge flex fatigued at header hinge bracket.',
    partsRequired: '40-Beam Infrared Door Light Curtain Kit',
    mitigations: 'Lift taken out of service safely with floor signage; adjacent core lift carrying traffic.',
    resolutionNotes: 'Fitted replacement infrared curtain, recalibrated door close force, passed 20 test cycles.',
    unresolvedReason: 'Replacement light curtain scheduled for fitting tomorrow 07:30.',
    engineerName: 'R. Singh',
  },
  {
    trade: 'Water Hygiene & Legionella',
    assetKeywords: ['calorifier', 'water', 'cwst', 'tmv'],
    priority: 'Urgent',
    defect: 'DHW secondary return temperature dropped to 45.4°C on sentinel morning log (below 50°C L8 threshold).',
    engineerNotes: 'Found calcified thermostatic balancing cartridge restricting secondary return circulation.',
    partsRequired: '20mm MTCV Thermal Balancing Cartridge & Strainer Mesh',
    mitigations: 'Bypass valve balanced manually to hold 51.8°C return temperature pending cartridge swap.',
    resolutionNotes: 'Replaced MTCV cartridge, flushed strainer, verified continuous 53.6°C loop return.',
    unresolvedReason: 'Awaiting WRAS-approved MTCV cartridge delivery from specialist supplier.',
    engineerName: 'C. Reid',
  },
  {
    trade: 'Fire & Security',
    assetKeywords: ['fire', 'alarm', 'aov', 'smoke'],
    priority: 'Urgent',
    defect: 'Addressable fire panel reporting Loop 2 Device 34 optical chamber contamination fault.',
    engineerNotes: 'Optical smoke head fouled by fine plaster dust from adjacent refurbishment works.',
    partsRequired: 'Addressable Multi-Sensor Optical/Heat Detector Head',
    mitigations: 'Zone monitored with temporary fire marshal patrols until replacement head programmed.',
    resolutionNotes: 'Installed replacement addressable head, polled Loop 2 clean, sensitivity verified normal.',
    unresolvedReason: 'Awaiting programmed replacement detector head from BAFE contractor stores.',
    engineerName: 'O. Pritchard',
  },
  {
    trade: 'Electrical',
    assetKeywords: ['switch', 'ups', 'elec', 'light', 'generator'],
    priority: 'Urgent',
    defect: 'Main sub-distribution feeder breaker tripped during peak morning kitchen & HVAC startup.',
    engineerNotes: 'Thermal scan revealed elevated lug temperature (68°C) on L2 outgoing terminal.',
    partsRequired: '160A MCCB Feeder Module & Torque-Verified Lug Kit',
    mitigations: 'Non-essential loads shed onto secondary riser while thermal monitoring remains active.',
    resolutionNotes: 'Replaced feeder MCCB, re-terminated busbar lugs to spec, verified 31°C under full load.',
    unresolvedReason: 'Out-of-hours shutdown booked for Sunday 06:00 to complete MCCB replacement.',
    engineerName: 'R. Vance',
  },
  {
    trade: 'HVAC',
    assetKeywords: ['ahu', 'chiller', 'vent', 'cooling'],
    priority: 'Urgent',
    defect: 'Main AHU supply fan inverter tripped on over-current fault causing reduced floor airflow.',
    engineerNotes: 'Drive belt glazed and supply motor bearing showing early acoustic vibration wear.',
    partsRequired: 'Matched Twin V-Belts & SKF Sealed Motor Bearing Kit',
    mitigations: 'Extract fans running at 60% speed and perimeter windows cracked for natural ventilation.',
    resolutionNotes: 'Fitted new drive belts and bearings, laser-aligned pulleys, verified nominal 18.4A draw.',
    unresolvedReason: 'Laser alignment & bearing replacement booked with HVAC contractor for next visit.',
    engineerName: 'J. O’Connor',
  },
  {
    trade: 'Fire & Security',
    assetKeywords: ['aov', 'smoke', 'fire'],
    priority: 'Routine',
    defect: 'Stairwell AOV roof damper slow to close on weekly reset test; actuator showing amber LED.',
    engineerNotes: '24V chain actuator backup battery pack failed load drop test at 19.2V.',
    partsRequired: 'Pair of 12V 7Ah SLA Backup Batteries & Actuator Limit Stop',
    mitigations: 'Manual fireman override switch tested operational; vent closed and weather-tight.',
    resolutionNotes: 'Installed fresh SLA backup batteries, verified 45-second open/close stroke cycle.',
    unresolvedReason: 'Replacement SLA battery pair ordered for scheduled afternoon swap.',
    engineerName: 'A. Davies',
  },
  {
    trade: 'HVAC',
    assetKeywords: ['chiller', 'cooling', 'ahu'],
    priority: 'Routine',
    defect: 'Chiller #1 condenser fan #3 isolator tripped during warm afternoon peak cooling.',
    engineerNotes: 'Condenser fan speed controller capacitor degraded causing nuisance over-current trips.',
    partsRequired: 'EC Condenser Fan Control Module (IP65)',
    mitigations: 'Chiller operating safely at 75% staged capacity across remaining condenser fans.',
    resolutionNotes: 'Replaced fan control module, cleaned condenser coil bank, full 100% cooling restored.',
    unresolvedReason: 'EC fan module on 48-hour OEM lead time.',
    engineerName: 'K. Walsh',
  },
  {
    trade: 'Water Hygiene & Legionella',
    assetKeywords: ['cwst', 'water', 'calorifier'],
    priority: 'Routine',
    defect: 'Cold water storage tank float valve weeping slightly into overflow warning pipe.',
    engineerNotes: 'Equilibrium ball valve diaphragm worn after high mains pressure surge.',
    partsRequired: '50mm WRAS Equilibrium Float Valve Diaphragm & Seal Kit',
    mitigations: 'Tank level holding steady; warning pipe inspected daily with zero overflow discharge.',
    resolutionNotes: 'Rebuilt float valve with WRAS kit, verified drop-tight shutoff at 3.2 bar.',
    unresolvedReason: 'WRAS seal kit booked for scheduled morning isolation window.',
    engineerName: 'T. Evans',
  },
  {
    trade: 'Electrical',
    assetKeywords: ['ups', 'elec', 'light'],
    priority: 'Routine',
    defect: 'UPS module bay #2 displaying battery string imbalance warning on BMS alarm screen.',
    engineerNotes: 'Cell #14 impedance measured 24% above baseline during impedance check.',
    partsRequired: '12V 42Ah Flame-Retardant VRLA Battery Block',
    mitigations: 'N+1 redundancy active across remaining healthy UPS power modules.',
    resolutionNotes: 'Swapped weak battery block, equalised string charge, cleared BMS alarm.',
    unresolvedReason: 'Matched VRLA block on next-day hazardous courier.',
    engineerName: 'S. Patel',
  },
  {
    trade: 'Lifts & Escalators',
    assetKeywords: ['lift', 'elevator'],
    priority: 'Routine',
    defect: 'Service lift landing push button LED flickering on Basement B1 call station.',
    engineerNotes: 'Microswitch contact oxidised from damp loading bay air ingress.',
    partsRequired: 'IP54 Stainless Steel Landing Call Button Assembly',
    mitigations: 'Car still responds cleanly to call button press; clear signage posted.',
    resolutionNotes: 'Installed sealed IP54 call button assembly and tested hall lantern chime.',
    unresolvedReason: 'IP54 button assembly scheduled for next routine service visit.',
    engineerName: 'D. Murphy',
  },
  {
    trade: 'HVAC',
    assetKeywords: ['boiler', 'ahu', 'heat'],
    priority: 'Urgent',
    defect: 'LTHW heating circuit pressure slowly dropping 0.2 bar per week triggering low-pressure warning.',
    engineerNotes: 'Pinpoint weep detected on pressurisation unit relief valve seat and air separator.',
    partsRequired: '3-Bar Brass Safety Relief Valve & Auto Air Vent Kit',
    mitigations: 'Pressurisation unit top-up monitored daily; heating circuit stable at 1.6 bar.',
    resolutionNotes: 'Replaced PRV and auto air vent, re-pressurised system, held steady over 24hr test.',
    unresolvedReason: 'Planned 2-hour LTHW isolation booked for relief valve swap.',
    engineerName: 'M. Thompson',
  },
];

interface ReactiveScenario {
  category: PublicFaultCategory;
  urgency: 'Routine' | 'Urgent';
  assetKeywords: string[];
  description: string;
  completionSummary: string;
  pauseReason: string;
  reporterName: string;
}

const YEAR_REACTIVE_SCENARIOS: ReactiveScenario[] = [
  {
    category: 'HVAC',
    urgency: 'Urgent',
    assetKeywords: ['ahu', 'boiler', 'heat'],
    description: 'Meeting room suite overheating to 26.5°C — fan coil actuator appears stuck fully open.',
    completionSummary: 'Freed 3-port actuator spindle, recalibrated BMS room sensor, setpoint holding at 21°C.',
    pauseReason: 'Replacement 24V modulating actuator ordered from BMS controls supplier.',
    reporterName: 'Reception Desk',
  },
  {
    category: 'Plumbing',
    urgency: 'Urgent',
    assetKeywords: ['water', 'calorifier', 'cwst'],
    description: 'First floor accessible WC thermostatic mixing valve running lukewarm during morning check.',
    completionSummary: 'Cleaned TMV3 inlet strainers, recalibrated outlet to 41°C, logged fail-safe shutoff pass.',
    pauseReason: 'Awaiting WRAS TMV3 service cartridge kit from plumbing merchant.',
    reporterName: 'Facilities Helpdesk',
  },
  {
    category: 'Electrical',
    urgency: 'Routine',
    assetKeywords: ['elec', 'light', 'switch'],
    description: 'Three LED corridor luminaires flickering outside Level 2 stairwell landing.',
    completionSummary: 'Replaced failed constant-current LED drivers and verified 150 lux corridor illumination.',
    pauseReason: 'Replacement DALI LED driver batch arriving tomorrow morning.',
    reporterName: 'Duty Manager',
  },
  {
    category: 'Fire/Safety',
    urgency: 'Urgent',
    assetKeywords: ['fire', 'aov', 'light'],
    description: 'North staircase magnetic fire door hold-open unit failing to latch cleanly on test.',
    completionSummary: 'Re-aligned armature keeper plate, tested drop release from fire panel — positive closure confirmed.',
    pauseReason: 'Replacement floor-mounted 24V electromagnetic retainer on order.',
    reporterName: 'Site Security',
  },
  {
    category: 'Fabric',
    urgency: 'Routine',
    assetKeywords: ['lift', 'fire', 'ahu'],
    description: 'Main lobby automatic sliding door closer dragging slightly on bottom guide track.',
    completionSummary: 'Cleared debris from floor track, adjusted hydraulic closer sweep speed and latch check.',
    pauseReason: 'Replacement nylon bottom guide shoe queued for fitment.',
    reporterName: 'Front of House',
  },
  {
    category: 'HVAC',
    urgency: 'Routine',
    assetKeywords: ['chiller', 'ahu', 'vent'],
    description: 'Noticeable whistling noise from supply diffuser grille in Level 3 open plan area.',
    completionSummary: 'Balanced volume control damper blade and secured ceiling plenum gasket — noise eliminated.',
    pauseReason: 'Acoustic lining insert scheduled for out-of-hours access.',
    reporterName: 'Operations Office',
  },
  {
    category: 'Plumbing',
    urgency: 'Routine',
    assetKeywords: ['water', 'calorifier'],
    description: 'Staff kitchenette boiling water tap showing filter life warning and slow dispense rate.',
    completionSummary: 'Fitted fresh 0.5-micron limescale filter cartridge, flushed 10L, reset timer.',
    pauseReason: 'Filter cartridge pack due in morning stores delivery.',
    reporterName: 'Staff Welfare',
  },
  {
    category: 'Electrical',
    urgency: 'Urgent',
    assetKeywords: ['ups', 'switch', 'elec'],
    description: 'Comms rack PDU B tripped on earth leakage during overnight server backup window.',
    completionSummary: 'Isolated faulty patch cord power supply, reset RCBO, tested tripping time at 18ms.',
    pauseReason: 'Coordinating IT maintenance window for dual-feed PDU swap.',
    reporterName: 'IT Support Desk',
  },
  {
    category: 'Fire/Safety',
    urgency: 'Routine',
    assetKeywords: ['light', 'fire'],
    description: 'Emergency exit bulkhead above rear loading dock showing red charge fault LED.',
    completionSummary: 'Installed new NiMH 3.6V emergency battery pack and confirmed green healthy charge LED.',
    pauseReason: 'Replacement IP65 bulkhead battery pack ordered.',
    reporterName: 'Loading Bay Lead',
  },
  {
    category: 'Fabric',
    urgency: 'Routine',
    assetKeywords: ['boiler', 'water', 'ahu'],
    description: 'Plant room access door intumescent smoke seal peeling along hinge stile.',
    completionSummary: 'Fitted Certifire 15mm x 4mm intumescent brush seal and verified 3mm uniform door gap.',
    pauseReason: 'Matching oak-finish Certifire strip in transit.',
    reporterName: 'Estates Patrol',
  },
  {
    category: 'HVAC',
    urgency: 'Urgent',
    assetKeywords: ['boiler', 'heat', 'ahu'],
    description: 'Basement plant room BMS trend showing LTHW secondary pump #2 high differential alarm.',
    completionSummary: 'Cleaned Y-strainer basket, bled air pocket from pump volute, restored 0.4 bar dP.',
    pauseReason: 'Awaiting mechanical seal kit before stripping duty pump.',
    reporterName: 'BMS Control Desk',
  },
  {
    category: 'Plumbing',
    urgency: 'Routine',
    assetKeywords: ['water', 'cwst'],
    description: 'Basement condensate lift pump cycling frequently beneath AHU condensate tray.',
    completionSummary: 'Descaled float switch chamber, cleared non-return valve, verified normal pump-out cycle.',
    pauseReason: 'Replacement Sauermann condensate pump queued from stock.',
    reporterName: 'Maintenance Team',
  },
];

function pickMatchingAsset(
  physicalAssets: AssetItem[],
  keywords: string[],
  fallbackIndex: number
): AssetItem | undefined {
  const matched = physicalAssets.find((a) => {
    const hay = `${a.assetCode} ${a.assetDescription} ${a.assetSystem}`.toLowerCase();
    return keywords.some((kw) => hay.includes(kw));
  });
  return matched || physicalAssets[fallbackIndex % Math.max(1, physicalAssets.length)];
}

function pickMatchingContractor(
  contractors: ContractorSupplier[],
  trade: ContractorTrade,
  fallbackIndex: number
): ContractorSupplier | undefined {
  return (
    contractors.find((c) => c.tradeCategory === trade) ||
    contractors[fallbackIndex % Math.max(1, contractors.length)]
  );
}

/**
 * Pure, deterministic, idempotent enricher that turns ANY company record & its existing
 * collections into a realistic, full-year working CAFM workspace for the current calendar year:
 * - Preserves all existing custom user accounts, PINs, assets, callouts, jobs, POs, and docs.
 * - Ensures realistic team users, structured contractor contracts, Asset 360 lifecycle metadata
 *   & plant groups, Jan..current-month completed + active + upcoming PPMs, multi-frequency PPM
 *   regimes, year-round call-outs & reactive jobs, UK cost codes & POs, compliance certificates,
 *   and company-isolated operational change logs (strictly zero Super Admin attribution).
 */
export function buildWorkingYearEnrichmentForCompany(
  input: WorkingCompanyYearInput
): WorkingCompanyYearOutput {
  const referenceDate = input.referenceDate || new Date();
  const ctx = getMonthWindowContext(referenceDate);
  const year = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth() + 1; // 1..12
  const currentDay = referenceDate.getDate();
  const cid = input.company.id;
  const prefix = companyPrefixFromRecord(input.company);
  const seedBase = stableHash(`${cid}:${year}`);

  // ---------------------------------------------------------------------------
  // 1. Company Team Users (preserve existing members & PINs, ensure realistic team)
  // ---------------------------------------------------------------------------
  const existingUsers = [...input.existingUsers];
  const existingUsernames = new Set(
    existingUsers.map((u) => (u.username || '').trim().toLowerCase())
  );
  const addedUsers: ManagedTeamMember[] = [];

  if (existingUsers.length < 4) {
    for (const tpl of DEFAULT_TEAM_POOLS) {
      if (existingUsers.length + addedUsers.length >= 5) break;
      const username = formatTeamUsernameFromName(tpl.name);
      if (!username || existingUsernames.has(username)) continue;
      existingUsernames.add(username);
      addedUsers.push({
        id: teamMemberDocIdFromUsername(username),
        username,
        name: tpl.name,
        role: tpl.role,
        companyId: cid,
        status: 'active',
        jobTitle: tpl.jobTitle,
        hasPinConfigured: false,
        createdAt: toIsoAtHour(formatYmd(year, 1, 4), 9, 0),
        createdBy: `${input.company.name} Onboarding`,
        updatedAt: ctx.nowIso,
      });
    }
  }

  const users = [...existingUsers, ...addedUsers];
  const adminUser =
    users.find((u) => u.role === 'company_admin' && u.status !== 'suspended') ||
    users.find((u) => u.role === 'manager' && u.status !== 'suspended') ||
    users[0];
  const managerUser =
    users.find((u) => u.role === 'manager' && u.status !== 'suspended') || adminUser;
  const engineers = users.filter((u) => u.role === 'engineer' && u.status !== 'suspended');
  const activeStaffPool = engineers.length > 0 ? engineers : users.filter((u) => u.status !== 'suspended');
  const companyActorLabel = managerUser
    ? `${managerUser.name} (${managerUser.jobTitle || 'Estates Manager'})`
    : `${input.company.name} Estates Manager`;

  // ---------------------------------------------------------------------------
  // 2. Contractors & Structured Contracts (ensure >= 5 + active/expiring contracts)
  // ---------------------------------------------------------------------------
  const contractorsById = new Map<string, ContractorSupplier>();
  for (const c of input.existingContractors) {
    if (c?.id) contractorsById.set(c.id, c);
  }
  const changedContractors: ContractorSupplier[] = [];

  if (contractorsById.size < 5) {
    const existingTrades = new Set(
      Array.from(contractorsById.values()).map((c) => c.tradeCategory)
    );
    for (let i = 0; i < DEFAULT_CONTRACTOR_TEMPLATES.length; i++) {
      const tpl = DEFAULT_CONTRACTOR_TEMPLATES[i];
      if (contractorsById.size >= 5 && existingTrades.has(tpl.tradeCategory)) continue;
      const conId = sanitizeDocId(`CON-YR-${prefix}-${tpl.suffix}`);
      if (contractorsById.has(conId)) continue;
      const firstName = tpl.primaryContactName.split(' ')[0].toLowerCase();
      const created: ContractorSupplier = {
        id: conId,
        orgId: cid,
        companyName: tpl.companyName,
        tradeCategory: tpl.tradeCategory,
        accountNumber: `${prefix}-${4100 + ((seedBase + i * 137) % 4800)}`,
        status: 'Active',
        primaryContactName: tpl.primaryContactName,
        email: `${firstName}@${tpl.domain}`,
        officePhone: `020 7946 ${2100 + ((seedBase + i * 211) % 7000)}`,
        emergencyPhone: `07700 ${900100 + ((seedBase + i * 317) % 90000)}`,
        address: tpl.address,
        slaLevel: tpl.slaLevel,
        insuranceExpiry: addDaysYmd(referenceDate, 140 + i * 35),
        contractRenewalDate: addDaysYmd(referenceDate, i === 1 ? 21 : 180 + i * 40),
        notes: tpl.notes,
        createdAt: toIsoAtHour(formatYmd(year, 1, 5), 9, 0),
        updatedAt: ctx.nowIso,
      };
      contractorsById.set(conId, created);
      changedContractors.push(created);
    }
  }

  // Enrich every contractor missing structured contracts[] so Contracts directory & expiry alerts shine
  const contractors: ContractorSupplier[] = [];
  const allRawContractors = Array.from(contractorsById.values());
  const changedContractorIds = new Set(changedContractors.map((c) => c.id));

  for (let idx = 0; idx < allRawContractors.length; idx++) {
    const contractor = allRawContractors[idx];
    const hasContracts = Array.isArray(contractor.contracts) && contractor.contracts.length > 0;
    if (hasContracts) {
      contractors.push(contractor);
      continue;
    }

    const startDate = formatYmd(year, 1, 1);
    // Make contractor #2 expire in 21 days so the Expiring Soon badge & filter work out of the box
    const endDate =
      idx === 1
        ? addDaysYmd(referenceDate, 21)
        : formatYmd(year + 1, Math.min(12, 3 + (idx % 9)), 30);

    const primaryContract: ContractorContract = {
      contractId: sanitizeDocId(`CTR-${year}-${contractor.id.slice(-8)}`),
      contractRef: `${prefix}-SLA-${year}-${String(idx + 1).padStart(2, '0')}`,
      title: `${contractor.tradeCategory} Annual Preventative & Reactive SLA`,
      startDate,
      endDate,
      noticePeriodDays: 60,
      status: 'Active',
      scopeSummary:
        contractor.notes ||
        `Full SFG20 preventative maintenance and 24/7 emergency reactive callout cover for ${contractor.tradeCategory}.`,
      isPrimary: true,
      createdAt: toIsoAtHour(startDate, 9, 0),
      updatedAt: ctx.nowIso,
    };

    const contractsList: ContractorContract[] = [primaryContract];
    if (idx === 0) {
      contractsList.push({
        contractId: sanitizeDocId(`CTR-${year - 1}-${contractor.id.slice(-8)}`),
        contractRef: `${prefix}-SLA-${year - 1}-01`,
        title: `${contractor.tradeCategory} Prior-Year Service Agreement`,
        startDate: formatYmd(year - 1, 1, 1),
        endDate: formatYmd(year - 1, 12, 31),
        noticePeriodDays: 60,
        status: 'Renewed',
        scopeSummary: 'Completed prior-year contract renewed seamlessly into current term.',
        isPrimary: false,
        createdAt: toIsoAtHour(formatYmd(year - 1, 1, 1), 9, 0),
        updatedAt: toIsoAtHour(formatYmd(year - 1, 12, 20), 12, 0),
      });
    }

    const synced = syncContractorWithContracts(
      {
        ...contractor,
        orgId: contractor.orgId || cid,
        insuranceExpiry: contractor.insuranceExpiry || addDaysYmd(referenceDate, 120 + idx * 25),
      },
      contractsList
    );
    contractors.push(synced);
    if (!changedContractorIds.has(synced.id)) {
      changedContractors.push(synced);
      changedContractorIds.add(synced.id);
    } else {
      const pos = changedContractors.findIndex((c) => c.id === synced.id);
      if (pos >= 0) changedContractors[pos] = synced;
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Assets, Plant Groups, Asset 360 Lifecycle & Full-Year PPM History
  // ---------------------------------------------------------------------------
  const existingPhysical = input.existingAssets.filter((a) => !a.isVirtualParent);
  const workingAssets: AssetItem[] = [...input.existingAssets];
  const forceChangedAssetIds = new Set<string>();

  if (existingPhysical.length < 8) {
    const defaultBuildings = [
      `${input.company.name.split(' ')[0]} Main Building`,
      `${input.company.name.split(' ')[0]} East Wing`,
      `${input.company.name.split(' ')[0]} Energy & Plant House`,
    ];
    for (let idx = 0; idx < STARTER_ASSET_SPECS.length; idx++) {
      const spec = STARTER_ASSET_SPECS[idx];
      const assetId = sanitizeDocId(`AST-YR-${prefix}-${spec.shortCode}`);
      if (workingAssets.some((a) => a.id === assetId)) continue;
      const matchedCon = pickMatchingContractor(contractors, spec.tradeMatch, idx);
      const installYear = year - spec.ageYears;
      const installMonth = 1 + ((seedBase + idx) % 10);
      const installDate = formatYmd(installYear, installMonth, 10);
      const anchorMonth = 1 + (idx % 12);
      const anchorDay = 8 + (idx % 16);
      const seedDueDate = formatYmd(year, anchorMonth, anchorDay);

      const newAsset: AssetItem = {
        id: assetId,
        assetCode: `${prefix}-${spec.shortCode}`,
        assetDescription: spec.description,
        building: defaultBuildings[spec.buildingIdx % defaultBuildings.length],
        location: spec.location,
        assetSystem: spec.assetSystem,
        assetStatus: 'Active',
        assetGroup: 'Physical Asset',
        isVirtualParent: false,
        assetQuantity: 1,
        sfg20Tier: spec.sfg20Tier,
        sfg20Code: spec.sfg20Code,
        bsriaRisk: spec.bsriaRisk,
        bsriaScore: spec.bsriaRisk === 'Critical' ? 22 : 16,
        ppmFrequency: spec.ppmFrequency,
        nextDueDate: seedDueDate,
        assignedTo: matchedCon?.companyName || 'In-House Estates Team',
        permitRequired: spec.permitRequired,
        estimatedHours: spec.estimatedHours,
        maintenanceNotes: spec.maintenanceNotes,
        clocOwner: adminUser?.name || `${input.company.name} Estates Lead`,
        parentGroupId: sanitizeDocId(`GRP-${prefix}-${spec.groupSuffix}`),
        parentGroupName: spec.groupName,
        manufacturer: spec.manufacturer,
        modelNumber: spec.modelNumber,
        installDate,
        warrantyExpiry: formatYmd(installYear + 3, installMonth, 10),
        expectedLifeYears: spec.expectedLifeYears,
        midLifeOverhaulDate: formatYmd(
          installYear + Math.round(spec.expectedLifeYears / 2),
          installMonth,
          10
        ),
        replacementCost: spec.replacementCost,
        maintenanceLogs: [],
        updatedAt: ctx.nowIso,
      };
      workingAssets.push(newAsset);
      forceChangedAssetIds.add(assetId);
    }
  }

  // Enrich existing physical assets with missing Asset 360 lifecycle fields & plant groups (non-destructive)
  const lifecycleEnrichedAssets: AssetItem[] = workingAssets.map((asset) => {
    if (asset.isVirtualParent) return asset;
    let mutated = false;
    const patch: Partial<AssetItem> = {};

    if (!asset.installDate || !asset.expectedLifeYears) {
      const meta = inferLifecycleMeta(asset, year);
      if (!asset.installDate) {
        patch.installDate = meta.installDate;
        mutated = true;
      }
      if (!asset.expectedLifeYears) {
        patch.expectedLifeYears = meta.expectedLifeYears;
        mutated = true;
      }
      if (!asset.warrantyExpiry) {
        patch.warrantyExpiry = meta.warrantyExpiry;
        mutated = true;
      }
      if (!asset.midLifeOverhaulDate) {
        patch.midLifeOverhaulDate = meta.midLifeOverhaulDate;
        mutated = true;
      }
      if (!asset.manufacturer) {
        patch.manufacturer = meta.manufacturer;
        mutated = true;
      }
      if (!asset.modelNumber) {
        patch.modelNumber = meta.modelNumber;
        mutated = true;
      }
      if (!asset.replacementCost) {
        patch.replacementCost = meta.replacementCost;
        mutated = true;
      }
    }

    if (!asset.parentGroupId) {
      const inferredGroup = inferGroupForExistingAsset(asset, prefix);
      if (inferredGroup) {
        patch.parentGroupId = inferredGroup.parentGroupId;
        patch.parentGroupName = inferredGroup.parentGroupName;
        mutated = true;
      }
    }

    if (!mutated) return asset;
    forceChangedAssetIds.add(asset.id);
    return {
      ...asset,
      ...patch,
      updatedAt: ctx.nowIso,
    };
  });

  // Run Jan..prior-month / full-year PPM completion backfill so every active asset has real
  // year-to-date Maintenance History & Completion Logs and clean current/upcoming nextDueDates.
  // For realistic live operations in December, anchor backfill at Dec 1 so Jan-Nov are 100% signed
  // off while December stays a live working month (with ~65% completed early in Dec + ~35% active/due).
  const backfillReferenceDate =
    currentMonth === 12
      ? new Date(year, 10, 28, 12, 0, 0) // Produces Jan-Oct? Wait: use custom Jan-Nov backfill!
      : referenceDate;

  // Step 3a: Run standard Jan-anchored normalization
  const normRes = normalizeAssetsPpmList(
    lifecycleEnrichedAssets,
    currentMonth === 12 ? referenceDate : backfillReferenceDate,
    companyActorLabel
  );

  // Step 3b: Guarantee that in December (when standard backfill marks all 12 months complete up to Jan next year),
  // a realistic working subset (~30% of active scheduled assets, capped at 10) still shows active current-month
  // scheduled visits due this week so the PPM Action Board & Home dashboard look live & interactive!
  let ppmLogsAdded = normRes.totalLogsAdded;
  const finalAssets: AssetItem[] = [];
  const changedAssetsMap = new Map<string, AssetItem>();

  for (const a of normRes.changedAssets) {
    changedAssetsMap.set(a.id, a);
  }

  let liveDecCount = 0;
  const currentMonthId = ctx.currentMonthId;

  for (let idx = 0; idx < normRes.assets.length; idx++) {
    let asset = normRes.assets[idx];

    if (
      currentMonth === 12 &&
      !asset.isVirtualParent &&
      !isAssetInactiveForPpm(asset) &&
      asset.ppmFrequency &&
      asset.ppmFrequency !== 'None'
    ) {
      const logs = Array.isArray(asset.maintenanceLogs) ? asset.maintenanceLogs : [];
      const hasDecLog = logs.some(
        (l) =>
          l.scheduledMonth === currentMonthId ||
          (typeof l.completedDate === 'string' && l.completedDate.startsWith(currentMonthId))
      );

      // Keep ~30% (up to 10 assets) of December-scheduled assets open/in-progress for the live week
      const shouldStayOpenThisMonth =
        hasDecLog && liveDecCount < 10 && stableHash(`${asset.id}:${currentMonthId}`) % 3 === 0;

      if (shouldStayOpenThisMonth) {
        liveDecCount += 1;
        const trimmedLogs = logs.filter(
          (l) =>
            l.scheduledMonth !== currentMonthId &&
            !(typeof l.completedDate === 'string' && l.completedDate.startsWith(currentMonthId))
        );
        const lastLogDate = trimmedLogs
          .map((l) => (l.completedDate || '').slice(0, 10))
          .filter(Boolean)
          .sort()
          .pop();
        const dueDay = Math.min(
          new Date(year, currentMonth, 0).getDate(),
          Math.max(currentDay, Math.min(31, currentDay + (liveDecCount % 3)))
        );
        const liveNextDue = formatYmd(year, currentMonth, dueDay);
        asset = {
          ...asset,
          maintenanceLogs: trimmedLogs,
          lastCompletedDate: lastLogDate || asset.lastCompletedDate,
          nextDueDate: liveNextDue,
          updatedAt: ctx.nowIso,
        };
        changedAssetsMap.set(asset.id, asset);
      }
    }

    // Ensure every active asset has a valid future/current nextDueDate
    if (
      !asset.isVirtualParent &&
      !isAssetInactiveForPpm(asset) &&
      asset.ppmFrequency &&
      asset.ppmFrequency !== 'None' &&
      !asset.nextDueDate
    ) {
      const fallbackDue =
        calculateNextDueDateFromFrequency(ctx.todayIso, asset.ppmFrequency, ctx.todayIso, 'fixed_schedule') ||
        ctx.todayIso;
      asset = { ...asset, nextDueDate: fallbackDue, updatedAt: ctx.nowIso };
      changedAssetsMap.set(asset.id, asset);
    }

    if (forceChangedAssetIds.has(asset.id) && !changedAssetsMap.has(asset.id)) {
      changedAssetsMap.set(asset.id, asset);
    }

    finalAssets.push(asset);
  }

  const physicalAssets = finalAssets.filter((a) => !a.isVirtualParent);

  // ---------------------------------------------------------------------------
  // 4. Multi-Frequency PPM Regimes (seed key statutory regimes if missing)
  // ---------------------------------------------------------------------------
  const existingRegimeAssetIds = new Set(input.existingPpmRegimes.map((r) => r.assetId));
  const addedPpmRegimes: AssetPpmRegime[] = [];
  const candidateRegimeAssets = [
    pickMatchingAsset(physicalAssets, ['boiler', 'heat'], 0),
    pickMatchingAsset(physicalAssets, ['fire', 'alarm'], 1),
    pickMatchingAsset(physicalAssets, ['water', 'calorifier', 'cwst'], 2),
    pickMatchingAsset(physicalAssets, ['lift', 'elevator'], 3),
    pickMatchingAsset(physicalAssets, ['chiller', 'ahu'], 4),
    pickMatchingAsset(physicalAssets, ['elec', 'switch', 'light'], 5),
  ];
  const seenCandidateIds = new Set<string>();
  for (const candidate of candidateRegimeAssets) {
    if (!candidate || seenCandidateIds.has(candidate.id) || existingRegimeAssetIds.has(candidate.id)) {
      continue;
    }
    seenCandidateIds.add(candidate.id);
    const suggested = suggestDefaultRegimesForAsset(candidate, cid);
    for (const reg of suggested) {
      addedPpmRegimes.push({
        ...reg,
        orgId: cid,
        lastCompletedDate:
          currentMonth > 1
            ? formatYmd(year, currentMonth - 1, Math.min(25, 10 + (seenCandidateIds.size * 3) % 15))
            : formatYmd(year, 1, Math.max(1, currentDay - 5)),
        updatedAt: ctx.nowIso,
      });
    }
  }
  const ppmRegimes = [...input.existingPpmRegimes, ...addedPpmRegimes];

  // ---------------------------------------------------------------------------
  // 5. Year-Round Contractor Call-Outs (12 spread Jan..currentMonth, 2-3 live)
  // ---------------------------------------------------------------------------
  const existingCalloutIds = new Set(input.existingCallouts.map((c) => c.id));
  const existingCurrentYearCallouts = input.existingCallouts.filter((c) =>
    (c.calloutDateTime || '').startsWith(`${year}-`)
  );
  const addedCallouts: CalloutRecord[] = [];
  const targetCalloutCount = 12;

  if (existingCurrentYearCallouts.length < targetCalloutCount && physicalAssets.length > 0) {
    for (let idx = 0; idx < YEAR_CALLOUT_SCENARIOS.length; idx++) {
      if (existingCurrentYearCallouts.length + addedCallouts.length >= targetCalloutCount) break;
      const calloutId = sanitizeDocId(`CAL-YR-${year}-${prefix}-${String(idx + 1).padStart(2, '0')}`);
      if (existingCalloutIds.has(calloutId)) continue;

      const scenario = YEAR_CALLOUT_SCENARIOS[idx];
      const matchedAsset = pickMatchingAsset(physicalAssets, scenario.assetKeywords, idx)!;
      const matchedCon = pickMatchingContractor(contractors, scenario.trade, idx);

      // Spread first 9 across months 1..max(1, currentMonth-1) as closed historical callouts;
      // place final 3 in the current month as live (active / ongoing / closed)
      const isLiveSlot = idx >= 9;
      let targetMonth: number;
      let targetDay: number;
      let status: CalloutStatus;

      if (!isLiveSlot && currentMonth > 1) {
        const spanMonths = currentMonth - 1;
        targetMonth = 1 + Math.floor((idx * spanMonths) / 9);
        targetDay = 6 + ((seedBase + idx * 5) % 19);
        status = 'closed';
      } else {
        targetMonth = currentMonth;
        const maxLiveDay = Math.max(1, currentDay);
        targetDay = Math.max(1, maxLiveDay - (11 - idx) * 2);
        status = idx === 9 ? 'ongoing' : idx === 10 ? 'active' : 'closed';
      }

      const eventYmd = formatYmd(year, targetMonth, targetDay);
      const calloutDateTime = toIsoAtHour(eventYmd, 8 + (idx % 6), 20);
      const attended = status !== 'active';
      const resolved = status === 'closed';
      const attendedDateTime = attended ? toIsoAtHour(eventYmd, 10 + (idx % 5), 45) : undefined;
      const resolvedDateTime = resolved ? toIsoAtHour(eventYmd, 15 + (idx % 4), 10) : undefined;

      const record: CalloutRecord = {
        id: calloutId,
        referenceNumber: `CAL-${prefix}-${year}-${String(101 + idx)}`,
        calloutDateTime,
        contractorId: matchedCon?.id || `CON-${prefix}-001`,
        contractorName: matchedCon?.companyName || matchedAsset.assignedTo || 'Approved FM Contractor',
        contractorPhone: matchedCon?.emergencyPhone || matchedCon?.officePhone || '0800 555 0199',
        tradeCategory: matchedCon?.tradeCategory || scenario.trade,
        assetId: matchedAsset.id,
        assetCode: matchedAsset.assetCode,
        assetDescription: matchedAsset.assetDescription,
        building: matchedAsset.building,
        location: matchedAsset.location,
        assetSystem: matchedAsset.assetSystem,
        defectDescription: scenario.defect,
        priority: scenario.priority,
        contractorAttended: attended,
        attendedDateTime,
        attendingEngineerName: attended ? scenario.engineerName : undefined,
        engineerNotes: attended ? scenario.engineerNotes : undefined,
        isResolved: resolved,
        status,
        unresolvedReason: status === 'ongoing' ? scenario.unresolvedReason : undefined,
        partsRequired: status === 'ongoing' ? scenario.partsRequired : undefined,
        temporaryMitigations: status !== 'closed' ? scenario.mitigations : undefined,
        nextScheduledVisit: status === 'ongoing' ? addDaysYmd(referenceDate, 2) : undefined,
        resolvedDateTime,
        resolutionNotes: resolved ? scenario.resolutionNotes : undefined,
        signedOffBy: resolved ? companyActorLabel : undefined,
        loggedBy: companyActorLabel,
        updatedAt: resolvedDateTime || calloutDateTime,
        updatedBy: companyActorLabel,
        orgId: cid,
      };
      addedCallouts.push(record);
      existingCalloutIds.add(calloutId);
    }
  }
  const callouts = [...input.existingCallouts, ...addedCallouts];

  // ---------------------------------------------------------------------------
  // 6. Year-Round In-House Reactive Breakdown Jobs (12 spread Jan..currentMonth)
  // ---------------------------------------------------------------------------
  const existingReactiveIds = new Set(input.existingReactiveJobs.map((j) => j.id));
  const existingCurrentYearReactive = input.existingReactiveJobs.filter((j) =>
    (j.createdAt || '').startsWith(`${year}-`)
  );
  const addedReactiveJobs: ReactiveBreakdownJob[] = [];
  const targetReactiveCount = 12;
  const tenantSlug = (input.company.code || cid).toLowerCase().replace(/[^a-z0-9-]/g, '');

  if (existingCurrentYearReactive.length < targetReactiveCount && physicalAssets.length > 0) {
    for (let idx = 0; idx < YEAR_REACTIVE_SCENARIOS.length; idx++) {
      if (existingCurrentYearReactive.length + addedReactiveJobs.length >= targetReactiveCount) break;
      const jobId = sanitizeDocId(`RJ-YR-${year}-${prefix}-${String(idx + 1).padStart(2, '0')}`);
      if (existingReactiveIds.has(jobId)) continue;

      const scenario = YEAR_REACTIVE_SCENARIOS[idx];
      const matchedAsset = pickMatchingAsset(physicalAssets, scenario.assetKeywords, idx + 2)!;
      const engineer = activeStaffPool[idx % Math.max(1, activeStaffPool.length)];
      const isLiveSlot = idx >= 8;

      let targetMonth: number;
      let targetDay: number;
      let status: ReactiveBreakdownJob['status'];
      let isPaused = false;

      if (!isLiveSlot && currentMonth > 1) {
        const spanMonths = currentMonth - 1;
        targetMonth = 1 + Math.floor((idx * spanMonths) / 8);
        targetDay = 4 + ((seedBase + idx * 7) % 21);
        status = 'completed';
      } else {
        targetMonth = currentMonth;
        const maxLiveDay = Math.max(1, currentDay);
        targetDay = Math.max(1, maxLiveDay - (11 - idx));
        if (idx === 8) {
          status = 'ongoing';
        } else if (idx === 9) {
          status = 'ongoing';
          isPaused = true;
        } else if (idx === 10) {
          status = 'reported';
        } else {
          status = 'completed';
        }
      }

      const eventYmd = formatYmd(year, targetMonth, targetDay);
      const createdIso = toIsoAtHour(eventYmd, 9 + (idx % 5), 10);
      const startedIso = status !== 'reported' ? toIsoAtHour(eventYmd, 10 + (idx % 5), 0) : undefined;
      const completedIso = status === 'completed' ? toIsoAtHour(eventYmd, 14 + (idx % 4), 30) : undefined;

      const rawJob: ReactiveBreakdownJob = {
        id: jobId,
        referenceNumber: `BRK-${prefix}-${String(201 + idx)}`,
        tenantId: cid,
        tenantSlug,
        source: idx % 2 === 0 ? 'qr_portal' : 'manual',
        site: matchedAsset.building,
        location: matchedAsset.location,
        assetId: matchedAsset.id,
        assetCode: matchedAsset.assetCode,
        assetDescription: matchedAsset.assetDescription,
        category: scenario.category,
        urgency: scenario.urgency,
        description: scenario.description,
        reporterName: scenario.reporterName,
        status,
        assignedEngineerId: engineer?.id,
        assignedEngineerUsername: engineer?.username,
        assignedEngineerName: engineer?.name,
        assignedAt: engineer ? createdIso : undefined,
        assignedBy: companyActorLabel,
        isPaused,
        pauseReason: isPaused ? scenario.pauseReason : undefined,
        accumulatedWorkSeconds:
          status === 'completed' ? 3600 + (idx % 4) * 1800 : status === 'ongoing' ? 2400 : 0,
        startedAt: startedIso,
        pausedAt: isPaused ? toIsoAtHour(eventYmd, 12, 30) : undefined,
        completedAt: completedIso,
        completionSummary: status === 'completed' ? scenario.completionSummary : undefined,
        notes: [
          {
            id: `note-${jobId}-1`,
            createdAt: createdIso,
            authorName: scenario.reporterName,
            text: `Fault reported: ${scenario.description}`,
            type: 'note',
          },
          ...(status === 'completed'
            ? [
                {
                  id: `note-${jobId}-2`,
                  createdAt: completedIso!,
                  authorName: engineer?.name || companyActorLabel,
                  text: scenario.completionSummary,
                  type: 'completed' as const,
                },
              ]
            : isPaused
            ? [
                {
                  id: `note-${jobId}-2`,
                  createdAt: toIsoAtHour(eventYmd, 12, 30),
                  authorName: engineer?.name || companyActorLabel,
                  text: `Job placed on hold: ${scenario.pauseReason}`,
                  type: 'paused' as const,
                },
              ]
            : []),
        ],
        createdAt: createdIso,
        updatedAt: completedIso || startedIso || createdIso,
        updatedBy: engineer?.name || companyActorLabel,
      };

      addedReactiveJobs.push(buildRulesCompliantReactiveJob(rawJob));
      existingReactiveIds.add(jobId);
    }
  }
  const reactiveJobs = [...input.existingReactiveJobs, ...addedReactiveJobs];

  // ---------------------------------------------------------------------------
  // 7. UK Nominal Cost Codes & Year-Round Purchase Orders (8 spread across year)
  // ---------------------------------------------------------------------------
  const existingCostCodeIds = new Set(input.existingCostCodes.map((cc) => cc.id));
  const defaultCodes = buildDefaultCostCodesForYear(cid, year, ctx.nowIso);
  const addedCostCodes = defaultCodes.filter((cc) => !existingCostCodeIds.has(cc.id));
  const costCodes = [...input.existingCostCodes, ...addedCostCodes];

  const existingPoIds = new Set(input.existingPurchaseOrders.map((p) => p.id));
  const existingYearPos = input.existingPurchaseOrders.filter((p) =>
    (p.requestedAt || '').startsWith(`${year}-`)
  );
  const addedPurchaseOrders: PurchaseOrderRecord[] = [];
  const targetPoCount = 8;

  const poTemplates: Array<{
    title: string;
    description: string;
    sourceType: PurchaseOrderRecord['sourceType'];
    trade: ContractorTrade;
    assetKeywords: string[];
    costCode: string;
    lineItems: PurchaseOrderLineItem[];
    statusIfHistorical: PurchaseOrderStatus;
    statusIfLive: PurchaseOrderStatus;
    invoicedVarianceGbp?: number;
  }> = [
    {
      title: 'Q1 Commercial Boiler Combustion Servicing & CP15 Gas Certification',
      description: 'Scheduled quarterly gas safety inspection, burner tuning, and CP15 certification.',
      sourceType: 'ppm',
      trade: 'HVAC',
      assetKeywords: ['boiler', 'heat'],
      costCode: '6300',
      lineItems: [
        { id: 'li-1', description: 'Gas Safe Commercial Engineer Servicing (2 Boilers)', category: 'subcontractor', quantity: 1, unitCost: 780, vatRate: 20 },
        { id: 'li-2', description: 'Burner Gasket & Electrode Consumables Kit', category: 'parts', quantity: 1, unitCost: 145, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'paid',
    },
    {
      title: 'BS 5839-1 Semi-Annual Fire Alarm Panel & Device Loop Servicing',
      description: 'Full 6-monthly addressable fire panel test, device polling, and standby battery load check.',
      sourceType: 'ppm',
      trade: 'Fire & Security',
      assetKeywords: ['fire', 'alarm'],
      costCode: '6400',
      lineItems: [
        { id: 'li-1', description: 'BAFE SP203-1 6-Monthly Panel & Zone Servicing', category: 'subcontractor', quantity: 1, unitCost: 540, vatRate: 20 },
        { id: 'li-2', description: '2x 12V 17Ah Sealed Lead-Acid Backup Batteries', category: 'parts', quantity: 2, unitCost: 48, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'issued',
    },
    {
      title: 'LOLER 6-Month Thorough Examination & Passenger Lift Door Guide Remedial',
      description: 'Statutory LOLER inspection follow-up: replace worn car door guide shoes and interlock contact.',
      sourceType: 'callout',
      trade: 'Lifts & Escalators',
      assetKeywords: ['lift', 'elevator'],
      costCode: '6500',
      lineItems: [
        { id: 'li-1', description: 'Lift Engineer Two-Person Remedial Attendance', category: 'labour', quantity: 4, unitCost: 115, vatRate: 20 },
        { id: 'li-2', description: 'OEM Door Guide Shoe & Safety Interlock Kit', category: 'parts', quantity: 1, unitCost: 340, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'invoiced',
      invoicedVarianceGbp: 120,
    },
    {
      title: 'ACOP L8 Legionella Sampling, Calorifier Blowdown & TMV3 Calibration',
      description: 'UKAS-accredited water sampling across sentinel outlets plus TMV3 fail-safe servicing.',
      sourceType: 'ppm',
      trade: 'Water Hygiene & Legionella',
      assetKeywords: ['water', 'calorifier', 'cwst'],
      costCode: '6600',
      lineItems: [
        { id: 'li-1', description: 'LCA Water Hygiene Engineer & UKAS Lab Sampling', category: 'subcontractor', quantity: 1, unitCost: 495, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'paid',
    },
    {
      title: 'Main LV Switchgear Thermographic Survey & Feeder MCCB Replacement',
      description: 'Out-of-hours infrared busbar survey and replacement of thermally stressed 160A feeder breaker.',
      sourceType: 'callout',
      trade: 'Electrical',
      assetKeywords: ['switch', 'elec', 'ups'],
      costCode: '6100',
      lineItems: [
        { id: 'li-1', description: 'Out-of-Hours NICEIC Engineer Attendance', category: 'callout_fee', quantity: 1, unitCost: 195, vatRate: 20 },
        { id: 'li-2', description: '160A MCCB Module & Thermographic Survey Report', category: 'parts', quantity: 1, unitCost: 685, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'approved',
    },
    {
      title: 'AHU Supply Fan Drive Belt, Bearing Kit & F7 Filter Bank Replacement',
      description: 'Planned overhaul of primary AHU fan assembly and full set of F7 pleated bag filters.',
      sourceType: 'ppm',
      trade: 'HVAC',
      assetKeywords: ['ahu', 'vent', 'chiller'],
      costCode: '6300',
      lineItems: [
        { id: 'li-1', description: 'Set of 12x F7 Rigid Bag Filters & Pre-Filters', category: 'parts', quantity: 1, unitCost: 410, vatRate: 20 },
        { id: 'li-2', description: 'SKF Bearing Kit, V-Belts & Laser Alignment Labour', category: 'labour', quantity: 5, unitCost: 92, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'issued',
    },
    {
      title: 'Emergency Boiler Flue Sensor & Pressurisation Relief Valve Remedial',
      description: 'Reactive callout remediation to replace drifted flue thermistor and weeping PRV.',
      sourceType: 'callout',
      trade: 'HVAC',
      assetKeywords: ['boiler', 'heat'],
      costCode: '6200',
      lineItems: [
        { id: 'li-1', description: 'Emergency 4-Hour Response Callout & Diagnostic', category: 'callout_fee', quantity: 1, unitCost: 185, vatRate: 20 },
        { id: 'li-2', description: 'OEM Flue Thermistor Probe & 3-Bar Brass PRV', category: 'parts', quantity: 1, unitCost: 315, vatRate: 20 },
      ],
      statusIfHistorical: 'paid',
      statusIfLive: 'approved',
    },
    {
      title: 'Commercial Boiler Burner Control PCB & Full Combustion Overhaul',
      description: 'Capital preventative overhaul of primary burner control module and gas valve train.',
      sourceType: 'asset',
      trade: 'HVAC',
      assetKeywords: ['boiler', 'chiller'],
      costCode: '6300',
      lineItems: [
        { id: 'li-1', description: 'OEM Commercial Burner Control PCB & Ignition Kit', category: 'parts', quantity: 1, unitCost: 980, vatRate: 20 },
        { id: 'li-2', description: 'Commercial Gas Engineer Commissioning Labour (6 hrs)', category: 'labour', quantity: 6, unitCost: 95, vatRate: 20 },
      ],
      statusIfHistorical: 'pending_approval',
      statusIfLive: 'pending_approval',
    },
  ];

  if (existingYearPos.length < targetPoCount && physicalAssets.length > 0) {
    for (let idx = 0; idx < poTemplates.length; idx++) {
      if (existingYearPos.length + addedPurchaseOrders.length >= targetPoCount) break;
      const poId = sanitizeDocId(`PO-YR-${year}-${prefix}-${String(idx + 1).padStart(2, '0')}`);
      if (existingPoIds.has(poId)) continue;

      const tpl = poTemplates[idx];
      const matchedAsset = pickMatchingAsset(physicalAssets, tpl.assetKeywords, idx);
      const matchedCon = pickMatchingContractor(contractors, tpl.trade, idx);
      const matchedCode = costCodes.find((cc) => cc.code === tpl.costCode) || costCodes[0];
      const linkedCallout =
        tpl.sourceType === 'callout'
          ? callouts.find((c) => c.tradeCategory === tpl.trade) || callouts[idx % Math.max(1, callouts.length)]
          : undefined;

      const isLivePo = idx >= 5;
      const poMonth =
        !isLivePo && currentMonth > 1
          ? 1 + Math.floor((idx * (currentMonth - 1)) / 5)
          : currentMonth;
      const poDay = !isLivePo && currentMonth > 1 ? 10 + (idx * 3) % 15 : Math.max(1, currentDay - (7 - idx));
      const reqIso = toIsoAtHour(formatYmd(year, poMonth, poDay), 10, 0);
      const status = isLivePo ? tpl.statusIfLive : tpl.statusIfHistorical;

      const netAmount = tpl.lineItems.reduce((s, li) => s + li.quantity * li.unitCost, 0);
      const vatAmount = Math.round(netAmount * 0.2 * 100) / 100;
      const grossAmount = Math.round((netAmount + vatAmount) * 100) / 100;
      const invoicedGrossAmount =
        status === 'paid'
          ? grossAmount
          : status === 'invoiced'
          ? Math.round((grossAmount + (tpl.invoicedVarianceGbp || 0)) * 100) / 100
          : undefined;

      const poRecord: PurchaseOrderRecord = {
        id: poId,
        orgId: cid,
        poNumber: `PO-${prefix}-${year}-${String(idx + 1).padStart(4, '0')}`,
        isExternalPo: idx === 2,
        externalPoReference: idx === 2 ? `FIN-${year}-${4400 + idx}` : undefined,
        title: tpl.title,
        description: tpl.description,
        status,
        sourceType: tpl.sourceType,
        assetId: matchedAsset?.id,
        assetCode: matchedAsset?.assetCode,
        building: matchedAsset?.building,
        calloutId: linkedCallout?.id,
        calloutRef: linkedCallout?.referenceNumber,
        contractorId: matchedCon?.id,
        contractorName: matchedCon?.companyName || 'Approved FM Contractor',
        costCodeId: matchedCode?.id,
        costCodeLabel: matchedCode ? `${matchedCode.code} - ${matchedCode.name}` : undefined,
        lineItems: tpl.lineItems,
        netAmount,
        vatAmount,
        grossAmount,
        quotedAmount: grossAmount,
        invoicedGrossAmount,
        invoiceNumber:
          status === 'paid' || status === 'invoiced'
            ? `INV-${prefix}-${year}-${5100 + idx}`
            : undefined,
        invoiceDate:
          status === 'paid' || status === 'invoiced'
            ? formatYmd(year, poMonth, Math.min(28, poDay + 3))
            : undefined,
        paidAt:
          status === 'paid'
            ? toIsoAtHour(formatYmd(year, poMonth, Math.min(28, poDay + 10)), 14, 0)
            : undefined,
        approvalThresholdExceeded: grossAmount > 1000,
        requestedBy: activeStaffPool[0]?.name || companyActorLabel,
        requestedAt: reqIso,
        approvedBy: status !== 'pending_approval' ? companyActorLabel : undefined,
        approvedAt: status !== 'pending_approval' ? reqIso : undefined,
        issuedAt:
          status === 'issued' || status === 'invoiced' || status === 'paid' ? reqIso : undefined,
        updatedAt: reqIso,
      };

      addedPurchaseOrders.push(poRecord);
      existingPoIds.add(poId);
    }
  }
  const purchaseOrders = [...input.existingPurchaseOrders, ...addedPurchaseOrders];

  // ---------------------------------------------------------------------------
  // 8. Compliance Certificates & Vault Documents (8 per company)
  // ---------------------------------------------------------------------------
  const existingDocIds = new Set(input.existingDocuments.map((d) => d.id));
  const addedDocuments: ComplianceDocument[] = [];
  const targetDocCount = 8;

  if (input.existingDocuments.length < targetDocCount && physicalAssets.length > 0) {
    const boilerAsset = pickMatchingAsset(physicalAssets, ['boiler', 'heat'], 0);
    const liftAsset = pickMatchingAsset(physicalAssets, ['lift', 'elevator'], 1);
    const waterAsset = pickMatchingAsset(physicalAssets, ['water', 'calorifier', 'cwst'], 2);
    const fireAsset = pickMatchingAsset(physicalAssets, ['fire', 'alarm'], 3);
    const elecAsset = pickMatchingAsset(physicalAssets, ['switch', 'elec', 'ups'], 4);
    const chillerAsset = pickMatchingAsset(physicalAssets, ['chiller', 'ahu'], 5);
    const con1 = contractors[0];
    const con2 = contractors[1] || contractors[0];

    const docSpecs: ComplianceDocument[] = [
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-CP15`),
        orgId: cid,
        entityType: 'asset',
        entityId: boilerAsset?.id || 'asset-boiler',
        assetId: boilerAsset?.id,
        assetCode: boilerAsset?.assetCode,
        building: boilerAsset?.building,
        category: 'statutory_certificate',
        title: `Commercial Gas Safety Certificate (CP15) — ${year}`,
        certificateType: 'Commercial Gas Safety Certificate (CP15 / CP17)',
        certificateNumber: `CP15-${year}-${prefix}-01`,
        issuedDate: addDaysYmd(referenceDate, -95),
        expiryDate: addDaysYmd(referenceDate, 270),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/asset/${boilerAsset?.id || 'boiler'}/cp15_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_CP15_Gas_Safety_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 428400,
        notes: 'Annual combustion analysis and gas tightness test passed across main boiler plant.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -95), 14, 0),
        updatedAt: ctx.nowIso,
        verifiedAt: toIsoAtHour(addDaysYmd(referenceDate, -94), 9, 30),
        verifiedBy: companyActorLabel,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-LOLER`),
        orgId: cid,
        entityType: 'asset',
        entityId: liftAsset?.id || 'asset-lift',
        assetId: liftAsset?.id,
        assetCode: liftAsset?.assetCode,
        building: liftAsset?.building,
        category: 'statutory_certificate',
        title: `LOLER 6-Month Thorough Examination Report — ${year}`,
        certificateType: 'LOLER Thorough Examination (6-Month / 12-Month)',
        certificateNumber: `SAFED-${year}-${prefix}-02`,
        issuedDate: addDaysYmd(referenceDate, -162),
        expiryDate: addDaysYmd(referenceDate, 19),
        outcome: 'Advisory',
        storagePath: `tenants/${cid}/asset/${liftAsset?.id || 'lift'}/loler_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_LOLER_Thorough_Exam_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 612900,
        notes: 'Due for renewal within 30 days. Minor Category B door guide shoe advisory tracked.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -162), 11, 20),
        updatedAt: ctx.nowIso,
        verifiedAt: toIsoAtHour(addDaysYmd(referenceDate, -160), 10, 0),
        verifiedBy: companyActorLabel,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-L8`),
        orgId: cid,
        entityType: 'asset',
        entityId: waterAsset?.id || 'asset-water',
        assetId: waterAsset?.id,
        assetCode: waterAsset?.assetCode,
        building: waterAsset?.building,
        category: 'statutory_certificate',
        title: `ACOP L8 Legionella Water Sample & Hygiene Report — ${year}`,
        certificateType: 'L8 Legionella Water Hygiene / Sample Report',
        certificateNumber: `LCA-L8-${year}-${prefix}-03`,
        issuedDate: addDaysYmd(referenceDate, -42),
        expiryDate: addDaysYmd(referenceDate, 140),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/asset/${waterAsset?.id || 'water'}/l8_report_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_L8_Legionella_Report_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 389100,
        notes: 'Nil Legionella detected across sentinel outlets. Hot flow >=60C, cold <=18C.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -42), 15, 10),
        updatedAt: ctx.nowIso,
        verifiedAt: toIsoAtHour(addDaysYmd(referenceDate, -41), 9, 0),
        verifiedBy: companyActorLabel,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-FIRE`),
        orgId: cid,
        entityType: 'asset',
        entityId: fireAsset?.id || 'asset-fire',
        assetId: fireAsset?.id,
        assetCode: fireAsset?.assetCode,
        building: fireAsset?.building,
        category: 'statutory_certificate',
        title: `BS 5839-1 Fire Detection & Alarm Servicing Certificate — ${year}`,
        certificateType: 'Fire Alarm Inspection & Servicing (BS 5839)',
        certificateNumber: `BAFE-5839-${year}-${prefix}-04`,
        issuedDate: addDaysYmd(referenceDate, -60),
        expiryDate: addDaysYmd(referenceDate, 122),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/asset/${fireAsset?.id || 'fire'}/bs5839_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_BS5839_Fire_Alarm_Cert_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 514200,
        notes: '100% addressable devices tested satisfactory; standby battery load verified.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -60), 16, 0),
        updatedAt: ctx.nowIso,
        verifiedAt: toIsoAtHour(addDaysYmd(referenceDate, -59), 11, 0),
        verifiedBy: companyActorLabel,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-EICR`),
        orgId: cid,
        entityType: 'asset',
        entityId: elecAsset?.id || 'asset-elec',
        assetId: elecAsset?.id,
        assetCode: elecAsset?.assetCode,
        building: elecAsset?.building,
        category: 'statutory_certificate',
        title: '5-Year Fixed Wire Electrical Installation Condition Report (EICR)',
        certificateType: 'Fixed Wire Electrical Inspection (EICR)',
        certificateNumber: `NICEIC-EICR-${prefix}-05`,
        issuedDate: addDaysYmd(referenceDate, -380),
        expiryDate: addDaysYmd(referenceDate, 1445),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/asset/${elecAsset?.id || 'elec'}/eicr_5yr.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_Fixed_Wire_EICR_Satisfactory.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 1842000,
        notes: 'Overall assessment Satisfactory. All C2 observations rectified and certified.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -380), 13, 0),
        updatedAt: ctx.nowIso,
        verifiedAt: toIsoAtHour(addDaysYmd(referenceDate, -375), 10, 0),
        verifiedBy: companyActorLabel,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-FGAS`),
        orgId: cid,
        entityType: 'asset',
        entityId: chillerAsset?.id || 'asset-chiller',
        assetId: chillerAsset?.id,
        assetCode: chillerAsset?.assetCode,
        building: chillerAsset?.building,
        category: 'statutory_certificate',
        title: `F-Gas Leak Detection & Refrigerant Register — ${year}`,
        certificateType: 'F-Gas Leak Inspection & Refrigerant Log',
        certificateNumber: `FGAS-${year}-${prefix}-06`,
        issuedDate: addDaysYmd(referenceDate, -50),
        expiryDate: addDaysYmd(referenceDate, 130),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/asset/${chillerAsset?.id || 'chiller'}/fgas_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_FGas_Register_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 342100,
        notes: 'Zero refrigerant leaks detected; CO2-equivalent log updated to DEFRA standard.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -50), 12, 30),
        updatedAt: ctx.nowIso,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-INS`),
        orgId: cid,
        entityType: 'contractor',
        entityId: con1?.id || 'con-1',
        contractorId: con1?.id,
        contractorName: con1?.companyName || 'Approved HVAC Contractor',
        category: 'insurance',
        title: `Public & Employers Liability Insurance (£10M Cover) — ${year}`,
        certificateType: 'Public & Employers Liability Insurance',
        certificateNumber: `PL-UK-${year}-${prefix}-07`,
        issuedDate: addDaysYmd(referenceDate, -340),
        expiryDate: addDaysYmd(referenceDate, 24),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/contractor/${con1?.id || 'con-1'}/insurance_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_Contractor_Insurance_10M_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 245000,
        notes: 'Policy renewal due within 30 days — renewal reminder sent via Contractor Portal.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -340), 10, 0),
        updatedAt: ctx.nowIso,
        isLocalFallback: true,
      },
      {
        id: sanitizeDocId(`DOC-YR-${year}-${prefix}-RAMS`),
        orgId: cid,
        entityType: 'contractor',
        entityId: con2?.id || 'con-2',
        contractorId: con2?.id,
        contractorName: con2?.companyName || 'Specialist Electrical Contractor',
        category: 'rams',
        title: `Annual Site RAMS & SafeContractor Pack — ${year}`,
        certificateType: 'RAMS (Risk Assessment & Method Statement)',
        certificateNumber: `RAMS-${year}-${prefix}-08`,
        issuedDate: addDaysYmd(referenceDate, -75),
        expiryDate: addDaysYmd(referenceDate, 290),
        outcome: 'Pass',
        storagePath: `tenants/${cid}/contractor/${con2?.id || 'con-2'}/rams_${year}.pdf`,
        downloadUrl: '',
        fileName: `${prefix}_Site_RAMS_Pack_${year}.pdf`,
        contentType: 'application/pdf',
        fileSizeBytes: 918500,
        notes: 'Approved for plant room isolation (LOTO), hot work, and rooftop access.',
        uploadedBy: companyActorLabel,
        uploadedAt: toIsoAtHour(addDaysYmd(referenceDate, -75), 11, 0),
        updatedAt: ctx.nowIso,
        isLocalFallback: true,
      },
    ];

    for (const d of docSpecs) {
      if (input.existingDocuments.length + addedDocuments.length >= targetDocCount) break;
      if (existingDocIds.has(d.id)) continue;
      addedDocuments.push(d);
      existingDocIds.add(d.id);
    }
  }
  const documents = [...input.existingDocuments, ...addedDocuments];

  // ---------------------------------------------------------------------------
  // 9. Company-Isolated Operational Change Log (strictly company users, NEVER Super Admin)
  // ---------------------------------------------------------------------------
  const existingLogIds = new Set(input.existingChangeLogs.map((l) => l.id));
  const addedChangeLogs: SessionChangeLogEntry[] = [];
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const monthsToLog = Math.max(1, currentMonth);
  for (let m = 1; m <= monthsToLog; m++) {
    const chgId = sanitizeDocId(`CHG-YR-${year}-${String(m).padStart(2, '0')}-${prefix}`);
    if (existingLogIds.has(chgId)) continue;

    const logDay = m === currentMonth ? Math.max(1, Math.min(currentDay, 15)) : 24;
    const logYmd = formatYmd(year, m, logDay);
    const staffActor = activeStaffPool[(m - 1) % Math.max(1, activeStaffPool.length)];
    const actorStr = staffActor
      ? `${staffActor.name} (${staffActor.jobTitle || staffActor.role})`
      : companyActorLabel;
    const sampleAsset = physicalAssets[(m - 1) % Math.max(1, physicalAssets.length)];

    addedChangeLogs.push({
      id: chgId,
      timestamp: formatUkTimestamp(logYmd, 15, 30),
      isoTimestamp: toIsoAtHour(logYmd, 15, 30),
      userName: actorStr,
      action: m === currentMonth ? 'update' : 'batch_edit',
      title:
        m === currentMonth
          ? `${monthNames[m - 1]} ${year} PPM & Compliance Review Updated`
          : `PPM Completed: ${monthNames[m - 1]} ${year} Statutory & Mandatory Schedule`,
      details:
        m === currentMonth
          ? `Reviewed live ${monthNames[m - 1]} ${year} PPM tasks, verified certificates, and triaged open reactive callouts for ${input.company.name}.`
          : `Signed off scheduled ${monthNames[m - 1]} ${year} SFG20 PPM visits across ${input.company.name} plant rooms and updated Maintenance History logs.`,
      assetCode: sampleAsset?.assetCode,
      count: Math.max(1, Math.min(18, Math.round(physicalAssets.length / 4))),
      orgId: cid,
    });
    existingLogIds.add(chgId);
  }

  const changeLogs = [...addedChangeLogs, ...input.existingChangeLogs].sort((a, b) =>
    (b.isoTimestamp || '').localeCompare(a.isoTimestamp || '')
  );

  return {
    year,
    users,
    addedUsers,
    contractors,
    changedContractors,
    assets: finalAssets,
    changedAssets: Array.from(changedAssetsMap.values()),
    ppmLogsAdded,
    ppmRegimes,
    addedPpmRegimes,
    callouts,
    addedCallouts,
    reactiveJobs,
    addedReactiveJobs,
    costCodes,
    addedCostCodes,
    purchaseOrders,
    addedPurchaseOrders,
    documents,
    addedDocuments,
    changeLogs,
    addedChangeLogs,
  };
}
