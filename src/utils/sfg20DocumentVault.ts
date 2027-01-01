import type {
  AssetItem,
  AssetPpmRegime,
  ComplianceDocument,
  ContractorSupplier,
  DocumentCategory,
  SFG20Tier,
} from '../types';
import {
  DOCUMENT_CATEGORY_LABELS,
  getDocumentExpiryStatus,
} from '../services/documentVaultService';
import { isAssetInactiveForPpm } from './ppmCompletion';

export type VaultFolderGroupMode = 'sfg20' | 'building' | 'category';

export type Sfg20VaultFolderId =
  | 'fire-life-safety'
  | 'gas-heating-boilers'
  | 'electrical-fixed-wire'
  | 'water-hygiene-l8'
  | 'lifting-fall-arrest'
  | 'hvac-fgas'
  | 'asbestos-hs'
  | 'contractors-rams-insurance'
  | 'commercial-pos-invoices'
  | 'om-manuals-warranties';

export interface Sfg20VaultFolderDefinition {
  id: Sfg20VaultFolderId;
  title: string;
  shortTitle: string;
  sfg20Badge: string;
  sfg20Tier: SFG20Tier | 'Commercial';
  sfg20Code: string;
  legislation: string;
  whatIsInside: string;
  defaultCategory: DocumentCategory;
  defaultCertificateType: string;
  accent:
    | 'rose'
    | 'orange'
    | 'blue'
    | 'sky'
    | 'purple'
    | 'emerald'
    | 'amber'
    | 'indigo'
    | 'slate'
    | 'teal';
}

export const SFG20_VAULT_FOLDERS: Sfg20VaultFolderDefinition[] = [
  {
    id: 'fire-life-safety',
    title: 'Fire & Life Safety',
    shortTitle: 'Fire & Life Safety',
    sfg20Badge: 'SFG20 Red · RRO 2005',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SFG20 15-01 / 16-01',
    legislation: 'Regulatory Reform (Fire Safety) Order 2005',
    whatIsInside:
      'Fire Alarm BS 5839 servicing, Emergency Lighting BS 5266 tests, Fire Risk Assessments (FRA), Dry Risers & Extinguisher certs.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'Fire Alarm Inspection & Servicing (BS 5839)',
    accent: 'rose',
  },
  {
    id: 'gas-heating-boilers',
    title: 'Gas, Heating & Boilers',
    shortTitle: 'Gas & Boilers',
    sfg20Badge: 'SFG20 Red · Gas Safety Regs 1998',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SFG20 05-01 / COMB',
    legislation: 'Gas Safety (Installation & Use) Regulations 1998',
    whatIsInside:
      'Commercial CP15/CP17 & Domestic CP12 Gas Safety records, boiler flue combustion logs, and PSSR pressure vessel inspections.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'Commercial Gas Safety Certificate (CP15 / CP17)',
    accent: 'orange',
  },
  {
    id: 'electrical-fixed-wire',
    title: 'Electrical & Fixed Wire',
    shortTitle: 'Electrical & EICR',
    sfg20Badge: 'SFG20 Red · EAWR 1989',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SFG20 12-01',
    legislation: 'Electricity at Work Regulations 1989',
    whatIsInside:
      '5-Year Fixed Wire Electrical Installation Condition Reports (EICR), PAT testing logs, thermal imaging & lightning protection.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'Fixed Wire Electrical Inspection (EICR)',
    accent: 'blue',
  },
  {
    id: 'water-hygiene-l8',
    title: 'Water Hygiene & Legionella',
    shortTitle: 'Water & L8',
    sfg20Badge: 'SFG20 Red · HSE ACOP L8',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SFG20 20-01 / WATR',
    legislation: 'HSE ACOP L8 / Health & Safety at Work Act 1974',
    whatIsInside:
      'Legionella Risk Assessments, cold water tank cleans, calorifier logs, water sampling reports & TMV3 thermostatic valve records.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'L8 Legionella Water Hygiene / Sample Report',
    accent: 'sky',
  },
  {
    id: 'lifting-fall-arrest',
    title: 'Lifting & Fall Arrest (LOLER)',
    shortTitle: 'Lifting & LOLER',
    sfg20Badge: 'SFG20 Red · LOLER 1998',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SFG20 28-01 / ACCE',
    legislation: 'LOLER 1998 & Work at Height Regulations 2005 (BS 7883)',
    whatIsInside:
      '6-Month & 12-Month LOLER thorough examinations for lifts/hoists, roof eyebolt pull tests (BS 7883) & mansafe anchorage certs.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'LOLER Thorough Examination (6-Month / 12-Month)',
    accent: 'purple',
  },
  {
    id: 'hvac-fgas',
    title: 'HVAC, Ventilation & F-Gas',
    shortTitle: 'HVAC & F-Gas',
    sfg20Badge: 'SFG20 Red/Pink · F-Gas 2015',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'SFG20 01-01 / ACON / VENT',
    legislation: 'F-Gas Regulations 2015 & EPBD TM44',
    whatIsInside:
      'F-Gas refrigerant leak check logs, TM44 air conditioning energy inspections, chiller reports, AHU filter & kitchen extraction cleans.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'F-Gas Refrigerant Leak Check Log',
    accent: 'emerald',
  },
  {
    id: 'asbestos-hs',
    title: 'Asbestos & Statutory H&S',
    shortTitle: 'Asbestos & H&S',
    sfg20Badge: 'SFG20 Red · CAR 2012',
    sfg20Tier: 'Statutory',
    sfg20Code: 'SFG20 MNGT',
    legislation: 'Control of Asbestos Regulations 2012 (CAR 2012)',
    whatIsInside:
      'Asbestos management surveys, annual re-inspection reports, statutory H&S audits, COSHH sheets & general compliance records.',
    defaultCategory: 'statutory_certificate',
    defaultCertificateType: 'Asbestos Management Survey / Re-inspection (CAR 2012)',
    accent: 'amber',
  },
  {
    id: 'contractors-rams-insurance',
    title: 'Contractors, RAMS & Insurance',
    shortTitle: 'RAMS & Insurance',
    sfg20Badge: 'SFG20 Pink · Mandatory',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'CDM 2015 / HSE',
    legislation: 'Health & Safety at Work Act 1974 & CDM 2015',
    whatIsInside:
      'Contractor Public & Employers Liability Insurance, site-specific RAMS PDFs, SafeContractor, CHAS, BAFE & NICEIC accreditations.',
    defaultCategory: 'rams',
    defaultCertificateType: 'RAMS (Risk Assessment & Method Statement)',
    accent: 'indigo',
  },
  {
    id: 'commercial-pos-invoices',
    title: 'Purchase Orders, Quotes & Invoices',
    shortTitle: 'POs & Invoices',
    sfg20Badge: 'Commercial · Audit',
    sfg20Tier: 'Commercial',
    sfg20Code: 'Finance Trail',
    legislation: 'Financial Governance & 3-Way Match Audit',
    whatIsInside:
      'Approved Purchase Orders (internal & external Finance POs), contractor quotes, multi-bid RFQs & final job costing invoices.',
    defaultCategory: 'purchase_order',
    defaultCertificateType: 'Purchase Order (External / Finance PO)',
    accent: 'slate',
  },
  {
    id: 'om-manuals-warranties',
    title: 'O&M Manuals, Service Sheets & Warranties',
    shortTitle: 'O&M & Service',
    sfg20Badge: 'SFG20 Amber/Green · Lifecycle',
    sfg20Tier: 'Discretionary',
    sfg20Code: 'Asset Lifecycle',
    legislation: 'BSRIA BG 6 / Asset Handover Best Practice',
    whatIsInside:
      'PPM service sheets, engineer job reports, OEM operation manuals, commissioning witness records, warranties & fault photos.',
    defaultCategory: 'om_manual',
    defaultCertificateType: 'O&M Manual / As-Built Drawing',
    accent: 'teal',
  },
];

export const SFG20_VAULT_FOLDER_MAP: Record<Sfg20VaultFolderId, Sfg20VaultFolderDefinition> =
  SFG20_VAULT_FOLDERS.reduce((acc, f) => {
    acc[f.id] = f;
    return acc;
  }, {} as Record<Sfg20VaultFolderId, Sfg20VaultFolderDefinition>);

const CATEGORY_PLAIN_DESCRIPTIONS: Record<DocumentCategory, string> = {
  statutory_certificate: 'Legally required UK statutory compliance certificate & test record',
  service_sheet: 'Engineer PPM service sheet or maintenance attendance job report',
  rams: 'Contractor Risk Assessment & Method Statement required before site works',
  insurance: 'Contractor Public & Employers Liability insurance cover certificate',
  accreditation: 'Third-party trade competency accreditation (SafeContractor, CHAS, NICEIC, Gas Safe)',
  om_manual: 'Manufacturer Operation & Maintenance manual or technical schematic',
  commissioning: 'Plant installation commissioning witness test & handover record',
  warranty: 'OEM manufacturer warranty or extended parts guarantee',
  fault_photo: 'Site inspection or before/after reactive breakdown evidence photograph',
  purchase_order: 'Authorised estates or finance Purchase Order document',
  contractor_quote: 'Itemised contractor quotation or remedial work estimate',
  invoice: 'Final contractor invoice linked to PO 3-way match audit',
  quote_or_invoice: 'Contractor commercial quote or job costing invoice',
  permit_to_work: 'Signed UK HSE Digital Permit-to-Work (Hot Works, LOTO, Height or Confined Space) with dual signatures & handback record',
};

export function describeDocumentPlainEnglish(doc: ComplianceDocument): string {
  if (doc.certificateType && doc.certificateType.trim()) {
    const base = doc.certificateType.trim();
    if (doc.certificateNumber) {
      return `${base} · Ref ${doc.certificateNumber}`;
    }
    return base;
  }
  const fallback = CATEGORY_PLAIN_DESCRIPTIONS[doc.category] || 'Compliance & estates document';
  return doc.certificateNumber ? `${fallback} · Ref ${doc.certificateNumber}` : fallback;
}

function classifyDisciplineFromText(text: string): Sfg20VaultFolderId | null {
  const t = text.toLowerCase();
  if (/legionella|acop\s*l8|\bl8\b|water\s*hygiene|cold\s*water|tmv3?|tap\s*temp|chlorin/.test(t)) {
    return 'water-hygiene-l8';
  }
  if (/eicr|fixed\s*wire|pat\s*test|bs\s*7671|electrical|distribution\s*board|switchgear|lightning|generator|ups\b/.test(t)) {
    return 'electrical-fixed-wire';
  }
  if (
    /fire|bs\s*5839|bs\s*5266|extinguisher|emergency\s*light|sprinkler|dry\s*riser|smoke\s*damper|damper|smoke|fra\b/.test(
      t
    )
  ) {
    return 'fire-life-safety';
  }
  if (/loler|lift|elevator|hoist|crane|eyebolt|fall\s*arrest|bs\s*7883|mansafe|latchway|cradle|access\s*equip/.test(t)) {
    return 'lifting-fall-arrest';
  }
  if (/gas\s*safe|cp12|cp15|cp17|boiler|combust|flue|burner|heating|pssr|calorifier|\bgas\b/.test(t)) {
    return 'gas-heating-boilers';
  }
  if (/f-?gas|tm44|chiller|ahu|air\s*cond|hvac|refrigerant|ventilation|extract|split\s*ac|duct/.test(t)) {
    return 'hvac-fgas';
  }
  if (/asbestos|car\s*2012|coshh|health\s*&?\s*safety|h&s|permit-to-work|\bptw\b/.test(t)) {
    return 'asbestos-hs';
  }
  if (/water|tank|hygiene/.test(t)) {
    return 'water-hygiene-l8';
  }
  return null;
}

export function classifyDocumentToSfg20Folder(
  doc: ComplianceDocument,
  linkedAsset?: AssetItem
): Sfg20VaultFolderId {
  // Explicit Permit-to-Work, commercial & contractor folders first
  if (doc.category === 'permit_to_work') {
    return 'asbestos-hs';
  }
  if (
    doc.category === 'purchase_order' ||
    doc.category === 'contractor_quote' ||
    doc.category === 'invoice' ||
    doc.category === 'quote_or_invoice'
  ) {
    return 'commercial-pos-invoices';
  }
  if (
    doc.category === 'rams' ||
    doc.category === 'insurance' ||
    doc.category === 'accreditation'
  ) {
    return 'contractors-rams-insurance';
  }
  if (
    doc.category === 'om_manual' ||
    doc.category === 'commissioning' ||
    doc.category === 'warranty' ||
    doc.category === 'fault_photo'
  ) {
    return 'om-manuals-warranties';
  }

  // Classify on primary document identity first so incidental mentions in notes (e.g. "fire spur" on an EICR) never misfile the cert
  const primaryText = [doc.certificateType, doc.title, doc.fileName].filter(Boolean).join(' ');
  const primaryMatch = classifyDisciplineFromText(primaryText);
  if (primaryMatch) return primaryMatch;

  const secondaryText = [
    linkedAsset?.assetSystem,
    linkedAsset?.assetDescription,
    linkedAsset?.sfg20Code,
    doc.notes,
  ]
    .filter(Boolean)
    .join(' ');

  const secondaryMatch = classifyDisciplineFromText(secondaryText);
  if (secondaryMatch) return secondaryMatch;

  if (doc.category === 'service_sheet') return 'om-manuals-warranties';
  return 'asbestos-hs';
}

export function classifyAssetToSfg20Folder(asset: AssetItem): Sfg20VaultFolderId {
  const haystack = [
    asset.assetSystem,
    asset.assetDescription,
    asset.assetCode,
    asset.sfg20Code,
  ]
    .filter(Boolean)
    .join(' ');

  if (/fire|smoke\s*damper|bs\s*5839|bs\s*5266|extinguisher|dry\s*riser/.test(haystack.toLowerCase())) {
    return 'fire-life-safety';
  }

  const code = (asset.sfg20Code || '').toUpperCase();
  if (code === 'COMB' || code === 'HEAT') return 'gas-heating-boilers';
  if (code === 'WATR' || code === 'PUBH') return 'water-hygiene-l8';
  if (code === 'ACCE') return 'lifting-fall-arrest';
  if (code === 'ACON' || code === 'VENT') return 'hvac-fgas';
  if (code === 'MNGT') return 'asbestos-hs';

  return classifyDisciplineFromText(haystack) || 'fire-life-safety';
}

export type LegalReminderStatus = 'missing' | 'expired' | 'expiring_soon';

export interface Sfg20LegalReminderItem {
  id: string;
  status: LegalReminderStatus;
  severity: 'critical' | 'warning';
  folderId: Sfg20VaultFolderId;
  sfg20Tier: SFG20Tier;
  sfg20Code: string;
  legislation: string;
  requiredDocumentTitle: string;
  reasonDetail: string;
  daysDelta?: number; // negative = overdue/expired, positive = days left
  expiryDate?: string;
  building?: string;
  asset?: AssetItem;
  contractor?: ContractorSupplier;
  document?: ComplianceDocument;
  suggestedCategory: DocumentCategory;
  suggestedCertificateType: string;
}

export interface Sfg20LegalRemindersSummary {
  reminders: Sfg20LegalReminderItem[];
  statutoryCoveragePct: number;
  statutoryAssetsTotal: number;
  statutoryAssetsCovered: number;
  missingCount: number;
  expiredCount: number;
  expiringCount: number;
  leadDays: number;
}

export const VAULT_REMINDER_LEAD_DAYS_STORAGE_KEY = 'estates_cafm_vault_reminder_lead_days_v1';

export function loadStoredVaultReminderLeadDays(companyId?: string): 30 | 60 | 90 {
  if (typeof window === 'undefined') return 30;
  try {
    const key = companyId
      ? `${VAULT_REMINDER_LEAD_DAYS_STORAGE_KEY}_${companyId}`
      : VAULT_REMINDER_LEAD_DAYS_STORAGE_KEY;
    const raw = Number(window.localStorage.getItem(key));
    if (raw === 30 || raw === 60 || raw === 90) return raw;
  } catch {
    // ignore storage errors
  }
  return 30;
}

export function saveStoredVaultReminderLeadDays(days: number, companyId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const key = companyId
      ? `${VAULT_REMINDER_LEAD_DAYS_STORAGE_KEY}_${companyId}`
      : VAULT_REMINDER_LEAD_DAYS_STORAGE_KEY;
    window.localStorage.setItem(key, String(days));
  } catch {
    // ignore storage errors
  }
}

function getTodayIso(referenceDate?: Date): string {
  const d = referenceDate || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00`);
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export interface BuildSfg20LegalRemindersInput {
  assets: AssetItem[];
  ppmRegimes?: AssetPpmRegime[];
  documents: ComplianceDocument[];
  contractors: ContractorSupplier[];
  leadDays?: number;
  referenceDate?: Date;
}

/**
 * SFG20 Legal Paperwork Reminder & Evidence Gap Engine.
 * Cross-checks SFG20 Red (Statutory) & Pink (Mandatory) assets, uploaded statutory certificates,
 * and contractor Public Liability Insurance to flag missing, expired, or due-for-renewal paperwork.
 */
export function buildSfg20LegalReminders(
  input: BuildSfg20LegalRemindersInput
): Sfg20LegalRemindersSummary {
  const leadDays = input.leadDays ?? 30;
  const todayIso = getTodayIso(input.referenceDate);
  const reminders: Sfg20LegalReminderItem[] = [];

  const assetById = new Map<string, AssetItem>();
  const assetByCode = new Map<string, AssetItem>();
  for (const a of input.assets || []) {
    assetById.set(a.id, a);
    if (a.assetCode) assetByCode.set(a.assetCode.trim().toLowerCase(), a);
  }

  const contractorById = new Map<string, ContractorSupplier>();
  const contractorByName = new Map<string, ContractorSupplier>();
  for (const c of input.contractors || []) {
    contractorById.set(c.id, c);
    if (c.companyName) contractorByName.set(c.companyName.trim().toLowerCase(), c);
  }

  // Index uploaded documents by asset ID / code and by building+folder for coverage matching
  const docsByAssetId = new Map<string, ComplianceDocument[]>();
  const docsByFolderAndBuilding = new Map<string, ComplianceDocument[]>();
  const addToMap = (map: Map<string, ComplianceDocument[]>, key: string, doc: ComplianceDocument) => {
    const arr = map.get(key) || [];
    arr.push(doc);
    map.set(key, arr);
  };

  for (const doc of input.documents || []) {
    const linkedAsset =
      (doc.assetId ? assetById.get(doc.assetId) : undefined) ||
      (doc.assetCode ? assetByCode.get(doc.assetCode.trim().toLowerCase()) : undefined);
    const folderId = classifyDocumentToSfg20Folder(doc, linkedAsset);

    if (doc.assetId) addToMap(docsByAssetId, doc.assetId, doc);
    if (linkedAsset && linkedAsset.id !== doc.assetId) {
      addToMap(docsByAssetId, linkedAsset.id, doc);
    }
    for (const extraId of doc.additionalAssetIds || []) {
      addToMap(docsByAssetId, extraId, doc);
    }
    const bKey = `${folderId}::${(doc.building || linkedAsset?.building || 'estate').trim().toLowerCase()}`;
    addToMap(docsByFolderAndBuilding, bKey, doc);
  }

  // Track which document IDs have already generated a reminder
  const remindedDocIds = new Set<string>();

  // 1. Check uploaded statutory / mandatory documents that are expired or expiring within leadDays
  for (const doc of input.documents || []) {
    if (!doc.expiryDate) continue;
    const isLegalCategory =
      doc.category === 'statutory_certificate' ||
      doc.category === 'insurance' ||
      doc.category === 'rams' ||
      doc.category === 'accreditation';
    if (!isLegalCategory) continue;

    const daysLeft = diffDaysIso(todayIso, doc.expiryDate);
    if (daysLeft > leadDays) continue;

    remindedDocIds.add(doc.id);
    const linkedAsset =
      (doc.assetId ? assetById.get(doc.assetId) : undefined) ||
      (doc.assetCode ? assetByCode.get(doc.assetCode.trim().toLowerCase()) : undefined);
    const linkedContractor =
      (doc.contractorId ? contractorById.get(doc.contractorId) : undefined) ||
      (doc.contractorName
        ? contractorByName.get(doc.contractorName.trim().toLowerCase())
        : undefined) ||
      (linkedAsset?.contractorId ? contractorById.get(linkedAsset.contractorId) : undefined) ||
      (linkedAsset?.assignedTo
        ? contractorByName.get(linkedAsset.assignedTo.trim().toLowerCase())
        : undefined);

    const folderId = classifyDocumentToSfg20Folder(doc, linkedAsset);
    const folderDef = SFG20_VAULT_FOLDER_MAP[folderId];
    const isExpired = daysLeft < 0;

    reminders.push({
      id: `legal-doc-${doc.id}`,
      status: isExpired ? 'expired' : 'expiring_soon',
      severity: isExpired ? 'critical' : 'warning',
      folderId,
      sfg20Tier:
        doc.category === 'statutory_certificate'
          ? 'Statutory'
          : folderDef.sfg20Tier === 'Commercial'
          ? 'Mandatory'
          : folderDef.sfg20Tier,
      sfg20Code: linkedAsset?.sfg20Code || folderDef.sfg20Code,
      legislation: folderDef.legislation,
      requiredDocumentTitle: doc.title || doc.certificateType || folderDef.defaultCertificateType,
      reasonDetail: isExpired
        ? `Expired ${Math.abs(daysLeft)}d ago (${doc.expiryDate.slice(0, 10)}) · ${
            linkedAsset ? `Asset ${linkedAsset.assetCode} (${linkedAsset.building || 'Campus'})` : doc.building || 'Estate-wide'
          } · Legal renewal upload required`
        : `Expires in ${daysLeft === 0 ? 'today' : `${daysLeft}d`} (${doc.expiryDate.slice(0, 10)}) · ${
            linkedAsset ? `Asset ${linkedAsset.assetCode} (${linkedAsset.building || 'Campus'})` : doc.building || 'Estate-wide'
          }`,
      daysDelta: daysLeft,
      expiryDate: doc.expiryDate,
      building: doc.building || linkedAsset?.building,
      asset: linkedAsset,
      contractor: linkedContractor,
      document: doc,
      suggestedCategory: doc.category,
      suggestedCertificateType: doc.certificateType || folderDef.defaultCertificateType,
    });
  }

  // 2. Cross-check SFG20 Red (Statutory) physical assets for MISSING valid statutory certificates
  const statutoryAssets = (input.assets || []).filter(
    (a) => !a.isVirtualParent && !isAssetInactiveForPpm(a) && a.sfg20Tier === 'Statutory'
  );

  // Also check statutory PPM regimes to capture any asset with an active Statutory regime
  const statutoryAssetIds = new Set(statutoryAssets.map((a) => a.id));
  for (const reg of input.ppmRegimes || []) {
    if (reg.active && reg.sfg20Tier === 'Statutory' && !statutoryAssetIds.has(reg.assetId)) {
      const matched = assetById.get(reg.assetId);
      if (matched && !matched.isVirtualParent && !isAssetInactiveForPpm(matched)) {
        statutoryAssets.push(matched);
        statutoryAssetIds.add(matched.id);
      }
    }
  }

  let statutoryAssetsCovered = 0;
  // Deduplicate missing-cert reminders by (building + folder + normalized asset system) so a bank of 20 identical extinguishers produces 1 crisp actionable reminder instead of 20 duplicates
  const missingGroupSeen = new Set<string>();

  for (const asset of statutoryAssets) {
    const folderId = classifyAssetToSfg20Folder(asset);
    const folderDef = SFG20_VAULT_FOLDER_MAP[folderId];

    const directDocs = docsByAssetId.get(asset.id) || [];
    const buildingFolderDocs =
      docsByFolderAndBuilding.get(
        `${folderId}::${(asset.building || 'estate').trim().toLowerCase()}`
      ) || [];
    const estateWideFolderDocs =
      docsByFolderAndBuilding.get(`${folderId}::estate`) || [];

    const candidateDocs = [...directDocs, ...buildingFolderDocs, ...estateWideFolderDocs].filter(
      (d) => d.category === 'statutory_certificate' || d.category === 'service_sheet'
    );

    const hasValidCert = candidateDocs.some((d) => {
      const st = getDocumentExpiryStatus(d.expiryDate);
      return st === 'valid' || st === 'expiring_30d' || st === 'no_expiry';
    });

    if (hasValidCert) {
      statutoryAssetsCovered += 1;
      continue;
    }

    // Check if an expired cert already created a reminder for this exact asset
    const hasExpiredReminder = directDocs.some((d) => remindedDocIds.has(d.id));
    if (hasExpiredReminder) continue;

    const dedupeKey = `${(asset.building || 'Campus').toLowerCase()}::${folderId}::${(
      asset.assetSystem || asset.assetDescription || asset.assetCode
    )
      .trim()
      .toLowerCase()}`;
    if (missingGroupSeen.has(dedupeKey)) continue;
    missingGroupSeen.add(dedupeKey);

    const assignedContractor =
      (asset.contractorId ? contractorById.get(asset.contractorId) : undefined) ||
      (asset.assignedTo
        ? contractorByName.get(asset.assignedTo.trim().toLowerCase())
        : undefined);

    reminders.push({
      id: `legal-missing-${asset.id}`,
      status: 'missing',
      severity: 'critical',
      folderId,
      sfg20Tier: 'Statutory',
      sfg20Code: asset.sfg20Code || folderDef.sfg20Code,
      legislation: folderDef.legislation,
      requiredDocumentTitle: folderDef.defaultCertificateType,
      reasonDetail: `Required by ${folderDef.legislation} · Asset ${asset.assetCode} (${
        asset.building || 'Campus'
      }) · No valid statutory certificate on file`,
      building: asset.building,
      asset,
      contractor: assignedContractor,
      suggestedCategory: 'statutory_certificate',
      suggestedCertificateType: folderDef.defaultCertificateType,
    });
  }

  // 2B. Surface SFG20 PPM regimes closed under an "Awaiting Contractor Certificate (7-day chase)" hold
  for (const reg of input.ppmRegimes || []) {
    if (!reg.active || reg.closedLoopStatus !== 'awaiting_certificate') continue;
    const asset = assetById.get(reg.assetId);
    if (!asset || asset.isVirtualParent || isAssetInactiveForPpm(asset)) continue;
    const folderId = classifyAssetToSfg20Folder(asset);
    const folderDef = SFG20_VAULT_FOLDER_MAP[folderId];
    const holdUntil = reg.certificateHoldUntil;
    const daysLeft = holdUntil ? diffDaysIso(todayIso, holdUntil) : 0;
    const isPastChase = holdUntil ? daysLeft < 0 : false;
    const assignedContractor =
      (reg.contractorId ? contractorById.get(reg.contractorId) : undefined) ||
      (reg.assignedTo ? contractorByName.get(reg.assignedTo.trim().toLowerCase()) : undefined);

    reminders.push({
      id: `legal-cert-hold-${reg.id}`,
      status: isPastChase ? 'expired' : 'missing',
      severity: 'critical',
      folderId,
      sfg20Tier: reg.sfg20Tier === 'Statutory' ? 'Statutory' : 'Mandatory',
      sfg20Code: reg.sfg20ScheduleCode || asset.sfg20Code || folderDef.sfg20Code,
      legislation: folderDef.legislation,
      requiredDocumentTitle: `${reg.regimeName} — Pending Statutory Certificate`,
      reasonDetail: `PPM signed off awaiting contractor certificate${
        holdUntil ? ` (chase deadline ${holdUntil})` : ''
      } · Asset ${asset.assetCode} (${asset.building || 'Campus'})`,
      daysDelta: holdUntil ? daysLeft : undefined,
      expiryDate: holdUntil,
      building: asset.building,
      asset,
      contractor: assignedContractor,
      suggestedCategory: 'statutory_certificate',
      suggestedCertificateType: folderDef.defaultCertificateType,
    });
  }

  // 3. Check Contractor Public Liability Insurance expiry (SFG20 Pink / HSE Mandatory)
  for (const contractor of input.contractors || []) {
    if (contractor.status === 'Inactive' || !contractor.insuranceExpiry) continue;
    const daysLeft = diffDaysIso(todayIso, contractor.insuranceExpiry);
    if (daysLeft > leadDays) continue;

    const isExpired = daysLeft < 0;
    const folderDef = SFG20_VAULT_FOLDER_MAP['contractors-rams-insurance'];
    reminders.push({
      id: `legal-ins-${contractor.id}`,
      status: isExpired ? 'expired' : 'expiring_soon',
      severity: isExpired ? 'critical' : 'warning',
      folderId: 'contractors-rams-insurance',
      sfg20Tier: 'Mandatory',
      sfg20Code: 'CDM 2015 / HSE',
      legislation: folderDef.legislation,
      requiredDocumentTitle: `${contractor.companyName} — Public Liability Insurance`,
      reasonDetail: isExpired
        ? `Expired ${Math.abs(daysLeft)}d ago (${contractor.insuranceExpiry.slice(0, 10)}) · Contractor dispatch gated until renewed certificate uploaded`
        : `Expires in ${daysLeft === 0 ? 'today' : `${daysLeft}d`} (${contractor.insuranceExpiry.slice(0, 10)}) · Request renewed insurance certificate`,
      daysDelta: daysLeft,
      expiryDate: contractor.insuranceExpiry,
      contractor,
      suggestedCategory: 'insurance',
      suggestedCertificateType: 'Public & Employers Liability Insurance',
    });
  }

  // Sort: Missing & Expired Critical first (oldest expired first), then Expiring Soon (soonest first)
  const statusWeight: Record<LegalReminderStatus, number> = {
    missing: 1,
    expired: 2,
    expiring_soon: 3,
  };

  reminders.sort((a, b) => {
    const sw = statusWeight[a.status] - statusWeight[b.status];
    if (sw !== 0) return sw;
    const da = typeof a.daysDelta === 'number' ? a.daysDelta : -9999;
    const db = typeof b.daysDelta === 'number' ? b.daysDelta : -9999;
    return da - db;
  });

  const statutoryAssetsTotal = statutoryAssets.length;
  const statutoryCoveragePct =
    statutoryAssetsTotal > 0
      ? Math.round((statutoryAssetsCovered / statutoryAssetsTotal) * 100)
      : 100;

  return {
    reminders,
    statutoryCoveragePct,
    statutoryAssetsTotal,
    statutoryAssetsCovered,
    missingCount: reminders.filter((r) => r.status === 'missing').length,
    expiredCount: reminders.filter((r) => r.status === 'expired').length,
    expiringCount: reminders.filter((r) => r.status === 'expiring_soon').length,
    leadDays,
  };
}

export interface VaultFolderSummary {
  id: string;
  title: string;
  shortTitle: string;
  sfg20Badge: string;
  legislation: string;
  whatIsInside: string;
  accent: Sfg20VaultFolderDefinition['accent'];
  defaultCategory: DocumentCategory;
  defaultCertificateType: string;
  defaultBuilding?: string;
  documents: ComplianceDocument[];
  totalBytes: number;
  missingCount: number;
  expiredCount: number;
  expiringCount: number;
}

export function buildVaultFolders(
  mode: VaultFolderGroupMode,
  documents: ComplianceDocument[],
  assets: AssetItem[],
  reminders: Sfg20LegalReminderItem[]
): VaultFolderSummary[] {
  const assetById = new Map<string, AssetItem>();
  const assetByCode = new Map<string, AssetItem>();
  for (const a of assets) {
    assetById.set(a.id, a);
    if (a.assetCode) assetByCode.set(a.assetCode.trim().toLowerCase(), a);
  }

  if (mode === 'sfg20') {
    const docsByFolder = new Map<Sfg20VaultFolderId, ComplianceDocument[]>();
    for (const def of SFG20_VAULT_FOLDERS) docsByFolder.set(def.id, []);

    for (const doc of documents) {
      const linked =
        (doc.assetId ? assetById.get(doc.assetId) : undefined) ||
        (doc.assetCode ? assetByCode.get(doc.assetCode.trim().toLowerCase()) : undefined);
      const fid = classifyDocumentToSfg20Folder(doc, linked);
      docsByFolder.get(fid)?.push(doc);
    }

    return SFG20_VAULT_FOLDERS.map((def) => {
      const folderDocs = docsByFolder.get(def.id) || [];
      const folderReminders = reminders.filter((r) => r.folderId === def.id);
      const expiredDocs = folderDocs.filter(
        (d) => getDocumentExpiryStatus(d.expiryDate) === 'expired'
      ).length;
      const expiringDocs = folderDocs.filter(
        (d) => getDocumentExpiryStatus(d.expiryDate) === 'expiring_30d'
      ).length;

      return {
        id: def.id,
        title: def.title,
        shortTitle: def.shortTitle,
        sfg20Badge: def.sfg20Badge,
        legislation: def.legislation,
        whatIsInside: def.whatIsInside,
        accent: def.accent,
        defaultCategory: def.defaultCategory,
        defaultCertificateType: def.defaultCertificateType,
        documents: folderDocs,
        totalBytes: folderDocs.reduce((sum, d) => sum + (d.fileSizeBytes || 0), 0),
        missingCount: folderReminders.filter((r) => r.status === 'missing').length,
        expiredCount: Math.max(
          expiredDocs,
          folderReminders.filter((r) => r.status === 'expired').length
        ),
        expiringCount: Math.max(
          expiringDocs,
          folderReminders.filter((r) => r.status === 'expiring_soon').length
        ),
      };
    });
  }

  if (mode === 'building') {
    const buildingNames = new Set<string>();
    for (const a of assets) {
      if (!a.isVirtualParent && a.building?.trim()) buildingNames.add(a.building.trim());
    }
    for (const d of documents) {
      if (d.building?.trim()) buildingNames.add(d.building.trim());
    }

    const sortedBuildings = Array.from(buildingNames).sort((a, b) => a.localeCompare(b));
    const folders: VaultFolderSummary[] = sortedBuildings.map((bName) => {
      const bDocs = documents.filter(
        (d) => (d.building || '').trim().toLowerCase() === bName.toLowerCase()
      );
      const bReminders = reminders.filter(
        (r) => (r.building || '').trim().toLowerCase() === bName.toLowerCase()
      );
      return {
        id: `bldg-${bName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        title: bName,
        shortTitle: bName,
        sfg20Badge: 'Site Compliance Folder',
        legislation: 'All SFG20 Statutory, Mandatory & Lifecycle Records',
        whatIsInside: `All certificates, service sheets, RAMS, POs & manuals filed for ${bName}.`,
        accent: 'blue',
        defaultCategory: 'statutory_certificate',
        defaultCertificateType: 'Fire Alarm Inspection & Servicing (BS 5839)',
        defaultBuilding: bName,
        documents: bDocs,
        totalBytes: bDocs.reduce((sum, d) => sum + (d.fileSizeBytes || 0), 0),
        missingCount: bReminders.filter((r) => r.status === 'missing').length,
        expiredCount: bDocs.filter((d) => getDocumentExpiryStatus(d.expiryDate) === 'expired').length,
        expiringCount: bDocs.filter((d) => getDocumentExpiryStatus(d.expiryDate) === 'expiring_30d')
          .length,
      };
    });

    const estateWideDocs = documents.filter((d) => !(d.building || '').trim());
    const estateWideReminders = reminders.filter((r) => !(r.building || '').trim());
    folders.push({
      id: 'bldg-estate-wide',
      title: 'Estate-Wide & Contractor Records',
      shortTitle: 'Estate-Wide',
      sfg20Badge: 'Portfolio & Suppliers',
      legislation: 'Estate-Wide Statutory & Contractor Governance',
      whatIsInside:
        'Portfolio-wide certificates, contractor insurance policies, SafeContractor accreditations & multi-site documents.',
      accent: 'indigo',
      defaultCategory: 'insurance',
      defaultCertificateType: 'Public & Employers Liability Insurance',
      documents: estateWideDocs,
      totalBytes: estateWideDocs.reduce((sum, d) => sum + (d.fileSizeBytes || 0), 0),
      missingCount: estateWideReminders.filter((r) => r.status === 'missing').length,
      expiredCount: estateWideDocs.filter((d) => getDocumentExpiryStatus(d.expiryDate) === 'expired')
        .length,
      expiringCount: estateWideDocs.filter(
        (d) => getDocumentExpiryStatus(d.expiryDate) === 'expiring_30d'
      ).length,
    });

    return folders;
  }

  // Group by Document Category
  const categoriesOrder: DocumentCategory[] = [
    'statutory_certificate',
    'permit_to_work',
    'service_sheet',
    'rams',
    'insurance',
    'accreditation',
    'purchase_order',
    'contractor_quote',
    'invoice',
    'om_manual',
    'commissioning',
    'warranty',
    'fault_photo',
  ];

  const categoryAccents: Record<DocumentCategory, Sfg20VaultFolderDefinition['accent']> = {
    statutory_certificate: 'rose',
    permit_to_work: 'amber',
    service_sheet: 'emerald',
    rams: 'indigo',
    insurance: 'amber',
    accreditation: 'sky',
    purchase_order: 'slate',
    contractor_quote: 'purple',
    invoice: 'slate',
    om_manual: 'teal',
    commissioning: 'blue',
    warranty: 'emerald',
    fault_photo: 'orange',
    quote_or_invoice: 'slate',
  };

  return categoriesOrder.map((cat) => {
    const cDocs = documents.filter(
      (d) =>
        d.category === cat || (cat === 'invoice' && d.category === 'quote_or_invoice')
    );
    const cReminders = reminders.filter((r) => r.suggestedCategory === cat);
    return {
      id: `cat-${cat}`,
      title: DOCUMENT_CATEGORY_LABELS[cat],
      shortTitle: DOCUMENT_CATEGORY_LABELS[cat],
      sfg20Badge: cat === 'statutory_certificate' ? 'SFG20 Red · Statutory' : 'Document Type',
      legislation:
        cat === 'statutory_certificate'
          ? 'UK Statutory Maintenance Compliance'
          : 'Estates CAFM Document Vault',
      whatIsInside: CATEGORY_PLAIN_DESCRIPTIONS[cat],
      accent: categoryAccents[cat],
      defaultCategory: cat,
      defaultCertificateType: DOCUMENT_CATEGORY_LABELS[cat],
      documents: cDocs,
      totalBytes: cDocs.reduce((sum, d) => sum + (d.fileSizeBytes || 0), 0),
      missingCount: cReminders.filter((r) => r.status === 'missing').length,
      expiredCount: cDocs.filter((d) => getDocumentExpiryStatus(d.expiryDate) === 'expired').length,
      expiringCount: cDocs.filter((d) => getDocumentExpiryStatus(d.expiryDate) === 'expiring_30d')
        .length,
    };
  });
}
