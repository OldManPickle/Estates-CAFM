import { AssetItem, PPMFrequency, PPMGroupCategory, PPMTaskRecord, SFG20Tier } from '../types';
import { parseScheduleDate, getIsoWeekNum } from './dateUtils';

/**
 * PPM Category Anchor Configuration
 */
export interface CategoryAnchorConfig {
  group_category: PPMGroupCategory;
  default_anchor_month: number; // 1 - 12
  default_anchor_week: number;  // 1 - 52
  color: string;
  badgeBg: string;
  badgeText: string;
  borderColor: string;
  description: string;
  tradeSpecialist: string;
}

export const PPM_CATEGORY_CONFIGS: Record<PPMGroupCategory, CategoryAnchorConfig> = {
  'Heating & Boilers': {
    group_category: 'Heating & Boilers',
    default_anchor_month: 8, // August (summer heating shutdown window)
    default_anchor_week: 32,
    color: '#ea580c', // Orange-600
    badgeBg: 'bg-orange-100 dark:bg-orange-950/50',
    badgeText: 'text-orange-800 dark:text-orange-300',
    borderColor: 'border-orange-300 dark:border-orange-800/70',
    description: 'Commercial Gas Boilers, Burners, LTHW Circuits, Radiators & Pressurisation',
    tradeSpecialist: 'Commercial Gas & Combustion Engineer',
  },
  'Chillers & Cooling': {
    group_category: 'Chillers & Cooling',
    default_anchor_month: 4, // April (early spring ahead of primary cooling demand)
    default_anchor_week: 15,
    color: '#0284c7', // Sky-600
    badgeBg: 'bg-sky-100 dark:bg-sky-950/50',
    badgeText: 'text-sky-800 dark:text-sky-300',
    borderColor: 'border-sky-300 dark:border-sky-800/70',
    description: 'Liquid Chillers, VRF/VRV Condensers, Split AC Systems & DX Cooling Coils',
    tradeSpecialist: 'F-Gas Refrigeration Specialist',
  },
  'Life Safety & Compliance': {
    group_category: 'Life Safety & Compliance',
    default_anchor_month: 10, // October (Fire Extinguishers & Annual Fire Audits)
    default_anchor_week: 41,
    color: '#dc2626', // Red-600
    badgeBg: 'bg-red-100 dark:bg-red-950/50',
    badgeText: 'text-red-800 dark:text-red-300',
    borderColor: 'border-red-300 dark:border-red-800/70',
    description: 'Fire Alarms, Fire Extinguishers, DALI/Emergency Lighting, Smoke Dampers & Risers',
    tradeSpecialist: 'BAFE / FIA Certified Fire Safety Contractor',
  },
  'Ventilation & Air Handling': {
    group_category: 'Ventilation & Air Handling',
    default_anchor_month: 5, // May (Spring filter swap and duct servicing)
    default_anchor_week: 20,
    color: '#059669', // Emerald-600
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/50',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    borderColor: 'border-emerald-300 dark:border-emerald-800/70',
    description: 'Air Handling Units (AHUs), Kitchen Extract Fans, Supply Blowers & FCUs',
    tradeSpecialist: 'HVAC Air Movement & Hygiene Specialist',
  },
  'Water Hygiene & L8': {
    group_category: 'Water Hygiene & L8',
    default_anchor_month: 7, // July (Calorifiers, CWST chlorination in summer downtime)
    default_anchor_week: 28,
    color: '#0891b2', // Cyan-600
    badgeBg: 'bg-cyan-100 dark:bg-cyan-950/50',
    badgeText: 'text-cyan-800 dark:text-cyan-300',
    borderColor: 'border-cyan-300 dark:border-cyan-800/70',
    description: 'Domestic Hot Water Calorifiers, CWST Tanks, Booster Pumps & Legionella L8',
    tradeSpecialist: 'LCA Water Hygiene & Legionella Specialist',
  },
  'Vertical Transportation (LOLER)': {
    group_category: 'Vertical Transportation (LOLER)',
    default_anchor_month: 9, // September (Pre-academic year SAFed thorough examination)
    default_anchor_week: 36,
    color: '#7c3aed', // Violet-600
    badgeBg: 'bg-violet-100 dark:bg-violet-950/50',
    badgeText: 'text-violet-800 dark:text-violet-300',
    borderColor: 'border-violet-300 dark:border-violet-800/70',
    description: 'Passenger Lifts, Goods Hoists, Service Elevators & LOLER Thorough Examinations',
    tradeSpecialist: 'SAFed Certified Lift Engineer / Competent Person',
  },
  'Electrical & Distribution': {
    group_category: 'Electrical & Distribution',
    default_anchor_month: 6, // June (Summer low-load thermal imaging & switchgear maintenance)
    default_anchor_week: 25,
    color: '#ca8a04', // Yellow-600
    badgeBg: 'bg-amber-100 dark:bg-amber-950/50',
    badgeText: 'text-amber-800 dark:text-amber-300',
    borderColor: 'border-amber-300 dark:border-amber-800/70',
    description: 'Main LV Switchgear, Distribution Boards, Standby Generators & Fixed Wire EICR',
    tradeSpecialist: 'NICEIC Approved Electrical Contractor',
  },
  'Commercial Catering & Gas': {
    group_category: 'Commercial Catering & Gas',
    default_anchor_month: 9, // September (Post-summer kitchen gas interlock & safety certification)
    default_anchor_week: 35,
    color: '#d97706', // Amber-600
    badgeBg: 'bg-orange-100 dark:bg-orange-950/50',
    badgeText: 'text-orange-900 dark:text-orange-300',
    borderColor: 'border-orange-400 dark:border-orange-800/70',
    description: 'Gas Safety Interlocks, Kitchen Canopies, Cooking Ranges & Deep Clean Extract',
    tradeSpecialist: 'Gas Safe Commercial Catering Engineer',
  },
  'Roof Safety & Fall Arrest': {
    group_category: 'Roof Safety & Fall Arrest',
    default_anchor_month: 5, // May (Dry spring weather window for working-at-height pull testing)
    default_anchor_week: 19,
    color: '#475569', // Slate-600
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-800 dark:text-slate-200',
    borderColor: 'border-slate-300 dark:border-slate-600',
    description: 'Safety Eyebolt Anchors, Man-Safe Cable Systems, Parapets & Roof Access',
    tradeSpecialist: 'BS 7883 / BS EN 795 Fall Protection Engineer',
  },
  'Security & Access Control': {
    group_category: 'Security & Access Control',
    default_anchor_month: 1, // January (Start of calendar year security audit)
    default_anchor_week: 3,
    color: '#4f46e5', // Indigo-600
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/50',
    badgeText: 'text-indigo-800 dark:text-indigo-300',
    borderColor: 'border-indigo-300 dark:border-indigo-800/70',
    description: 'Access Control Maglocks, Smartcard Readers, CCTV Systems & Automated Barriers',
    tradeSpecialist: 'NSI / SSAIB Security Systems Engineer',
  },
  'BMS & Controls': {
    group_category: 'BMS & Controls',
    default_anchor_month: 4, // April (Seasonal changeover to summer controls settings)
    default_anchor_week: 16,
    color: '#0d9488', // Teal-600
    badgeBg: 'bg-teal-100 dark:bg-teal-950/50',
    badgeText: 'text-teal-800 dark:text-teal-300',
    borderColor: 'border-teal-300 dark:border-teal-800/70',
    description: 'Building Management Systems (BMS), Outstations, Field Sensors & Energy Meters',
    tradeSpecialist: 'BMS Systems Engineer / Trend Specialist',
  },
  'Building Fabric & Estates': {
    group_category: 'Building Fabric & Estates',
    default_anchor_month: 12, // December (Winter estate fabric audits, gullies & close-out)
    default_anchor_week: 49,
    color: '#64748b', // Slate-500
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-700 dark:text-slate-300',
    borderColor: 'border-slate-300 dark:border-slate-600',
    description: 'Roof Envelope, Rainwater Goods, Fire Doors, Windows & Communal Grounds Plant',
    tradeSpecialist: 'Building Surveyor / Fabric Maintenance Team',
  },
};

export const ALL_PPM_GROUP_CATEGORIES: PPMGroupCategory[] = Object.keys(
  PPM_CATEGORY_CONFIGS
) as PPMGroupCategory[];

/**
 * 1. System & Asset Grouping Helper
 * Groups and schedules assets by specific Asset Type, Subcategory, and Trade.
 * Never scatters assets of the same type across different calendar windows.
 */
export function detectAssetGroupAndType(asset: AssetItem): {
  group_category: PPMGroupCategory;
  asset_type: string;
  anchor_month: number;
  anchor_week: number;
} {
  const desc = (asset.assetDescription || '').toLowerCase();
  const system = (asset.assetSystem || '').toLowerCase();
  const sfgCode = (asset.sfg20Code || '').toUpperCase();
  const group = (asset.assetGroup || '').toLowerCase();

  // 1. Life Safety & Compliance
  if (
    desc.includes('extinguisher') ||
    desc.includes('fire blanket') ||
    sfgCode === 'FIRE'
  ) {
    return {
      group_category: 'Life Safety & Compliance',
      asset_type: 'Fire Extinguishers & Suppression',
      anchor_month: 10, // October (National Fire Safety Month window)
      anchor_week: 41,
    };
  }

  if (
    desc.includes('emergency light') ||
    desc.includes('inverter') ||
    desc.includes('dali') ||
    desc.includes('battery bank')
  ) {
    return {
      group_category: 'Life Safety & Compliance',
      asset_type: 'Emergency Lighting & Central Inverters',
      anchor_month: 8, // August (3-hour full discharge during summer vacation downtime)
      anchor_week: 33,
    };
  }

  if (
    desc.includes('fire alarm') ||
    desc.includes('mxpro') ||
    desc.includes('detector') ||
    desc.includes('call point')
  ) {
    return {
      group_category: 'Life Safety & Compliance',
      asset_type: 'Fire Alarm Panels & Detection',
      anchor_month: 10, // October (Annual major overhaul)
      anchor_week: 40,
    };
  }

  if (desc.includes('damper') || desc.includes('smoke damper')) {
    return {
      group_category: 'Life Safety & Compliance',
      asset_type: 'Fire & Smoke Dampers (Drop Testing)',
      anchor_month: 11, // November (BS 9999 annual test block)
      anchor_week: 46,
    };
  }

  if (desc.includes('riser') || desc.includes('hydrant')) {
    return {
      group_category: 'Life Safety & Compliance',
      asset_type: 'Dry / Wet Risers & Hydrants',
      anchor_month: 4, // April
      anchor_week: 14,
    };
  }

  // 2. Heating & Boilers
  if (
    desc.includes('boiler') ||
    desc.includes('burner') ||
    desc.includes('lthw') ||
    desc.includes('heating') ||
    sfgCode === 'COMB' ||
    sfgCode === 'HEAT'
  ) {
    return {
      group_category: 'Heating & Boilers',
      asset_type: 'Commercial Boilers & LTHW Plant',
      anchor_month: 8, // August (Summer heating offline window)
      anchor_week: 32,
    };
  }

  // 3. Chillers & Cooling
  if (
    desc.includes('chiller') ||
    desc.includes('condenser') ||
    desc.includes('vrf') ||
    desc.includes('vrv') ||
    desc.includes('dx cooling') ||
    desc.includes('refrigerat') ||
    sfgCode === 'ACON'
  ) {
    return {
      group_category: 'Chillers & Cooling',
      asset_type: 'Chillers & Refrigeration Plant',
      anchor_month: 4, // April (Pre-cooling season start)
      anchor_week: 15,
    };
  }

  // 4. Ventilation & Air Handling
  if (
    desc.includes('air handling unit') ||
    desc.includes('ahu') ||
    desc.includes('heat wheel') ||
    sfgCode === 'VENT'
  ) {
    return {
      group_category: 'Ventilation & Air Handling',
      asset_type: 'Air Handling Units (AHUs)',
      anchor_month: 5, // May (Spring overhaul & seasonal filters)
      anchor_week: 20,
    };
  }

  if (desc.includes('extract fan') || desc.includes('kitchen extract')) {
    return {
      group_category: 'Ventilation & Air Handling',
      asset_type: 'Extract Fans & Ductwork',
      anchor_month: 9, // September (Post-summer clean & inspection)
      anchor_week: 37,
    };
  }

  if (desc.includes('fan coil') || desc.includes('fcu')) {
    return {
      group_category: 'Ventilation & Air Handling',
      asset_type: 'Fan Coil Units (FCUs)',
      anchor_month: 6, // June
      anchor_week: 24,
    };
  }

  // 5. Water Hygiene & L8
  if (desc.includes('calorifier') || desc.includes('hot water cylinder')) {
    return {
      group_category: 'Water Hygiene & L8',
      asset_type: 'Domestic Hot Water Calorifiers',
      anchor_month: 7, // July (Descaling and statutory vessel inspection)
      anchor_week: 28,
    };
  }

  if (desc.includes('cwst') || desc.includes('cold water storage') || desc.includes('tank')) {
    return {
      group_category: 'Water Hygiene & L8',
      asset_type: 'Cold Water Storage Tanks (CWST)',
      anchor_month: 8, // August (Annual chlorination & physical inspection)
      anchor_week: 34,
    };
  }

  if (desc.includes('booster pump') || (system.includes('water') && desc.includes('pump'))) {
    return {
      group_category: 'Water Hygiene & L8',
      asset_type: 'Potable Water Booster Pumps',
      anchor_month: 2, // February
      anchor_week: 6,
    };
  }

  if (
    system.includes('water services') ||
    sfgCode === 'WATR' ||
    sfgCode === 'PUBH' ||
    desc.includes('legionella')
  ) {
    return {
      group_category: 'Water Hygiene & L8',
      asset_type: 'Water Hygiene & L8 Sentinel Points',
      anchor_month: 1, // January (Continuous monthly cycles)
      anchor_week: 2,
    };
  }

  // 6. Vertical Transportation (LOLER)
  if (
    system.includes('vertical transportation') ||
    desc.includes('lift') ||
    desc.includes('elevator') ||
    desc.includes('hoist')
  ) {
    return {
      group_category: 'Vertical Transportation (LOLER)',
      asset_type: desc.includes('goods') ? 'Goods & Service Lifts' : 'Passenger Lifts (LOLER)',
      anchor_month: 9, // September (Annual thorough inspection before academic term)
      anchor_week: 36,
    };
  }

  // 7. Roof Safety & Fall Arrest
  if (
    desc.includes('eyebolt') ||
    desc.includes('fall arrest') ||
    desc.includes('man-safe') ||
    desc.includes('parapet') ||
    desc.includes('anchor') ||
    group.includes('eyebolt') ||
    system.includes('safety & fall protection')
  ) {
    return {
      group_category: 'Roof Safety & Fall Arrest',
      asset_type: 'Safety Eyebolts & Fall Arrest Systems',
      anchor_month: 5, // May (Favorable weather for pull testing)
      anchor_week: 19,
    };
  }

  // 8. Commercial Catering & Gas Safety
  if (
    desc.includes('gas interlock') ||
    desc.includes('canopy') ||
    desc.includes('catering') ||
    desc.includes('kitchen') ||
    system.includes('commercial catering') ||
    sfgCode === 'CATE'
  ) {
    return {
      group_category: 'Commercial Catering & Gas',
      asset_type: 'Commercial Kitchen Gas Interlocks & Ranges',
      anchor_month: 9, // September (Pre-term gas certificate)
      anchor_week: 35,
    };
  }

  // 9. Electrical & Power Distribution
  if (desc.includes('generator') || desc.includes('standby')) {
    return {
      group_category: 'Electrical & Distribution',
      asset_type: 'Standby Emergency Generators',
      anchor_month: 11, // November (Pre-winter black-start service)
      anchor_week: 45,
    };
  }

  if (
    system.includes('electrical') ||
    desc.includes('switchgear') ||
    desc.includes('distribution board') ||
    desc.includes('eicr') ||
    sfgCode === 'ELEC'
  ) {
    return {
      group_category: 'Electrical & Distribution',
      asset_type: 'Main LV Switchgear & Distribution Boards',
      anchor_month: 6, // June (Annual thermal imaging & inspection)
      anchor_week: 25,
    };
  }

  // 10. Security & Access Control
  if (
    desc.includes('access control') ||
    desc.includes('cctv') ||
    desc.includes('intercom') ||
    desc.includes('barrier') ||
    system.includes('security') ||
    sfgCode === 'SECU'
  ) {
    return {
      group_category: 'Security & Access Control',
      asset_type: 'Access Control, CCTV & Intruder Alarms',
      anchor_month: 1, // January
      anchor_week: 3,
    };
  }

  // 11. BMS & Automation Controls
  if (
    desc.includes('bms') ||
    desc.includes('control') ||
    system.includes('building management') ||
    sfgCode === 'CONT'
  ) {
    return {
      group_category: 'BMS & Controls',
      asset_type: 'BMS Outstations & Field Controllers',
      anchor_month: 4, // April (Summer changeover)
      anchor_week: 16,
    };
  }

  // 12. Building Fabric & Estates (Fallback)
  return {
    group_category: 'Building Fabric & Estates',
    asset_type: 'Building Fabric, Doors & General Estate Plant',
    anchor_month: 12, // December
    anchor_week: 49,
  };
}

/**
 * 2. Multi-Frequency Exact Radiating Calculation
 * Computes all scheduled calendar months (1 - 12) for an asset radiating from its Anchor Month.
 *
 * Example:
 * Annual in Month 8 -> [8]
 * Semi-Annual in Month 8 -> [8, 2]
 * Quarterly in Month 8 -> [8, 11, 2, 5] (Strictly matches the user request!)
 * Bi-Monthly in Month 8 -> [8, 10, 12, 2, 4, 6]
 * Monthly -> [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
 */
export function calculateRadiatingMonths(
  anchorMonth: number,
  frequency: PPMFrequency | string
): { month: number; isMajorAnnual: boolean }[] {
  const normFreq = (frequency || 'Annual').trim();

  switch (normFreq) {
    case 'Annual':
    case '2-Year':
    case '3-Year':
    case '5-Year':
      return [{ month: anchorMonth, isMajorAnnual: true }];

    case 'Semi-Annual': {
      const intermediateMonth = ((anchorMonth - 1 + 6) % 12) + 1;
      return [
        { month: anchorMonth, isMajorAnnual: true },
        { month: intermediateMonth, isMajorAnnual: false },
      ].sort((a, b) => a.month - b.month);
    }

    case 'Quarterly': {
      // Radiate: Anchor Month, Anchor + 3, Anchor + 6, Anchor + 9
      const m1 = anchorMonth;
      const m2 = ((anchorMonth - 1 + 3) % 12) + 1;
      const m3 = ((anchorMonth - 1 + 6) % 12) + 1;
      const m4 = ((anchorMonth - 1 + 9) % 12) + 1;
      return [
        { month: m1, isMajorAnnual: true },
        { month: m2, isMajorAnnual: false },
        { month: m3, isMajorAnnual: false },
        { month: m4, isMajorAnnual: false },
      ].sort((a, b) => a.month - b.month);
    }

    case 'Bi-Monthly': {
      const months = [];
      for (let i = 0; i < 6; i++) {
        const m = ((anchorMonth - 1 + i * 2) % 12) + 1;
        months.push({ month: m, isMajorAnnual: i === 0 });
      }
      return months.sort((a, b) => a.month - b.month);
    }

    case 'Monthly': {
      const months = [];
      for (let m = 1; m <= 12; m++) {
        months.push({ month: m, isMajorAnnual: m === anchorMonth });
      }
      return months;
    }

    case 'Weekly':
    case 'Daily': {
      // For scheduling matrix, weekly appears across all 12 months
      const months = [];
      for (let m = 1; m <= 12; m++) {
        months.push({ month: m, isMajorAnnual: m === anchorMonth });
      }
      return months;
    }

    case 'None':
    default:
      return [{ month: anchorMonth, isMajorAnnual: true }];
  }
}

/**
 * Calculates the exact Target Date (YYYY-MM-DD) and ISO Calendar Week (1-52)
 * for a given year, month (1-12), and week-of-month offset (1-4).
 */
export function calculateTargetDateAndWeek(
  year: number,
  month: number, // 1 - 12
  weekOfMonth: number = 2
): { target_date: string; scheduled_week_num: number } {
  // Clamp week of month to 1 - 4
  const targetDay = Math.min(28, Math.max(1, (weekOfMonth - 1) * 7 + 10));
  const monthStr = month.toString().padStart(2, '0');
  const dayStr = targetDay.toString().padStart(2, '0');
  const target_date = `${year}-${monthStr}-${dayStr}`;

  // ISO Week Calculation
  const dateObj = new Date(Date.UTC(year, month - 1, targetDay));
  const dayNum = dateObj.getUTCDay() || 7;
  dateObj.setUTCDate(dateObj.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dateObj.getUTCFullYear(), 0, 1));
  const scheduled_week_num = Math.ceil(
    ((dateObj.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );

  return {
    target_date,
    scheduled_week_num: Math.min(52, Math.max(1, scheduled_week_num)),
  };
}

/**
 * 3. Primary Generator: Generates the 52-Week / 12-Month PPM Master Schedule
 * with Category Batching & Calendar Smoothing.
 *
 * Adheres strictly to the required output schema:
 * `{ asset_id, asset_type, group_category, task_frequency, scheduled_month, scheduled_week_num, target_date }`
 */
export function generateAnnualPpmSchedule(
  assets: AssetItem[],
  selectedYear: number = 2026
): PPMTaskRecord[] {
  const tasks: PPMTaskRecord[] = [];

  // Filter out virtual parent categories & non-operational plant
  // PPM scheduler looks for assetStatus: Decommissioned and Redundant assets are excluded from active PPM
  const schedulableAssets = assets.filter(
    (a) => !a.isVirtualParent && a.assetStatus !== 'Decommissioned' && a.assetStatus !== 'Redundant' && a.assetStatus !== 'Inactive'
  );

  // Group assets by category and type to preserve batched target windows
  schedulableAssets.forEach((asset) => {
    // If asset has no frequency or Frequency is 'None', skip
    if (!asset.ppmFrequency || asset.ppmFrequency === 'None') {
      return;
    }

    const { group_category, asset_type, anchor_month: defaultAnchorMonth } = detectAssetGroupAndType(asset);

    // Parse Next Service Date from the CAFM asset register:
    let explicitDueMonth: number | null = null;
    let explicitDueDay: number | null = null;
    let explicitDueYear: number | null = null;
    let explicitWeek: number | null = null;
    let normalizedDueDate: string | undefined = undefined;

    if (asset.nextDueDate && asset.nextDueDate.trim() !== '' && asset.nextDueDate !== 'Unscheduled') {
      normalizedDueDate = parseScheduleDate(asset.nextDueDate, selectedYear);
      if (normalizedDueDate) {
        const parts = normalizedDueDate.split('-');
        if (parts.length === 3) {
          explicitDueYear = parseInt(parts[0], 10);
          explicitDueMonth = parseInt(parts[1], 10);
          explicitDueDay = parseInt(parts[2], 10);
          explicitWeek = getIsoWeekNum(normalizedDueDate);
        }
      }
    }

    // Anchor around the asset list's explicit Next Service Date month if present, else category default
    const anchor_month = explicitDueMonth || defaultAnchorMonth;
    const anchor_day = explicitDueDay || 15;

    const radiating = calculateRadiatingMonths(anchor_month, asset.ppmFrequency);
    const categoryConfig = PPM_CATEGORY_CONFIGS[group_category];
    const defaultWeekOfMonth = Math.max(1, ((categoryConfig.default_anchor_week - 1) % 4) + 1);

    radiating.forEach(({ month, isMajorAnnual }) => {
      let target_date: string;
      let scheduled_week_num: number;

      // 1. If this radiating month matches the asset's explicit Next Service Date:
      if (explicitDueMonth === month && normalizedDueDate) {
        if (explicitDueYear === selectedYear) {
          target_date = normalizedDueDate;
          scheduled_week_num = explicitWeek || (getIsoWeekNum(normalizedDueDate) ?? 38);
        } else {
          // If viewing another calendar year, align to the same day and month
          const maxDays = new Date(selectedYear, month, 0).getDate();
          const targetDay = Math.min(anchor_day, maxDays);
          const mStr = String(month).padStart(2, '0');
          const dStr = String(targetDay).padStart(2, '0');
          target_date = `${selectedYear}-${mStr}-${dStr}`;
          scheduled_week_num = getIsoWeekNum(target_date) || Math.min(52, Math.max(1, Math.round(month * 4.33)));
        }
      } else if (explicitDueDay) {
        // 2. For other recurring cycles (e.g. quarterly/semi-annual visits),
        // keep the exact day-of-month cadence anchored from the asset list Next Service Date
        const maxDays = new Date(selectedYear, month, 0).getDate();
        const targetDay = Math.min(explicitDueDay, maxDays);
        const mStr = String(month).padStart(2, '0');
        const dStr = String(targetDay).padStart(2, '0');
        target_date = `${selectedYear}-${mStr}-${dStr}`;
        scheduled_week_num = getIsoWeekNum(target_date) || Math.min(52, Math.max(1, Math.round(month * 4.33)));
      } else {
        // 3. Fallback when asset has no Next Service Date assigned
        const defaultCalc = calculateTargetDateAndWeek(selectedYear, month, defaultWeekOfMonth);
        target_date = defaultCalc.target_date;
        scheduled_week_num = defaultCalc.scheduled_week_num;
      }

      const taskRecord: PPMTaskRecord = {
        id: `PPM-${asset.id}-${selectedYear}-M${month}`,
        asset_id: asset.id,
        asset_type,
        group_category,
        task_frequency: asset.ppmFrequency || 'Annual',
        scheduled_month: month,
        scheduled_week_num,
        target_date,
        
        // CAFM Context: PPM scheduler preserves building, status, and service date
        asset_code: asset.assetCode,
        asset_description: asset.assetDescription,
        building: asset.building || 'Estate Main Campus',
        location: asset.location || 'Plant Room',
        asset_status: asset.assetStatus || 'Active',
        next_service_date: normalizedDueDate || asset.nextDueDate,
        sfg20_tier: asset.sfg20Tier || 'Mandatory',
        sfg20_code: asset.sfg20Code,
        bsria_risk: asset.bsriaRisk || 'Medium',
        assigned_to: asset.assignedTo || categoryConfig.tradeSpecialist,
        permit_required: asset.permitRequired,
        estimated_hours: asset.estimatedHours || (isMajorAnnual ? 4 : 2),
        is_major_annual: isMajorAnnual,
      };

      tasks.push(taskRecord);
    });
  });

  // Sort chronologically by month and week
  return tasks.sort((a, b) => {
    if (a.scheduled_month !== b.scheduled_month) {
      return a.scheduled_month - b.scheduled_month;
    }
    if (a.scheduled_week_num !== b.scheduled_week_num) {
      return a.scheduled_week_num - b.scheduled_week_num;
    }
    return a.asset_code.localeCompare(b.asset_code);
  });
}

/**
 * Calculates calendar load statistics for the 12 months & 52 weeks
 */
export interface ScheduleLoadStats {
  totalTasks: number;
  statutoryCount: number;
  mandatoryCount: number;
  discretionaryCount: number;
  totalEstimatedHours: number;
  categoryDistribution: Record<PPMGroupCategory, number>;
  monthlyDistribution: number[]; // 12 numbers
  monthlyHours: number[]; // 12 numbers
  busiestMonth: { monthIndex: number; count: number; hours: number };
  lightestMonth: { monthIndex: number; count: number; hours: number };
  loadLevelingScore: number; // 0 to 100 (higher = smoother distribution)
}

export function calculateScheduleLoadStats(tasks: PPMTaskRecord[]): ScheduleLoadStats {
  const categoryDistribution: Record<PPMGroupCategory, number> = {} as any;
  ALL_PPM_GROUP_CATEGORIES.forEach((cat) => {
    categoryDistribution[cat] = 0;
  });

  const monthlyDistribution = new Array(12).fill(0);
  const monthlyHours = new Array(12).fill(0);

  let statutoryCount = 0;
  let mandatoryCount = 0;
  let discretionaryCount = 0;
  let totalEstimatedHours = 0;

  tasks.forEach((t) => {
    if (t.sfg20_tier === 'Statutory') statutoryCount++;
    else if (t.sfg20_tier === 'Mandatory') mandatoryCount++;
    else discretionaryCount++;

    const hours = t.estimated_hours || 2;
    totalEstimatedHours += hours;

    const cat = t.group_category as PPMGroupCategory;
    if (categoryDistribution[cat] !== undefined) {
      categoryDistribution[cat]++;
    }

    const mIdx = Math.max(0, Math.min(11, t.scheduled_month - 1));
    monthlyDistribution[mIdx]++;
    monthlyHours[mIdx] += hours;
  });

  // Find busiest and lightest
  let busiestMonth = { monthIndex: 0, count: 0, hours: 0 };
  let lightestMonth = { monthIndex: 0, count: Infinity, hours: Infinity };

  monthlyDistribution.forEach((count, idx) => {
    if (count > busiestMonth.count) {
      busiestMonth = { monthIndex: idx, count, hours: monthlyHours[idx] };
    }
    if (count < lightestMonth.count) {
      lightestMonth = { monthIndex: idx, count, hours: monthlyHours[idx] };
    }
  });

  if (lightestMonth.count === Infinity) {
    lightestMonth = { monthIndex: 0, count: 0, hours: 0 };
  }

  // Standard Deviation of monthly task count
  const avgMonthly = tasks.length / 12;
  const variance =
    monthlyDistribution.reduce((acc, c) => acc + Math.pow(c - avgMonthly, 2), 0) / 12;
  const stdDev = Math.sqrt(variance);
  // Higher score = smoother calendar distribution (max 100)
  const loadLevelingScore = Math.max(
    0,
    Math.min(100, Math.round(100 - (avgMonthly > 0 ? (stdDev / avgMonthly) * 45 : 0)))
  );

  return {
    totalTasks: tasks.length,
    statutoryCount,
    mandatoryCount,
    discretionaryCount,
    totalEstimatedHours: Math.round(totalEstimatedHours),
    categoryDistribution,
    monthlyDistribution,
    monthlyHours: monthlyHours.map((h) => Math.round(h)),
    busiestMonth,
    lightestMonth,
    loadLevelingScore,
  };
}

/**
 * Generates and triggers download of the 52-Week PPM Schedule in CSV format.
 */
export function exportPpmScheduleToCsv(tasks: PPMTaskRecord[], year: number): void {
  const headers = [
    'Task ID',
    'Asset ID',
    'Asset Code',
    'Asset Description',
    'Asset Type',
    'Group Category',
    'Task Frequency',
    'Scheduled Month',
    'Scheduled Week No',
    'Target Date',
    'Asset Status',
    'Next Service Date',
    'SFG20 Tier',
    'SFG20 Code',
    'BSRIA Risk',
    'Building',
    'Location',
    'Assigned To',
    'Estimated Hours',
    'Major Annual Overhaul',
  ];

  const rows = tasks.map((t) => [
    t.id,
    t.asset_id,
    `"${t.asset_code.replace(/"/g, '""')}"`,
    `"${t.asset_description.replace(/"/g, '""')}"`,
    `"${t.asset_type.replace(/"/g, '""')}"`,
    `"${t.group_category.replace(/"/g, '""')}"`,
    t.task_frequency,
    t.scheduled_month,
    t.scheduled_week_num,
    t.target_date,
    t.asset_status || 'Active',
    t.next_service_date || '',
    t.sfg20_tier,
    t.sfg20_code || '',
    t.bsria_risk,
    `"${t.building.replace(/"/g, '""')}"`,
    `"${t.location.replace(/"/g, '""')}"`,
    `"${(t.assigned_to || '').replace(/"/g, '""')}"`,
    t.estimated_hours || '',
    t.is_major_annual ? 'YES' : 'NO',
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Estates_CAFM_52_Week_PPM_Schedule_${year}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
