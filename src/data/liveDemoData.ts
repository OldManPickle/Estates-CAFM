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

export interface DemoTourHighlight {
  label: string;
  detail: string;
}

export type DemoTourTryActionId =
  | 'open-sample-passport'
  | 'export-ppm-schedule'
  | 'download-compliance-pdf'
  | 'open-emergency-directory'
  | 'open-sample-callout'
  | 'open-new-personal-job'
  | 'download-sample-pdf';

export interface DemoTourStep {
  id: string;
  stepNumber: string;
  title: string;
  targetView: 'table' | 'ppm-schedule' | 'risk-intelligence' | 'contractors' | 'callouts' | 'my-jobs';
  viewLabel: string;
  goal: string;
  highlights: DemoTourHighlight[];
  outcome: string;
  tryActionLabel?: string;
  tryActionId?: DemoTourTryActionId;
  signedInTryActionLabel?: string;
  signedInTryActionId?: DemoTourTryActionId;
}

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  {
    id: 'register',
    stepNumber: '01',
    title: 'Asset Register, QR Passports & Bulk Management',
    targetView: 'table',
    viewLabel: 'Asset Register',
    goal: 'Maintain one authoritative record of every physical plant asset across all buildings without spreadsheet drift.',
    highlights: [
      {
        label: 'Create, Edit & Clone',
        detail: 'Add new equipment with SFG20 tiers and BSRIA risk scores, clone identical units in seconds, or batch-edit multiple selected rows at once.',
      },
      {
        label: 'Multi-Facet Filtering',
        detail: 'Filter instantaneously by building, system, SFG20 discipline, risk tier, servicing contractor, or overdue status.',
      },
      {
        label: 'QR Passports & Stickers',
        detail: 'Open any asset’s full compliance passport, print plant-room QR sticker sheets, or export single-asset PDFs.',
      },
      {
        label: 'Direct PPM Sign-Off & Exports',
        detail: 'Mark individual or multi-selected PPMs done right from the table, import registers, or export filtered Excel, CSV, and PDF packs.',
      },
    ],
    outcome: 'Replaces scattered spreadsheets with instant plant-room visibility and one-click audit documentation.',
    tryActionLabel: 'Inspect Sample Asset Passport',
    tryActionId: 'open-sample-passport',
  },
  {
    id: 'ppm-schedule',
    stepNumber: '02',
    title: 'Rolling 12-Month PPM Schedule & Sign-Off',
    targetView: 'ppm-schedule',
    viewLabel: 'PPM Schedule',
    goal: 'Plan preventative maintenance month by month so every statutory inspection and contractor visit lands on time.',
    highlights: [
      {
        label: '12-Month Calendar Grouping',
        detail: 'Automatically projects upcoming services into monthly buckets grouped by Approved Contractor, In-House Estates, or Unassigned plant.',
      },
      {
        label: 'Contractor Checklists & Email Briefs',
        detail: 'Review estimated engineer hours and permits per visit, copy formatted checklists, or launch pre-filled email briefs to each supplier.',
      },
      {
        label: 'Individual, Group & Month Batch Sign-Off',
        detail: 'Mark a single asset, a contractor group, or an entire month batch done—logging date, condition, WO ref, and notes while rolling Next Due Dates forward.',
      },
      {
        label: 'Schedule Import & Workbook Export',
        detail: 'Ingest external maintenance schedules or export the full planned maintenance matrix to Excel anytime.',
      },
    ],
    outcome: 'Turns reactive chasing into predictable monthly contractor coordination with full sign-off traceability.',
    tryActionLabel: 'Download PPM Schedule (Excel)',
    tryActionId: 'export-ppm-schedule',
  },
  {
    id: 'compliance',
    stepNumber: '03',
    title: 'Compliance & BSRIA Risk Intelligence',
    targetView: 'risk-intelligence',
    viewLabel: 'Compliance & Risk',
    goal: 'Spot statutory exposure, overdue clusters, and quarterly completion trends before inspections or insurance audits arrive.',
    highlights: [
      {
        label: 'Interactive SFG20 KPIs & Breakdowns',
        detail: 'Click Statutory, Mandatory, Overdue, or Due ≤30 Days segments to drill directly into matching rows in the register.',
      },
      {
        label: 'Historical Quarterly Trend',
        detail: 'Compare current-month PPM completion rates against the previous four quarters and a rolling benchmark across All, Statutory, or Mandatory tiers.',
      },
      {
        label: 'BSRIA Risk × Building Heatmap',
        detail: 'Cross-reference Critical through Low risk counts by building and click any cell to isolate high-risk plant zones.',
      },
      {
        label: 'Proactive Overdue Alerts',
        detail: 'Automatic priority alert banners surface whenever overdue statutory or operational items require immediate action.',
      },
    ],
    outcome: 'Delivers board-ready compliance oversight and early warning across every site and risk tier.',
    tryActionLabel: 'Download Compliance PDF Report',
    tryActionId: 'download-compliance-pdf',
  },
  {
    id: 'contractors',
    stepNumber: '04',
    title: 'Contractors Directory, Asset Linking & 24/7 Dispatch',
    targetView: 'contractors',
    viewLabel: 'Contractors',
    goal: 'Manage specialist supplier profiles, compliance dates, and exact asset assignments in one live directory.',
    highlights: [
      {
        label: 'Manage Supplier Profiles',
        detail: 'Add, edit, or import approved contractors with trade categories, SFG20 disciplines, SLA levels, insurance expiry, and contract renewal dates.',
      },
      {
        label: 'Assign & View Linked Assets',
        detail: 'Assign contractors to assets via Asset Edit or Batch Edit, then open a Contractor Passport or asset count to see every plant item they service.',
      },
      {
        label: 'Contractor Bulk PPM Completion',
        detail: 'Complete due PPMs for a contractor’s entire assigned portfolio straight from their directory card or Contractor Passport.',
      },
      {
        label: '24/7 Emergency Directory',
        detail: 'Open a rapid-call out-of-hours escalation directory filtered by trade for immediate breakdown dispatch.',
      },
    ],
    outcome: 'Cuts emergency escalation time and prevents lapsed-insurance or unassigned-asset compliance gaps.',
    tryActionLabel: 'Open 24/7 Emergency Directory',
    tryActionId: 'open-emergency-directory',
  },
  {
    id: 'callouts',
    stepNumber: '05',
    title: 'Reactive Callouts Monitoring & Resolution Tracking',
    targetView: 'callouts',
    viewLabel: 'Reactive Callouts',
    goal: 'Monitor reactive faults, contractor dispatches, and ongoing defects from first report through verified sign-off.',
    highlights: [
      {
        label: 'Log Breakdowns Linked to Plant',
        detail: 'Record Emergency, Urgent, or Routine callouts tied directly to buildings, physical assets, responding contractors, and reference numbers.',
      },
      {
        label: 'Live Status Monitoring & Trends',
        detail: 'Track open vs resolved callout counts, priority exposure, and monthly breakdown charts to pinpoint recurring problem assets.',
      },
      {
        label: 'Shift Handover & Parts Tracking',
        detail: 'Add progress updates, engineer attendance notes, parts-on-order status, and temporary mitigations so nothing slips between shifts.',
      },
      {
        label: 'Full Ticket Audit Trail',
        detail: 'Inspect any callout’s timeline, asset history, and final completion confirmation from a single detail modal.',
      },
    ],
    outcome: 'Eliminates lost breakdown updates and keeps estates teams aligned across shift handovers.',
    tryActionLabel: 'Inspect Active Callout Ticket',
    tryActionId: 'open-sample-callout',
  },
  {
    id: 'my-jobs',
    stepNumber: '06',
    title: 'My Jobs Board, Audit Trail & Cloud Backups',
    targetView: 'my-jobs',
    viewLabel: 'My Jobs',
    goal: 'Give every team member a private task board to create, track, and complete their assigned work alongside full governance.',
    highlights: [
      {
        label: 'Create & Link Personal Jobs',
        detail: 'Add tasks with priority, target due date, notes, and optional linked estate assets directly to your personal workspace.',
      },
      {
        label: 'Track & Complete Across Stages',
        detail: 'Move jobs smoothly from Aware → Started → Ongoing → Completed with one-click stage controls and automatic completion timestamps.',
      },
      {
        label: 'Private & Cloud-Synced',
        detail: 'Personal jobs stay strictly private to your signed-in account while syncing cleanly across desktop and mobile devices.',
      },
      {
        label: 'Change Log, Roles & Snapshots',
        detail: 'Signed-in workspaces also track shared Change Logs, company-scoped team permissions, and point-in-time cloud backup snapshots.',
      },
    ],
    outcome: 'Keeps individual daily workloads organized while preserving clean audit history and backup resilience.',
    tryActionLabel: 'Download Sample PDF Audit Report',
    tryActionId: 'download-sample-pdf',
    signedInTryActionLabel: 'Create a New Personal Job',
    signedInTryActionId: 'open-new-personal-job',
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
