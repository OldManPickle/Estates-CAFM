import {
  AssetItem,
  CalloutRecord,
  CompanyRecord,
  ContractorSupplier,
  PersonalJob,
} from '../types';
import { INITIAL_GOODENOUGH_ASSETS } from './initialAssets';
import { INITIAL_GOODENOUGH_CONTRACTORS } from './initialContractors';
import { INITIAL_GOODENOUGH_CALLOUTS } from './defaultCallouts';
import { migrateCalloutDatesAwayFromNovDec } from '../utils/calloutStorage';
import { sortPersonalJobs } from '../utils/personalJobsStorage';

export const DEMO_USER_ID = 'demo-visitor-goodenough';
export const DEMO_USER_DISPLAY_NAME = 'Estates Director (Preview)';

export const DEMO_COMPANY_RECORD: CompanyRecord = {
  id: 'demo-goodenough-college',
  name: 'Goodenough College',
  code: 'DEMO-GC',
  status: 'active',
  createdAt: '2025-01-01T09:00:00.000Z',
  updatedAt: '2026-01-15T09:00:00.000Z',
  createdBy: 'Estates CAFM Live Showcase',
};

export interface DemoTourStep {
  id: string;
  stepNumber: string;
  title: string;
  targetView: 'table' | 'risk-intelligence' | 'contractors' | 'callouts' | 'my-jobs';
  viewLabel: string;
  goal: string;
  mechanism: string;
  outcome: string;
  tryActionLabel?: string;
  tryActionId?: 'open-sample-passport' | 'open-emergency-directory' | 'open-sample-callout' | 'download-sample-pdf';
}

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  {
    id: 'register',
    stepNumber: '01',
    title: 'Central Asset Register & QR Passports',
    targetView: 'table',
    viewLabel: 'Asset Register',
    goal: 'Locate any building plant item and verify its statutory maintenance history in seconds.',
    mechanism: 'Filter London House and William Goodenough House assets by SFG20 tier, BSRIA risk, or system, then open mobile-ready QR Asset Passports.',
    outcome: 'Eliminates spreadsheet silos and gives engineers instant plant-room visibility.',
    tryActionLabel: 'Inspect Sample Asset Passport',
    tryActionId: 'open-sample-passport',
  },
  {
    id: 'compliance',
    stepNumber: '02',
    title: 'Compliance & BSRIA Risk Intelligence',
    targetView: 'risk-intelligence',
    viewLabel: 'Compliance & Risk',
    goal: 'Spot statutory exposure before inspections or insurance audits arrive.',
    mechanism: 'Interactive SFG20 compliance KPIs, BSRIA risk heatmap cells, and a 52-week PPM planner drill directly back into filtered asset rows.',
    outcome: 'Gives leadership board-ready compliance oversight across every building.',
  },
  {
    id: 'contractors',
    stepNumber: '03',
    title: 'Approved Contractors & 24/7 Emergency Dispatch',
    targetView: 'contractors',
    viewLabel: 'Contractors',
    goal: 'Verify specialist SLAs, insurance expiries, and out-of-hours contacts without digging through folders.',
    mechanism: 'Each contractor passport links directly to the Goodenough College plant assets they maintain alongside a one-click Emergency Directory.',
    outcome: 'Cuts emergency escalation time and prevents lapsed-insurance compliance gaps.',
    tryActionLabel: 'Open 24/7 Emergency Directory',
    tryActionId: 'open-emergency-directory',
  },
  {
    id: 'callouts',
    stepNumber: '04',
    title: 'Reactive Callouts & Ongoing Defect Log',
    targetView: 'callouts',
    viewLabel: 'Callouts',
    goal: 'Track live breakdowns, parts on order, and temporary mitigations until sign-off.',
    mechanism: 'Log and monitor Emergency, Urgent, and Routine callouts tied directly to physical assets and assigned specialist contractors.',
    outcome: 'Prevents unresolved defects from slipping between shift handovers.',
    tryActionLabel: 'Inspect Active Callout Ticket',
    tryActionId: 'open-sample-callout',
  },
  {
    id: 'jobs-exports',
    stepNumber: '05',
    title: 'Engineer Job Board & Instant Audit Reports',
    targetView: 'my-jobs',
    viewLabel: 'My Jobs',
    goal: 'Keep daily estate tasks organized and export clean audit evidence on demand.',
    mechanism: 'Track personal operational tasks across Aware, Started, Ongoing, and Completed stages—and download live PDF or Excel compliance packs anytime.',
    outcome: 'Turns daily estates work into effortless audit-ready documentation.',
    tryActionLabel: 'Download Sample PDF Audit Report',
    tryActionId: 'download-sample-pdf',
  },
];

export interface GoodenoughDemoBundle {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  personalJobs: PersonalJob[];
}

function formatOffsetDate(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().split('T')[0];
}

function buildCuratedGoodenoughDemoJobs(assets: AssetItem[]): PersonalJob[] {
  const findAsset = (codeFragment: string): AssetItem | undefined =>
    assets.find(
      (a) =>
        !a.isVirtualParent &&
        (a.assetCode.toLowerCase().includes(codeFragment.toLowerCase()) ||
          a.assetDescription.toLowerCase().includes(codeFragment.toLowerCase()))
    );

  const boilerAsset = findAsset('boil');
  const liftAsset = findAsset('lift');
  const eyeboltAsset = findAsset('eye');
  const fireAsset = findAsset('fire') || findAsset('alarm');
  const waterAsset = findAsset('calorifier') || findAsset('water') || findAsset('cws');

  const nowIso = new Date().toISOString();

  const rawJobs: PersonalJob[] = [
    {
      id: 'demo-job-1',
      ownerUid: DEMO_USER_ID,
      ownerName: DEMO_USER_DISPLAY_NAME,
      title: 'Confirm Hamworthy boiler flue sensor delivery & fitment window',
      stage: 'ongoing',
      priority: 'Urgent',
      dueDate: formatOffsetDate(1),
      linkedBuilding: boilerAsset?.building || 'London House',
      linkedAssetId: boilerAsset?.id,
      linkedAssetCode: boilerAsset?.assetCode,
      notes: 'Coordinate basement plant room isolation with Apex HVAC engineer once OEM thermistor probe arrives before morning heating boost.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'demo-job-2',
      ownerUid: DEMO_USER_ID,
      ownerName: DEMO_USER_DISPLAY_NAME,
      title: 'Prepare LOLER roof access permits ahead of semi-annual eyebolt pull tests',
      stage: 'started',
      priority: 'High',
      dueDate: formatOffsetDate(4),
      linkedBuilding: eyeboltAsset?.building || 'William Goodenough House',
      linkedAssetId: eyeboltAsset?.id,
      linkedAssetCode: eyeboltAsset?.assetCode,
      notes: 'Verify RAMS, BS EN 795 calibration certificates, and North Quad parapet roof hatch keys for Specialist Fall Protection Ltd.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'demo-job-3',
      ownerUid: DEMO_USER_ID,
      ownerName: DEMO_USER_DISPLAY_NAME,
      title: 'Witness Otis passenger lift optical safety curtain commissioning test',
      stage: 'ongoing',
      priority: 'High',
      dueDate: formatOffsetDate(2),
      linkedBuilding: liftAsset?.building || 'London House',
      linkedAssetId: liftAsset?.id,
      linkedAssetCode: liftAsset?.assetCode,
      notes: 'Sign off 15 consecutive door-cycle obstruction checks at 2nd floor landing before removing out-of-service barriers.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'demo-job-4',
      ownerUid: DEMO_USER_ID,
      ownerName: DEMO_USER_DISPLAY_NAME,
      title: 'Audit quarterly Legionella L8 sentinel outlet temperature sheets',
      stage: 'aware',
      priority: 'Medium',
      dueDate: formatOffsetDate(6),
      linkedBuilding: waterAsset?.building || 'London House',
      linkedAssetId: waterAsset?.id,
      linkedAssetCode: waterAsset?.assetCode,
      notes: 'Cross-check hot water outlets >50°C and cold sentinels <20°C ahead of Aqua Legionella Hygiene monthly review.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'demo-job-5',
      ownerUid: DEMO_USER_ID,
      ownerName: DEMO_USER_DISPLAY_NAME,
      title: 'Walk Mecklenburgh Wing fire damper & call-point signage before audit',
      stage: 'aware',
      priority: 'Medium',
      dueDate: formatOffsetDate(8),
      linkedBuilding: fireAsset?.building || 'William Goodenough House',
      linkedAssetId: fireAsset?.id,
      linkedAssetCode: fireAsset?.assetCode,
      notes: 'Confirm zone charts and weekly bell-test logbook entries match the CAFM statutory compliance schedule.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'demo-job-6',
      ownerUid: DEMO_USER_ID,
      ownerName: DEMO_USER_DISPLAY_NAME,
      title: 'Publish Q1 Goodenough College SFG20 statutory compliance pack for Estates Committee',
      stage: 'completed',
      priority: 'High',
      dueDate: formatOffsetDate(-2),
      completedAt: nowIso,
      linkedBuilding: 'All Buildings',
      notes: 'Exported 52-week PPM matrix and PDF compliance audit report directly from Estates CAFM for governance sign-off.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return sortPersonalJobs(rawJobs);
}

export const DEMO_PREVIEW_COUNTS = {
  assets: INITIAL_GOODENOUGH_ASSETS.filter((a) => !a.isVirtualParent).length,
  contractors: INITIAL_GOODENOUGH_CONTRACTORS.length,
  callouts: INITIAL_GOODENOUGH_CALLOUTS.length,
};

export function buildGoodenoughDemoBundle(): GoodenoughDemoBundle {
  const assets: AssetItem[] = INITIAL_GOODENOUGH_ASSETS.map((asset) => ({ ...asset }));
  const contractors: ContractorSupplier[] = INITIAL_GOODENOUGH_CONTRACTORS.map((contractor) => ({
    ...contractor,
  }));
  const { migrated: callouts } = migrateCalloutDatesAwayFromNovDec(
    INITIAL_GOODENOUGH_CALLOUTS.map((callout) => ({ ...callout }))
  );
  const personalJobs = buildCuratedGoodenoughDemoJobs(assets);

  return {
    assets,
    contractors,
    callouts,
    personalJobs,
  };
}
