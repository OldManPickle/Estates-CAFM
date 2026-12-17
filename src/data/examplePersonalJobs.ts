import {
  AssetItem,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
} from '../types';
import { sanitizeDocId } from '../utils/storage';
import { getMonthWindowContext, normalizePersonalJobsList } from '../utils/jobCompletionRules';

interface ExamplePersonalJobTemplate {
  title: string;
  stage: PersonalJobStage;
  priority: PersonalJobPriority;
  dueOffsetDays?: number;
  completedOffsetDays?: number;
  building: string;
  notes: string;
  assetKeywords?: string[];
}

const EXAMPLE_JOB_TEMPLATES: ExamplePersonalJobTemplate[] = [
  // AWARE
  {
    title: 'Check boiler pressure gauge & expansion vessel log',
    stage: 'aware',
    priority: 'High',
    dueOffsetDays: 2,
    building: 'London House',
    notes: 'Verify static system pressure sits within 1.8–2.2 bar before next morning heating boost and note any bleed valve weeping.',
    assetKeywords: ['boil', 'boiler'],
  },
  {
    title: 'Review quarterly Legionella L8 sentinel temperature sheets',
    stage: 'aware',
    priority: 'Medium',
    dueOffsetDays: 5,
    building: 'All Buildings',
    notes: 'Cross-check hot outlets above 50°C and cold outlets below 20°C across all residential and communal wings.',
  },
  {
    title: 'Inspect roof parapet eyebolt access signage ahead of visit',
    stage: 'aware',
    priority: 'Low',
    dueOffsetDays: 9,
    building: 'JAM College House',
    notes: 'Confirm roof hatch padlock, WAH permit folder, and anchor tag visibility before fall-protection contractor attends.',
    assetKeywords: ['eye', 'eyebolt'],
  },
  {
    title: 'Confirm kitchen gas interlock reset operation with catering team',
    stage: 'aware',
    priority: 'Urgent',
    dueOffsetDays: 1,
    building: 'London House',
    notes: 'Duty chef flagged occasional delay on extract fan proving LED; observe start-up sequence prior to lunch service.',
    assetKeywords: ['kit-gas', 'interlock', 'kitchen'],
  },
  {
    title: 'Walk corridor emergency lighting key switches before monthly test',
    stage: 'aware',
    priority: 'Medium',
    dueOffsetDays: 4,
    building: 'All Buildings',
    notes: 'Note any missing fish-key labels or dim bulkhead exit signs so replacement LEDs can be ordered in one batch.',
  },

  // STARTED
  {
    title: 'Gather quotes for AHU supply fan belts & panel filters',
    stage: 'started',
    priority: 'High',
    dueOffsetDays: 3,
    building: 'London House',
    notes: 'Requested like-for-like F7 bag filter and V-belt pricing from two approved HVAC suppliers; awaiting lead times.',
    assetKeywords: ['ahu', 'air handling'],
  },
  {
    title: 'Coordinate LOLER examination access window for Passenger Lift 01',
    stage: 'started',
    priority: 'Urgent',
    dueOffsetDays: 1,
    building: 'JAM College House',
    notes: 'Spoken with Reception to schedule 2-hour off-peak shutdown; need to post resident notices on all landings.',
    assetKeywords: ['wgh-lift', 'passenger lift', 'lift'],
  },
  {
    title: 'Audit BMS night-setback schedules across residential wings',
    stage: 'started',
    priority: 'Medium',
    dueOffsetDays: 6,
    building: 'All Buildings',
    notes: 'Exported current time-clock overrides; comparing weekend setback hours against occupancy calendar to trim gas usage.',
  },
  {
    title: 'Check oil storage tank bund level & remote telemetry gauge',
    stage: 'started',
    priority: 'Medium',
    dueOffsetDays: 7,
    building: 'The Burn',
    notes: 'Initial reading shows 42% remaining; confirm next bulk kerosene delivery threshold and bund rainwater drain check.',
    assetKeywords: ['burn-oil', 'oil fired'],
  },
  {
    title: 'Verify motorised fire damper access hatches in Floor 1 riser',
    stage: 'started',
    priority: 'High',
    dueOffsetDays: 4,
    building: 'London House',
    notes: 'Checking ceiling hatch clearance and isolating switches ahead of annual drop-test inspection.',
    assetKeywords: ['fdamp', 'fire & smoke damper', 'damper'],
  },

  // ONGOING
  {
    title: 'Awaiting VSD pressure transducer for cold water booster set',
    stage: 'ongoing',
    priority: 'Urgent',
    dueOffsetDays: 0,
    building: 'JAM College House',
    notes: 'Duty pump running normally on backup sensor; specialist confirmed replacement Grundfos transducer dispatched for fitting.',
    assetKeywords: ['pump-cw', 'booster pump', 'pump'],
  },
  {
    title: 'Chase fire alarm loop fault clearance certificate from contractor',
    stage: 'ongoing',
    priority: 'High',
    dueOffsetDays: 2,
    building: 'London House',
    notes: 'Engineer cleared intermittent Loop 2 isolator fault on site; waiting on signed BS 5839 worksheet for compliance binder.',
    assetKeywords: ['fa-panel', 'fire alarm'],
  },
  {
    title: 'Monitor DHW calorifier return temperature after valve balancing',
    stage: 'ongoing',
    priority: 'High',
    dueOffsetDays: 3,
    building: 'JAM College House',
    notes: 'Secondary circulation holding steady at 56°C so far; taking two more morning readings before closing watch item.',
    assetKeywords: ['cal-01', 'calorifier'],
  },
  {
    title: 'Compile estate-wide pre-summer chiller & condenser checklist',
    stage: 'ongoing',
    priority: 'Low',
    dueOffsetDays: 10,
    building: 'All Buildings',
    notes: 'Coil cleaning, glycol concentration sample, and F-Gas leak log review lined up across all cooling plant.',
    assetKeywords: ['chill', 'chiller'],
  },
  {
    title: 'Track glazing contractor quote for mezzanine latch & seal repair',
    stage: 'ongoing',
    priority: 'Medium',
    dueOffsetDays: 5,
    building: 'London House',
    notes: 'Site measurements completed on Tuesday; waiting on written quote and heritage ironmongery match confirmation.',
  },

  // COMPLETED
  {
    title: 'Verified emergency lighting inverter battery float voltages',
    stage: 'completed',
    priority: 'High',
    dueOffsetDays: -3,
    completedOffsetDays: -3,
    building: 'JAM College House',
    notes: 'All battery strings within specification at 27.2V DC with zero charger fault alarms logged.',
    assetKeywords: ['eml', 'emergency lighting'],
  },
  {
    title: 'Signed off Great Hall goods lift pit cleaning & safety check',
    stage: 'completed',
    priority: 'Medium',
    dueOffsetDays: -5,
    completedOffsetDays: -5,
    building: 'London House',
    notes: 'Pit cleared of debris, lighting verified, and door interlock contacts tested satisfactorily.',
    assetKeywords: ['lift-02', 'goods/service lift', 'stannah'],
  },
  {
    title: 'Updated plant room key register & contractor RAMS folder',
    stage: 'completed',
    priority: 'Low',
    dueOffsetDays: -2,
    completedOffsetDays: -2,
    building: 'All Buildings',
    notes: 'Reconciled all master plant room keys with Porters Lodge and archived superseded contractor RAMS.',
  },
  {
    title: 'Confirmed reserve dehumidifier PAT test & filter clean',
    stage: 'completed',
    priority: 'Low',
    dueOffsetDays: -6,
    completedOffsetDays: -6,
    building: 'The Georgian House',
    notes: 'Unit passed electrical safety test, drain hose flushed, and returned to dry reserve store.',
    assetKeywords: ['geo-gen', 'dehumidifier'],
  },
  {
    title: 'Reviewed CCTV NVR RAID disk health & 30-day retention check',
    stage: 'completed',
    priority: 'Medium',
    dueOffsetDays: -4,
    completedOffsetDays: -4,
    building: 'London House',
    notes: 'All storage drives healthy, NTP time sync verified, and 31 days of rolling footage confirmed.',
    assetKeywords: ['cctv', 'nvr'],
  },
];

function formatDateOffset(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isoOffsetDays(offsetDays: number, extraHoursOffset: number = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(d.getHours() + extraHoursOffset);
  return d.toISOString();
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function findMatchingAsset(
  template: ExamplePersonalJobTemplate,
  physicalAssets: AssetItem[]
): AssetItem | undefined {
  if (!template.assetKeywords || template.assetKeywords.length === 0 || physicalAssets.length === 0) {
    return undefined;
  }

  const lowerKeywords = template.assetKeywords.map((k) => k.toLowerCase());

  const matchesKeyword = (asset: AssetItem) => {
    const hay = `${asset.assetCode} ${asset.assetDescription} ${asset.assetSystem}`.toLowerCase();
    return lowerKeywords.some((kw) => hay.includes(kw));
  };

  if (template.building && template.building !== 'All Buildings') {
    const buildingMatch = physicalAssets.find(
      (a) => a.building === template.building && matchesKeyword(a)
    );
    if (buildingMatch) return buildingMatch;
  }

  return physicalAssets.find(matchesKeyword);
}

export function generateRandomExamplePersonalJobs(options: {
  ownerUid: string;
  ownerName: string;
  assets: AssetItem[];
  perStageCount?: number;
  excludeTitles?: string[];
}): PersonalJob[] {
  const {
    ownerUid,
    ownerName,
    assets,
    perStageCount = 2,
    excludeTitles = [],
  } = options;

  const excludedSet = new Set(excludeTitles.map((t) => t.trim().toLowerCase()));
  const physicalAssets = assets.filter((a) => !a.isVirtualParent);
  const companyBuildings = Array.from(
    new Set(
      physicalAssets
        .map((a) => (a.building || '').trim())
        .filter((b) => {
          const lower = b.toLowerCase();
          return b.length > 0 && lower !== 'unassigned' && lower !== 'unassigned assets' && lower !== 'none' && lower !== 'n/a';
        })
    )
  ).sort((a, b) => a.localeCompare(b));
  const companyBuildingSet = new Set(companyBuildings);
  const stages: PersonalJobStage[] = ['aware', 'started', 'ongoing', 'completed'];
  const nowBase = Date.now();
  const results: PersonalJob[] = [];

  for (const stage of stages) {
    const stagePool = EXAMPLE_JOB_TEMPLATES.filter((t) => t.stage === stage);
    const unused = shuffleArray(
      stagePool.filter((t) => !excludedSet.has(t.title.trim().toLowerCase()))
    );
    const fallback = shuffleArray(
      stagePool.filter((t) => excludedSet.has(t.title.trim().toLowerCase()))
    );
    const picked = [...unused, ...fallback].slice(0, perStageCount);

    picked.forEach((tpl, idx) => {
      const rand = Math.random().toString(36).slice(2, 6);
      const id = sanitizeDocId(
        `JOB-EX-${stage.slice(0, 2).toUpperCase()}-${(nowBase + results.length).toString(36)}-${rand}`
      );
      const matchedAsset = findMatchingAsset(tpl, physicalAssets);
      const createdAt = isoOffsetDays(-(idx + 2), -(idx * 2));
      const updatedAt =
        stage === 'completed'
          ? isoOffsetDays(tpl.completedOffsetDays ?? -2, -idx)
          : isoOffsetDays(-idx, -1);

      // Strictly scope linkedBuilding to the active company's own buildings (never leak another company's building)
      let resolvedBuilding = 'All Buildings';
      if (tpl.building !== 'All Buildings') {
        if (matchedAsset?.building && companyBuildingSet.has(matchedAsset.building.trim())) {
          resolvedBuilding = matchedAsset.building.trim();
        } else if (companyBuildingSet.has(tpl.building)) {
          resolvedBuilding = tpl.building;
        } else if (companyBuildings.length > 0) {
          resolvedBuilding = companyBuildings[results.length % companyBuildings.length];
        }
      }

      const monthCtx = getMonthWindowContext();
      const isCompletedTemplate = stage === 'completed';
      const resolvedDueDate = isCompletedTemplate
        ? monthCtx.prevMonthEndIso
        : typeof tpl.dueOffsetDays === 'number'
          ? formatDateOffset(tpl.dueOffsetDays)
          : undefined;
      const resolvedCompletedAt = isCompletedTemplate
        ? `${monthCtx.prevMonthEndIso}T16:00:00.000Z`
        : undefined;

      const job: PersonalJob = {
        id,
        ownerUid,
        ownerName: ownerName || 'Estates Staff',
        title: tpl.title,
        stage: tpl.stage,
        priority: tpl.priority,
        dueDate: resolvedDueDate,
        notes: tpl.notes,
        linkedBuilding: resolvedBuilding,
        linkedAssetId: matchedAsset?.id,
        linkedAssetCode: matchedAsset?.assetCode,
        createdAt: isCompletedTemplate ? `${monthCtx.prevMonthEndIso}T09:00:00.000Z` : createdAt,
        updatedAt: resolvedCompletedAt || updatedAt,
        completedAt: resolvedCompletedAt,
      };

      results.push(job);
    });
  }

  return normalizePersonalJobsList(results).jobs;
}
