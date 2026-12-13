import * as XLSX from 'xlsx';
import { AssetItem, SFG20Tier, BSRIARisk, PPMFrequency, AssetStatus } from '../types';
import { toNaturalLanguageSystem } from './assetSystems';
import { getSFG20Meaning, getSFG20Code, inferSFG20Code, inferSFG20Frequency, formatSFG20Label } from './sfg20Codes';
import { parseScheduleDate, calculateDefaultNextDueDate } from './dateUtils';
import { sanitizeAssignedContractor } from './storage';
import { DEFAULT_COMPANY_ID, getActiveCompanyId } from './companyContext';

export interface ParseResult {
  assets: AssetItem[];
  totalParsed: number;
  physicalCount: number;
  parentCount: number;
  sanitizedBuildingCount: number;
  sanitizedLocationCount: number;
  sheetName: string;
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
 * Helper to infer SFG20 Tier based on Asset Description, System, or Group
 */
export function inferSFG20Tier(desc: string, system: string, group: string): SFG20Tier {
  const combined = `${desc} ${system} ${group}`.toLowerCase();
  
  if (
    combined.includes('fire') ||
    combined.includes('loler') ||
    combined.includes('eyebolt') ||
    combined.includes('fall arrest') ||
    combined.includes('lift') ||
    combined.includes('elevator') ||
    combined.includes('gas') ||
    combined.includes('legionella') ||
    combined.includes('calorifier') ||
    combined.includes('water hygiene') ||
    combined.includes('emergency light') ||
    combined.includes('pressure vessel') ||
    combined.includes('asbestos') ||
    combined.includes('statutory')
  ) {
    return 'Statutory';
  }
  
  if (
    combined.includes('hvac') ||
    combined.includes('chiller') ||
    combined.includes('boiler') ||
    combined.includes('ahu') ||
    combined.includes('air handling') ||
    combined.includes('pump') ||
    combined.includes('cctv') ||
    combined.includes('security') ||
    combined.includes('bms') ||
    combined.includes('generator') ||
    combined.includes('mandatory')
  ) {
    return 'Mandatory';
  }

  return 'Discretionary';
}

/**
 * Helper to infer BSRIA Risk
 */
export function inferBSRIARisk(sfgTier: SFG20Tier, desc: string): { risk: BSRIARisk; score: number } {
  const combined = desc.toLowerCase();
  if (sfgTier === 'Statutory' && (combined.includes('fire') || combined.includes('gas') || combined.includes('lift') || combined.includes('boiler'))) {
    return { risk: 'Critical', score: 5 };
  }
  if (sfgTier === 'Statutory') {
    return { risk: 'High', score: 4 };
  }
  if (sfgTier === 'Mandatory') {
    return { risk: 'High', score: 4 };
  }
  return { risk: 'Low', score: 1 };
}

/**
 * Checks whether an asset is a virtual parent grouping (e.g. Parent Eyebolts)
 */
export function checkIsVirtualParent(group: string, code: string, desc: string): boolean {
  const checkStr = `${group} ${code} ${desc}`.toLowerCase();
  return (
    checkStr.includes('parent') ||
    checkStr.includes('virtual') ||
    checkStr.includes('header') ||
    checkStr.includes('summary group') ||
    checkStr.includes('grouping')
  );
}

/**
 * Parses an Excel or CSV file buffer directly in the browser using SheetJS
 */
export async function parseExcelFile(file: File): Promise<ParseResult> {
  const errors: string[] = [];
  let sanitizedBuildingCount = 0;
  let sanitizedLocationCount = 0;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        
        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
          throw new Error('The uploaded Excel file contains no worksheets.');
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert sheet to JSON rows with raw headers
        const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (rawRows.length === 0) {
          throw new Error('No data rows found in the selected worksheet.');
        }

        // Map column headers dynamically
        const firstRow = rawRows[0];
        const headerKeys = Object.keys(firstRow);

        const findCol = (possibleNames: string[]): string | undefined => {
          const cleanPossibles = possibleNames.map(cleanHeader);
          return headerKeys.find((k) => cleanPossibles.includes(cleanHeader(k)));
        };

        const colAssetCode = findCol(['Asset Code', 'AssetCode', 'Asset_Code', 'Code', 'Tag Number', 'Asset Ref', 'Item Code', 'Equipment ID']);
        const colAssetDesc = findCol(['Asset Description', 'AssetDescription', 'Description', 'Asset Name', 'Item Description', 'Name', 'Equipment Name']);
        const colBuilding = findCol(['Building', 'Property', 'Site', 'Estate', 'Premises', 'Complex']);
        const colLocation = findCol(['Location', 'Room', 'Space', 'Area', 'Floor / Room', 'Specific Location']);
        const colAssetSystem = findCol(['Asset System', 'AssetSystem', 'System', 'Discipline', 'Trade', 'Category', 'Service']);
        const colAssetStatus = findCol(['Asset Status', 'AssetStatus', 'Status', 'Condition', 'State']);
        const colAssetGroup = findCol(['Asset Group', 'AssetGroup', 'Group', 'Category Type', 'Asset Classification', 'Classification']);
        const colAssetQty = findCol(['Asset Quantity', 'AssetQuantity', 'Quantity', 'Qty', 'Count', 'Units']);

        // Optional PPM columns
        const colFrequency = findCol(['PPM Frequency', 'Frequency', 'PPM Interval', 'Periodicity', 'Maintenance Frequency', 'Servicing Frequency']);
        const colNextDue = findCol([
          'Next Service Date',
          'Next Service Due Date',
          'Next Due Date',
          'Next Due',
          'Next Service',
          'Next Service Due',
          'Service Due Date',
          'Service Date',
          'Target Service Date',
          'Target Due Date',
          'Target Date',
          'Due Date',
          'PPM Due Date',
          'PPM Date',
          'Planned Service Date',
          'Planned Date',
          'Scheduled Date',
          'Next Inspection Date'
        ]);
        const colLastCompleted = findCol(['Last Completed Date', 'Last Completed', 'Last Service Date', 'Completed Date']);
        const colAssigned = findCol(['Assigned To', 'Contractor', 'Assignee', 'Technician', 'Service Provider']);
        const colSFG20 = findCol(['SFG20 Tier', 'SFG20', 'Compliance Tier', 'Compliance']);
        const colSFG20Code = findCol(['SFG20 Code', 'SFG Code', 'SFG20 Schedule Code', 'Schedule Code', 'SFG20 Discipline', 'SFG Discipline', 'SFG20 Meaning']);
        const colBSRIA = findCol(['BSRIA Risk', 'BSRIA', 'Risk Score', 'Criticality']);
        const colCostCentre = findCol(['Cost Centre', 'Cost Center', 'Budget Code', 'GL Code']);
        const colPermit = findCol(['Permit Required', 'Permit', 'Access Requirement', 'Safety Permit']);
        const colNotes = findCol(['Notes', 'Maintenance Notes', 'Comments', 'Remarks']);

        const isDefaultCompany = getActiveCompanyId() === DEFAULT_COMPANY_ID;
        const parsedAssets: AssetItem[] = rawRows.map((row, index) => {
          const defaultCodePrefix = isDefaultCompany ? 'GC-ASSET' : 'AST';
          const rawCode = colAssetCode && row[colAssetCode] ? String(row[colAssetCode]).trim() : `${defaultCodePrefix}-${String(index + 1).padStart(4, '0')}`;
          const rawDesc = colAssetDesc && row[colAssetDesc] ? String(row[colAssetDesc]).trim() : `Unspecified Asset #${index + 1}`;
          
          let rawBuilding = colBuilding && row[colBuilding] ? String(row[colBuilding]).trim() : '';
          let rawLocation = colLocation && row[colLocation] ? String(row[colLocation]).trim() : '';
          
          const rawDescLower = rawDesc.toLowerCase();
          const rawBldgLower = rawBuilding.toLowerCase();
          const rawLocLower = rawLocation.toLowerCase();

          // Legacy London House Kitchen normalization applies strictly to the primary default company
          if (
            isDefaultCompany &&
            (
              rawBldgLower === 'goodenough college london house kitchen' ||
              rawBldgLower === 'lh kitchen' ||
              rawBldgLower === 'kitchen' ||
              rawBldgLower === 'london house - kitchen' ||
              rawBldgLower === 'london house kitchen'
            )
          ) {
            rawBuilding = 'London House';
            if (!rawLocation) {
              rawLocation = 'London House Kitchen';
            }
          }

          // Data sanitization requirement: handle blank Building or Location
          if (!rawBuilding) {
            if (isDefaultCompany && (rawLocLower.includes('kitchen') || rawDescLower.includes('oven') || rawDescLower.includes('cooker') || rawDescLower.includes('dishwasher') || rawDescLower.includes('rational') || rawDescLower.includes('hobart'))) {
              rawBuilding = 'London House';
              if (!rawLocation) rawLocation = 'London House Kitchen';
            } else {
              rawBuilding = isDefaultCompany ? 'Estate Overheads' : 'Unassigned';
              sanitizedBuildingCount++;
            }
          }
          // Data sanitization requirement: handle blank or legacy 'Estate Overheads' in Location
          if (!rawLocation || rawLocation.toLowerCase() === 'estate overheads' || rawLocation.toLowerCase() === 'estate overhead') {
            if (isDefaultCompany && rawBuilding === 'London House' && (rawLocLower.includes('kitchen') || rawDescLower.includes('oven') || rawDescLower.includes('cooker') || rawDescLower.includes('dish') || rawDescLower.includes('rational') || rawDescLower.includes('hobart'))) {
              rawLocation = 'London House Kitchen';
            } else if (rawBuilding && rawBuilding !== 'Estate Overheads' && rawBuilding !== 'Unassigned') {
              rawLocation = `${rawBuilding} - General`;
              sanitizedLocationCount++;
            } else {
              rawLocation = isDefaultCompany ? 'Campus General' : 'General Area';
              sanitizedLocationCount++;
            }
          }

          const rawSystem = toNaturalLanguageSystem(
            colAssetSystem && row[colAssetSystem] ? String(row[colAssetSystem]).trim() : 'General Estate Equipment'
          );
          
          // Asset Status mapping
          let rawStatus: AssetStatus = 'Active';
          const statusStr = colAssetStatus && row[colAssetStatus] ? String(row[colAssetStatus]).trim().toLowerCase() : 'active';
          if (statusStr.includes('repair') || statusStr.includes('maintenance')) rawStatus = 'Under Repair';
          else if (statusStr.includes('decom') || statusStr.includes('disposed')) rawStatus = 'Decommissioned';
          else if (statusStr.includes('redundant')) rawStatus = 'Redundant';
          else if (statusStr.includes('inact') || statusStr.includes('offline')) rawStatus = 'Inactive';

          const rawGroup = colAssetGroup && row[colAssetGroup] ? String(row[colAssetGroup]).trim() : 'Physical Asset';
          
          // Parse quantity
          let qty = 1;
          if (colAssetQty && row[colAssetQty] !== undefined && row[colAssetQty] !== '') {
            const parsedNum = Number(row[colAssetQty]);
            if (!isNaN(parsedNum) && parsedNum > 0) qty = parsedNum;
          }

          // Segregate virtual parent categories (e.g., Parent Eyebolts)
          const isVirtual = checkIsVirtualParent(rawGroup, rawCode, rawDesc);

          // Infer or map SFG20 Tier
          let sfg20: SFG20Tier = 'Discretionary';
          if (colSFG20 && row[colSFG20]) {
            const val = String(row[colSFG20]).trim().toLowerCase();
            if (val.includes('statut')) sfg20 = 'Statutory';
            else if (val.includes('mandat')) sfg20 = 'Mandatory';
            else if (val.includes('discret')) sfg20 = 'Discretionary';
          } else {
            sfg20 = inferSFG20Tier(rawDesc, rawSystem, rawGroup);
          }

          // Infer or map SFG20 Schedule Code
          let sfg20Code = 'ZZ';
          if (colSFG20Code && row[colSFG20Code]) {
            sfg20Code = getSFG20Code(String(row[colSFG20Code]));
          } else {
            sfg20Code = inferSFG20Code(rawDesc, rawSystem, rawGroup);
          }

          // Infer or map BSRIA Risk
          let bsria: BSRIARisk = 'Low';
          let bsriaScore = 1;
          if (colBSRIA && row[colBSRIA]) {
            const val = String(row[colBSRIA]).trim().toLowerCase();
            if (val.includes('crit') || val.includes('5')) { bsria = 'Critical'; bsriaScore = 5; }
            else if (val.includes('high') || val.includes('4')) { bsria = 'High'; bsriaScore = 4; }
            else if (val.includes('med') || val.includes('3')) { bsria = 'Medium'; bsriaScore = 3; }
            else { bsria = 'Low'; bsriaScore = 1; }
          } else {
            const inferred = inferBSRIARisk(sfg20, rawDesc);
            bsria = inferred.risk;
            bsriaScore = inferred.score;
          }

          // Map PPM Frequency using SFG20 Guidelines as authoritative baseline
          let freq: PPMFrequency = inferSFG20Frequency(rawDesc, rawSystem, rawGroup, sfg20Code, sfg20);
          if (colFrequency && row[colFrequency]) {
            const fStr = String(row[colFrequency]).trim().toLowerCase();
            if (fStr.includes('dai')) freq = 'Daily';
            else if (fStr.includes('week')) freq = 'Weekly';
            else if (fStr.includes('bi-m') || fStr.includes('2-m')) freq = 'Bi-Monthly';
            else if (fStr.includes('month')) freq = 'Monthly';
            else if (fStr.includes('quart') || fStr.includes('3-m')) freq = 'Quarterly';
            else if (fStr.includes('semi') || fStr.includes('6-m')) freq = 'Semi-Annual';
            else if (fStr.includes('ann') || fStr.includes('12-m') || fStr.includes('year')) freq = 'Annual';
            else if (fStr.includes('2-y') || fStr.includes('2 year')) freq = '2-Year';
            else if (fStr.includes('3-y') || fStr.includes('3 year')) freq = '3-Year';
            else if (fStr.includes('5-y') || fStr.includes('5 year')) freq = '5-Year';
            else if (fStr.includes('none') || fStr.includes('n/a') || fStr.includes('reactive')) freq = 'None';
          }

          // Parse dates nicely
          let nextDue: string | undefined = undefined;
          if (colNextDue && row[colNextDue]) {
            const d = parseExcelDate(row[colNextDue]);
            if (d) nextDue = d;
          }

          let lastComp: string | undefined = undefined;
          if (colLastCompleted && row[colLastCompleted]) {
            const d = parseExcelDate(row[colLastCompleted]);
            if (d) lastComp = d;
          }

          const safeCode = rawCode
            .trim()
            .replace(/[\/\\]+/g, '-')
            .replace(/[^a-zA-Z0-9_-]+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^[-_]+|[-_]+$/g, '') || `CODE-${index + 1}`;
          const safeId = `ASSET-${safeCode}-${index}`.substring(0, 128);

          return {
            id: safeId,
            assetCode: rawCode,
            assetDescription: rawDesc,
            building: rawBuilding,
            location: rawLocation,
            assetSystem: rawSystem,
            assetStatus: rawStatus,
            assetGroup: rawGroup,
            isVirtualParent: isVirtual,
            assetQuantity: qty,
            sfg20Tier: sfg20,
            sfg20Code: sfg20Code,
            bsriaRisk: bsria,
            bsriaScore,
            costCentre: colCostCentre && row[colCostCentre] ? String(row[colCostCentre]).trim() : 'EST-OPS',
            ppmFrequency: freq,
            nextDueDate: nextDue || (freq !== 'None' ? calculateDefaultNextDueDate(freq) : undefined),
            assignedTo: (() => {
              let assigned = colAssigned && row[colAssigned] ? String(row[colAssigned]).trim() : '';
              if (assigned) {
                assigned = sanitizeAssignedContractor(assigned);
              }
              const isKitchenEquipment = 
                rawBuilding.toLowerCase().includes('kitchen') || 
                rawLocation.toLowerCase().includes('kitchen') || 
                rawDesc.toLowerCase().includes('oven') || 
                rawDesc.toLowerCase().includes('cooker') || 
                rawDesc.toLowerCase().includes('dishwasher') || 
                rawDesc.toLowerCase().includes('rational') || 
                rawDesc.toLowerCase().includes('hobart') ||
                rawSystem.toLowerCase().includes('catering');

              if ((!assigned || assigned === 'Estates Technical Services' || assigned === 'In-House Estates') && isKitchenEquipment) {
                return 'Commercial Catering Specialist (Hobart & Rational Care)';
              }
              return assigned || 'In-House Estates';
            })(),
            permitRequired: colPermit && row[colPermit] ? String(row[colPermit]).trim() : (isVirtual || rawDesc.toLowerCase().includes('roof') ? 'Roof Permit (WAH)' : 'None'),
            maintenanceNotes: colNotes && row[colNotes] ? String(row[colNotes]).trim() : '',
            clocOwner: 'Estates Lead',
          };
        });

        const physicalCount = parsedAssets.filter(a => !a.isVirtualParent).length;
        const parentCount = parsedAssets.filter(a => a.isVirtualParent).length;

        resolve({
          assets: parsedAssets,
          totalParsed: parsedAssets.length,
          physicalCount,
          parentCount,
          sanitizedBuildingCount,
          sanitizedLocationCount,
          sheetName: firstSheetName,
          errors,
        });
      } catch (err: any) {
        reject(new Error(`Failed to parse Excel workbook: ${err?.message || err}`));
      }
    };

    reader.onerror = () => {
      reject(new Error('File reader encountered a system error reading the file.'));
    };

    reader.readAsArrayBuffer(file);
  });
}

function parseExcelDate(val: any): string | undefined {
  return parseScheduleDate(val);
}

/**
 * Exports current assets with PPM schedules, SFG20, BSRIA & sanitized fields back into .xlsx
 */
export function exportToExcel(assets: AssetItem[], filename = 'Estates_CAFM_Asset_PPM_Register_2026.xlsx') {
  const exportData = assets.map((a) => ({
    'Asset Code': a.assetCode,
    'Asset Description': a.assetDescription,
    'Building': a.building,
    'Location': a.location,
    'Asset System': toNaturalLanguageSystem(a.assetSystem),
    'Asset Status': a.assetStatus,
    'Asset Group': a.assetGroup,
    'Is Virtual Parent': a.isVirtualParent ? 'Yes (Virtual Category)' : 'No (Physical Asset)',
    'Asset Quantity': a.assetQuantity,
    'SFG20 Compliance Tier': a.sfg20Tier,
    'SFG20 Code': a.sfg20Code || getSFG20Code(a.assetSystem),
    'SFG20 Meaning': getSFG20Meaning(a.sfg20Code || a.assetSystem),
    'BSRIA Risk Level': a.bsriaRisk,
    'BSRIA Score (1-5)': a.bsriaScore || 1,
    'PPM Frequency': a.ppmFrequency,
    'Next Due Date': a.nextDueDate || 'Unscheduled',
    'Last Completed Date': a.lastCompletedDate || 'Not Recorded',
    'Assigned To': a.assignedTo || 'Unassigned',
    'Cost Centre': a.costCentre || 'EST-OPS',
    'Permit Required': a.permitRequired || 'None',
    'CLOC Owner': a.clocOwner || 'Estates Lead',
    'Maintenance Logs Count': a.maintenanceLogs?.length || 0,
    'Latest Service Log': a.maintenanceLogs && a.maintenanceLogs.length > 0 
      ? `[${a.maintenanceLogs[0].completedDate}] ${a.maintenanceLogs[0].conditionFound || ''}: ${a.maintenanceLogs[0].notes}`
      : '',
    'Maintenance Notes': a.maintenanceNotes || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);

  // Set column widths for polished presentation
  const colWidths = [
    { wch: 18 }, // Asset Code
    { wch: 45 }, // Description
    { wch: 25 }, // Building
    { wch: 30 }, // Location
    { wch: 22 }, // System
    { wch: 14 }, // Status
    { wch: 18 }, // Group
    { wch: 20 }, // Is Virtual
    { wch: 14 }, // Quantity
    { wch: 20 }, // SFG20 Tier
    { wch: 14 }, // SFG20 Code
    { wch: 45 }, // SFG20 Meaning
    { wch: 16 }, // BSRIA
    { wch: 16 }, // BSRIA Score
    { wch: 16 }, // PPM Frequency
    { wch: 15 }, // Next Due Date
    { wch: 18 }, // Last Completed
    { wch: 26 }, // Assigned To
    { wch: 16 }, // Cost Centre
    { wch: 22 }, // Permit Required
    { wch: 20 }, // CLOC Owner
    { wch: 22 }, // Logs Count
    { wch: 45 }, // Latest Service Log
    { wch: 40 }, // Notes
  ];
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Asset & PPM Register');

  XLSX.writeFile(workbook, filename);
}

/**
 * Exports current assets with PPM schedules, SFG20, BSRIA & sanitized fields into RFC-4180 compliant .csv format
 */
export function exportToCsv(assets: AssetItem[], filename = 'Estates_CAFM_Asset_PPM_Register_2026.csv') {
  const exportData = assets.map((a) => ({
    'Asset Code': a.assetCode,
    'Asset Description': a.assetDescription,
    'Building': a.building,
    'Location': a.location,
    'Asset System': toNaturalLanguageSystem(a.assetSystem),
    'Asset Status': a.assetStatus,
    'Asset Group': a.assetGroup,
    'Is Virtual Parent': a.isVirtualParent ? 'Yes (Virtual Category)' : 'No (Physical Asset)',
    'Asset Quantity': a.assetQuantity,
    'SFG20 Compliance Tier': a.sfg20Tier,
    'SFG20 Code': a.sfg20Code || getSFG20Code(a.assetSystem),
    'SFG20 Meaning': getSFG20Meaning(a.sfg20Code || a.assetSystem),
    'BSRIA Risk Level': a.bsriaRisk,
    'BSRIA Score (1-5)': a.bsriaScore || 1,
    'PPM Frequency': a.ppmFrequency,
    'Next Due Date': a.nextDueDate || 'Unscheduled',
    'Last Completed Date': a.lastCompletedDate || 'Not Recorded',
    'Assigned To': a.assignedTo || 'Unassigned',
    'Cost Centre': a.costCentre || 'EST-OPS',
    'Permit Required': a.permitRequired || 'None',
    'CLOC Owner': a.clocOwner || 'Estates Lead',
    'Maintenance Logs Count': a.maintenanceLogs?.length || 0,
    'Latest Service Log': a.maintenanceLogs && a.maintenanceLogs.length > 0 
      ? `[${a.maintenanceLogs[0].completedDate}] ${a.maintenanceLogs[0].conditionFound || ''}: ${a.maintenanceLogs[0].notes}`
      : '',
    'Maintenance Notes': a.maintenanceNotes || '',
  }));

  const headers = [
    'Asset Code',
    'Asset Description',
    'Building',
    'Location',
    'Asset System',
    'Asset Status',
    'Asset Group',
    'Is Virtual Parent',
    'Asset Quantity',
    'SFG20 Compliance Tier',
    'BSRIA Risk Level',
    'BSRIA Score (1-5)',
    'PPM Frequency',
    'Next Due Date',
    'Last Completed Date',
    'Assigned To',
    'Cost Centre',
    'Permit Required',
    'CLOC Owner',
    'Maintenance Logs Count',
    'Latest Service Log',
    'Maintenance Notes',
  ];

  const formatCell = (value: any) => {
    if (value === null || value === undefined) return '""';
    const str = String(value);
    const escaped = str.replace(/"/g, '""');
    return `"${escaped}"`;
  };

  const headerRow = headers.map(formatCell).join(',');
  const dataRows = exportData.map((row) => 
    headers.map((h) => formatCell((row as any)[h])).join(',')
  );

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
