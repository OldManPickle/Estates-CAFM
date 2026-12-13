import * as XLSX from 'xlsx';
import { AssetItem, PPMFrequency, AssetStatus, SFG20Tier, BSRIARisk } from '../types';
import { toNaturalLanguageSystem } from './assetSystems';
import { inferSFG20Tier, inferBSRIARisk, checkIsVirtualParent } from './excelParser';
import { inferSFG20Code, inferSFG20Frequency, getSFG20Code, getSFG20Meaning } from './sfg20Codes';
import { convertAssetsToPpmComplianceMatrix } from './ppmComplianceAdapter';
import {
  parseScheduleDate,
  getIsoWeekNum,
  getIsoWeekDate,
  calculateDefaultNextDueDate,
  formatDateWithWeek,
} from './dateUtils';
import { DEFAULT_COMPANY_ID, getActiveCompanyId } from './companyContext';

// Re-export date utilities for backwards compatibility
export { parseScheduleDate, getIsoWeekNum, getIsoWeekDate, calculateDefaultNextDueDate, formatDateWithWeek };

export interface ScheduleRowDiff {
  rowIndex: number;
  assetCode: string;
  assetDescription: string;
  building: string;
  location: string;
  ppmFrequency: PPMFrequency;
  nextServiceDate?: string;
  ppmStatus: AssetStatus;
  assignedTo?: string;

  // Matching & diff state
  matchedAsset: AssetItem | null;
  isNewAsset: boolean;
  hasScheduleChanges: boolean;
  changes: {
    buildingChanged?: { from: string; to: string };
    frequencyChanged?: { from: PPMFrequency; to: PPMFrequency };
    dateChanged?: { from?: string; to?: string };
    statusChanged?: { from: AssetStatus; to: AssetStatus };
    locationChanged?: { from: string; to: string };
    assignedToChanged?: { from?: string; to?: string };
  };
}

export interface PpmScheduleImportResult {
  totalRows: number;
  matchedCount: number;
  unmatchedCount: number;
  changedCount: number;
  unchangedCount: number;
  fileName: string;
  diffs: ScheduleRowDiff[];
  errors: string[];
}

/**
 * Normalizes header string for robust fuzzy matching
 */
function cleanHeader(header: string): string {
  return String(header || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Normalizes frequency string to canonical PPMFrequency
 */
export function normalizeFrequency(val: any, fallback: PPMFrequency = 'Annual'): PPMFrequency {
  if (!val) return fallback;
  const s = String(val).trim().toLowerCase();

  if (s.includes('dai') || s === 'd') return 'Daily';
  if (s.includes('week') || s === 'w' || s === '1w') return 'Weekly';
  if (s.includes('bi-m') || s.includes('2-m') || s.includes('bimonth') || s === 'bm' || s === '2m') return 'Bi-Monthly';
  if (s.includes('month') || s === 'm' || s === '1m') return 'Monthly';
  if (s.includes('quart') || s.includes('3-m') || s.includes('3m') || s === 'q') return 'Quarterly';
  if (s.includes('semi') || s.includes('6-m') || s.includes('6m') || s.includes('half') || s === 'sa') return 'Semi-Annual';
  if (s.includes('ann') || s.includes('12-m') || s.includes('12m') || s.includes('year') || s === 'a' || s === '1y') return 'Annual';
  if (s.includes('2-y') || s.includes('2 year') || s === '2y') return '2-Year';
  if (s.includes('3-y') || s.includes('3 year') || s === '3y') return '3-Year';
  if (s.includes('5-y') || s.includes('5 year') || s === '5y') return '5-Year';
  if (s.includes('none') || s.includes('n/a') || s.includes('react') || s === '0') return 'None';

  return fallback;
}

/**
 * Normalizes status string to canonical AssetStatus
 */
export function normalizeAssetStatus(val: any, fallback: AssetStatus = 'Active'): AssetStatus {
  if (!val) return fallback;
  const s = String(val).trim().toLowerCase();

  if (s.includes('repair') || s.includes('maint') || s.includes('fault') || s.includes('defect') || s.includes('breakdown')) {
    return 'Under Repair';
  }
  if (s.includes('decom') || s.includes('dispos') || s.includes('condemn') || s.includes('scrapped')) {
    return 'Decommissioned';
  }
  if (s.includes('redundant') || s.includes('obsolete') || s.includes('spare')) {
    return 'Redundant';
  }
  if (s.includes('inact') || s.includes('off') || s.includes('shut') || s.includes('standby') || s.includes('isolated')) {
    return 'Inactive';
  }
  return 'Active';
}

/**
 * Normalizes string for code matching (ignoring hyphens, spaces, case)
 */
function normalizeCode(code: string): string {
  return String(code || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Parses an uploaded PPM Schedule file (Excel or CSV) and computes diffs against current assets
 */
export async function parsePpmScheduleFile(
  file: File,
  existingAssets: AssetItem[]
): Promise<PpmScheduleImportResult> {
  let arrayBuffer: ArrayBuffer;
  if (typeof file.arrayBuffer === 'function') {
    arrayBuffer = await file.arrayBuffer();
  } else if (typeof FileReader !== 'undefined') {
    arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('File reader failed to read the uploaded schedule file.'));
      reader.readAsArrayBuffer(file);
    });
  } else {
    throw new Error('No supported file reading API available in this environment.');
  }

  try {
    const data = new Uint8Array(arrayBuffer);
    const workbook = XLSX.read(data, { type: 'array', cellDates: true });

    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The uploaded workbook contains no readable sheets.');
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rawRows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (rawRows.length === 0) {
      throw new Error('The uploaded schedule file is empty. Please provide a file with data rows.');
    }

        // Detect column header mappings across all rows
        const headers = Array.from(new Set(rawRows.flatMap((r) => Object.keys(r || {}))));
        let colAssetCode: string | null = null;
        let colBuilding: string | null = null;
        let colFrequency: string | null = null;
        let colNextDue: string | null = null;
        const colNextDueCandidates: string[] = [];
        let colWeek: string | null = null;
        const colWeekCandidates: string[] = [];
        let colMonth: string | null = null;
        const colMonthCandidates: string[] = [];
        let colStatus: string | null = null;
        let colDescription: string | null = null;
        let colLocation: string | null = null;
        let colAssignedTo: string | null = null;
        let colSfgTier: string | null = null;
        let colSfgCode: string | null = null;

        headers.forEach((h) => {
          const clean = cleanHeader(h);

          // Asset Code identification
          if (
            !colAssetCode &&
            (clean === 'assetcode' ||
              clean === 'code' ||
              clean === 'assettag' ||
              clean === 'equipmentcode' ||
              clean === 'equipmentid' ||
              clean === 'assetid' ||
              clean === 'itemcode' ||
              clean === 'assetref' ||
              clean === 'taskid' ||
              clean === 'plantid')
          ) {
            colAssetCode = h;
          }

          // Building
          if (
            !colBuilding &&
            (clean === 'building' ||
              clean === 'site' ||
              clean === 'property' ||
              clean === 'facility' ||
              clean === 'locationbuilding' ||
              clean === 'campus' ||
              clean === 'estate')
          ) {
            colBuilding = h;
          }

          // PPM Frequency
          if (
            !colFrequency &&
            (clean === 'ppmfrequency' ||
              clean === 'frequency' ||
              clean === 'taskfrequency' ||
              clean === 'interval' ||
              clean === 'ppmperiod' ||
              clean === 'period' ||
              clean === 'cycle' ||
              clean === 'maintenancefrequency' ||
              clean === 'servicingfrequency')
          ) {
            colFrequency = h;
          }

          // Next Service Date / Due Date / Target Date
          if (
            clean === 'nextserviceduedate' ||
            clean === 'nextservicedate' ||
            clean === 'nextduedate' ||
            clean === 'serviceduedate' ||
            clean === 'servicedate' ||
            clean === 'targetservicedate' ||
            clean === 'targetduedate' ||
            clean === 'targetdate' ||
            clean === 'duedate' ||
            clean === 'nextservice' ||
            clean === 'nextservicedue' ||
            clean === 'nextppm' ||
            clean === 'nextppmdate' ||
            clean === 'nextppmduedate' ||
            clean === 'ppmduedate' ||
            clean === 'ppmdate' ||
            clean === 'scheduleddate' ||
            clean === 'scheduledservicedate' ||
            clean === 'plannedservicedate' ||
            clean === 'planneddate' ||
            clean === 'plannedppmdate' ||
            clean === 'inspectiondate' ||
            clean === 'nextinspectiondate' ||
            clean === 'nextinspection' ||
            clean === 'maintenancedate' ||
            clean === 'nextmaintenancedate' ||
            clean === 'nextmaintenancedue' ||
            clean === 'servicingdate' ||
            clean === 'nextservicingdate' ||
            clean === 'servicedue' ||
            clean === 'nextdate' ||
            clean === 'due' ||
            clean === 'nextdue' ||
            ((clean.includes('next') || clean.includes('target') || clean.includes('scheduled') || clean.includes('planned')) &&
              (clean.includes('service') || clean.includes('due') || clean.includes('ppm') || clean.includes('maint')) &&
              !clean.includes('last') &&
              !clean.includes('completed') &&
              !clean.includes('history'))
          ) {
            if (!colNextDue) colNextDue = h;
            colNextDueCandidates.push(h);
          }

          // Scheduled / Due Week column
          if (
            clean === 'dueweek' ||
            clean === 'weekdue' ||
            clean === 'scheduledweek' ||
            clean === 'ppmweek' ||
            clean === 'targetweek' ||
            clean === 'week' ||
            clean === 'weekno' ||
            clean === 'weeknumber' ||
            clean === 'wk' ||
            clean === 'wkno' ||
            clean === 'isoweek'
          ) {
            if (!colWeek) colWeek = h;
            colWeekCandidates.push(h);
          }

          // Scheduled / Due Month column
          if (
            clean === 'duemonth' ||
            clean === 'monthdue' ||
            clean === 'scheduledmonth' ||
            clean === 'ppmmonth' ||
            clean === 'targetmonth' ||
            clean === 'month' ||
            clean === 'servicemonth'
          ) {
            if (!colMonth) colMonth = h;
            colMonthCandidates.push(h);
          }

          // PPM Status / Asset Status
          if (
            !colStatus &&
            (clean === 'ppmstatus' ||
              clean === 'assetstatus' ||
              clean === 'status' ||
              clean === 'condition' ||
              clean === 'equipmentstatus' ||
              clean === 'servicestatus' ||
              clean === 'operationalstatus' ||
              clean === 'state')
          ) {
            colStatus = h;
          }

          // Description
          if (
            !colDescription &&
            (clean === 'assetdescription' ||
              clean === 'description' ||
              clean === 'assetname' ||
              clean === 'equipmentname' ||
              clean === 'plantdescription' ||
              clean === 'itemdescription' ||
              clean === 'name')
          ) {
            colDescription = h;
          }

          // Location
          if (
            !colLocation &&
            (clean === 'location' ||
              clean === 'room' ||
              clean === 'space' ||
              clean === 'area' ||
              clean === 'floor' ||
              clean === 'zone')
          ) {
            colLocation = h;
          }

          // Assigned To / Contractor
          if (
            !colAssignedTo &&
            (clean === 'assignedto' ||
              clean === 'contractor' ||
              clean === 'supplier' ||
              clean === 'technician' ||
              clean === 'tradespecialist' ||
              clean === 'engineer' ||
              clean === 'assignedcontractor')
          ) {
            colAssignedTo = h;
          }

          // SFG20 Tier
          if (
            !colSfgTier &&
            (clean === 'sfg20tier' || clean === 'sfgtier' || clean === 'tier' || clean === 'sfg20')
          ) {
            colSfgTier = h;
          }

          // SFG20 Code
          if (
            !colSfgCode &&
            (clean === 'sfg20code' || clean === 'sfgcode' || clean === 'schedulecode')
          ) {
            colSfgCode = h;
          }
        });

        // Fast lookup maps for existing assets
        const assetByCodeMap = new Map<string, AssetItem>();
        const assetByIdMap = new Map<string, AssetItem>();
        const assetByDescMap = new Map<string, AssetItem>();

        existingAssets.forEach((a) => {
          if (a.assetCode) {
            assetByCodeMap.set(normalizeCode(a.assetCode), a);
          }
          if (a.id) {
            assetByIdMap.set(normalizeCode(a.id), a);
          }
          const compositeKey = `${normalizeCode(a.building)}|${normalizeCode(a.assetDescription)}`;
          assetByDescMap.set(compositeKey, a);
        });

        const diffs: ScheduleRowDiff[] = [];
        const errors: string[] = [];

        rawRows.forEach((row, idx) => {
          const rawCode = colAssetCode ? String(row[colAssetCode] || '').trim() : '';
          const rawDesc = colDescription ? String(row[colDescription] || '').trim() : '';
          const rawBuilding = colBuilding ? String(row[colBuilding] || '').trim() : '';
          const rawLocation = colLocation ? String(row[colLocation] || '').trim() : '';
          const rawFreq = colFrequency ? row[colFrequency] : '';
          
          let rawNextDue = colNextDue ? row[colNextDue] : '';
          if (rawNextDue === '' || rawNextDue === undefined || rawNextDue === null) {
            for (const cand of colNextDueCandidates) {
              if (row[cand] !== undefined && row[cand] !== null && row[cand] !== '') {
                rawNextDue = row[cand];
                break;
              }
            }
          }

          let rawWeek = colWeek ? row[colWeek] : '';
          if (rawWeek === '' || rawWeek === undefined || rawWeek === null) {
            for (const cand of colWeekCandidates) {
              if (row[cand] !== undefined && row[cand] !== null && row[cand] !== '') {
                rawWeek = row[cand];
                break;
              }
            }
          }

          let rawMonth = colMonth ? row[colMonth] : '';
          if (rawMonth === '' || rawMonth === undefined || rawMonth === null) {
            for (const cand of colMonthCandidates) {
              if (row[cand] !== undefined && row[cand] !== null && row[cand] !== '') {
                rawMonth = row[cand];
                break;
              }
            }
          }

          const rawStatus = colStatus ? row[colStatus] : '';
          const rawAssignedTo = colAssignedTo ? String(row[colAssignedTo] || '').trim() : '';

          // Skip completely empty rows
          if (!rawCode && !rawDesc && !rawBuilding && !rawFreq && !rawNextDue) {
            return;
          }

          // Match with existing asset
          let matched: AssetItem | null = null;
          if (rawCode) {
            matched = assetByCodeMap.get(normalizeCode(rawCode)) || assetByIdMap.get(normalizeCode(rawCode)) || null;
          }
          if (!matched && rawDesc) {
            const compositeKey = `${normalizeCode(rawBuilding)}|${normalizeCode(rawDesc)}`;
            matched = assetByDescMap.get(compositeKey) || null;
          }

          // Parse imported frequency
          const parsedFreq = normalizeFrequency(rawFreq, matched?.ppmFrequency || 'Annual');

          // Robust Next Service Date assignment:
          // 1. Direct Next Service Date column (ISO, UK, serial, named months, quarters, W38, etc.)
          // 2. Dedicated Week column (e.g. "Week 38", 38, "W38")
          // 3. Dedicated Month column (e.g. "September", 9, "Sep-2026")
          const explicitImportedDate =
            parseScheduleDate(rawNextDue) ||
            (rawWeek ? parseScheduleDate(rawWeek) : undefined) ||
            (rawMonth ? parseScheduleDate(rawMonth) : undefined);

          // If no explicit date is in the file:
          // For matched asset, preserve existing nextDueDate; for new asset, compute statutory standard date
          const parsedDate =
            explicitImportedDate ||
            matched?.nextDueDate ||
            (parsedFreq !== 'None' ? calculateDefaultNextDueDate(parsedFreq) : undefined);

          const parsedStatus = normalizeAssetStatus(rawStatus, matched?.assetStatus || 'Active');
          const finalBuilding = rawBuilding || matched?.building || 'Estates CAFM Site';
          const finalLocation = rawLocation || matched?.location || 'Plant Room';
          const finalAssignedTo = rawAssignedTo || matched?.assignedTo;

          // Determine schedule diffs
          const changes: ScheduleRowDiff['changes'] = {};
          let hasScheduleChanges = false;

          if (matched) {
            // Check building change
            if (rawBuilding && rawBuilding !== matched.building) {
              changes.buildingChanged = { from: matched.building, to: rawBuilding };
              hasScheduleChanges = true;
            }

            // Check frequency change
            if (rawFreq && parsedFreq !== matched.ppmFrequency) {
              changes.frequencyChanged = { from: matched.ppmFrequency, to: parsedFreq };
              hasScheduleChanges = true;
            }

            // Check next due date change:
            // If the imported schedule explicitly specified a date/week/month that differs from current nextDueDate
            if (explicitImportedDate && explicitImportedDate !== matched.nextDueDate) {
              changes.dateChanged = { from: matched.nextDueDate || 'Unscheduled', to: explicitImportedDate };
              hasScheduleChanges = true;
            }

            // Check status change
            if (rawStatus && parsedStatus !== matched.assetStatus) {
              changes.statusChanged = { from: matched.assetStatus, to: parsedStatus };
              hasScheduleChanges = true;
            }

            // Check location change
            if (rawLocation && rawLocation !== matched.location) {
              changes.locationChanged = { from: matched.location, to: rawLocation };
              hasScheduleChanges = true;
            }

            // Check assignedTo change
            if (rawAssignedTo && rawAssignedTo !== (matched.assignedTo || '')) {
              changes.assignedToChanged = { from: matched.assignedTo, to: rawAssignedTo };
              hasScheduleChanges = true;
            }
          }

          diffs.push({
            rowIndex: idx + 1,
            assetCode: rawCode || matched?.assetCode || `PPM-IMP-${idx + 1}`,
            assetDescription: rawDesc || matched?.assetDescription || 'Imported Plant Asset',
            building: finalBuilding,
            location: finalLocation,
            ppmFrequency: parsedFreq,
            nextServiceDate: parsedDate,
            ppmStatus: parsedStatus,
            assignedTo: finalAssignedTo,
            matchedAsset: matched,
            isNewAsset: !matched,
            hasScheduleChanges: matched ? hasScheduleChanges : true,
            changes,
          });
        });

        const matchedCount = diffs.filter((d) => !d.isNewAsset).length;
        const unmatchedCount = diffs.filter((d) => d.isNewAsset).length;
        const changedCount = diffs.filter((d) => !d.isNewAsset && d.hasScheduleChanges).length;
        const unchangedCount = diffs.filter((d) => !d.isNewAsset && !d.hasScheduleChanges).length;

        return {
          totalRows: diffs.length,
          matchedCount,
          unmatchedCount,
          changedCount,
          unchangedCount,
          fileName: file.name,
          diffs,
          errors,
        };
      } catch (err: any) {
        throw new Error(`Failed to parse PPM schedule: ${err?.message || err}`);
      }
}

/**
 * Applies the imported PPM schedule to the existing assets register.
 * Respects the user's choice to either override existing schedules or preserve them.
 */
export function applyPpmScheduleImport(
  existingAssets: AssetItem[],
  diffs: ScheduleRowDiff[],
  options: {
    overrideExisting: boolean; // "ask if you want to override or not"
    createNewAssets: boolean;
  }
): {
  updatedAssets: AssetItem[];
  overriddenCount: number;
  preservedCount: number;
  createdCount: number;
} {
  const assetUpdatesMap = new Map<string, ScheduleRowDiff>();

  diffs.forEach((diff) => {
    if (diff.matchedAsset) {
      assetUpdatesMap.set(diff.matchedAsset.id, diff);
    }
  });

  let overriddenCount = 0;
  let preservedCount = 0;
  let createdCount = 0;

  // Process existing assets
  const updatedAssets: AssetItem[] = existingAssets.map((asset) => {
    const diff = assetUpdatesMap.get(asset.id);
    if (!diff) return asset;

    if (options.overrideExisting) {
      // OVERRIDE: Update schedule fields with imported schedule
      overriddenCount++;
      const assignedDue =
        diff.nextServiceDate ||
        asset.nextDueDate ||
        (diff.ppmFrequency !== 'None' ? calculateDefaultNextDueDate(diff.ppmFrequency) : undefined);

      return {
        ...asset,
        building: diff.building || asset.building,
        location: diff.location || asset.location,
        ppmFrequency: diff.ppmFrequency,
        nextDueDate: assignedDue,
        assetStatus: diff.ppmStatus,
        assignedTo: diff.assignedTo || asset.assignedTo,
        updatedAt: new Date().toISOString(),
      };
    } else {
      // PRESERVE: Only fill missing/blank fields
      preservedCount++;
      const assignedDue =
        asset.nextDueDate ||
        diff.nextServiceDate ||
        (asset.ppmFrequency !== 'None' ? calculateDefaultNextDueDate(asset.ppmFrequency) : undefined);

      return {
        ...asset,
        building: asset.building || diff.building,
        location: asset.location || diff.location,
        ppmFrequency: asset.ppmFrequency === 'None' ? diff.ppmFrequency : asset.ppmFrequency,
        nextDueDate: assignedDue,
        assetStatus: asset.assetStatus || diff.ppmStatus,
        assignedTo: asset.assignedTo || diff.assignedTo,
        updatedAt: new Date().toISOString(),
      };
    }
  });

  // Process new unmatched assets if requested
  if (options.createNewAssets) {
    const newDiffs = diffs.filter((d) => d.isNewAsset);
    newDiffs.forEach((d) => {
      createdCount++;
      const sfgTier: SFG20Tier = inferSFG20Tier(d.assetDescription, 'General Plant', 'Physical Asset');
      const sfgCode = inferSFG20Code(d.assetDescription, 'General Plant', 'Physical Asset');
      const bsria = inferBSRIARisk(sfgTier, d.assetDescription);

      const assignedDue =
        d.nextServiceDate ||
        (d.ppmFrequency !== 'None' ? calculateDefaultNextDueDate(d.ppmFrequency) : undefined);

      const newAsset: AssetItem = {
        id: `IMPORTED-${Date.now()}-${createdCount}`,
        assetCode: d.assetCode,
        assetDescription: d.assetDescription,
        building: d.building,
        location: d.location,
        assetSystem: toNaturalLanguageSystem('General Plant'),
        assetStatus: d.ppmStatus,
        assetGroup: 'Physical Asset',
        isVirtualParent: checkIsVirtualParent('Physical Asset', d.assetCode, d.assetDescription),
        assetQuantity: 1,
        sfg20Tier: sfgTier,
        sfg20Code: sfgCode,
        bsriaRisk: bsria.risk,
        bsriaScore: bsria.score,
        ppmFrequency: d.ppmFrequency,
        nextDueDate: assignedDue,
        assignedTo: d.assignedTo || 'Estates Department',
        updatedAt: new Date().toISOString(),
      };

      updatedAssets.push(newAsset);
    });
  }

  return {
    updatedAssets,
    overriddenCount,
    preservedCount,
    createdCount,
  };
}

/**
 * Generates and downloads a clean CSV template for PPM schedule imports.
 */
export function downloadSamplePpmScheduleTemplate(): void {
  const headers = [
    'Asset Code',
    'Building',
    'Location',
    'Asset Description',
    'PPM Frequency',
    'Next Service Date',
    'PPM Status',
    'Assigned To',
  ];

  const isDefaultCompany = getActiveCompanyId() === DEFAULT_COMPANY_ID;
  const primaryBuilding = isDefaultCompany ? 'London House' : 'Main Building';
  const secondaryBuilding = isDefaultCompany ? 'JAM College House' : 'North Wing';

  const sampleRows = [
    [
      'AHU-01',
      primaryBuilding,
      'Roof Plantroom Level 5',
      'Air Handling Unit - Main Dining Hall',
      'Quarterly',
      '2026-05-15',
      'Active',
      'HVAC Solutions Ltd',
    ],
    [
      'BOIL-01',
      secondaryBuilding,
      'Basement Boiler House',
      'Commercial Condensing Gas Boiler 1',
      'Annual',
      '2026-08-20',
      'Active',
      'Commercial Gas & Heating Co',
    ],
    [
      'CHILL-01',
      primaryBuilding,
      'West Courtyard Enclosure',
      'Chilled Water Packaged Chiller 1',
      'Quarterly',
      '2026-04-10',
      'Under Repair',
      'F-Gas Refrigeration Services',
    ],
    [
      'FIRE-P-01',
      primaryBuilding,
      'Main Reception Foyer',
      'Fire Alarm Main Control Panel',
      'Annual',
      '2026-10-15',
      'Active',
      'BAFE Fire Safety Systems',
    ],
    [
      'LIFT-PASS-01',
      secondaryBuilding,
      'Central Core Lift Shaft',
      'Passenger Lift 1 (LOLER 6-Month)',
      'Semi-Annual',
      '2026-09-08',
      'Active',
      'SAFed Lift Engineers Ltd',
    ],
    [
      'CWST-01',
      primaryBuilding,
      'Roof Header Tank Room',
      'Cold Water Storage Tank 1 (L8 Inspection)',
      'Semi-Annual',
      '2026-07-14',
      'Active',
      'Aqua Legionella UK',
    ],
  ];

  const csvContent = [headers.join(','), ...sampleRows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'Estates_CAFM_PPM_Schedule_Import_Template.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports current PPM schedule and 52-week compliance matrix into a comprehensive .xlsx workbook.
 */
export function exportPpmScheduleToExcel(
  assets: AssetItem[],
  filename = 'Estates_CAFM_PPM_Compliance_Schedule_2026.xlsx'
): void {
  const schedulableAssets = assets.filter(
    (a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned' && a.assetStatus !== 'Redundant' && a.assetStatus !== 'Inactive'
  );
  const targetAssets = schedulableAssets.length > 0 ? schedulableAssets : assets;

  // 1. Detailed PPM Compliance Schedule Sheet
  const scheduleRows = targetAssets.map((a) => {
    let dueStatus = 'Scheduled';
    const today = new Date().toISOString().split('T')[0];
    if (!a.nextDueDate || a.nextDueDate === 'Unscheduled') {
      dueStatus = 'Unscheduled';
    } else if (a.nextDueDate < today) {
      dueStatus = 'OVERDUE';
    } else {
      const diffDays = Math.ceil((new Date(a.nextDueDate).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 30) {
        dueStatus = 'DUE WITHIN 30 DAYS';
      }
    }

    const sfgCode = a.sfg20Code || getSFG20Code(a.assetSystem);
    const sfgMeaning = getSFG20Meaning(sfgCode);
    const isoWeek = a.nextDueDate ? getIsoWeekNum(a.nextDueDate) : null;

    return {
      'Asset Code': a.assetCode,
      'Equipment Description': a.assetDescription,
      'Building': a.building,
      'Location': a.location,
      'Asset System': toNaturalLanguageSystem(a.assetSystem),
      'SFG20 Compliance Tier': a.sfg20Tier,
      'SFG20 Code': sfgCode,
      'SFG20 Maintenance Standard': sfgMeaning,
      'BSRIA Risk': a.bsriaRisk,
      'BSRIA Criticality Score (1-5)': a.bsriaScore || 1,
      'PPM Frequency': a.ppmFrequency,
      'Next Service Due Date': a.nextDueDate || 'Unscheduled',
      'Due Week': isoWeek ? `Week ${isoWeek}` : 'TBC',
      'Compliance Due Status': dueStatus,
      'Statutory Protection Tier':
        a.sfg20Tier === 'Statutory'
          ? 'Statutory Life Safety'
          : a.sfg20Tier === 'Mandatory'
          ? 'Statutory Business General'
          : 'Discretionary / Routine',
      'Assigned Contractor': a.assignedTo || 'Estates Department',
      'Safety Permit Required': a.permitRequired || 'None',
      'Asset Status': a.assetStatus,
      'Last Completed Date': a.lastCompletedDate || 'Not Recorded',
      'Cost Centre': a.costCentre || 'EST-OPS',
    };
  });

  const wsSchedule = XLSX.utils.json_to_sheet(scheduleRows);
  wsSchedule['!cols'] = [
    { wch: 18 }, // Asset Code
    { wch: 45 }, // Description
    { wch: 25 }, // Building
    { wch: 30 }, // Location
    { wch: 24 }, // System
    { wch: 20 }, // SFG20 Tier
    { wch: 14 }, // SFG20 Code
    { wch: 45 }, // Standard
    { wch: 16 }, // BSRIA Risk
    { wch: 14 }, // Score
    { wch: 16 }, // Frequency
    { wch: 16 }, // Due Date
    { wch: 12 }, // Due Week
    { wch: 22 }, // Due Status
    { wch: 26 }, // Statutory Protection
    { wch: 28 }, // Assigned Contractor
    { wch: 22 }, // Permit Required
    { wch: 14 }, // Status
    { wch: 18 }, // Last Completed
    { wch: 16 }, // Cost Centre
  ];

  // 2. 52-Week Horizontal Matrix Grid Sheet
  const matrixData = convertAssetsToPpmComplianceMatrix(targetAssets);
  const matrixRows = matrixData.map((m) => {
    const row: Record<string, any> = {
      'Asset Code': m.id,
      'Description': m.name,
      'Building': m.building,
      'System': m.system,
      'Criticality Tier': m.tierLabel,
      'SFG20 Code': m.sfg20Code,
      'Frequency': m.frequency,
      'Contractor': m.contractor,
    };

    for (let w = 1; w <= 52; w++) {
      const cell = m.cells[w];
      const colKey = `W${String(w).padStart(2, '0')}`;
      if (!cell) {
        row[colKey] = '';
      } else if (cell.status === 'completed_ontime') {
        row[colKey] = 'DONE';
      } else if (cell.status === 'completed_late') {
        row[colKey] = 'LATE';
      } else if (cell.status === 'overdue') {
        row[colKey] = 'OVERDUE';
      } else if (cell.status === 'in_progress') {
        row[colKey] = 'PROG';
      } else {
        row[colKey] = 'PLAN';
      }
    }
    return row;
  });

  const wsMatrix = XLSX.utils.json_to_sheet(matrixRows);
  const matrixColWidths = [
    { wch: 16 }, // Code
    { wch: 38 }, // Description
    { wch: 22 }, // Building
    { wch: 20 }, // System
    { wch: 24 }, // Tier
    { wch: 12 }, // Code
    { wch: 14 }, // Freq
    { wch: 24 }, // Contractor
  ];
  for (let w = 1; w <= 52; w++) {
    matrixColWidths.push({ wch: 8 });
  }
  wsMatrix['!cols'] = matrixColWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, wsSchedule, 'PPM Schedule Matrix');
  XLSX.utils.book_append_sheet(workbook, wsMatrix, '52-Week Annual Plan');

  XLSX.writeFile(workbook, filename);
}

/**
 * Exports current PPM schedule into a clean RFC-4180 compliant .csv file.
 */
export function exportPpmScheduleToCsv(
  assets: AssetItem[],
  filename = 'Estates_CAFM_PPM_Compliance_Schedule_2026.csv'
): void {
  const schedulableAssets = assets.filter(
    (a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned' && a.assetStatus !== 'Redundant' && a.assetStatus !== 'Inactive'
  );
  const targetAssets = schedulableAssets.length > 0 ? schedulableAssets : assets;

  const headers = [
    'Asset Code',
    'Equipment Description',
    'Building',
    'Location',
    'Asset System',
    'SFG20 Compliance Tier',
    'SFG20 Code',
    'SFG20 Standard Meaning',
    'BSRIA Risk',
    'BSRIA Score',
    'PPM Frequency',
    'Next Service Due Date',
    'Due Week',
    'Compliance Due Status',
    'Statutory Tier',
    'Assigned Contractor',
    'Safety Permit Required',
    'Asset Status',
    'Last Completed Date',
    'Cost Centre',
  ];

  const today = new Date().toISOString().split('T')[0];

  const rows = targetAssets.map((a) => {
    let dueStatus = 'Scheduled';
    if (!a.nextDueDate || a.nextDueDate === 'Unscheduled') {
      dueStatus = 'Unscheduled';
    } else if (a.nextDueDate < today) {
      dueStatus = 'OVERDUE';
    } else {
      const diffDays = Math.ceil((new Date(a.nextDueDate).getTime() - new Date(today).getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 30) {
        dueStatus = 'DUE WITHIN 30 DAYS';
      }
    }

    const sfgCode = a.sfg20Code || getSFG20Code(a.assetSystem);
    const sfgMeaning = getSFG20Meaning(sfgCode);
    const isoWeek = a.nextDueDate ? getIsoWeekNum(a.nextDueDate) : null;

    return [
      a.assetCode,
      a.assetDescription,
      a.building,
      a.location,
      toNaturalLanguageSystem(a.assetSystem),
      a.sfg20Tier,
      sfgCode,
      sfgMeaning,
      a.bsriaRisk,
      String(a.bsriaScore || 1),
      a.ppmFrequency,
      a.nextDueDate || 'Unscheduled',
      isoWeek ? `Week ${isoWeek}` : 'TBC',
      dueStatus,
      a.sfg20Tier === 'Statutory' ? 'Statutory Life Safety' : a.sfg20Tier === 'Mandatory' ? 'Statutory Business General' : 'Discretionary / Routine',
      a.assignedTo || 'Estates Department',
      a.permitRequired || 'None',
      a.assetStatus,
      a.lastCompletedDate || 'Not Recorded',
      a.costCentre || 'EST-OPS',
    ];
  });

  const csvContent = [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
