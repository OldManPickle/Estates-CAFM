import {
  AssetItem,
  CalloutRecord,
  CompanyRecord,
  ContractorSupplier,
  PersonalJob,
  SessionChangeLogEntry,
} from '../types';
import { INITIAL_GOODENOUGH_ASSETS } from './initialAssets';
import { INITIAL_GOODENOUGH_CONTRACTORS } from './initialContractors';
import { INITIAL_GOODENOUGH_CALLOUTS } from './defaultCallouts';
import {
  loadCalloutsFromStorage,
  migrateCalloutDatesAwayFromNovDec,
} from '../utils/calloutStorage';
import { loadStoredAssets, loadStoredContractors } from '../utils/storage';
import { loadSessionChanges } from './appChanges';
import { DEFAULT_COMPANY_ID } from '../utils/companyContext';
import { sortPersonalJobs } from '../utils/personalJobsStorage';
import {
  loadCachedJamDemoShowcase,
  type JamDemoShowcasePayload,
} from '../services/jamDemoShowcaseService';
import { reconcileCalloutsWithAssets } from '../utils/calloutAssetLink';
import { ReactiveBreakdownJob } from '../types/reactiveJob';
import { createSeedReactiveJobsForCompany } from '../services/reactiveJobsService';
import {
  getMonthWindowContext,
  normalizeAssetsPpmList,
  normalizeCalloutsList,
  normalizePersonalJobsList,
  normalizeReactiveJobsList,
} from '../utils/jobCompletionRules';

export const DEMO_USER_ID = 'demo-visitor-jam-college';
export const DEMO_USER_DISPLAY_NAME = 'Estates Director (JAM College Tour)';

export const DEMO_COMPANY_RECORD: CompanyRecord = {
  id: 'demo-jam-college',
  name: 'JAM College',
  code: 'DEMO-JAM',
  status: 'active',
  createdAt: '2025-01-01T09:00:00.000Z',
  updatedAt: '2026-01-15T09:00:00.000Z',
  createdBy: 'Estates CAFM Live Showcase',
};

export type DemoTourTargetView =
  | 'home'
  | 'table'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'my-jobs'
  | 'changelog';

export interface DemoTourHighlight {
  label: string;
  detail: string;
}

export type DemoTourTryActionId =
  | 'open-sample-passport'
  | 'open-sample-asset-history'
  | 'open-qr-stickers'
  | 'try-complete-ppm'
  | 'export-ppm-schedule'
  | 'download-compliance-pdf'
  | 'open-emergency-directory'
  | 'open-reactive-popout'
  | 'open-engineer-mobile'
  | 'open-sample-callout'
  | 'open-new-callout'
  | 'open-new-personal-job'
  | 'open-standards-guide'
  | 'open-user-guide'
  | 'download-sample-pdf';

export interface DemoTourStep {
  id: string;
  stepNumber: string;
  title: string;
  shortLabel: string;
  targetView: DemoTourTargetView;
  viewLabel: string;
  goal: string;
  highlights: DemoTourHighlight[];
  outcome: string;
  tryActionLabel?: string;
  tryActionId?: DemoTourTryActionId;
  secondaryTryActionLabel?: string;
  secondaryTryActionId?: DemoTourTryActionId;
  signedInTryActionLabel?: string;
  signedInTryActionId?: DemoTourTryActionId;
}

export const DEMO_TOUR_STEPS: DemoTourStep[] = [
  {
    id: 'home',
    stepNumber: '01',
    shortLabel: 'Home',
    title: 'Visual Estates Command & Daily Overview',
    targetView: 'home',
    viewLabel: 'Home Dashboard',
    goal: 'Start every shift with an instant visual snapshot of JAM College compliance health, building status, due PPMs, and active reactive callouts.',
    highlights: [
      {
        label: 'Live Compliance & Risk Gauges',
        detail: 'See statutory SFG20 compliance rate, overdue alerts, and BSRIA risk distribution at a glance with one-click drill-down.',
      },
      {
        label: 'Building-by-Building Health',
        detail: 'Compare London House, JAM College House, and surrounding campus zones side by side and click any building to filter immediately.',
      },
      {
        label: 'Today’s Action Queue',
        detail: 'Jump directly into overdue PPM sign-offs, live reactive callouts, or your personal tasks without hunting through nested menus.',
      },
      {
        label: 'One-Click Executive Reports',
        detail: 'Generate formatted PDF compliance packs or open the 24/7 emergency escalation list straight from the dashboard.',
      },
    ],
    outcome: 'Gives directors and engineers total estate clarity within 5 seconds of logging in.',
    tryActionLabel: 'Download Board Compliance PDF',
    tryActionId: 'download-compliance-pdf',
    secondaryTryActionLabel: 'Open 24/7 Emergency Contacts',
    secondaryTryActionId: 'open-emergency-directory',
  },
  {
    id: 'register',
    stepNumber: '02',
    shortLabel: 'Assets',
    title: 'Asset Register, QR Passports & Maintenance History',
    targetView: 'table',
    viewLabel: 'Asset Register',
    goal: 'Maintain one authoritative record of every physical plant asset across JAM College with instant filtering, QR passports, and complete per-asset maintenance history.',
    highlights: [
      {
        label: 'Instant Multi-Facet Search & Quick Risk Pills',
        detail: 'Filter across every building, system, SFG20 tier, BSRIA risk level, contractor, or overdue status with zero page reloads.',
      },
      {
        label: 'Create, Edit, Clone & Batch Update',
        detail: 'Try registering a test asset, editing a row, cloning identical plant units, or multi-selecting rows to update contractors in bulk.',
      },
      {
        label: 'Unified Asset Maintenance History & Callout Log',
        detail: 'Click any asset’s callout badge or open its Asset Maintenance History & Completion Log to inspect PPM completions alongside every linked reactive callout.',
      },
      {
        label: 'QR Asset Passports & A4 Plant Stickers',
        detail: 'Open any equipment item’s QR Asset Card or generate print-ready A4 QR code sticker sheets for plant rooms.',
      },
    ],
    outcome: 'Eliminates spreadsheet drift and puts every asset’s PPM history, reactive callouts, and QR documentation one click away.',
    tryActionLabel: 'Inspect Boiler Asset Card',
    tryActionId: 'open-sample-passport',
    secondaryTryActionLabel: 'Open Asset Maintenance History',
    secondaryTryActionId: 'open-sample-asset-history',
  },
  {
    id: 'ppm-schedule',
    stepNumber: '03',
    shortLabel: 'PPM',
    title: '3-View 12-Month PPM Schedule & Live Sign-Off',
    targetView: 'ppm-schedule',
    viewLabel: 'PPM Schedule',
    goal: 'Switch seamlessly between Monthly Contractor Grouping, Calendar View, and 52-Week Matrix so every statutory visit lands on time.',
    highlights: [
      {
        label: 'Three Synchronised Views',
        detail: 'Toggle between Contractor Monthly Cards, Visual Calendar, and full 52-Week Planned Maintenance Matrix in one click.',
      },
      {
        label: 'Live In-Demo PPM Sign-Off',
        detail: 'Try marking a JAM College asset or full contractor group done—log date, condition, and WO ref and watch the Next Due Date roll forward automatically.',
      },
      {
        label: 'Contractor Checklists & Email Briefs',
        detail: 'Review estimated hours and permits per visit, copy formatted job checklists, or draft pre-filled supplier email briefs.',
      },
      {
        label: 'Instant Excel Matrix Export',
        detail: 'Download the rolling 12-month preventative maintenance workbook for facilities committee packs or supplier tenders.',
      },
    ],
    outcome: 'Turns manual calendar chasing into predictable monthly execution with full sign-off traceability.',
    tryActionLabel: 'Try Signing Off a Live PPM',
    tryActionId: 'try-complete-ppm',
    secondaryTryActionLabel: 'Export 12-Month Excel',
    secondaryTryActionId: 'export-ppm-schedule',
  },
  {
    id: 'compliance',
    stepNumber: '04',
    shortLabel: 'Risk',
    title: 'Compliance & BSRIA Risk Intelligence',
    targetView: 'risk-intelligence',
    viewLabel: 'Risk & Compliance',
    goal: 'Spot statutory exposure, overdue clusters, and quarterly completion trends before insurance audits or regulatory inspections arrive.',
    highlights: [
      {
        label: 'Interactive SFG20 Compliance Breakdown',
        detail: 'Click Statutory, Mandatory, Overdue, or Due ≤30 Days segments to jump directly into those exact rows in the Asset Register.',
      },
      {
        label: 'Historical Quarterly Completion Trend',
        detail: 'Track current-month PPM completion against previous quarters across All, Statutory, or Mandatory tiers.',
      },
      {
        label: 'BSRIA Risk × Building Heatmap',
        detail: 'Cross-reference Critical through Low risk counts by building and click any heatmap cell to isolate high-risk plant zones.',
      },
      {
        label: 'Board-Ready PDF Audit Packs',
        detail: 'Export structured executive summaries with building risk tables and compliance scores without waiting on IT.',
      },
    ],
    outcome: 'Delivers clear, audit-ready compliance oversight across every JAM College building and risk tier.',
    tryActionLabel: 'Download Compliance PDF Report',
    tryActionId: 'download-compliance-pdf',
  },
  {
    id: 'contractors',
    stepNumber: '05',
    shortLabel: 'Vendors',
    title: 'Contractors Directory & 24/7 Emergency Dispatch',
    targetView: 'contractors',
    viewLabel: 'Contractors',
    goal: 'Keep approved specialist suppliers, insurance expiries, SLA response tiers, and linked plant portfolios organised in one live directory.',
    highlights: [
      {
        label: 'Supplier Passports & Compliance Dates',
        detail: 'Track trade categories, SFG20 disciplines, public liability insurance dates, accreditations, and contract renewals.',
      },
      {
        label: 'Direct Plant Linking',
        detail: 'Click any contractor’s linked asset count to filter every boiler, lift, or panel they service across JAM College.',
      },
      {
        label: 'Portfolio Bulk PPM Completion',
        detail: 'Complete due preventative visits across a contractor’s entire assigned portfolio in a single batch sign-off.',
      },
      {
        label: '24/7 Emergency Escalation Directory',
        detail: 'Launch the rapid out-of-hours trade directory to find direct emergency phone numbers and response SLAs in seconds.',
      },
    ],
    outcome: 'Cuts emergency escalation time and prevents lapsed-insurance or unassigned-asset compliance gaps.',
    tryActionLabel: 'Open 24/7 Emergency Directory',
    tryActionId: 'open-emergency-directory',
  },
  {
    id: 'reactive',
    stepNumber: '06',
    shortLabel: 'Reactive',
    title: 'Reactive Breakdowns, Pop-Out Reporting & Engineer Mobile',
    targetView: 'reactive',
    viewLabel: 'Reactive & Breakdowns',
    goal: 'Let customers and staff log breakdowns from a branded pop-out form or QR sticker—choosing Type of Breakdown and Priority—then manage every job through Reported → Ongoing → Completed with live engineer timers.',
    highlights: [
      {
        label: 'Pop-Out Customer & Staff Breakdown Page',
        detail: 'Open the dedicated pop-out reporting page or scan a company QR code to choose Customer/Staff role, Type of Breakdown, and Priority (P1 Emergency, P2 Urgent, P3 Routine)—new jobs land straight in Reported.',
      },
      {
        label: 'Reported → Ongoing → Completed Board',
        detail: 'Inspect 12 live JAM College breakdowns across Reported, Ongoing (active & paused), and Completed, filtering instantly by urgency or assigned engineer.',
      },
      {
        label: 'Manager Dispatch & Engineer Self-Claim',
        detail: 'Managers can assign reactive jobs to themselves or any company engineer, while field engineers can claim open queue jobs in one tap.',
      },
      {
        label: 'Installable Engineer Mobile App & Live Timers',
        detail: 'Engineers save their mobile view to their phone home screen to start jobs with a live stopwatch, pause with a reason, log timestamped notes, and complete repairs on site.',
      },
    ],
    outcome: 'Turns ad-hoc breakdown emails and phone calls into a tracked Reported → Ongoing → Completed dispatch workflow with full labour timing.',
    tryActionLabel: 'Open Pop-Out Breakdown Page',
    tryActionId: 'open-reactive-popout',
    secondaryTryActionLabel: 'Launch Engineer Mobile App',
    secondaryTryActionId: 'open-engineer-mobile',
  },
  {
    id: 'callouts',
    stepNumber: '07',
    shortLabel: 'Callouts',
    title: 'Contractor Callouts & Asset Maintenance History',
    targetView: 'callouts',
    viewLabel: 'Callouts & Asset History',
    goal: 'Track every specialist contractor callout from dispatch to closure—every callout connects directly to its equipment asset code and feeds straight into that asset’s Maintenance History & Completion Log.',
    highlights: [
      {
        label: 'Click Any Asset Code to Open Its Card',
        detail: 'Every callout across all companies links directly to its real plant asset—click any asset code in the log, callout slip, or dashboard to open the Asset Card.',
      },
      {
        label: 'Callout-to-Asset Maintenance Audit Trail',
        detail: 'Click any callout reference or History icon to jump straight to that asset’s Maintenance History & Completion Log with the callout highlighted alongside PPM completions.',
      },
      {
        label: 'Shift Handover, Parts & Monthly Trends',
        detail: 'Record attendance notes, temporary mitigations, and awaiting-parts updates while tracking monthly breakdown volume to spot recurring problem assets.',
      },
      {
        label: 'Log Live Test Callouts Linked to Plant',
        detail: 'Try logging a test contractor callout right now—select a JAM College asset and contractor and see it appear in both the Callout Log and Asset Maintenance History.',
      },
    ],
    outcome: 'Unifies planned PPM completions and specialist callouts into one unbroken per-asset audit trail with zero shift-handover gaps.',
    tryActionLabel: 'Open Asset Maintenance History',
    tryActionId: 'open-sample-asset-history',
    secondaryTryActionLabel: 'Try Logging a Test Callout',
    secondaryTryActionId: 'open-new-callout',
  },
  {
    id: 'my-jobs',
    stepNumber: '08',
    shortLabel: 'My Jobs',
    title: 'My Jobs 4-Stage Visual Kanban Board',
    targetView: 'my-jobs',
    viewLabel: 'My Jobs',
    goal: 'Give every estates engineer and manager a calm, clutter-free personal board to create, run, and complete daily tasks without data overload.',
    highlights: [
      {
        label: 'Four Clear Workflow Stages',
        detail: 'Move tasks effortlessly across Aware → Started → Ongoing → Completed with one-click stage buttons and automatic completion timestamps.',
      },
      {
        label: 'Try Creating & Moving Cards Live',
        detail: 'Create a test task or advance any JAM College job card right now to experience how quick daily job execution feels.',
      },
      {
        label: 'Linked Directly to Plant Passports',
        detail: 'Attach any JAM College asset or building to a personal job so its full technical passport is one click away.',
      },
      {
        label: 'Private & Cloud-Synced Per User',
        detail: 'In production workspaces, each staff member’s board stays private to their account while syncing across desktop and mobile.',
      },
    ],
    outcome: 'Makes running through daily engineering jobs fast, visual, and stress-free.',
    tryActionLabel: 'Create a Test Job on the Board',
    tryActionId: 'open-new-personal-job',
  },
  {
    id: 'changelog',
    stepNumber: '09',
    shortLabel: 'Audit',
    title: 'Audit Trail, SFG20 Standards & SOP Governance',
    targetView: 'changelog',
    viewLabel: 'Audit & Standards',
    goal: 'Prove complete operational governance with a live timestamped Change Log, built-in SFG20/BSRIA reference guides, and team SOP documentation.',
    highlights: [
      {
        label: 'Estate-Wide & Per-Asset Audit Trails',
        detail: 'Every asset edit, PPM sign-off, and reactive callout appears both in this global timestamped Change Log and inside each asset’s Maintenance History & Completion Log.',
      },
      {
        label: 'Built-In SFG20 & BSRIA Standards Guide',
        detail: 'Keep statutory maintenance tiers and risk scoring criteria accessible inside the app so every team member classifies plant consistently.',
      },
      {
        label: 'Interactive Estates SOP User Guide',
        detail: 'Onboard new engineers in minutes with structured workflows covering registers, PPM sign-off, reactive dispatch, callouts, and exports.',
      },
      {
        label: 'Multi-Company Isolation, PIN Login & Backups',
        detail: 'Production workspaces include isolated company databases, Google + 6-digit staff PIN sign-in, Admin/Manager/Engineer/Standard roles, and point-in-time cloud backups.',
      },
    ],
    outcome: 'Everything required to run an audit-proof estates department in one unified platform.',
    tryActionLabel: 'Open SFG20 & BSRIA Guide',
    tryActionId: 'open-standards-guide',
    secondaryTryActionLabel: 'Open Estates SOP Guide',
    secondaryTryActionId: 'open-user-guide',
  },
];

export interface GoodenoughDemoBundle {
  assets: AssetItem[];
  contractors: ContractorSupplier[];
  callouts: CalloutRecord[];
  reactiveJobs: ReactiveBreakdownJob[];
  personalJobs: PersonalJob[];
  changeLogs: SessionChangeLogEntry[];
}

function formatOffsetDate(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().split('T')[0];
}

function formatDemoTimestamp(hoursAgo: number): { timestamp: string; isoTimestamp: string } {
  const date = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
  const dateFormatted = date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return {
    timestamp: `${dateFormatted}, ${timeFormatted}`,
    isoTimestamp: date.toISOString(),
  };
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
      linkedBuilding: eyeboltAsset?.building || 'JAM College House',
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
      linkedBuilding: fireAsset?.building || 'JAM College House',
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
      title: 'Publish JAM College SFG20 statutory compliance pack for Estates Committee',
      stage: 'completed',
      priority: 'High',
      dueDate: getMonthWindowContext().prevMonthEndIso,
      completedAt: `${getMonthWindowContext().prevMonthEndIso}T16:30:00.000Z`,
      linkedBuilding: 'All Buildings',
      notes: 'Exported 52-week PPM matrix and PDF compliance audit report directly from Estates CAFM for governance sign-off.',
      createdAt: `${getMonthWindowContext().prevMonthEndIso}T09:00:00.000Z`,
      updatedAt: `${getMonthWindowContext().prevMonthEndIso}T16:30:00.000Z`,
    },
  ];

  return sortPersonalJobs(normalizePersonalJobsList(rawJobs).jobs);
}

function buildCuratedJamCollegeChangeLogs(assets: AssetItem[]): SessionChangeLogEntry[] {
  const boilerAsset = assets.find((a) => !a.isVirtualParent && a.assetCode.toLowerCase().includes('boil'));
  const liftAsset = assets.find((a) => !a.isVirtualParent && a.assetCode.toLowerCase().includes('lift'));
  const fireAsset = assets.find(
    (a) => !a.isVirtualParent && (a.assetCode.toLowerCase().includes('fire') || a.assetDescription.toLowerCase().includes('fire'))
  );

  const t1 = formatDemoTimestamp(1.5);
  const t2 = formatDemoTimestamp(4.2);
  const t3 = formatDemoTimestamp(9.8);
  const t4 = formatDemoTimestamp(22.5);
  const t5 = formatDemoTimestamp(31.0);
  const t6 = formatDemoTimestamp(48.5);

  return [
    {
      id: 'demo-chg-1',
      ...t1,
      userName: 'Marcus Reid (Estates Manager)',
      action: 'batch_edit',
      title: 'Grouped PPM Completed (6 Assets)',
      details: 'Marked 6 London House statutory fire & life-safety checks done by Chubb Fire & Security (Good) • Next Due Dates advanced (Fixed Schedule) • WO: WO-2026-4118',
      count: 6,
      orgId: DEMO_COMPANY_RECORD.id,
    },
    {
      id: 'demo-chg-2',
      ...t2,
      userName: 'Hannah Clarke (Compliance Lead)',
      action: 'export',
      title: 'Exported Board Compliance PDF Audit Pack',
      details: `Generated JAM College SFG20 & BSRIA compliance summary across ${assets.filter((a) => !a.isVirtualParent).length} physical plant assets`,
      orgId: DEMO_COMPANY_RECORD.id,
    },
    {
      id: 'demo-chg-3',
      ...t3,
      userName: 'Devon Patel (Lead HVAC Engineer)',
      action: 'update',
      title: `PPM Completed: ${boilerAsset?.assetCode || 'LH-BLR-01'}`,
      details: 'Logged burner combustion & flue gas safety check (Satisfactory) • Next Due rolled forward automatically • WO: WO-2026-4092',
      assetCode: boilerAsset?.assetCode || 'LH-BLR-01',
      count: 1,
      orgId: DEMO_COMPANY_RECORD.id,
    },
    {
      id: 'demo-chg-4',
      ...t4,
      userName: 'Marcus Reid (Estates Manager)',
      action: 'update',
      title: 'Callout CO-2026-084 Dispatched',
      details: `${liftAsset?.assetCode || 'LH-LFT-01'} • Otis Passenger Lifts • Optical door curtain sensor intermittent trip at 2nd floor landing`,
      assetCode: liftAsset?.assetCode || 'LH-LFT-01',
      orgId: DEMO_COMPANY_RECORD.id,
    },
    {
      id: 'demo-chg-5',
      ...t5,
      userName: 'Hannah Clarke (Compliance Lead)',
      action: 'sfg20_assign',
      title: 'SFG20 Maintenance Intervals Aligned (14 Assets)',
      details: 'Applied UK SFG20 statutory & mandatory inspection frequencies across JAM College House mechanical plant',
      count: 14,
      orgId: DEMO_COMPANY_RECORD.id,
    },
    {
      id: 'demo-chg-6',
      ...t6,
      userName: 'Devon Patel (Lead HVAC Engineer)',
      action: 'create',
      title: `Asset ${fireAsset?.assetCode || 'JAM-FA-01'} QR Passport Printed`,
      details: 'Generated A4 plant-room QR sticker sheet linked to live digital asset passport and compliance log',
      assetCode: fireAsset?.assetCode || 'JAM-FA-01',
      orgId: DEMO_COMPANY_RECORD.id,
    },
  ];
}

export interface DemoPreviewCounts {
  assets: number;
  totalAssets: number;
  buildings: number;
  statutoryAssets: number;
  contractors: number;
  callouts: number;
  activeCallouts: number;
  reactiveJobs: number;
  openReactiveJobs: number;
  personalJobs: number;
}

export function computeDemoPreviewCounts(bundle: GoodenoughDemoBundle): DemoPreviewCounts {
  const physicalAssets = bundle.assets.filter((a) => !a.isVirtualParent);
  const buildingSet = new Set(
    physicalAssets
      .map((a) => (a.building || '').trim())
      .filter((b) => Boolean(b) && b.toLowerCase() !== 'unassigned')
  );

  return {
    assets: physicalAssets.length,
    totalAssets: bundle.assets.length,
    buildings: buildingSet.size,
    statutoryAssets: physicalAssets.filter((a) => a.sfg20Tier === 'Statutory').length,
    contractors: bundle.contractors.length,
    callouts: bundle.callouts.length,
    activeCallouts: bundle.callouts.filter((c) => c.status === 'active').length,
    reactiveJobs: bundle.reactiveJobs.length,
    openReactiveJobs: bundle.reactiveJobs.filter((j) => j.status !== 'completed').length,
    personalJobs: bundle.personalJobs.length,
  };
}

function getLatestItemTimestamp(
  items: Array<{ updatedAt?: string; isoTimestamp?: string }>
): string {
  let latest = '';
  for (const item of items) {
    const ts = item.updatedAt || item.isoTimestamp || '';
    if (ts > latest) {
      latest = ts;
    }
  }
  return latest;
}

function pickLiveSlice<T extends { updatedAt?: string; isoTimestamp?: string }>(
  cloudItems: T[] | undefined,
  cloudUpdatedAt: string,
  localItems: T[],
  fallbackItems: T[]
): { items: T[]; usedFallback: boolean } {
  const hasCloud = Boolean(cloudItems && cloudItems.length > 0);
  const hasLocal = localItems.length > 0;

  if (hasCloud && cloudItems) {
    if (hasLocal) {
      const localLatest = getLatestItemTimestamp(localItems);
      const cloudLatest = getLatestItemTimestamp(cloudItems) || cloudUpdatedAt;
      if (localLatest && cloudLatest && localLatest > cloudLatest) {
        return { items: localItems, usedFallback: false };
      }
    }
    return { items: cloudItems, usedFallback: false };
  }

  if (hasLocal) {
    return { items: localItems, usedFallback: false };
  }

  return { items: fallbackItems, usedFallback: true };
}

/**
 * Builds the JAM College Interactive Live Demo sandbox bundle using ALL available
 * JAM College estate assets and operational data (live published cloud showcase,
 * live JAM College browser workspace data, and built-in JAM College defaults for
 * any slice not yet populated). Strictly isolated to JAM College (`goodenough`).
 */
export function buildGoodenoughDemoBundle(
  cloudShowcase?: JamDemoShowcasePayload | null
): GoodenoughDemoBundle {
  const resolvedCloud = cloudShowcase ?? loadCachedJamDemoShowcase();
  const cloudUpdatedAt = resolvedCloud?.updatedAt || '';

  const localAssets = loadStoredAssets(DEFAULT_COMPANY_ID);
  const localContractors = loadStoredContractors(DEFAULT_COMPANY_ID);
  const localCallouts = loadCalloutsFromStorage(DEFAULT_COMPANY_ID);
  const localChangeLogs = loadSessionChanges(DEFAULT_COMPANY_ID);

  // 1. Assets: preserve every real JAM College asset cleanly
  const chosenAssets = pickLiveSlice(
    resolvedCloud?.assets,
    cloudUpdatedAt,
    localAssets,
    INITIAL_GOODENOUGH_ASSETS
  );
  const assets: AssetItem[] = chosenAssets.items.map((asset) => {
    const cloned = {
      ...asset,
      maintenanceLogs: asset.maintenanceLogs ? asset.maintenanceLogs.map((l) => ({ ...l })) : undefined,
    } as Record<string, unknown>;
    delete cloned.costCentre;
    return cloned as unknown as AssetItem;
  });

  // 2. Contractors
  const chosenContractors = pickLiveSlice(
    resolvedCloud?.contractors,
    cloudUpdatedAt,
    localContractors,
    INITIAL_GOODENOUGH_CONTRACTORS
  );
  const contractors: ContractorSupplier[] = chosenContractors.items.map((contractor) => ({
    ...contractor,
  }));

  // 3. Callouts
  const chosenCallouts = pickLiveSlice(
    resolvedCloud?.callouts,
    cloudUpdatedAt,
    localCallouts,
    INITIAL_GOODENOUGH_CALLOUTS
  );
  const clonedCallouts = chosenCallouts.items.map((callout) => {
    const clean = { ...callout } as Record<string, unknown>;
    delete clean.costCentre;
    return clean as unknown as CalloutRecord;
  });
  const rawDemoCallouts: CalloutRecord[] = chosenCallouts.usedFallback
    ? migrateCalloutDatesAwayFromNovDec(clonedCallouts).migrated
    : clonedCallouts;
  const callouts: CalloutRecord[] = reconcileCalloutsWithAssets(rawDemoCallouts, assets);

  // 4. Change Logs (sanitized live logs if present, else curated JAM College audit entries)
  const fallbackLogs = buildCuratedJamCollegeChangeLogs(assets);
  const chosenLogs = pickLiveSlice(
    resolvedCloud?.changeLogs,
    cloudUpdatedAt,
    localChangeLogs,
    fallbackLogs
  );
  const changeLogs: SessionChangeLogEntry[] = chosenLogs.items.map((entry) => ({ ...entry }));

  // 5. Personal Jobs (curated demo tasks dynamically linked to the live JAM College assets;
  // private staff My Jobs are never exposed in public demo mode)
  const personalJobs = buildCuratedGoodenoughDemoJobs(assets);

  // 6. Reactive Breakdown Jobs (12 varied jobs across Reported, Ongoing active/paused, Completed)
  const demoSites = Array.from(
    new Set(
      assets
        .filter((a) => !a.isVirtualParent)
        .map((a) => (a.building || '').trim())
        .filter((b) => Boolean(b) && b.toLowerCase() !== 'unassigned')
    )
  );
  const reactiveJobs = createSeedReactiveJobsForCompany(
    DEMO_COMPANY_RECORD.id,
    'jam-college',
    demoSites,
    assets
  );

  const normalizedAssets = normalizeAssetsPpmList(assets).assets;
  const normalizedCallouts = normalizeCalloutsList(callouts).callouts;
  const normalizedReactiveJobs = normalizeReactiveJobsList(reactiveJobs).jobs;

  return {
    assets: normalizedAssets,
    contractors,
    callouts: normalizedCallouts,
    reactiveJobs: normalizedReactiveJobs,
    personalJobs,
    changeLogs,
  };
}

export const DEMO_PREVIEW_COUNTS: DemoPreviewCounts = computeDemoPreviewCounts(
  buildGoodenoughDemoBundle()
);

