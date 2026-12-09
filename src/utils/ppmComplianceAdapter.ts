import { AssetItem } from '../types';
import { generateAnnualPpmSchedule } from './ppmScheduler';
import { parseScheduleDate, getIsoWeekNum } from './dateUtils';

export interface PpmMatrixCell {
  status: 'completed_ontime' | 'completed_late' | 'overdue' | 'in_progress' | 'scheduled';
  wo: string;
  tech: string;
  date: string;
}

export interface PpmComplianceMatrixAsset {
  id: string;
  name: string;
  system: string;
  building: string;
  tier: 'TIER1' | 'TIER2' | 'TIER3' | 'TIER4';
  tierLabel: string;
  sfg20Code: string;
  frequency: string;
  contractor: string;
  jobSpecs: string;
  ppeReq: string;
  permitReq: string;
  cells: Record<number, PpmMatrixCell>;
}

/**
 * Maps AssetItem SFG20 tier & BSRIA risk to matrix criticality tier
 */
function resolveCriticalityTier(asset: AssetItem): {
  tier: 'TIER1' | 'TIER2' | 'TIER3' | 'TIER4';
  tierLabel: string;
} {
  const sfgTier = asset.sfg20Tier;
  const bsria = asset.bsriaRisk;

  if (sfgTier === 'Statutory') {
    return {
      tier: 'TIER1',
      tierLabel: 'Tier 1: Statutory Life Safety',
    };
  }

  if (bsria === 'Critical' || bsria === 'High') {
    return {
      tier: 'TIER3',
      tierLabel: 'Tier 3: Business Critical',
    };
  }

  if (sfgTier === 'Mandatory') {
    return {
      tier: 'TIER2',
      tierLabel: 'Tier 2: Statutory Business General',
    };
  }

  return {
    tier: 'TIER4',
    tierLabel: 'Tier 4: Routine / Discretionary',
  };
}

/**
 * Calculates ISO week from a given YYYY-MM-DD date string
 */
function getIsoWeek(dateStr: string): number | null {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    const dateObj = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = dateObj.getUTCDay() || 7;
    dateObj.setUTCDate(dateObj.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(dateObj.getUTCFullYear(), 0, 1));
    const week = Math.ceil(((dateObj.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return Math.min(52, Math.max(1, week));
  } catch {
    return null;
  }
}

/**
 * Converts CAFM AssetItem array into the 52-week PPM Compliance Matrix dataset
 */
export function convertAssetsToPpmComplianceMatrix(
  assets: AssetItem[],
  selectedYear: number = 2026,
  simulatedCurrentWeek: number = 38
): PpmComplianceMatrixAsset[] {
  if (!assets || assets.length === 0) {
    return [];
  }

  // Filter out non-operational or virtual parent categories
  const operationalAssets = assets.filter(
    (a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned' && a.assetStatus !== 'Redundant' && a.assetStatus !== 'Inactive'
  );

  const targetList = operationalAssets.length > 0 ? operationalAssets : assets;

  return targetList.map((asset, idx) => {
    const { tier, tierLabel } = resolveCriticalityTier(asset);
    const code = asset.sfg20Code || 'SFG20';
    const frequency = asset.ppmFrequency || 'Annual';
    const contractor = asset.assignedTo || 'Estates Maintenance Team';
    const jobSpecs =
      asset.maintenanceNotes ||
      `Conduct periodic ${frequency.toLowerCase()} maintenance inspection, testing, and statutory validation for ${asset.assetDescription} in accordance with SFG20 standard schedule ${code}.`;
    const permitReq = asset.permitRequired || 'None';
    const ppeReq = 'Safety Glasses, Steel-toe Boots, Protective Gloves';

    const hasNextServiceDate = !!(asset.nextDueDate && asset.nextDueDate.trim() !== '' && asset.nextDueDate !== 'Unscheduled');
    const normalizedDueDate = hasNextServiceDate ? parseScheduleDate(asset.nextDueDate, selectedYear) : undefined;
    const dueWeek = normalizedDueDate ? getIsoWeekNum(normalizedDueDate) : null;

    const cells: Record<number, PpmMatrixCell> = {};

    // Only populate schedule cells if asset has an active Next Service Date schedule
    if (hasNextServiceDate && normalizedDueDate && asset.ppmFrequency && asset.ppmFrequency !== 'None') {
      const tasks = generateAnnualPpmSchedule([asset], selectedYear);

      tasks.forEach((t) => {
        const wk = t.scheduled_week_num;
        let status: PpmMatrixCell['status'] = 'scheduled';

        if (wk < simulatedCurrentWeek) {
          status = 'completed_ontime';
        } else if (wk === simulatedCurrentWeek) {
          if (normalizedDueDate < '2026-09-24') {
            status = 'overdue';
          } else {
            status = 'in_progress';
          }
        } else {
          status = 'scheduled';
        }

        cells[wk] = {
          status,
          wo: `WO-${selectedYear}-${String(wk).padStart(2, '0')}${String(idx + 1).padStart(2, '0')}`,
          tech: contractor,
          date: t.target_date,
        };
      });

      // Pin exact Next Service Date cell
      if (dueWeek && dueWeek >= 1 && dueWeek <= 52) {
        const isPastDue = normalizedDueDate < '2026-09-24';
        cells[dueWeek] = {
          status: isPastDue ? 'overdue' : dueWeek === simulatedCurrentWeek ? 'in_progress' : 'scheduled',
          wo: `WO-${selectedYear}-${String(dueWeek).padStart(2, '0')}${String(idx + 1).padStart(2, '0')}`,
          tech: contractor,
          date: normalizedDueDate,
        };
      }
    }

    return {
      id: asset.assetCode || asset.id || `AST-${idx + 1}`,
      name: asset.assetDescription,
      system: asset.assetSystem || 'General Mechanical & Electrical',
      building: asset.building || 'Estate Main',
      tier,
      tierLabel,
      sfg20Code: code,
      frequency,
      contractor,
      jobSpecs,
      ppeReq,
      permitReq,
      cells,
    };
  });
}
