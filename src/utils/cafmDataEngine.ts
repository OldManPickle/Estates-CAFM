import * as XLSX from 'xlsx';
import {
  AssetItem,
  AssetStatus,
  BSRIARisk,
  CalloutRecord,
  ContractorSupplier,
  PPMFrequency,
  SFG20Tier,
} from '../types';
import { toNaturalLanguageSystem } from './assetSystems';
import { DEFAULT_COMPANY_ID, getActiveCompanyId } from './companyContext';
import { calculateDefaultNextDueDate, parseScheduleDate } from './dateUtils';
import { checkIsVirtualParent, exportToCsv, exportToExcel, inferBSRIARisk, inferSFG20Tier } from './excelParser';
import { getSFG20Code, getSFG20Meaning, inferSFG20Code, inferSFG20Frequency } from './sfg20Codes';
import { sanitizeAssignedContractor, sanitizeDocId } from './storage';

export type CafmAssetFieldKey =
  | 'assetCode'
  | 'assetDescription'
  | 'building'
  | 'location'
  | 'assetSystem'
  | 'assetStatus'
  | 'assetGroup'
  | 'assetQuantity'
  | 'sfg20Tier'
  | 'sfg20Code'
  | 'bsriaRisk'
  | 'ppmFrequency'
  | 'nextDueDate'
  | 'lastCompletedDate'
  | 'assignedTo'
  | 'permitRequired'
  | 'clocOwner'
  | 'maintenanceNotes';

export interface CafmFieldDefinition {
  key: CafmAssetFieldKey;
  label: string;
  group: 'Core Identity' | 'Compliance & Risk' | 'PPM & Operations';
  required?: boolean;
  hint: string;
  synonyms: string[];
}

export const CAFM_ASSET_FIELD_DEFS: CafmFieldDefinition[] = [
  {
    key: 'assetCode',
    label: 'Asset Code / Tag',
    group: 'Core Identity',
    required: true,
    hint: 'Unique equipment identifier used for Smart Merge (e.g. BLR-LH-01)',
    synonyms: [
      'assetcode',
      'asset_code',
      'code',
      'tagnumber',
      'assettag',
      'assetref',
      'assetid',
      'itemcode',
      'equipmentid',
      'plantref',
      'plantcode',
      'barcode',
    ],
  },
  {
    key: 'assetDescription',
    label: 'Asset Description / Name',
    group: 'Core Identity',
    required: true,
    hint: 'Human-readable asset title (e.g. Main Heating Boiler #1)',
    synonyms: [
      'assetdescription',
      'description',
      'assetname',
      'itemdescription',
      'name',
      'equipmentname',
      'assettitle',
      'title',
      'plantdescription',
    ],
  },
  {
    key: 'building',
    label: 'Building / Site',
    group: 'Core Identity',
    hint: 'Building or property name (e.g. London House)',
    synonyms: ['building', 'property', 'site', 'sitename', 'estate', 'premises', 'complex', 'block', 'facility'],
  },
  {
    key: 'location',
    label: 'Location / Room',
    group: 'Core Identity',
    hint: 'Floor, plant room, or area (e.g. Basement Plant Room)',
    synonyms: ['location', 'room', 'space', 'area', 'floorroom', 'specificlocation', 'zone', 'floor', 'sublocation'],
  },
  {
    key: 'assetSystem',
    label: 'System / Discipline',
    group: 'Core Identity',
    hint: 'Engineering system (e.g. Heating & Boilers, Fire Safety)',
    synonyms: ['assetsystem', 'system', 'discipline', 'trade', 'category', 'service', 'servicetype', 'assettype'],
  },
  {
    key: 'assetStatus',
    label: 'Asset Status',
    group: 'Compliance & Risk',
    hint: 'Active, Under Repair, Decommissioned, Redundant, or Inactive',
    synonyms: ['assetstatus', 'status', 'condition', 'state', 'operationalstatus'],
  },
  {
    key: 'assetGroup',
    label: 'Asset Group',
    group: 'Compliance & Risk',
    hint: 'Physical Asset or Virtual Parent category',
    synonyms: ['assetgroup', 'group', 'categorytype', 'assetclassification', 'classification', 'hierarchy'],
  },
  {
    key: 'assetQuantity',
    label: 'Quantity',
    group: 'Compliance & Risk',
    hint: 'Numeric unit count (defaults to 1)',
    synonyms: ['assetquantity', 'quantity', 'qty', 'count', 'units'],
  },
  {
    key: 'sfg20Tier',
    label: 'SFG20 Compliance Tier',
    group: 'Compliance & Risk',
    hint: 'Statutory, Mandatory, or Discretionary (auto-inferred if blank)',
    synonyms: ['sfg20tier', 'sfg20compliancetier', 'sfg20', 'compliancetier', 'compliance', 'statutory', 'criticalitytier'],
  },
  {
    key: 'sfg20Code',
    label: 'SFG20 Code',
    group: 'Compliance & Risk',
    hint: 'SFG20 schedule code (e.g. HEAT, ACON, WATR, FIRE)',
    synonyms: ['sfg20code', 'sfgcode', 'sfg20schedulecode', 'schedulecode', 'sfg20discipline', 'sfgdiscipline'],
  },
  {
    key: 'bsriaRisk',
    label: 'BSRIA Risk Level',
    group: 'Compliance & Risk',
    hint: 'Critical, High, Medium, or Low (auto-inferred if blank)',
    synonyms: ['bsriarisk', 'bsriarisklevel', 'bsria', 'riskscore', 'risklevel', 'criticality', 'risk'],
  },
  {
    key: 'ppmFrequency',
    label: 'PPM Frequency',
    group: 'PPM & Operations',
    hint: 'Monthly, Quarterly, Semi-Annual, Annual, etc.',
    synonyms: ['ppmfrequency', 'frequency', 'ppminterval', 'periodicity', 'maintenancefrequency', 'servicingfrequency', 'interval'],
  },
  {
    key: 'nextDueDate',
    label: 'Next Service Due Date',
    group: 'PPM & Operations',
    hint: 'YYYY-MM-DD or DD/MM/YYYY target service date',
    synonyms: [
      'nextservicedate',
      'nextserviceduedate',
      'nextduedate',
      'nextdue',
      'nextservice',
      'nextservicedue',
      'serviceduedate',
      'servicedate',
      'targetservicedate',
      'targetduedate',
      'targetdate',
      'duedate',
      'ppmduedate',
      'ppmdate',
      'plannedservicedate',
      'planneddate',
      'scheduleddate',
      'nextinspectiondate',
    ],
  },
  {
    key: 'lastCompletedDate',
    label: 'Last Completed Date',
    group: 'PPM & Operations',
    hint: 'Most recent completed service date',
    synonyms: ['lastcompleteddate', 'lastcompleted', 'lastservicedate', 'completeddate', 'lastinspectiondate'],
  },
  {
    key: 'assignedTo',
    label: 'Assigned Contractor',
    group: 'PPM & Operations',
    hint: 'Responsible contractor or in-house team',
    synonyms: ['assignedto', 'contractor', 'assignee', 'technician', 'serviceprovider', 'supplier', 'vendor'],
  },
  {
    key: 'permitRequired',
    label: 'Permit Required',
    group: 'PPM & Operations',
    hint: 'Access/safety permit (e.g. Roof Permit (WAH), Hot Work)',
    synonyms: ['permitrequired', 'permit', 'accessrequirement', 'safetypermit', 'ptw'],
  },
  {
    key: 'clocOwner',
    label: 'CLOC / Owner',
    group: 'PPM & Operations',
    hint: 'Estates communication owner or responsible lead',
    synonyms: ['clocowner', 'cloc', 'owner', 'responsibleperson', 'lead'],
  },
  {
    key: 'maintenanceNotes',
    label: 'Maintenance Notes',
    group: 'PPM & Operations',
    hint: 'General technical notes or remarks',
    synonyms: ['maintenancenotes', 'notes', 'comments', 'remarks', 'technicalnotes'],
  },
];

export type AssetColumnMapping = Record<CafmAssetFieldKey, number>;

export interface SpreadsheetSheetData {
  sheetName: string;
  headerRowIndex: number;
  headers: string[];
  rows: string[][];
  sampleRows: string[][];
  totalRows: number;
}

export interface InspectedWorkbook {
  fileName: string;
  sheetNames: string[];
  sheets: Record<string, SpreadsheetSheetData>;
}

export interface InlineRowOverrides {
  assetCode?: string;
  assetDescription?: string;
  building?: string;
  location?: string;
  assetSystem?: string;
  ppmFrequency?: string;
  nextDueDate?: string;
  assignedTo?: string;
  sfg20Tier?: string;
}

export type MergeActionType = 'new' | 'update' | 'unchanged';

export interface ImportPreviewRow {
  rowIndex: number; // 0-based index in sheet.rows
  excelRowNumber: number; // 1-based human Excel row number
  draft: AssetItem;
  rawValues: {
    assetCode: string;
    assetDescription: string;
    building: string;
    location: string;
    assetSystem: string;
    ppmFrequency: string;
    nextDueDate: string;
    assignedTo: string;
    sfg20Tier: string;
  };
  mergeAction: MergeActionType;
  matchedExistingId?: string;
  changedFields: string[];
  errors: string[];
  warnings: string[];
  skipped: boolean;
}

export interface ImportPreviewSummary {
  totalRows: number;
  activeRows: number;
  skippedCount: number;
  validCount: number;
  errorRowCount: number;
  warningRowCount: number;
  newCount: number;
  updateCount: number;
  unchangedCount: number;
  newBuildings: string[];
}

export type AssetImportMode = 'upsert' | 'append' | 'replace';

export interface FinalizeImportResult {
  finalAssets: AssetItem[];
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  skippedCount: number;
  mode: AssetImportMode;
}

export type ExportScope = 'all' | 'filtered' | 'selected';
export type CompliancePackType = 'statutory' | 'overdue-30d';

function cleanHeader(header: unknown): string {
  return String(header ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(val).trim();
}

const KNOWN_HEADER_SET = new Set(
  CAFM_ASSET_FIELD_DEFS.flatMap((def) => def.synonyms)
);

/**
 * Inspects an Excel (.xlsx / .xls) or CSV file client-side across all worksheets
 */
export async function inspectSpreadsheetFile(file: File): Promise<InspectedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded file contains no readable worksheets.');
  }

  const sheets: Record<string, SpreadsheetSheetData> = {};

  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws) continue;

    const matrix: unknown[][] = XLSX.utils.sheet_to_json(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });

    if (!matrix || matrix.length === 0) {
      sheets[sheetName] = {
        sheetName,
        headerRowIndex: 0,
        headers: [],
        rows: [],
        sampleRows: [],
        totalRows: 0,
      };
      continue;
    }

    // Auto-detect header row in first 6 rows by matching known CAFM headers
    let bestHeaderIdx = 0;
    let bestScore = -1;
    const scanLimit = Math.min(matrix.length, 6);
    for (let r = 0; r < scanLimit; r++) {
      const candidate = matrix[r] || [];
      let score = 0;
      let nonEmptyCount = 0;
      for (const cell of candidate) {
        const text = cellToString(cell);
        if (!text) continue;
        nonEmptyCount++;
        const cleaned = cleanHeader(text);
        if (KNOWN_HEADER_SET.has(cleaned)) {
          score += 3;
        } else if (cleaned.length >= 2) {
          score += 0.25;
        }
      }
      if (nonEmptyCount > 0 && score > bestScore) {
        bestScore = score;
        bestHeaderIdx = r;
      }
    }

    const rawHeaderRow = matrix[bestHeaderIdx] || [];
    const colCount = Math.max(
      rawHeaderRow.length,
      ...matrix.slice(bestHeaderIdx + 1, bestHeaderIdx + 12).map((r) => (r ? r.length : 0))
    );

    const seenNames = new Map<string, number>();
    const headers: string[] = [];
    for (let c = 0; c < colCount; c++) {
      const baseName = cellToString(rawHeaderRow[c]) || `Column ${c + 1}`;
      const count = seenNames.get(baseName) || 0;
      seenNames.set(baseName, count + 1);
      headers.push(count === 0 ? baseName : `${baseName} (${count + 1})`);
    }

    const rows: string[][] = [];
    for (let r = bestHeaderIdx + 1; r < matrix.length; r++) {
      const rawRow = matrix[r] || [];
      const stringRow = Array.from({ length: colCount }, (_, c) => cellToString(rawRow[c]));
      if (stringRow.every((cell) => cell === '')) continue;
      rows.push(stringRow);
    }

    sheets[sheetName] = {
      sheetName,
      headerRowIndex: bestHeaderIdx,
      headers,
      rows,
      sampleRows: rows.slice(0, 3),
      totalRows: rows.length,
    };
  }

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    sheets,
  };
}

/**
 * Automatically suggests CAFM column mappings from detected spreadsheet headers
 */
export function suggestAssetColumnMapping(headers: string[]): AssetColumnMapping {
  const mapping = {} as AssetColumnMapping;
  const usedCols = new Set<number>();
  const cleanedHeaders = headers.map((h) => cleanHeader(h));

  for (const field of CAFM_ASSET_FIELD_DEFS) {
    let matchedIdx = -1;
    // Exact normalized synonym match first
    for (const syn of field.synonyms) {
      const idx = cleanedHeaders.findIndex((h, i) => !usedCols.has(i) && h === syn);
      if (idx !== -1) {
        matchedIdx = idx;
        break;
      }
    }
    // Partial contains match fallback for long custom column headers
    if (matchedIdx === -1) {
      for (const syn of field.synonyms) {
        if (syn.length < 5) continue;
        const idx = cleanedHeaders.findIndex((h, i) => !usedCols.has(i) && h.includes(syn));
        if (idx !== -1) {
          matchedIdx = idx;
          break;
        }
      }
    }

    mapping[field.key] = matchedIdx;
    if (matchedIdx !== -1) {
      usedCols.add(matchedIdx);
    }
  }

  return mapping;
}

function normalizeStatusValue(val: string): AssetStatus {
  const s = val.trim().toLowerCase();
  if (!s) return 'Active';
  if (s.includes('repair') || s.includes('maint') || s.includes('fault')) return 'Under Repair';
  if (s.includes('decom') || s.includes('dispos') || s.includes('scrap')) return 'Decommissioned';
  if (s.includes('redundant') || s.includes('obsolete')) return 'Redundant';
  if (s.includes('inact') || s.includes('offline')) return 'Inactive';
  return 'Active';
}

function normalizeFrequencyValue(val: string, fallback: PPMFrequency): PPMFrequency {
  const s = val.trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('dai') || s === 'd') return 'Daily';
  if (s.includes('week') || s === 'w') return 'Weekly';
  if (s.includes('bi-m') || s.includes('2-m') || s.includes('bimonth')) return 'Bi-Monthly';
  if (s.includes('month') || s === 'm') return 'Monthly';
  if (s.includes('quart') || s.includes('3-m') || s === 'q') return 'Quarterly';
  if (s.includes('semi') || s.includes('6-m') || s.includes('half')) return 'Semi-Annual';
  if (s.includes('2-y') || s.includes('2 year') || s === '2y') return '2-Year';
  if (s.includes('3-y') || s.includes('3 year') || s === '3y') return '3-Year';
  if (s.includes('5-y') || s.includes('5 year') || s === '5y') return '5-Year';
  if (s.includes('ann') || s.includes('12-m') || s.includes('year') || s === 'a') return 'Annual';
  if (s.includes('none') || s.includes('n/a') || s.includes('react')) return 'None';
  return fallback;
}

function normalizeSfg20Tier(val: string, fallback: SFG20Tier): SFG20Tier {
  const s = val.trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('statut') || s === 'red' || s === 'yes' || s === 'true') return 'Statutory';
  if (s.includes('mandat') || s === 'pink') return 'Mandatory';
  if (s.includes('optim') || s === 'amber') return 'Optimal';
  if (s.includes('discret') || s === 'green' || s === 'no' || s === 'false') return 'Discretionary';
  return fallback;
}

function normalizeBsriaRisk(val: string, fallback: { risk: BSRIARisk; score: number }): { risk: BSRIARisk; score: number } {
  const s = val.trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes('crit') || s === '5') return { risk: 'Critical', score: 5 };
  if (s.includes('high') || s === '4') return { risk: 'High', score: 4 };
  if (s.includes('med') || s === '3') return { risk: 'Medium', score: 3 };
  if (s.includes('low') || s === '1' || s === '2') return { risk: 'Low', score: 1 };
  return fallback;
}

/**
 * Builds row-by-row validated preview records and classifies New / Update / Unchanged against existing company assets
 */
export function buildImportPreviewRows(params: {
  sheet: SpreadsheetSheetData;
  mapping: AssetColumnMapping;
  existingAssets: AssetItem[];
  rowOverrides?: Record<number, InlineRowOverrides>;
  skippedRows?: Set<number>;
}): { rows: ImportPreviewRow[]; summary: ImportPreviewSummary } {
  const { sheet, mapping, existingAssets, rowOverrides = {}, skippedRows = new Set<number>() } = params;
  const isDefaultCompany = getActiveCompanyId() === DEFAULT_COMPANY_ID;

  const existingByCode = new Map<string, AssetItem>();
  const existingBuildings = new Set<string>();
  for (const a of existingAssets) {
    const key = a.assetCode.trim().toLowerCase();
    if (key) existingByCode.set(key, a);
    if (a.building && a.building.trim()) existingBuildings.add(a.building.trim().toLowerCase());
  }

  const readCell = (row: string[], key: CafmAssetFieldKey): string => {
    const colIdx = mapping[key];
    if (colIdx === undefined || colIdx < 0 || colIdx >= row.length) return '';
    return String(row[colIdx] ?? '').trim();
  };

  // Pass 1: Detect in-file duplicate Asset Codes among non-skipped rows
  const seenCodeCounts = new Map<string, number>();
  sheet.rows.forEach((row, rowIndex) => {
    if (skippedRows.has(rowIndex)) return;
    const override = rowOverrides[rowIndex];
    const code = (override?.assetCode !== undefined ? override.assetCode : readCell(row, 'assetCode')).trim();
    if (code) {
      const key = code.toLowerCase();
      seenCodeCounts.set(key, (seenCodeCounts.get(key) || 0) + 1);
    }
  });

  const newBuildingSet = new Set<string>();
  const previewRows: ImportPreviewRow[] = sheet.rows.map((row, rowIndex) => {
    const override = rowOverrides[rowIndex] || {};
    const skipped = skippedRows.has(rowIndex);
    const errors: string[] = [];
    const warnings: string[] = [];

    const rawCode = (override.assetCode !== undefined ? override.assetCode : readCell(row, 'assetCode')).trim();
    const rawDesc = (override.assetDescription !== undefined ? override.assetDescription : readCell(row, 'assetDescription')).trim();
    const rawBuildingInput = (override.building !== undefined ? override.building : readCell(row, 'building')).trim();
    const rawLocationInput = (override.location !== undefined ? override.location : readCell(row, 'location')).trim();
    const rawSystemInput = (override.assetSystem !== undefined ? override.assetSystem : readCell(row, 'assetSystem')).trim();
    const rawStatusInput = readCell(row, 'assetStatus');
    const rawGroupInput = readCell(row, 'assetGroup');
    const rawQtyInput = readCell(row, 'assetQuantity');
    const rawSfg20TierInput = (override.sfg20Tier !== undefined ? override.sfg20Tier : readCell(row, 'sfg20Tier')).trim();
    const rawSfg20CodeInput = readCell(row, 'sfg20Code');
    const rawBsriaInput = readCell(row, 'bsriaRisk');
    const rawFreqInput = (override.ppmFrequency !== undefined ? override.ppmFrequency : readCell(row, 'ppmFrequency')).trim();
    const rawNextDueInput = (override.nextDueDate !== undefined ? override.nextDueDate : readCell(row, 'nextDueDate')).trim();
    const rawLastCompInput = readCell(row, 'lastCompletedDate');
    const rawAssignedInput = (override.assignedTo !== undefined ? override.assignedTo : readCell(row, 'assignedTo')).trim();
    const rawPermitInput = readCell(row, 'permitRequired');
    const rawClocInput = readCell(row, 'clocOwner');
    const rawNotesInput = readCell(row, 'maintenanceNotes');

    if (!rawCode) {
      errors.push('Missing Asset Code (required for Smart Merge)');
    } else if (!skipped && (seenCodeCounts.get(rawCode.toLowerCase()) || 0) > 1) {
      errors.push(`Duplicate Asset Code "${rawCode}" found in this spreadsheet`);
    }

    if (!rawDesc) {
      errors.push('Missing Asset Description');
    }

    const matchedExisting = rawCode ? existingByCode.get(rawCode.toLowerCase()) : undefined;

    let building = rawBuildingInput || matchedExisting?.building || '';
    if (!building) {
      building = isDefaultCompany ? 'Estate Overheads' : 'Unassigned';
      warnings.push(`Blank Building defaulted to "${building}"`);
    } else if (existingBuildings.size > 0 && !existingBuildings.has(building.toLowerCase())) {
      newBuildingSet.add(building);
      warnings.push(`New building "${building}" not yet in register`);
    }

    let location = rawLocationInput || matchedExisting?.location || '';
    if (!location) {
      location = building && building !== 'Unassigned' && building !== 'Estate Overheads'
        ? `${building} - General`
        : 'General Area';
      warnings.push(`Blank Location defaulted to "${location}"`);
    }

    const assetSystem = toNaturalLanguageSystem(
      rawSystemInput || matchedExisting?.assetSystem || 'General Estate Equipment'
    );
    const assetStatus = rawStatusInput
      ? normalizeStatusValue(rawStatusInput)
      : matchedExisting?.assetStatus || 'Active';
    const assetGroup = rawGroupInput || matchedExisting?.assetGroup || 'Physical Asset';

    let assetQuantity = matchedExisting?.assetQuantity || 1;
    if (rawQtyInput) {
      const parsedQty = Number(rawQtyInput);
      if (Number.isNaN(parsedQty) || parsedQty <= 0) {
        warnings.push(`Invalid Quantity "${rawQtyInput}" defaulted to 1`);
        assetQuantity = 1;
      } else {
        assetQuantity = Math.round(parsedQty);
      }
    }

    const isVirtualParent = checkIsVirtualParent(assetGroup, rawCode, rawDesc);

    const inferredTier = inferSFG20Tier(rawDesc || matchedExisting?.assetDescription || '', assetSystem, assetGroup);
    const sfg20Tier = rawSfg20TierInput
      ? normalizeSfg20Tier(rawSfg20TierInput, inferredTier)
      : matchedExisting?.sfg20Tier || inferredTier;

    const sfg20Code = rawSfg20CodeInput
      ? getSFG20Code(rawSfg20CodeInput)
      : matchedExisting?.sfg20Code || inferSFG20Code(rawDesc, assetSystem, assetGroup);

    const inferredRisk = inferBSRIARisk(sfg20Tier, rawDesc || matchedExisting?.assetDescription || '');
    const bsriaObj = rawBsriaInput
      ? normalizeBsriaRisk(rawBsriaInput, inferredRisk)
      : matchedExisting
        ? { risk: matchedExisting.bsriaRisk, score: matchedExisting.bsriaScore || inferredRisk.score }
        : inferredRisk;

    const inferredFreq = inferSFG20Frequency(rawDesc, assetSystem, assetGroup, sfg20Code, sfg20Tier);
    const ppmFrequency = rawFreqInput
      ? normalizeFrequencyValue(rawFreqInput, matchedExisting?.ppmFrequency || inferredFreq)
      : matchedExisting?.ppmFrequency || inferredFreq;

    let nextDueDate: string | undefined = matchedExisting?.nextDueDate;
    if (rawNextDueInput && rawNextDueInput.toLowerCase() !== 'unscheduled') {
      const parsedDate = parseScheduleDate(rawNextDueInput);
      if (!parsedDate) {
        errors.push(`Unrecognized Next Service Date "${rawNextDueInput}" (use YYYY-MM-DD)`);
      } else {
        nextDueDate = parsedDate;
      }
    } else if (!nextDueDate && ppmFrequency !== 'None') {
      nextDueDate = calculateDefaultNextDueDate(ppmFrequency);
    }

    let lastCompletedDate: string | undefined = matchedExisting?.lastCompletedDate;
    if (rawLastCompInput && rawLastCompInput.toLowerCase() !== 'not recorded') {
      const parsedLast = parseScheduleDate(rawLastCompInput);
      if (!parsedLast) {
        warnings.push(`Unrecognized Last Completed Date "${rawLastCompInput}" skipped`);
      } else {
        lastCompletedDate = parsedLast;
      }
    }

    const assignedTo = rawAssignedInput
      ? sanitizeAssignedContractor(rawAssignedInput)
      : matchedExisting?.assignedTo || 'In-House Estates';

    const permitRequired = rawPermitInput
      || matchedExisting?.permitRequired
      || (isVirtualParent || rawDesc.toLowerCase().includes('roof') ? 'Roof Permit (WAH)' : 'None');

    const clocOwner = rawClocInput || matchedExisting?.clocOwner || 'Estates Lead';
    const maintenanceNotes = rawNotesInput || matchedExisting?.maintenanceNotes || '';

    const safeCode = (rawCode || `ROW-${rowIndex + 1}`)
      .replace(/[\/\\]+/g, '-')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '') || `CODE-${rowIndex + 1}`;
    const generatedId = sanitizeDocId(`ASSET-${safeCode}-${rowIndex}`).substring(0, 128);

    const draft: AssetItem = {
      ...(matchedExisting ? matchedExisting : {}),
      id: matchedExisting ? matchedExisting.id : generatedId,
      assetCode: rawCode,
      assetDescription: rawDesc,
      building,
      location,
      assetSystem,
      assetStatus,
      assetGroup,
      isVirtualParent,
      assetQuantity,
      sfg20Tier,
      sfg20Code,
      bsriaRisk: bsriaObj.risk,
      bsriaScore: bsriaObj.score,
      ppmFrequency,
      nextDueDate,
      lastCompletedDate,
      assignedTo,
      permitRequired,
      clocOwner,
      maintenanceNotes,
      updatedAt: new Date().toISOString(),
    };

    const changedFields: string[] = [];
    let mergeAction: MergeActionType = 'new';

    if (matchedExisting) {
      if (draft.assetDescription !== matchedExisting.assetDescription) changedFields.push('Description');
      if (draft.building !== matchedExisting.building) changedFields.push('Building');
      if (draft.location !== matchedExisting.location) changedFields.push('Location');
      if (draft.assetSystem !== matchedExisting.assetSystem) changedFields.push('System');
      if (draft.assetStatus !== matchedExisting.assetStatus) changedFields.push('Status');
      if (draft.sfg20Tier !== matchedExisting.sfg20Tier) changedFields.push('SFG20 Tier');
      if ((draft.sfg20Code || '') !== (matchedExisting.sfg20Code || '')) changedFields.push('SFG20 Code');
      if (draft.bsriaRisk !== matchedExisting.bsriaRisk) changedFields.push('BSRIA Risk');
      if (draft.ppmFrequency !== matchedExisting.ppmFrequency) changedFields.push('PPM Frequency');
      if ((draft.nextDueDate || '') !== (matchedExisting.nextDueDate || '')) changedFields.push('Next Due Date');
      if ((draft.lastCompletedDate || '') !== (matchedExisting.lastCompletedDate || '')) changedFields.push('Last Completed');
      if ((draft.assignedTo || '') !== (matchedExisting.assignedTo || '')) changedFields.push('Contractor');
      if ((draft.permitRequired || '') !== (matchedExisting.permitRequired || '')) changedFields.push('Permit');
      if ((draft.maintenanceNotes || '') !== (matchedExisting.maintenanceNotes || '')) changedFields.push('Notes');

      mergeAction = changedFields.length > 0 ? 'update' : 'unchanged';
    }

    return {
      rowIndex,
      excelRowNumber: sheet.headerRowIndex + 2 + rowIndex,
      draft,
      rawValues: {
        assetCode: rawCode,
        assetDescription: rawDesc,
        building: rawBuildingInput || building,
        location: rawLocationInput || location,
        assetSystem: rawSystemInput || assetSystem,
        ppmFrequency: rawFreqInput || ppmFrequency,
        nextDueDate: rawNextDueInput || nextDueDate || '',
        assignedTo: rawAssignedInput || assignedTo,
        sfg20Tier: rawSfg20TierInput || sfg20Tier,
      },
      mergeAction,
      matchedExistingId: matchedExisting?.id,
      changedFields,
      errors,
      warnings,
      skipped,
    };
  });

  const activeRows = previewRows.filter((r) => !r.skipped);
  const summary: ImportPreviewSummary = {
    totalRows: previewRows.length,
    activeRows: activeRows.length,
    skippedCount: previewRows.length - activeRows.length,
    validCount: activeRows.filter((r) => r.errors.length === 0).length,
    errorRowCount: activeRows.filter((r) => r.errors.length > 0).length,
    warningRowCount: activeRows.filter((r) => r.warnings.length > 0).length,
    newCount: activeRows.filter((r) => r.errors.length === 0 && r.mergeAction === 'new').length,
    updateCount: activeRows.filter((r) => r.errors.length === 0 && r.mergeAction === 'update').length,
    unchangedCount: activeRows.filter((r) => r.errors.length === 0 && r.mergeAction === 'unchanged').length,
    newBuildings: Array.from(newBuildingSet),
  };

  return { rows: previewRows, summary };
}

/**
 * Generates clean inline auto-fix overrides for common import hygiene issues
 */
export function buildAutoFixOverrides(
  previewRows: ImportPreviewRow[],
  existingOverrides: Record<number, InlineRowOverrides>,
  prefix = 'AST'
): Record<number, InlineRowOverrides> {
  const next: Record<number, InlineRowOverrides> = { ...existingOverrides };
  const usedCodes = new Set<string>();

  for (const row of previewRows) {
    if (row.skipped) continue;
    const current = { ...(next[row.rowIndex] || {}) };
    let code = (current.assetCode ?? row.rawValues.assetCode).trim();

    if (!code) {
      code = `${prefix}-${String(row.rowIndex + 1).padStart(4, '0')}`;
      current.assetCode = code;
    }

    // Resolve in-file duplicate codes cleanly by suffixing -2, -3...
    if (usedCodes.has(code.toLowerCase())) {
      let suffix = 2;
      while (usedCodes.has(`${code}-${suffix}`.toLowerCase())) {
        suffix++;
      }
      code = `${code}-${suffix}`;
      current.assetCode = code;
    }
    usedCodes.add(code.toLowerCase());

    const desc = (current.assetDescription ?? row.rawValues.assetDescription).trim();
    if (!desc) {
      current.assetDescription = `Equipment Asset ${code}`;
    }

    const rawDue = (current.nextDueDate ?? row.rawValues.nextDueDate).trim();
    if (rawDue && rawDue.toLowerCase() !== 'unscheduled' && !parseScheduleDate(rawDue)) {
      current.nextDueDate = calculateDefaultNextDueDate(row.draft.ppmFrequency);
    }

    next[row.rowIndex] = current;
  }

  return next;
}

/**
 * Applies finalized Upsert, Append, or Replace merge against the active company's assets
 */
export function finalizeImportedAssets(params: {
  previewRows: ImportPreviewRow[];
  existingAssets: AssetItem[];
  mode: AssetImportMode;
}): FinalizeImportResult {
  const { previewRows, existingAssets, mode } = params;
  const validActive = previewRows.filter((r) => !r.skipped && r.errors.length === 0);
  const skippedCount = previewRows.length - validActive.length;

  if (mode === 'replace') {
    const freshAssets = validActive.map((r, idx) => ({
      ...r.draft,
      id: sanitizeDocId(r.draft.id || `ASSET-${r.draft.assetCode}-${idx}`),
    }));
    return {
      finalAssets: freshAssets,
      createdCount: freshAssets.length,
      updatedCount: 0,
      unchangedCount: 0,
      skippedCount,
      mode,
    };
  }

  if (mode === 'append') {
    const existingIds = new Set(existingAssets.map((a) => a.id));
    const appended = validActive.map((r, idx) => {
      let candidateId = sanitizeDocId(`ASSET-${r.draft.assetCode}-${Date.now()}-${idx}`);
      while (existingIds.has(candidateId)) {
        candidateId = `${candidateId}-x`;
      }
      existingIds.add(candidateId);
      return { ...r.draft, id: candidateId };
    });

    return {
      finalAssets: [...existingAssets, ...appended],
      createdCount: appended.length,
      updatedCount: 0,
      unchangedCount: 0,
      skippedCount,
      mode,
    };
  }

  // Default: Smart Merge by Asset Code (Upsert)
  const updatesByExistingId = new Map<string, AssetItem>();
  const createdAssets: AssetItem[] = [];
  let updatedCount = 0;
  let unchangedCount = 0;

  const existingIds = new Set(existingAssets.map((a) => a.id));

  for (const row of validActive) {
    if (row.matchedExistingId) {
      if (row.mergeAction === 'update') {
        updatesByExistingId.set(row.matchedExistingId, row.draft);
        updatedCount++;
      } else {
        unchangedCount++;
      }
    } else {
      let candidateId = sanitizeDocId(row.draft.id);
      if (existingIds.has(candidateId)) {
        candidateId = sanitizeDocId(`${candidateId}-${Date.now()}`);
      }
      existingIds.add(candidateId);
      createdAssets.push({ ...row.draft, id: candidateId });
    }
  }

  const mergedExisting = existingAssets.map((existing) =>
    updatesByExistingId.has(existing.id) ? updatesByExistingId.get(existing.id)! : existing
  );

  return {
    finalAssets: [...createdAssets, ...mergedExisting],
    createdCount: createdAssets.length,
    updatedCount,
    unchangedCount,
    skippedCount,
    mode,
  };
}

// ============================================================================
// COMPLIANCE PACK HELPERS & SCOPED EXPORTS
// ============================================================================

function getTodayIso(): string {
  return new Date().toISOString().split('T')[0];
}

function getFutureIso(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

function daysBetweenIso(targetIso: string, todayIso: string): number {
  const t1 = new Date(`${targetIso}T00:00:00`).getTime();
  const t2 = new Date(`${todayIso}T00:00:00`).getTime();
  return Math.round((t1 - t2) / (1000 * 60 * 60 * 24));
}

export function getStatutoryAssets(assets: AssetItem[]): AssetItem[] {
  return assets.filter((a) => a.sfg20Tier === 'Statutory');
}

export function getOverdueAndDueSoonAssets(assets: AssetItem[], windowDays = 30): AssetItem[] {
  const cutoffIso = getFutureIso(windowDays);
  return assets
    .filter((a) => !a.isVirtualParent && a.ppmFrequency !== 'None' && Boolean(a.nextDueDate) && (a.nextDueDate as string) <= cutoffIso)
    .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));
}

export function resolveAssetsByScope(params: {
  scope: ExportScope;
  allAssets: AssetItem[];
  filteredAssets: AssetItem[];
  selectedIds: string[];
}): AssetItem[] {
  const { scope, allAssets, filteredAssets, selectedIds } = params;
  if (scope === 'selected' && selectedIds.length > 0) {
    const idSet = new Set(selectedIds);
    return allAssets.filter((a) => idSet.has(a.id));
  }
  if (scope === 'filtered') {
    return filteredAssets;
  }
  return allAssets;
}

function sanitizeFileSlug(name: string): string {
  return (name || 'Estates_CAFM')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Estates_CAFM';
}

function triggerCsvDownload(headers: string[], rows: Record<string, unknown>[], filename: string): void {
  const formatCell = (value: unknown) => {
    if (value === null || value === undefined) return '""';
    const escaped = String(value).replace(/"/g, '""');
    return `"${escaped}"`;
  };
  const headerRow = headers.map(formatCell).join(',');
  const dataRows = rows.map((row) => headers.map((h) => formatCell(row[h])).join(','));
  const csvContent = '\uFEFF' + [headerRow, ...dataRows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports scoped Asset Register in Excel or CSV
 */
export function exportScopedAssetRegister(params: {
  assets: AssetItem[];
  format: 'xlsx' | 'csv';
  companyName: string;
  scopeLabel?: string;
}): void {
  const { assets, format, companyName, scopeLabel } = params;
  const slug = sanitizeFileSlug(companyName);
  const scopePart = scopeLabel ? `_${sanitizeFileSlug(scopeLabel)}` : '';
  const datePart = getTodayIso();
  const baseName = `${slug}_Asset_Register${scopePart}_${datePart}`;

  if (format === 'csv') {
    exportToCsv(assets, `${baseName}.csv`);
  } else {
    exportToExcel(assets, `${baseName}.xlsx`);
  }
}

/**
 * One-click Statutory SFG20 or Overdue/Due <=30d Compliance Pack export (Excel, CSV, or PDF)
 */
export async function exportCompliancePack(params: {
  packType: CompliancePackType;
  format: 'xlsx' | 'csv' | 'pdf';
  assets: AssetItem[];
  companyName: string;
}): Promise<{ count: number; packTitle: string }> {
  const { packType, format, assets, companyName } = params;
  const todayIso = getTodayIso();
  const targetAssets =
    packType === 'statutory' ? getStatutoryAssets(assets) : getOverdueAndDueSoonAssets(assets, 30);

  const packTitle =
    packType === 'statutory'
      ? 'Statutory SFG20 Compliance Pack'
      : 'Overdue & Due <=30 Days Exception Pack';

  const slug = sanitizeFileSlug(companyName);
  const packSlug = packType === 'statutory' ? 'Statutory_SFG20_Pack' : 'Overdue_Due30d_Pack';
  const fileBase = `${slug}_${packSlug}_${todayIso}`;

  if (format === 'pdf') {
    const { generateAssetListPdf } = await import('./pdfGenerator');
    const summaryText = `${packTitle} • ${companyName} • ${targetAssets.length} matching records (${todayIso})`;
    generateAssetListPdf(targetAssets, summaryText, {
      companyName,
      reportSubtitle: packTitle.toUpperCase(),
      fileName: `${fileBase}.pdf`,
    });
    return { count: targetAssets.length, packTitle };
  }

  const enrichedRows = targetAssets.map((a) => {
    const daysDelta = a.nextDueDate ? daysBetweenIso(a.nextDueDate, todayIso) : null;
    const complianceWindow =
      daysDelta === null
        ? 'Unscheduled'
        : daysDelta < 0
          ? `Overdue (${Math.abs(daysDelta)}d)`
          : daysDelta === 0
            ? 'Due Today'
            : `Due in ${daysDelta}d`;

    return {
      'Compliance Window': complianceWindow,
      'Asset Code': a.assetCode,
      'Asset Description': a.assetDescription,
      'Building': a.building,
      'Location': a.location,
      'System': toNaturalLanguageSystem(a.assetSystem),
      'SFG20 Tier': a.sfg20Tier,
      'SFG20 Code': a.sfg20Code || getSFG20Code(a.assetSystem),
      'SFG20 Meaning': getSFG20Meaning(a.sfg20Code || a.assetSystem),
      'BSRIA Risk': a.bsriaRisk,
      'PPM Frequency': a.ppmFrequency,
      'Next Due Date': a.nextDueDate || 'Unscheduled',
      'Last Completed Date': a.lastCompletedDate || 'Not Recorded',
      'Assigned Contractor': a.assignedTo || 'Unassigned',
      'Permit Required': a.permitRequired || 'None',
      'Status': a.assetStatus,
      'Notes': a.maintenanceNotes || '',
    };
  });

  if (format === 'csv') {
    const headers = enrichedRows.length > 0 ? Object.keys(enrichedRows[0]) : ['Asset Code', 'Asset Description'];
    triggerCsvDownload(headers, enrichedRows, `${fileBase}.csv`);
    return { count: targetAssets.length, packTitle };
  }

  const wb = XLSX.utils.book_new();
  const overdueTotal = targetAssets.filter((a) => a.nextDueDate && a.nextDueDate < todayIso).length;
  const dueSoonTotal = targetAssets.filter(
    (a) => a.nextDueDate && a.nextDueDate >= todayIso && a.nextDueDate <= getFutureIso(30)
  ).length;
  const statutoryTotal = targetAssets.filter((a) => a.sfg20Tier === 'Statutory').length;

  const summarySheet = XLSX.utils.json_to_sheet([
    { Metric: 'Organisation', Value: companyName },
    { Metric: 'Compliance Pack', Value: packTitle },
    { Metric: 'Generated Date', Value: todayIso },
    { Metric: 'Records Included', Value: targetAssets.length },
    { Metric: 'Statutory SFG20 Assets', Value: statutoryTotal },
    { Metric: 'Currently Overdue', Value: overdueTotal },
    { Metric: 'Due Within 30 Days', Value: dueSoonTotal },
  ]);
  summarySheet['!cols'] = [{ wch: 28 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Executive Summary');

  const detailSheet = XLSX.utils.json_to_sheet(
    enrichedRows.length > 0
      ? enrichedRows
      : [{ Notice: `No assets currently match "${packTitle}" for ${companyName}.` }]
  );
  detailSheet['!cols'] = [
    { wch: 18 },
    { wch: 16 },
    { wch: 40 },
    { wch: 22 },
    { wch: 26 },
    { wch: 24 },
    { wch: 14 },
    { wch: 12 },
    { wch: 36 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 26 },
    { wch: 20 },
    { wch: 14 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, detailSheet, packType === 'statutory' ? 'Statutory Assets' : 'Overdue & Due 30d');
  XLSX.writeFile(wb, `${fileBase}.xlsx`);

  return { count: targetAssets.length, packTitle };
}

/**
 * Exports active company's Contractors Directory to Excel or CSV
 */
export function exportContractorsDirectory(
  contractors: ContractorSupplier[],
  format: 'xlsx' | 'csv',
  companyName = 'Estates CAFM'
): void {
  const slug = sanitizeFileSlug(companyName);
  const datePart = getTodayIso();
  const rows = contractors.map((c) => ({
    'Account Number': c.accountNumber || '',
    'Company Name': c.companyName,
    'Trade Category': c.tradeCategory,
    'Status': c.status,
    'Primary Contact': c.primaryContactName || '',
    'Email': c.email || '',
    'Office Phone': c.officePhone || '',
    '24/7 Emergency Phone': c.emergencyPhone || '',
    'SLA Level': c.slaLevel || '',
    'Insurance Expiry': c.insuranceExpiry || '',
    'Contract Renewal': c.contractRenewalDate || '',
    'Address': c.address || '',
    'Notes': c.notes || '',
  }));

  const headers = [
    'Account Number',
    'Company Name',
    'Trade Category',
    'Status',
    'Primary Contact',
    'Email',
    'Office Phone',
    '24/7 Emergency Phone',
    'SLA Level',
    'Insurance Expiry',
    'Contract Renewal',
    'Address',
    'Notes',
  ];

  if (format === 'csv') {
    triggerCsvDownload(headers, rows, `${slug}_Contractors_Directory_${datePart}.csv`);
    return;
  }

  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Notice: 'No contractors registered.' }]);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 32 },
    { wch: 26 },
    { wch: 12 },
    { wch: 22 },
    { wch: 28 },
    { wch: 18 },
    { wch: 20 },
    { wch: 26 },
    { wch: 16 },
    { wch: 16 },
    { wch: 40 },
    { wch: 40 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Contractors Directory');
  XLSX.writeFile(wb, `${slug}_Contractors_Directory_${datePart}.xlsx`);
}

/**
 * Exports active company's Reactive Callouts Log to Excel or CSV
 */
export function exportCalloutsLog(
  callouts: CalloutRecord[],
  format: 'xlsx' | 'csv',
  companyName = 'Estates CAFM'
): void {
  const slug = sanitizeFileSlug(companyName);
  const datePart = getTodayIso();
  const rows = callouts.map((c) => ({
    'Reference #': c.referenceNumber || c.id,
    'Logged Date/Time': c.calloutDateTime || '',
    'Priority': c.priority,
    'Status': c.status,
    'Building': c.building || '',
    'Location': c.location || '',
    'Asset Code': c.assetCode || '',
    'Asset Description': c.assetDescription || '',
    'Asset System': c.assetSystem || '',
    'Contractor': c.contractorName || '',
    'Trade Category': c.tradeCategory || '',
    'Defect Description': c.defectDescription || '',
    'Contractor Attended': c.contractorAttended ? 'Yes' : 'No',
    'Attending Engineer': c.attendingEngineerName || '',
    'Resolved': c.isResolved ? 'Yes' : 'No',
    'Resolved Date/Time': c.resolvedDateTime || '',
    'Resolution Notes': c.resolutionNotes || c.unresolvedReason || '',
    'Parts Required': c.partsRequired || '',
    'Logged By': c.loggedBy || '',
  }));

  const headers = [
    'Reference #',
    'Logged Date/Time',
    'Priority',
    'Status',
    'Building',
    'Location',
    'Asset Code',
    'Asset Description',
    'Asset System',
    'Contractor',
    'Trade Category',
    'Defect Description',
    'Contractor Attended',
    'Attending Engineer',
    'Resolved',
    'Resolved Date/Time',
    'Resolution Notes',
    'Parts Required',
    'Logged By',
  ];

  if (format === 'csv') {
    triggerCsvDownload(headers, rows, `${slug}_Reactive_Callouts_${datePart}.csv`);
    return;
  }

  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Notice: 'No reactive callouts recorded.' }]);
  ws['!cols'] = [
    { wch: 18 },
    { wch: 20 },
    { wch: 12 },
    { wch: 12 },
    { wch: 22 },
    { wch: 22 },
    { wch: 16 },
    { wch: 32 },
    { wch: 22 },
    { wch: 26 },
    { wch: 20 },
    { wch: 42 },
    { wch: 18 },
    { wch: 20 },
    { wch: 10 },
    { wch: 20 },
    { wch: 38 },
    { wch: 24 },
    { wch: 20 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Reactive Callouts');
  XLSX.writeFile(wb, `${slug}_Reactive_Callouts_${datePart}.xlsx`);
}

// ============================================================================
// DOWNLOADABLE CAFM TEMPLATES (.xlsx & .csv)
// ============================================================================

export function downloadAssetRegisterTemplate(format: 'xlsx' | 'csv' = 'xlsx', companyName = 'Estates CAFM'): void {
  const sampleRows = [
    {
      'Asset Code': 'BLR-HQ-001',
      'Asset Description': 'Primary Condensing Heating Boiler #1',
      'Building': 'Main Building',
      'Location': 'Basement Plant Room',
      'Asset System': 'Heating & Boilers',
      'Asset Status': 'Active',
      'Asset Group': 'Physical Asset',
      'Asset Quantity': 1,
      'SFG20 Tier': 'Statutory',
      'SFG20 Code': 'HEAT',
      'BSRIA Risk': 'Critical',
      'PPM Frequency': 'Semi-Annual',
      'Next Due Date': getFutureIso(21),
      'Last Completed Date': getTodayIso(),
      'Assigned To': 'Premier Boilers & Gas Safe Ltd',
      'Permit Required': 'Gas Safe / Hot Work',
      'CLOC Owner': 'Estates Lead',
      'Maintenance Notes': 'Annual gas tightness & combustion safety check required.',
    },
    {
      'Asset Code': 'FA-HQ-002',
      'Asset Description': 'Addressable Fire Alarm Control Panel (Zone 1-8)',
      'Building': 'Main Building',
      'Location': 'Ground Floor Reception',
      'Asset System': 'Fire Safety & Alarms',
      'Asset Status': 'Active',
      'Asset Group': 'Physical Asset',
      'Asset Quantity': 1,
      'SFG20 Tier': 'Statutory',
      'SFG20 Code': 'FIRE',
      'BSRIA Risk': 'Critical',
      'PPM Frequency': 'Quarterly',
      'Next Due Date': getFutureIso(14),
      'Last Completed Date': getTodayIso(),
      'Assigned To': 'Sentinel Fire & Security Ltd',
      'Permit Required': 'None',
      'CLOC Owner': 'Compliance Manager',
      'Maintenance Notes': 'BS 5839-1 quarterly inspection & battery load test.',
    },
    {
      'Asset Code': 'LFT-HQ-003',
      'Asset Description': 'Passenger Lift #1 (8-Person Hydraulic)',
      'Building': 'Main Building',
      'Location': 'Core A Lift Shaft',
      'Asset System': 'Lifts & Escalators',
      'Asset Status': 'Active',
      'Asset Group': 'Physical Asset',
      'Asset Quantity': 1,
      'SFG20 Tier': 'Statutory',
      'SFG20 Code': 'LIFT',
      'BSRIA Risk': 'Critical',
      'PPM Frequency': 'Monthly',
      'Next Due Date': getFutureIso(10),
      'Last Completed Date': getTodayIso(),
      'Assigned To': 'Otis UK Lift Engineers',
      'Permit Required': 'Lift Shaft Access Permit',
      'CLOC Owner': 'Estates Lead',
      'Maintenance Notes': 'LOLER 6-monthly thorough examination + monthly service.',
    },
    {
      'Asset Code': 'AHU-ANX-004',
      'Asset Description': 'Roof Air Handling Unit AHU-01 (Supply & Extract)',
      'Building': 'North Annex',
      'Location': 'Roof Plant Deck',
      'Asset System': 'Ventilation & Air Handling',
      'Asset Status': 'Active',
      'Asset Group': 'Physical Asset',
      'Asset Quantity': 1,
      'SFG20 Tier': 'Mandatory',
      'SFG20 Code': 'VENT',
      'BSRIA Risk': 'High',
      'PPM Frequency': 'Quarterly',
      'Next Due Date': getFutureIso(45),
      'Last Completed Date': getTodayIso(),
      'Assigned To': 'Apex HVAC Solutions Ltd',
      'Permit Required': 'Roof Permit (WAH)',
      'CLOC Owner': 'Estates Lead',
      'Maintenance Notes': 'Check F7 bag filters, belt tension, and condensate trap.',
    },
  ];

  const slug = sanitizeFileSlug(companyName);
  const headers = Object.keys(sampleRows[0]);

  if (format === 'csv') {
    triggerCsvDownload(headers, sampleRows, `${slug}_CAFM_Asset_Register_Template.csv`);
    return;
  }

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 16 },
    { wch: 42 },
    { wch: 20 },
    { wch: 24 },
    { wch: 26 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 15 },
    { wch: 15 },
    { wch: 18 },
    { wch: 28 },
    { wch: 22 },
    { wch: 18 },
    { wch: 42 },
  ];

  const guideSheet = XLSX.utils.json_to_sheet(
    CAFM_ASSET_FIELD_DEFS.map((f) => ({
      'CAFM Column': f.label,
      'Required': f.required ? 'Yes' : 'Optional',
      'Category': f.group,
      'Guidance & Accepted Values': f.hint,
    }))
  );
  guideSheet['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 20 }, { wch: 62 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Asset_Register_Template');
  XLSX.utils.book_append_sheet(wb, guideSheet, 'Field_Guide');
  XLSX.writeFile(wb, `${slug}_CAFM_Asset_Register_Template.xlsx`);
}

export async function downloadPpmScheduleTemplate(format: 'xlsx' | 'csv' = 'xlsx'): Promise<void> {
  if (format === 'xlsx') {
    const { downloadSamplePpmScheduleTemplate } = await import('./ppmScheduleImporter');
    downloadSamplePpmScheduleTemplate();
    return;
  }

  const sampleRows = [
    {
      'Asset Code': 'BLR-HQ-001',
      'Asset Description': 'Primary Condensing Heating Boiler #1',
      'Building': 'Main Building',
      'Location': 'Basement Plant Room',
      'PPM Frequency': 'Semi-Annual',
      'Next Service Date': getFutureIso(21),
      'Status': 'Active',
      'Assigned To': 'Premier Boilers & Gas Safe Ltd',
    },
    {
      'Asset Code': 'FA-HQ-002',
      'Asset Description': 'Addressable Fire Alarm Control Panel',
      'Building': 'Main Building',
      'Location': 'Ground Floor Reception',
      'PPM Frequency': 'Quarterly',
      'Next Service Date': getFutureIso(14),
      'Status': 'Active',
      'Assigned To': 'Sentinel Fire & Security Ltd',
    },
  ];
  triggerCsvDownload(Object.keys(sampleRows[0]), sampleRows, 'Estates_CAFM_PPM_Schedule_Template.csv');
}

export async function downloadContractorsTemplate(format: 'xlsx' | 'csv' = 'xlsx'): Promise<void> {
  const { downloadContractorSampleTemplate } = await import('./contractorParser');
  downloadContractorSampleTemplate(format);
}
