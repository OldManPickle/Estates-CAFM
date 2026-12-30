import {
  AssetItem,
  AssetNameAliasRule,
  AssetPpmRegime,
  CalloutRecord,
  CommercialVisibilitySettings,
  CompanyRecord,
  ContractorMagicLink,
  ContractorPortalSubmission,
  ContractorQuote,
  ContractorSupplier,
  CostCodeBudget,
  ExplicitAssetGroup,
  PersonalJob,
  PurchaseOrderRecord,
  SessionChangeLogEntry,
} from '../types';
import { createDefaultUkCostCodes } from '../services/jobCostingService';
import { createDefaultCommercialVisibilitySettings } from '../utils/commercialQuotes';
import { INITIAL_GOODENOUGH_ASSETS } from './initialAssets';
import { INITIAL_GOODENOUGH_CONTRACTORS } from './initialContractors';
import { INITIAL_GOODENOUGH_CALLOUTS } from './defaultCallouts';
import { suggestDefaultRegimesForAsset } from './sfg20ChecklistTemplates';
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
import { isSuperAdminChangeLogEntry } from '../utils/releaseChangelogHelpers';
import { buildWorkingYearEnrichmentForCompany } from '../utils/workingCompanyYearData';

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
  | 'data-hub'
  | 'customize-nav'
  | 'changelog';

export type DemoTourWorkflowPillar = 'Fast' | 'Clean' | 'Solid Workflow';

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
  | 'open-data-hub-exports'
  | 'open-customize-nav'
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
  pillar: DemoTourWorkflowPillar;
  speedCue: string;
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
    title: 'Instant Command View — Zero Menu Hunting',
    targetView: 'home',
    viewLabel: 'Home Dashboard',
    pillar: 'Fast',
    speedCue: 'Full estate status in 5 seconds',
    goal: 'Open one calm, high-contrast command view that brings statutory SFG20 compliance, building health, due PPMs, and live job status steppers together without jumping across five legacy tabs.',
    highlights: [
      {
        label: 'Live Visual Job Status Steppers',
        detail: 'Every open request card now displays a clean horizontal progress stepper (Reported → In Progress → Parts / On Hold → Completed) so managers spot bottlenecks at a glance.',
      },
      {
        label: 'Building-by-Building Health & One-Click Drill-Down',
        detail: 'Compare every building side by side and click any compliance gauge or building tile to filter straight into the exact assets needing attention.',
      },
      {
        label: 'Executive Packs & 24/7 Escalation Ready',
        detail: 'Export a formatted PDF compliance report or pull up your trade-filtered 24/7 emergency contractor directory directly from the overview.',
      },
    ],
    outcome: 'Replaces scattered spreadsheets and slow legacy home screens with immediate operational clarity.',
    tryActionLabel: 'Download Board Compliance PDF',
    tryActionId: 'download-compliance-pdf',
    secondaryTryActionLabel: 'Open 24/7 Emergency Contacts',
    secondaryTryActionId: 'open-emergency-directory',
  },
  {
    id: 'register',
    stepNumber: '02',
    shortLabel: 'Assets',
    title: 'Clutter-Free Asset Register & Collapsible Filters',
    targetView: 'table',
    viewLabel: 'Asset Register',
    pillar: 'Clean',
    speedCue: 'Zero-reload filtering across all plant',
    goal: 'Browse your full plant register on an uncluttered canvas—deep filter panels stay collapsed by default until you need them, keeping every asset, QR passport, and service history one click away.',
    highlights: [
      {
        label: 'Collapsible-by-Default Filter Architecture',
        detail: 'Location & Asset Hierarchy, SFG20/BSRIA Compliance & Risk Standards, and PPM Schedules & Contractor Operations stay neatly tucked away so the register leads with clean data.',
      },
      {
        label: 'Instant Client-Side Search, Clone & Batch Edit',
        detail: 'Filter hundreds of assets with zero server round-trips, clone identical plant items in seconds, or multi-select rows to update contractors and schedules in bulk.',
      },
      {
        label: 'QR Asset Passports, A4 Stickers & Unified History',
        detail: 'Open any plant item’s live QR Passport, print A4 plant-room sticker sheets, or inspect its combined PPM and reactive callout timeline.',
      },
    ],
    outcome: 'Keeps massive plant registers fast, scannable, and effortless to maintain without spreadsheet drift.',
    tryActionLabel: 'Inspect Boiler QR Passport',
    tryActionId: 'open-sample-passport',
    secondaryTryActionLabel: 'Preview Printable A4 QR Stickers',
    secondaryTryActionId: 'open-qr-stickers',
  },
  {
    id: 'ppm-schedule',
    stepNumber: '03',
    shortLabel: 'PPM',
    title: '3-View 52-Week SFG20 Planner & Live Sign-Off',
    targetView: 'ppm-schedule',
    viewLabel: 'PPM Schedule',
    pillar: 'Solid Workflow',
    speedCue: 'Auto-rolling Next Due Dates',
    goal: 'Switch effortlessly between Contractor Monthly Cards, Visual Calendar, and the 52-Week SFG20 Matrix—with clean 3-stage PPM status steppers and automatic schedule roll-forward.',
    highlights: [
      {
        label: 'Clean 3-Stage PPM Status Steppers',
        detail: 'Track every preventative task through Scheduled → In Progress → Completed with clear month-aware status—past months closed, current month active, future visits planned.',
      },
      {
        label: 'One-Click Live PPM Sign-Off',
        detail: 'Log a completion date, condition note, and work order reference right now and watch the asset’s Next Due Date roll forward automatically across the 52-week plan.',
      },
      {
        label: 'Contractor Briefs & Instant 12-Month Excel Export',
        detail: 'Copy pre-formatted contractor visit briefs or download the complete rolling 12-month workbook for facilities committee packs in one click.',
      },
    ],
    outcome: 'Turns monthly compliance chasing into a repeatable, audit-proof preventative workflow.',
    tryActionLabel: 'Try Signing Off a Live PPM',
    tryActionId: 'try-complete-ppm',
    secondaryTryActionLabel: 'Export 12-Month Excel Matrix',
    secondaryTryActionId: 'export-ppm-schedule',
  },
  {
    id: 'reactive',
    stepNumber: '04',
    shortLabel: 'Reactive',
    title: 'Zero-Login QR Fault Intake & Offline Engineer Mobile',
    targetView: 'reactive',
    viewLabel: 'Reactive & Breakdowns',
    pillar: 'Solid Workflow',
    speedCue: 'Fault logged in under 20 seconds',
    goal: 'Eliminate messy breakdown emails: anyone on site scans a QR code or opens the pop-out form with zero login, feeding a clean visual status pipeline and an installable offline-ready Engineer Mobile PWA.',
    highlights: [
      {
        label: 'Public QR & Pop-Out Breakdown Form',
        detail: 'Occupants and staff pick Type of Breakdown and Priority (P1 Emergency, P2 Urgent, P3 Routine) with no account required—jobs appear immediately in the triage queue.',
      },
      {
        label: '4-Stage Visual Job Status Steppers',
        detail: 'Every reactive card and detail drawer tracks Reported → In Progress → Parts / On Hold → Completed, highlighting on-hold (amber) and overdue (red) jobs immediately.',
      },
      {
        label: 'Offline-Ready Engineer Mobile PWA & Live Timers',
        detail: 'Engineers self-claim or receive dispatched jobs on mobile, run live work timers, pause with parts reasons, and close out jobs cleanly in plant rooms or basements.',
      },
    ],
    outcome: 'Connects building occupants, estates managers, and field technicians in one fast, unbroken loop.',
    tryActionLabel: 'Open Public Pop-Out Breakdown Form',
    tryActionId: 'open-reactive-popout',
    secondaryTryActionLabel: 'Launch Engineer Mobile View',
    secondaryTryActionId: 'open-engineer-mobile',
  },
  {
    id: 'callouts',
    stepNumber: '05',
    shortLabel: 'Callouts',
    title: 'External Contractor Dispatch & Per-Asset Audit Trail',
    targetView: 'reactive',
    viewLabel: 'Reactive & Callouts',
    pillar: 'Solid Workflow',
    speedCue: 'Every callout tied to real plant',
    goal: 'Log and track every external vendor attendance directly against its plant asset code—combining live status steppers, parts-on-order handovers, PO references, and unified asset history.',
    highlights: [
      {
        label: 'Direct Plant Asset & History Linkage',
        detail: 'Click any asset code or history link on a callout to jump straight into that asset’s combined PPM + Callout Maintenance Log with the event highlighted.',
      },
      {
        label: 'Visual Stepper Progress & Shift Handover Notes',
        detail: 'Keep every active, awaiting-parts, and completed callout scannable so incoming duty engineers never miss temporary mitigations or return-visit ETAs.',
      },
      {
        label: 'Recurring Fault & Cost Visibility',
        detail: 'Monitor monthly callout volume and linked contractor spend to pinpoint ageing boilers, lifts, or AHUs that warrant capital replacement.',
      },
    ],
    outcome: 'Eliminates shift-handover blind spots and creates a defensible equipment history for every asset.',
    tryActionLabel: 'Open Linked Asset History',
    tryActionId: 'open-sample-asset-history',
    secondaryTryActionLabel: 'Try Logging a Test Callout',
    secondaryTryActionId: 'open-new-callout',
  },
  {
    id: 'my-jobs',
    stepNumber: '06',
    shortLabel: 'My Jobs',
    title: 'Drag-and-Drop Personal Job Tracker',
    targetView: 'my-jobs',
    viewLabel: 'My Jobs Board',
    pillar: 'Clean',
    speedCue: 'Drag cards across 4 stages',
    goal: 'Give every engineer and estates manager a quiet, clutter-free personal board to organise daily site tasks without getting buried in estate-wide noise.',
    highlights: [
      {
        label: '4-Stage Kanban + Live Status Steppers',
        detail: 'Drag cards or tap quick controls to move jobs cleanly across Aware → Started → Ongoing → Completed with automatic completion timestamps.',
      },
      {
        label: 'One-Click Plant Passport Links',
        detail: 'Link any personal task straight to a building or equipment item so manuals, compliance dates, and contractor details open in a single click.',
      },
      {
        label: 'Private Per-User Sync Across Devices',
        detail: 'Each staff member’s board stays private to their login (Google or 6-digit PIN) while syncing seamlessly between office desktop and site mobile.',
      },
    ],
    outcome: 'Turns sticky notes and WhatsApp reminders into a fast, calm daily execution board.',
    tryActionLabel: 'Create a Test Task on the Board',
    tryActionId: 'open-new-personal-job',
  },
  {
    id: 'risk-intelligence',
    stepNumber: '07',
    shortLabel: 'Risk',
    title: 'BSRIA Risk Heatmap & SFG20 Compliance Intelligence',
    targetView: 'risk-intelligence',
    viewLabel: 'Risk & Compliance',
    pillar: 'Clean',
    speedCue: 'Click any cell to isolate risk',
    goal: 'Surface statutory compliance exposure, quarterly completion trends, and building-level BSRIA risk clusters before insurance audits or board meetings arrive.',
    highlights: [
      {
        label: 'Interactive SFG20 Tier Drill-Down',
        detail: 'Click Statutory, Mandatory, Overdue, or Due ≤30 Days segments to jump straight to those exact assets in the register—zero manual filter setup.',
      },
      {
        label: 'BSRIA Risk × Building Heatmap',
        detail: 'Spot where Critical and High risk plant concentrates across campus and click any heatmap cell to isolate that exact building and risk band.',
      },
      {
        label: 'Board-Ready PDF Audit Packs',
        detail: 'Export structured executive summaries with building risk tables and quarterly completion trends in one click—no add-on reporting licences.',
      },
    ],
    outcome: 'Gives estates directors instant, evidence-backed answers for governors, insurers, and auditors.',
    tryActionLabel: 'Download Compliance PDF Pack',
    tryActionId: 'download-compliance-pdf',
  },
  {
    id: 'contractors',
    stepNumber: '08',
    shortLabel: 'Vendors',
    title: 'Contractors Directory & 24/7 Emergency Escalation',
    targetView: 'contractors',
    viewLabel: 'Contractors & Suppliers',
    pillar: 'Solid Workflow',
    speedCue: 'Trade-filtered 24/7 dispatch',
    goal: 'Keep every approved specialist supplier, insurance certificate, SLA response time, and linked asset portfolio organised in one clean directory.',
    highlights: [
      {
        label: 'Supplier Passports & Insurance Tracking',
        detail: 'Track trade disciplines, SFG20 scope, public liability expiry dates, and contract renewal windows alongside direct contact details.',
      },
      {
        label: 'Direct Portfolio Filtering & Batch PPM Sign-Off',
        detail: 'Click a vendor’s linked asset count to inspect every unit they maintain, or complete their monthly due visits in one batch sign-off.',
      },
      {
        label: 'Instant 24/7 Emergency Directory',
        detail: 'Filter approved out-of-hours contractors by trade so duty staff reach the right emergency engineer in seconds rather than digging through shared drives.',
      },
    ],
    outcome: 'Protects statutory uptime with verified suppliers and instant out-of-hours escalation.',
    tryActionLabel: 'Open 24/7 Emergency Directory',
    tryActionId: 'open-emergency-directory',
  },
  {
    id: 'data-hub',
    stepNumber: '09',
    shortLabel: 'Data Hub',
    title: 'Self-Serve Data Hub — Imports, Templates & Packs',
    targetView: 'data-hub',
    viewLabel: 'Data Hub',
    pillar: 'Fast',
    speedCue: 'Go live in minutes, not months',
    goal: 'Onboard your existing estate spreadsheets and extract committee-ready audit packs yourself—without paying external consultants or raising IT tickets.',
    highlights: [
      {
        label: 'Guided Excel & CSV Importers',
        detail: 'Bring across your current asset register, 52-week PPM schedule, and approved contractor directory using downloadable pre-formatted templates.',
      },
      {
        label: 'Scoped & Statutory Audit Exports',
        detail: 'Export filtered register views, Statutory-only packs, Overdue action lists, contractor sheets, or callout logs in Excel, CSV, or PDF anytime.',
      },
      {
        label: 'Bulk QR Sticker Printing & Cloud Backups',
        detail: 'Generate printable A4 QR code sheets for plant rooms and manage point-in-time workspace backups from one central hub.',
      },
    ],
    outcome: 'Removes the traditional CAFM onboarding bottleneck so your team owns its data from day one.',
    tryActionLabel: 'Download Sample Compliance PDF',
    tryActionId: 'download-compliance-pdf',
    secondaryTryActionLabel: 'Preview A4 QR Sticker Sheet',
    secondaryTryActionId: 'open-qr-stickers',
  },
  {
    id: 'customize-nav',
    stepNumber: '10',
    shortLabel: 'Nav Setup',
    title: 'Drag-and-Drop Navigation Bar Customizer',
    targetView: 'customize-nav',
    viewLabel: 'Customize Navigation',
    pillar: 'Clean',
    speedCue: 'Tailor your top bar in seconds',
    goal: 'Keep the interface focused on how your team actually works: drag and drop sections between the Main Top Bar and the More Dropdown Menu—just like the Kanban board.',
    highlights: [
      {
        label: 'Drag & Drop Main Bar vs. Dropdown Menu',
        detail: 'Pin your most-used operational tabs (like Reactive, PPM, or My Jobs) to the main top bar and tuck occasional admin views cleanly into the More menu.',
      },
      {
        label: 'Live Preview & Instant Reorder',
        detail: 'Try dragging any section card right now—the top navigation bar updates live and lets you reset to the recommended layout in one click.',
      },
      {
        label: 'Saved Per User Workspace',
        detail: 'Directors can pin Compliance and Data Hub while field engineers pin Reactive and My Jobs, keeping every screen calm and clutter-free.',
      },
    ],
    outcome: 'Adapts the platform cleanly to every role instead of forcing everyone through bloated legacy menus.',
  },
  {
    id: 'changelog',
    stepNumber: '11',
    shortLabel: 'Audit',
    title: 'Immutable Audit Trail, SFG20 Guides & Frictionless Auth',
    targetView: 'changelog',
    viewLabel: 'Audit & Governance',
    pillar: 'Solid Workflow',
    speedCue: '6-digit PIN + Google Sign-In',
    goal: 'Close the loop with a permanent timestamped Change Log, embedded UK SFG20/BSRIA reference standards, interactive SOP guides, and secure multi-company access.',
    highlights: [
      {
        label: 'Complete Estate & Per-Asset Audit Trail',
        detail: 'Every asset edit, PPM completion, and reactive update is logged with user identity and timestamp—giving auditors total traceability.',
      },
      {
        label: 'Built-In SFG20/BSRIA Standards & SOP Handbook',
        detail: 'Keep UK compliance classifications and step-by-step operating procedures embedded right inside the app so new starters follow one solid workflow.',
      },
      {
        label: 'Google Sign-In for Managers + 6-Digit PIN for Engineers',
        detail: 'Production workspaces combine isolated multi-company databases, role-based access, and instant 6-digit PIN logins for field engineers—no password-reset headaches.',
      },
    ],
    outcome: 'Delivers fast, clean, audit-proof facilities operations from initial fault report to board sign-off.',
    tryActionLabel: 'Open SFG20 & BSRIA Standards',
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
  documents: import('../types').ComplianceDocument[];
  ppmRegimes: AssetPpmRegime[];
  purchaseOrders: PurchaseOrderRecord[];
  quotes: ContractorQuote[];
  commercialVisibilitySettings: CommercialVisibilitySettings;
  costCodes: CostCodeBudget[];
  contractorLinks: ContractorMagicLink[];
  contractorSubmissions: ContractorPortalSubmission[];
  explicitGroups: ExplicitAssetGroup[];
  aliasRules: AssetNameAliasRule[];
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
  const changeLogs: SessionChangeLogEntry[] = chosenLogs.items
    .filter((entry) => !isSuperAdminChangeLogEntry(entry))
    .map((entry) => ({ ...entry, orgId: DEMO_COMPANY_RECORD.id }));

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

  // Enrich top repeat-fault assets in the JAM College demo with realistic historical
  // PPM maintenance logs and initial manager audit review flags so the
  // Maintenance & Callout Audit Trail immediately highlights actionable hotspots.
  const faultCountsByAssetId = new Map<string, number>();
  for (const c of normalizedCallouts) {
    if (c.assetId) {
      faultCountsByAssetId.set(c.assetId, (faultCountsByAssetId.get(c.assetId) || 0) + 1);
    }
  }
  for (const j of normalizedReactiveJobs) {
    if (j.assetId) {
      faultCountsByAssetId.set(j.assetId, (faultCountsByAssetId.get(j.assetId) || 0) + 1);
    }
  }
  const rankedHotspotIds = Array.from(faultCountsByAssetId.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const demoReviewPresets: Array<{
    status: 'replace_planned' | 'under_review' | 'watchlist';
    note: string;
    reviewer: string;
  }> = [
    {
      status: 'replace_planned',
      note: 'Recurring fault callouts over the last 90 days — capital replacement proposal queued for Estates Committee.',
      reviewer: 'Marcus Reid (Estates Manager)',
    },
    {
      status: 'under_review',
      note: 'Root-cause contractor inspection booked to verify control sensor drift and spares availability.',
      reviewer: 'Hannah Clarke (Compliance Lead)',
    },
    {
      status: 'watchlist',
      note: 'Monitoring recurring reactive attendance over next 60 days before escalating to major overhaul.',
      reviewer: 'Devon Patel (Lead HVAC Engineer)',
    },
  ];

  const enrichedAssets = normalizedAssets.map((asset) => {
    const hotspotRank = rankedHotspotIds.indexOf(asset.id);
    if (hotspotRank === -1 || hotspotRank > 5) return asset;

    const existingLogs = Array.isArray(asset.maintenanceLogs) ? asset.maintenanceLogs : [];
    const supplementedLogs =
      existingLogs.length >= 2
        ? existingLogs
        : [
            ...existingLogs,
            {
              id: `demo-ppm-hist-${asset.id}-1`,
              completedDate: formatOffsetDate(-(28 + hotspotRank * 7)),
              notes: 'Completed scheduled SFG20 service; minor wear observed on actuation assembly — flagged for monitoring.',
              performedBy: asset.assignedTo || 'In-House Estates Team',
              workOrderNumber: `WO-2026-${4020 + hotspotRank}`,
              conditionFound: hotspotRank < 2 ? 'Follow-up Required' : 'Remediated',
            },
            {
              id: `demo-ppm-hist-${asset.id}-2`,
              completedDate: formatOffsetDate(-(95 + hotspotRank * 9)),
              notes: 'Quarterly preventative inspection, safety interlock verification, and calibration test completed.',
              performedBy: asset.assignedTo || 'In-House Estates Team',
              workOrderNumber: `WO-2025-${3890 + hotspotRank}`,
              conditionFound: 'Satisfactory',
            },
          ];

    const preset = hotspotRank < demoReviewPresets.length ? demoReviewPresets[hotspotRank] : null;
    return {
      ...asset,
      maintenanceLogs: supplementedLogs,
      auditReviewStatus: asset.auditReviewStatus || preset?.status,
      auditReviewNote: asset.auditReviewNote || preset?.note,
      auditReviewedAt: asset.auditReviewedAt || (preset ? formatOffsetDate(-(3 + hotspotRank * 4)) : undefined),
      auditReviewedBy: asset.auditReviewedBy || preset?.reviewer,
    };
  });

  const pickAsset = (keywords: string[], fallbackIndex: number) =>
    enrichedAssets.find((a) => {
      if (a.isVirtualParent) return false;
      const hay = `${a.assetCode} ${a.assetDescription} ${a.assetSystem}`.toLowerCase();
      return keywords.some((kw) => hay.includes(kw));
    }) || enrichedAssets.filter((a) => !a.isVirtualParent)[fallbackIndex];

  const demoBoiler = pickAsset(['boiler', 'heat', 'gas'], 0);
  const demoLift = pickAsset(['lift', 'loler', 'elevator'], 1);
  const demoWater = pickAsset(['water', 'calorifier', 'legionella', 'cwst'], 2);
  const demoElec = pickAsset(['switchgear', 'eicr', 'electrical', 'distribution'], 3);
  const demoFire = pickAsset(['fire', 'alarm', 'emergency'], 4);
  const demoContractor1 = contractors[0];
  const demoContractor2 = contractors[1] || contractors[0];

  const demoDocuments: import('../types').ComplianceDocument[] = [
    {
      id: 'DEMO-DOC-CP15-01',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'asset',
      entityId: demoBoiler?.id || 'demo-boiler',
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      category: 'statutory_certificate',
      title: 'Commercial Gas Safety Certificate (CP15) — Main Plant Room',
      certificateType: 'Commercial Gas Safety Certificate (CP15 / CP17)',
      certificateNumber: 'CP15-2026-88412',
      issuedDate: formatOffsetDate(-120),
      expiryDate: formatOffsetDate(245),
      outcome: 'Pass',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/asset/${demoBoiler?.id || 'demo-boiler'}/cp15_2026.pdf`,
      downloadUrl: '',
      fileName: 'JAM_College_CP15_Commercial_Gas_2026.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 428400,
      notes: 'Combustion analysis and gas tightness test passed across duty & standby boilers.',
      uploadedBy: 'Hannah Clarke (Compliance Lead)',
      uploadedAt: formatDemoTimestamp(36).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-LOLER-02',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'asset',
      entityId: demoLift?.id || 'demo-lift',
      assetId: demoLift?.id,
      assetCode: demoLift?.assetCode || 'LFT-01',
      building: demoLift?.building || 'London House',
      category: 'statutory_certificate',
      title: 'LOLER 6-Month Thorough Examination Report',
      certificateType: 'LOLER Thorough Examination (6-Month / 12-Month)',
      certificateNumber: 'SAFED-2026-1904',
      issuedDate: formatOffsetDate(-165),
      expiryDate: formatOffsetDate(18),
      outcome: 'Advisory',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/asset/${demoLift?.id || 'demo-lift'}/loler_6m.pdf`,
      downloadUrl: '',
      fileName: 'Passenger_Lift_LOLER_Thorough_Exam.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 612900,
      notes: 'Category B minor advisory: door guide shoe wear noted for next routine visit.',
      uploadedBy: 'Devon Patel (Lead Engineer)',
      uploadedAt: formatDemoTimestamp(72).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-L8-03',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'asset',
      entityId: demoWater?.id || 'demo-water',
      assetId: demoWater?.id,
      assetCode: demoWater?.assetCode || 'WTR-01',
      building: demoWater?.building || 'William Goodenough House',
      category: 'statutory_certificate',
      title: 'L8 Legionella Water Sample & Calorifier Hygiene Certificate',
      certificateType: 'L8 Legionella Water Hygiene / Sample Report',
      certificateNumber: 'LCA-L8-2026-552',
      issuedDate: formatOffsetDate(-45),
      expiryDate: formatOffsetDate(135),
      outcome: 'Pass',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/asset/${demoWater?.id || 'demo-water'}/l8_water_report.pdf`,
      downloadUrl: '',
      fileName: 'L8_Legionella_Water_Sample_Cert.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 389100,
      notes: 'All sentinel hot outlets ≥55°C and cold outlets ≤18°C. Nil Legionella detected.',
      uploadedBy: 'Hannah Clarke (Compliance Lead)',
      uploadedAt: formatDemoTimestamp(120).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-FIRE-04',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'asset',
      entityId: demoFire?.id || 'demo-fire',
      assetId: demoFire?.id,
      assetCode: demoFire?.assetCode || 'FIR-01',
      building: demoFire?.building || 'London House',
      category: 'statutory_certificate',
      title: 'BS 5839-1 Fire Detection & Alarm Servicing Certificate',
      certificateType: 'Fire Alarm Inspection & Servicing (BS 5839)',
      certificateNumber: 'BAFE-5839-2025-912',
      issuedDate: formatOffsetDate(-195),
      expiryDate: formatOffsetDate(-12),
      outcome: 'Pass',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/asset/${demoFire?.id || 'demo-fire'}/bs5839_cert.pdf`,
      downloadUrl: '',
      fileName: 'Fire_Alarm_BS5839_Service_Certificate.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 514200,
      notes: 'Renewal inspection overdue — chase BAFE contractor for updated 6-monthly certificate.',
      uploadedBy: 'Estates Compliance Team',
      uploadedAt: formatDemoTimestamp(240).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-EICR-05',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'asset',
      entityId: demoElec?.id || 'demo-elec',
      assetId: demoElec?.id,
      assetCode: demoElec?.assetCode || 'ELC-01',
      building: demoElec?.building || 'Mecklenburgh Square',
      category: 'statutory_certificate',
      title: '5-Year Fixed Wire Electrical Installation Condition Report (EICR)',
      certificateType: 'Fixed Wire Electrical Inspection (EICR)',
      certificateNumber: 'NICEIC-EICR-40219',
      issuedDate: formatOffsetDate(-420),
      expiryDate: formatOffsetDate(1405),
      outcome: 'Pass',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/asset/${demoElec?.id || 'demo-elec'}/eicr_5yr.pdf`,
      downloadUrl: '',
      fileName: 'Main_Switchgear_EICR_Satisfactory.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 1842000,
      notes: 'Overall assessment Satisfactory. All C2 remedials rectified and signed off.',
      uploadedBy: 'Hannah Clarke (Compliance Lead)',
      uploadedAt: formatDemoTimestamp(310).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-INS-06',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'contractor',
      entityId: demoContractor1?.id || 'con-1',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      category: 'insurance',
      title: 'Public & Employers Liability Insurance (£10M Cover)',
      certificateType: 'Public & Employers Liability Insurance',
      certificateNumber: 'PL-UK-992841',
      issuedDate: formatOffsetDate(-340),
      expiryDate: formatOffsetDate(24),
      outcome: 'Pass',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/contractor/${demoContractor1?.id || 'con-1'}/insurance_2026.pdf`,
      downloadUrl: '',
      fileName: 'Public_Employers_Liability_10M.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 245000,
      notes: 'Renewal due within 30 days — request updated policy schedule before next site attendance.',
      uploadedBy: 'Estates Admin',
      uploadedAt: formatDemoTimestamp(180).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-RAMS-07',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'contractor',
      entityId: demoContractor2?.id || 'con-2',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'Specialist Servicing Partner',
      category: 'rams',
      title: 'Annual Site RAMS & SafeContractor Accreditation Pack',
      certificateType: 'RAMS (Risk Assessment & Method Statement)',
      certificateNumber: 'RAMS-2026-EST-09',
      issuedDate: formatOffsetDate(-60),
      expiryDate: formatOffsetDate(305),
      outcome: 'Pass',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/contractor/${demoContractor2?.id || 'con-2'}/rams_2026.pdf`,
      downloadUrl: '',
      fileName: 'Site_RAMS_and_SafeContractor_2026.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 918500,
      notes: 'Approved for plant room maintenance, LOTO isolation, and roof access works.',
      uploadedBy: 'Hannah Clarke (Compliance Lead)',
      uploadedAt: formatDemoTimestamp(96).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-PO-EXT-08',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'purchase_order',
      entityId: 'DEMO-PO-0002',
      assetId: demoLift?.id,
      assetCode: demoLift?.assetCode || 'LFT-01',
      building: demoLift?.building || 'London House',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'Specialist Lift Partner',
      category: 'purchase_order',
      title: 'External Finance PO FIN-88412 — Passenger Lift Door Guide Remedial',
      certificateType: 'Purchase Order (External / Finance PO)',
      certificateNumber: 'FIN-88412',
      issuedDate: formatOffsetDate(-18),
      outcome: 'N/A',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/purchase_order/DEMO-PO-0002/FIN-88412_PO.pdf`,
      downloadUrl: '',
      fileName: 'Finance_PO_FIN-88412_Lift_Remedial.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 184200,
      notes: 'Issued by College Finance in Sage and uploaded to Estates CAFM for 3-way match.',
      uploadedBy: 'Marcus Reid (Estates Manager)',
      uploadedAt: formatDemoTimestamp(420).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-QUOTE-09',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'purchase_order',
      entityId: 'DEMO-PO-0001',
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      category: 'contractor_quote',
      title: 'Contractor Quote Q-4410 — Commercial Boiler Burner & Control PCB Overhaul',
      certificateType: 'Contractor Quote / Remedial Estimate',
      certificateNumber: 'Q-4410',
      issuedDate: formatOffsetDate(-3),
      outcome: 'N/A',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/purchase_order/DEMO-PO-0001/Quote_Q4410.pdf`,
      downloadUrl: '',
      fileName: 'HVAC_Quote_Q4410_Boiler_Overhaul.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 312400,
      notes: 'Itemised labour, burner control module, and commissioning combustion test.',
      uploadedBy: 'Devon Patel (Lead HVAC Engineer)',
      uploadedAt: formatDemoTimestamp(48).isoTimestamp,
      isLocalFallback: true,
    },
    {
      id: 'DEMO-DOC-INV-10',
      orgId: DEMO_COMPANY_RECORD.id,
      entityType: 'purchase_order',
      entityId: 'DEMO-PO-0002',
      assetId: demoLift?.id,
      assetCode: demoLift?.assetCode || 'LFT-01',
      building: demoLift?.building || 'London House',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'Specialist Lift Partner',
      category: 'invoice',
      title: 'Supplier Invoice INV-50922 — Passenger Lift Guide Shoe & Lock Replacement',
      certificateType: 'Contractor Invoice / Job Costing',
      certificateNumber: 'INV-50922',
      issuedDate: formatOffsetDate(-4),
      outcome: 'N/A',
      storagePath: `tenants/${DEMO_COMPANY_RECORD.id}/purchase_order/DEMO-PO-0002/INV-50922.pdf`,
      downloadUrl: '',
      fileName: 'Invoice_INV-50922_Lift_Remedial.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 229100,
      notes: 'Includes additional landing door interlock contact replaced during attendance (+£156 variance).',
      uploadedBy: 'Hannah Clarke (Compliance Lead)',
      uploadedAt: formatDemoTimestamp(80).isoTimestamp,
      isLocalFallback: true,
    },
  ];

  // Seed multi-frequency UK PPM regimes (e.g., Weekly In-House + 6M/Annual Specialist Contractor)
  const demoRegimeAssets: AssetItem[] = [];
  const seenRegimeAssetIds = new Set<string>();
  for (const candidate of [demoBoiler, demoFire, demoWater, demoLift]) {
    if (candidate && !seenRegimeAssetIds.has(candidate.id)) {
      seenRegimeAssetIds.add(candidate.id);
      demoRegimeAssets.push(candidate);
    }
  }
  const demoPpmRegimes: AssetPpmRegime[] = demoRegimeAssets.flatMap((asset) =>
    suggestDefaultRegimesForAsset(asset, DEMO_COMPANY_RECORD.id)
  );

  // Seed Phase 3 UK Nominal Cost Codes & 5 Realistic Demo Purchase Orders
  const demoCostCodes: CostCodeBudget[] = createDefaultUkCostCodes(DEMO_COMPANY_RECORD.id);
  const firstCallout = normalizedCallouts[0];
  const demoSecondAsset =
    assets.find(
      (a) =>
        !a.isVirtualParent &&
        a.id !== demoLift?.id &&
        a.id !== demoBoiler?.id &&
        (a.building === (demoLift?.building || 'London House') || /lift|boiler|pump|ahu/i.test(a.assetDescription))
    ) || demoBoiler;

  // Wire rich cross-module escalation links on the first two In-House Jobs so the 10-Module Visual Connection Map shines in demo mode
  if (personalJobs[0] && demoLift) {
    personalJobs[0] = {
      ...personalJobs[0],
      linkedAssetId: demoLift.id,
      linkedAssetCode: demoLift.assetCode,
      linkedBuilding: demoLift.building,
      linkedCalloutId: firstCallout?.id,
      linkedCalloutRef: firstCallout?.referenceNumber,
      linkedPoId: 'DEMO-PO-0002',
      linkedPoNumber: 'PO-2026-0002',
      linkedQuoteId: 'DEMO-QT-0003-V1',
      linkedContractorId: demoContractor2?.id,
      linkedContractorName: demoContractor2?.companyName || 'Specialist Lift Partner',
    };
  }
  if (personalJobs[1] && demoBoiler) {
    personalJobs[1] = {
      ...personalJobs[1],
      linkedAssetId: demoBoiler.id,
      linkedAssetCode: demoBoiler.assetCode,
      linkedBuilding: demoBoiler.building,
      linkedPoId: 'DEMO-PO-0001',
      linkedPoNumber: 'PO-2026-0001',
      linkedQuoteId: 'DEMO-QT-0001-V2',
      linkedContractorId: demoContractor1?.id,
      linkedContractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
    };
  }

  const demoPurchaseOrders: PurchaseOrderRecord[] = [
    {
      id: 'DEMO-PO-0001',
      orgId: DEMO_COMPANY_RECORD.id,
      poNumber: 'PO-2026-0001',
      isExternalPo: false,
      title: 'Commercial Boiler Burner Control PCB & Combustion Overhaul',
      description: 'Supply & fit replacement burner control module, gas valve solenoid check, and CP15 flue gas re-certification.',
      status: 'pending_approval',
      sourceType: 'asset',
      personalJobId: personalJobs[1]?.id,
      personalJobTitle: personalJobs[1]?.title,
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      costCodeId: 'cc-6300',
      costCodeLabel: '6300 - Heating, Boilers & HVAC',
      lineItems: [
        {
          id: 'li-1a',
          description: 'OEM Commercial Burner Control PCB & Ignition Electrode Kit',
          category: 'parts',
          quantity: 1,
          unitCost: 980,
          vatRate: 20,
        },
        {
          id: 'li-1b',
          description: 'Gas Safe Commercial Engineer Labour & Combustion Commissioning (6 hrs)',
          category: 'labour',
          quantity: 6,
          unitCost: 95,
          vatRate: 20,
        },
      ],
      netAmount: 1550,
      vatAmount: 310,
      grossAmount: 1860,
      quotedAmount: 1860,
      quoteDocumentId: 'DEMO-DOC-QUOTE-09',
      approvalThresholdExceeded: true,
      requestedBy: 'Devon Patel (Lead HVAC Engineer)',
      requestedAt: formatDemoTimestamp(36).isoTimestamp,
      notes: 'Exceeds £1,000 delegated spend threshold — awaiting Estates Manager sign-off.',
      updatedAt: formatDemoTimestamp(36).isoTimestamp,
    },
    {
      id: 'DEMO-PO-0002',
      orgId: DEMO_COMPANY_RECORD.id,
      poNumber: 'PO-2026-0002',
      isExternalPo: true,
      externalPoReference: 'FIN-88412',
      title: 'Passenger Lift Door Guide Shoes & LOLER Cat-B Advisory Rectification',
      description: 'Rectify SAFED LOLER advisory items on car & landing door guide assemblies.',
      internalNotes: 'Contractor agreed 10% loyalty discount on OEM guide shoes; verify landing lock invoice line before payment.',
      status: 'invoiced',
      sourceType: 'callout',
      personalJobId: personalJobs[0]?.id,
      personalJobTitle: personalJobs[0]?.title,
      quoteId: 'DEMO-QT-0003-V1',
      quoteNumber: 'QT-2026-0003',
      quoteVersion: 1,
      acceptedQuoteSnapshot: {
        quoteId: 'DEMO-QT-0003-V1',
        quoteNumber: 'QT-2026-0003',
        version: 1,
        title: 'Passenger Lift Door Guide Shoes & LOLER Cat-B Advisory Rectification',
        contractorId: demoContractor2?.id,
        contractorName: demoContractor2?.companyName || 'Specialist Lift Partner',
        netAmount: 740,
        vatAmount: 148,
        grossAmount: 888,
        clientGrossAmount: 976.8,
        validUntil: formatOffsetDate(14),
        leadTime: '2 working days',
        warrantyPeriod: '12 months LEIA warranty',
        lineItems: [
          {
            id: 'qt3-li-1',
            description: 'Lift Door Guide Shoe Replacement Kit (SKU-LFT-GS04)',
            category: 'parts',
            consumableId: 'SKU-LFT-GS04',
            quantity: 2,
            unitCost: 145,
            clientUnitPrice: 159.5,
            vatRate: 20,
          },
          {
            id: 'qt3-li-2',
            description: 'LEIA Lift Engineer Labour & LOLER Re-Test (5 hrs)',
            category: 'labour',
            quantity: 5,
            unitCost: 90,
            clientUnitPrice: 99,
            vatRate: 20,
          },
        ],
        acceptedBy: 'Marcus Reid (Estates Manager)',
        acceptedAt: formatDemoTimestamp(426).isoTimestamp,
      },
      calloutId: firstCallout?.id,
      calloutRef: firstCallout?.referenceNumber,
      assetId: demoLift?.id,
      assetCode: demoLift?.assetCode || 'LFT-01',
      additionalAssetIds: demoSecondAsset && demoSecondAsset.id !== demoLift?.id ? [demoSecondAsset.id] : undefined,
      assetCostAllocations:
        demoLift && demoSecondAsset && demoSecondAsset.id !== demoLift.id
          ? [
              {
                assetId: demoLift.id,
                assetCode: demoLift.assetCode,
                assetDescription: demoLift.assetDescription,
                building: demoLift.building,
                percent: 60,
                amountGbp: 532.8,
              },
              {
                assetId: demoSecondAsset.id,
                assetCode: demoSecondAsset.assetCode,
                assetDescription: demoSecondAsset.assetDescription,
                building: demoSecondAsset.building,
                percent: 40,
                amountGbp: 355.2,
              },
            ]
          : undefined,
      building: demoLift?.building || 'London House',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'Specialist Lift Partner',
      costCodeId: 'cc-6200',
      costCodeLabel: '6200 - Reactive Repairs & Callouts',
      lineItems: [
        {
          id: 'li-2a',
          description: 'Lift Door Guide Shoe Replacement Kit (SKU-LFT-GS04)',
          category: 'parts',
          consumableId: 'SKU-LFT-GS04',
          quantity: 2,
          unitCost: 145,
          vatRate: 20,
        },
        {
          id: 'li-2b',
          description: 'LEIA Lift Engineer Labour & LOLER Re-Test (5 hrs)',
          category: 'labour',
          quantity: 5,
          unitCost: 90,
          vatRate: 20,
        },
      ],
      netAmount: 740,
      vatAmount: 148,
      grossAmount: 888,
      clientGrossAmount: 976.8,
      quotedAmount: 888,
      invoicedGrossAmount: 1044,
      invoiceNumber: 'INV-50922',
      invoiceDate: formatOffsetDate(-4),
      poDocumentId: 'DEMO-DOC-PO-EXT-08',
      invoiceDocumentId: 'DEMO-DOC-INV-10',
      approvalThresholdExceeded: false,
      requestedBy: 'Hannah Clarke (Compliance Lead)',
      requestedAt: formatDemoTimestamp(430).isoTimestamp,
      approvedBy: 'Marcus Reid (Estates Manager)',
      approvedAt: formatDemoTimestamp(425).isoTimestamp,
      issuedAt: formatDemoTimestamp(420).isoTimestamp,
      notes: 'Invoice exceeds approved PO by £156 (+17.6%) due to extra landing lock contact replacement.',
      updatedAt: formatDemoTimestamp(80).isoTimestamp,
    },
    {
      id: 'DEMO-PO-0003',
      orgId: DEMO_COMPANY_RECORD.id,
      poNumber: 'PO-2026-0003',
      isExternalPo: false,
      title: 'L8 Legionella Calorifier Descale & UKAS Water Sampling',
      description: 'Scheduled 6-monthly calorifier inspection, sentinel outlet sampling, and TMV3 fail-safe checks.',
      status: 'paid',
      sourceType: 'ppm',
      assetId: demoWater?.id,
      assetCode: demoWater?.assetCode || 'WTR-01',
      building: demoWater?.building || 'William Goodenough House',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Water Hygiene UK Ltd',
      costCodeId: 'cc-6500',
      costCodeLabel: '6500 - Water Hygiene & L8 Legionella',
      lineItems: [
        {
          id: 'li-3a',
          description: 'L8 Calorifier Clean & UKAS Lab Legionella Sampling (6 outlets)',
          category: 'subcontractor',
          quantity: 1,
          unitCost: 620,
          vatRate: 20,
        },
      ],
      netAmount: 620,
      vatAmount: 124,
      grossAmount: 744,
      quotedAmount: 744,
      invoicedGrossAmount: 744,
      invoiceNumber: 'INV-L8-2041',
      invoiceDate: formatOffsetDate(-26),
      approvalThresholdExceeded: false,
      requestedBy: 'Hannah Clarke (Compliance Lead)',
      requestedAt: formatDemoTimestamp(960).isoTimestamp,
      approvedBy: 'Marcus Reid (Estates Manager)',
      approvedAt: formatDemoTimestamp(950).isoTimestamp,
      paidAt: formatDemoTimestamp(300).isoTimestamp,
      notes: 'Exact 3-way match verified and posted to Sage nominal 6500.',
      updatedAt: formatDemoTimestamp(300).isoTimestamp,
    },
    {
      id: 'DEMO-PO-0004',
      orgId: DEMO_COMPANY_RECORD.id,
      poNumber: 'PO-2026-0004',
      isExternalPo: false,
      title: 'BS 5839-1 6-Monthly Fire Alarm Servicing & Standby Battery Swap',
      description: '50% detector testing, panel standby battery load test, and BAFE compliance certification.',
      status: 'issued',
      sourceType: 'ppm',
      assetId: demoFire?.id,
      assetCode: demoFire?.assetCode || 'FIR-01',
      building: demoFire?.building || 'London House',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'BAFE Fire & Security Ltd',
      costCodeId: 'cc-6400',
      costCodeLabel: '6400 - Fire & Life Safety Systems',
      lineItems: [
        {
          id: 'li-4a',
          description: 'BS 5839-1 6-Monthly Panel & Zone Servicing',
          category: 'subcontractor',
          quantity: 1,
          unitCost: 390,
          vatRate: 20,
        },
        {
          id: 'li-4b',
          description: '2x 12V 17Ah Sealed Lead-Acid Panel Backup Batteries',
          category: 'parts',
          quantity: 2,
          unitCost: 45,
          vatRate: 20,
        },
      ],
      netAmount: 480,
      vatAmount: 96,
      grossAmount: 576,
      quotedAmount: 576,
      approvalThresholdExceeded: false,
      requestedBy: 'Marcus Reid (Estates Manager)',
      requestedAt: formatDemoTimestamp(140).isoTimestamp,
      approvedBy: 'Marcus Reid (Estates Manager)',
      approvedAt: formatDemoTimestamp(138).isoTimestamp,
      issuedAt: formatDemoTimestamp(136).isoTimestamp,
      updatedAt: formatDemoTimestamp(136).isoTimestamp,
    },
    {
      id: 'DEMO-PO-0005',
      orgId: DEMO_COMPANY_RECORD.id,
      poNumber: 'PO-2026-0005',
      isExternalPo: false,
      title: 'Main Switchgear Thermographic Survey & MCCB Terminal Torque',
      description: 'Out-of-hours infrared survey on main LV panel and busbar thermal check.',
      status: 'approved',
      sourceType: 'ppm',
      assetId: demoElec?.id,
      assetCode: demoElec?.assetCode || 'ELC-01',
      building: demoElec?.building || 'Mecklenburgh Square',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'NICEIC Electrical Services',
      costCodeId: 'cc-6100',
      costCodeLabel: '6100 - Statutory PPM Contracts',
      lineItems: [
        {
          id: 'li-5a',
          description: 'Out-of-Hours Attendance & Callout Fee',
          category: 'callout_fee',
          quantity: 1,
          unitCost: 160,
          vatRate: 20,
        },
        {
          id: 'li-5b',
          description: 'Thermographic Survey & NICEIC Report (Main LV Switchroom)',
          category: 'labour',
          quantity: 1,
          unitCost: 650,
          vatRate: 20,
        },
      ],
      netAmount: 810,
      vatAmount: 162,
      grossAmount: 972,
      quotedAmount: 972,
      approvalThresholdExceeded: false,
      requestedBy: 'Hannah Clarke (Compliance Lead)',
      requestedAt: formatDemoTimestamp(72).isoTimestamp,
      approvedBy: 'Marcus Reid (Estates Manager)',
      approvedAt: formatDemoTimestamp(65).isoTimestamp,
      updatedAt: formatDemoTimestamp(65).isoTimestamp,
    },
  ];

  // Seed Commercial Quotes (versioned v1 -> v2, multi-bid RFQ comparison, converted-to-PO snapshot, revision requested)
  const demoCommercialVisibilitySettings: CommercialVisibilitySettings = {
    ...createDefaultCommercialVisibilitySettings(DEMO_COMPANY_RECORD.id),
    defaultClientMarkupPct: 10,
    updatedBy: 'Marcus Reid (Estates Manager)',
  };

  const demoQuotes: ContractorQuote[] = [
    {
      id: 'DEMO-QT-0001-V1',
      orgId: DEMO_COMPANY_RECORD.id,
      quoteNumber: 'QT-2026-0001',
      quoteGroupId: 'QG-BLR-OVERHAUL-A',
      version: 1,
      supersededByQuoteId: 'DEMO-QT-0001-V2',
      rfqGroupId: 'RFQ-BLR-2026-01',
      title: 'Boiler #1 Burner Control PCB & Combustion Overhaul',
      scopeSummary: 'Initial estimate for burner control module swap and CP15 flue re-test.',
      internalNotes: 'Initial bid included weekend uplift — negotiated down to standard weekday hours in v2.',
      status: 'superseded',
      sourceType: 'asset',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      contractorEmail: demoContractor1?.email || 'quotes@hvacpartner.co.uk',
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      location: demoBoiler?.location || 'Basement Plant Room',
      magicLinkToken: 'c_demoRfqBoiler2026jamCol03',
      lineItems: [
        {
          id: 'qt1v1-1',
          description: 'OEM Commercial Burner Control PCB & Ignition Electrode Kit',
          category: 'parts',
          consumableId: 'SKU-BLR-PCB-500',
          quantity: 1,
          unitCost: 1080,
          clientUnitPrice: 1188,
          vatRate: 20,
        },
        {
          id: 'qt1v1-2',
          description: 'Gas Safe Engineer Labour (Weekend Rate, 6 hrs)',
          category: 'labour',
          quantity: 6,
          unitCost: 120,
          clientUnitPrice: 132,
          vatRate: 20,
        },
      ],
      netAmount: 1800,
      vatAmount: 360,
      retentionPercent: 5,
      retentionAmount: 90,
      grossAmount: 2070,
      clientNetAmount: 1980,
      clientVatAmount: 396,
      clientGrossAmount: 2277,
      validUntil: formatOffsetDate(21),
      leadTime: '5–7 working days',
      warrantyPeriod: '12 months parts & labour',
      attachmentFileName: 'HVAC_Quote_QT20260001_v1.pdf',
      submittedBy: 'Liam Walsh (Contractor Portal)',
      submittedAt: formatDemoTimestamp(76).isoTimestamp,
      lockedAt: formatDemoTimestamp(44).isoTimestamp,
      updatedAt: formatDemoTimestamp(44).isoTimestamp,
    },
    {
      id: 'DEMO-QT-0001-V2',
      orgId: DEMO_COMPANY_RECORD.id,
      quoteNumber: 'QT-2026-0001',
      quoteGroupId: 'QG-BLR-OVERHAUL-A',
      version: 2,
      rfqGroupId: 'RFQ-BLR-2026-01',
      title: 'Boiler #1 Burner Control PCB & Combustion Overhaul',
      scopeSummary:
        'Revised weekday rate: OEM burner PCB, ignition electrode kit, 6 hrs Gas Safe commissioning, and CP15 safety certificate.',
      internalNotes: 'Preferred incumbent contractor; 5% defects retention held for 60 days post-commissioning.',
      status: 'submitted',
      sourceType: 'asset',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      contractorEmail: demoContractor1?.email || 'quotes@hvacpartner.co.uk',
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      location: demoBoiler?.location || 'Basement Plant Room',
      magicLinkToken: 'c_demoRfqBoiler2026jamCol03',
      lineItems: [
        {
          id: 'qt1v2-1',
          description: 'OEM Commercial Burner Control PCB & Ignition Electrode Kit',
          category: 'parts',
          consumableId: 'SKU-BLR-PCB-500',
          quantity: 1,
          unitCost: 960,
          clientUnitPrice: 1056,
          vatRate: 20,
        },
        {
          id: 'qt1v2-2',
          description: 'Gas Safe Commercial Engineer Labour & CP15 Commissioning (6 hrs)',
          category: 'labour',
          quantity: 6,
          unitCost: 92,
          clientUnitPrice: 101.2,
          vatRate: 20,
        },
        {
          id: 'qt1v2-3',
          description: 'Plant Room Attendance & Combustion Analyser Calibration',
          category: 'callout_fee',
          quantity: 1,
          unitCost: 85,
          clientUnitPrice: 93.5,
          vatRate: 20,
        },
      ],
      netAmount: 1597,
      vatAmount: 319.4,
      retentionPercent: 5,
      retentionAmount: 79.85,
      grossAmount: 1836.55,
      clientNetAmount: 1756.7,
      clientVatAmount: 351.34,
      clientGrossAmount: 2020.21,
      validUntil: formatOffsetDate(26),
      leadTime: '3–4 working days',
      warrantyPeriod: '24 months OEM parts & labour',
      attachmentFileName: 'HVAC_Quote_QT20260001_v2_Revised.pdf',
      ramsFileName: 'GasSafe_RAMS_Boiler_Overhaul_2026.pdf',
      submittedBy: 'Liam Walsh (Contractor Portal)',
      submittedAt: formatDemoTimestamp(42).isoTimestamp,
      updatedAt: formatDemoTimestamp(42).isoTimestamp,
    },
    {
      id: 'DEMO-QT-0002-V1',
      orgId: DEMO_COMPANY_RECORD.id,
      quoteNumber: 'QT-2026-0002',
      quoteGroupId: 'QG-BLR-OVERHAUL-B',
      version: 1,
      rfqGroupId: 'RFQ-BLR-2026-01',
      title: 'Boiler #1 Burner Control PCB & Combustion Overhaul (Competing Bid)',
      scopeSummary:
        'Supply and install replacement burner PCB, solenoid test, full flue gas combustion sign-off, 12-month parts warranty.',
      internalNotes: 'Competing bid for multi-bid governance check — £138 higher than incumbent v2.',
      status: 'submitted',
      sourceType: 'asset',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'Thermatech Commercial Heating',
      contractorEmail: demoContractor2?.email || 'tenders@thermatech.co.uk',
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      location: demoBoiler?.location || 'Basement Plant Room',
      lineItems: [
        {
          id: 'qt2v1-1',
          description: 'OEM Burner Control Module & Gas Valve Solenoid Kit',
          category: 'parts',
          consumableId: 'SKU-BLR-PCB-500',
          quantity: 1,
          unitCost: 1020,
          clientUnitPrice: 1122,
          vatRate: 20,
        },
        {
          id: 'qt2v1-2',
          description: 'Lead Commercial Heating Engineer & Mate (6 hrs)',
          category: 'labour',
          quantity: 6,
          unitCost: 105,
          clientUnitPrice: 115.5,
          vatRate: 20,
        },
        {
          id: 'qt2v1-3',
          description: 'Site Mobilisation & CP15 Certification',
          category: 'callout_fee',
          quantity: 1,
          unitCost: 110,
          clientUnitPrice: 121,
          vatRate: 20,
        },
      ],
      netAmount: 1760,
      vatAmount: 352,
      retentionPercent: 5,
      retentionAmount: 88,
      grossAmount: 2024,
      clientNetAmount: 1936,
      clientVatAmount: 387.2,
      clientGrossAmount: 2226.4,
      validUntil: formatOffsetDate(19),
      leadTime: '5–7 working days',
      warrantyPeriod: '12 months parts & labour',
      attachmentFileName: 'Thermatech_Bid_QT20260002_v1.pdf',
      ramsFileName: 'Thermatech_RAMS_PlantRoom.pdf',
      submittedBy: 'Sonia Alverez (Contractor Portal)',
      submittedAt: formatDemoTimestamp(30).isoTimestamp,
      updatedAt: formatDemoTimestamp(30).isoTimestamp,
    },
    {
      id: 'DEMO-QT-0003-V1',
      orgId: DEMO_COMPANY_RECORD.id,
      quoteNumber: 'QT-2026-0003',
      quoteGroupId: 'QG-LFT-SHOES',
      version: 1,
      title: 'Passenger Lift Door Guide Shoes & LOLER Cat-B Advisory Rectification',
      scopeSummary: 'Replace worn car/landing door guide shoes and verify LOLER compliance.',
      internalNotes: 'Converted directly to PO-2026-0002; contractor subsequently invoiced +£156 extra lock contact.',
      status: 'converted_to_po',
      sourceType: 'callout',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'Specialist Lift Partner',
      assetId: demoLift?.id,
      assetCode: demoLift?.assetCode || 'LFT-01',
      building: demoLift?.building || 'London House',
      calloutId: firstCallout?.id,
      calloutRef: firstCallout?.referenceNumber,
      linkedPoId: 'DEMO-PO-0002',
      linkedPoNumber: 'PO-2026-0002',
      lineItems: [
        {
          id: 'qt3-li-1',
          description: 'Lift Door Guide Shoe Replacement Kit (SKU-LFT-GS04)',
          category: 'parts',
          consumableId: 'SKU-LFT-GS04',
          quantity: 2,
          unitCost: 145,
          clientUnitPrice: 159.5,
          vatRate: 20,
        },
        {
          id: 'qt3-li-2',
          description: 'LEIA Lift Engineer Labour & LOLER Re-Test (5 hrs)',
          category: 'labour',
          quantity: 5,
          unitCost: 90,
          clientUnitPrice: 99,
          vatRate: 20,
        },
      ],
      netAmount: 740,
      vatAmount: 148,
      grossAmount: 888,
      clientNetAmount: 814,
      clientVatAmount: 162.8,
      clientGrossAmount: 976.8,
      validUntil: formatOffsetDate(14),
      leadTime: '2 working days',
      warrantyPeriod: '12 months LEIA warranty',
      submittedBy: 'Specialist Lift Partner (Contractor Portal)',
      submittedAt: formatDemoTimestamp(440).isoTimestamp,
      customerDecisionBy: 'Marcus Reid (Estates Manager)',
      customerDecisionAt: formatDemoTimestamp(426).isoTimestamp,
      customerDecisionNotes: 'Approved for immediate LOLER advisory clearance.',
      lockedAt: formatDemoTimestamp(426).isoTimestamp,
      updatedAt: formatDemoTimestamp(426).isoTimestamp,
    },
    {
      id: 'DEMO-QT-0004-V1',
      orgId: DEMO_COMPANY_RECORD.id,
      quoteNumber: 'QT-2026-0004',
      quoteGroupId: 'QG-WTR-TMV3',
      version: 1,
      title: 'William Goodenough House — TMV3 Fail-Safe Mixing Valve Batch Replacement (8 Units)',
      scopeSummary: 'Supply, install, and commission 8x WRAS TMV3 thermostatic mixing valves with L8 logbook sign-off.',
      internalNotes: 'Customer approved commercial total — ready for 1-click PO conversion.',
      status: 'approved',
      sourceType: 'ppm',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Water Hygiene UK Ltd',
      assetId: demoWater?.id,
      assetCode: demoWater?.assetCode || 'WTR-01',
      building: demoWater?.building || 'William Goodenough House',
      ppmRegimeId: demoPpmRegimes[0]?.id,
      ppmRegimeName: demoPpmRegimes[0]?.regimeName,
      lineItems: [
        {
          id: 'qt4-li-1',
          description: 'WRAS Approved TMV3 Thermostatic Mixing Valve 15mm',
          category: 'parts',
          consumableId: 'SKU-WTR-TMV3-15',
          quantity: 8,
          unitCost: 68,
          clientUnitPrice: 74.8,
          vatRate: 20,
        },
        {
          id: 'qt4-li-2',
          description: 'Water Hygiene Technician Installation & Thermal Balancing (6 hrs)',
          category: 'labour',
          quantity: 6,
          unitCost: 75,
          clientUnitPrice: 82.5,
          vatRate: 20,
        },
      ],
      netAmount: 994,
      vatAmount: 198.8,
      grossAmount: 1192.8,
      clientNetAmount: 1093.4,
      clientVatAmount: 218.68,
      clientGrossAmount: 1312.08,
      validUntil: formatOffsetDate(18),
      leadTime: '4 working days',
      warrantyPeriod: '24 months WRAS parts',
      ramsFileName: 'L8_TMV3_Install_RAMS.pdf',
      submittedBy: 'Callum Reid (Contractor Portal)',
      submittedAt: formatDemoTimestamp(60).isoTimestamp,
      customerDecisionBy: 'Hannah Clarke (Compliance Lead)',
      customerDecisionAt: formatDemoTimestamp(18).isoTimestamp,
      customerDecisionNotes: 'Approved by Facilities Committee — proceed to PO issue.',
      lockedAt: formatDemoTimestamp(18).isoTimestamp,
      updatedAt: formatDemoTimestamp(18).isoTimestamp,
    },
    {
      id: 'DEMO-QT-0005-V1',
      orgId: DEMO_COMPANY_RECORD.id,
      quoteNumber: 'QT-2026-0005',
      quoteGroupId: 'QG-ELC-SURGE',
      version: 1,
      title: 'Main LV Switchboard Type 1+2 Surge Protection Upgrade',
      scopeSummary: 'Install modular SPD assembly in Mecklenburgh Square main distribution panel.',
      internalNotes: 'Need revised pricing splitting out-of-hours shutdown labour from hardware.',
      status: 'revision_requested',
      sourceType: 'asset',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'NICEIC Electrical Services',
      assetId: demoElec?.id,
      assetCode: demoElec?.assetCode || 'ELC-01',
      building: demoElec?.building || 'Mecklenburgh Square',
      lineItems: [
        {
          id: 'qt5-li-1',
          description: 'Type 1+2 3-Phase Surge Protection Device Assembly',
          category: 'parts',
          consumableId: 'SKU-ELC-SPD-3P',
          quantity: 1,
          unitCost: 480,
          clientUnitPrice: 528,
          vatRate: 20,
        },
        {
          id: 'qt5-li-2',
          description: 'Out-of-Hours Isolation & NICEIC Minor Works Testing (4 hrs)',
          category: 'labour',
          quantity: 4,
          unitCost: 115,
          clientUnitPrice: 126.5,
          vatRate: 20,
        },
      ],
      netAmount: 940,
      vatAmount: 188,
      grossAmount: 1128,
      clientNetAmount: 1034,
      clientVatAmount: 206.8,
      clientGrossAmount: 1240.8,
      validUntil: formatOffsetDate(5),
      leadTime: '7–10 working days',
      warrantyPeriod: '12 months NICEIC workmanship',
      submittedBy: 'NICEIC Electrical Services (Contractor Portal)',
      submittedAt: formatDemoTimestamp(96).isoTimestamp,
      customerDecisionBy: 'Marcus Reid (Estates Manager)',
      customerDecisionAt: formatDemoTimestamp(24).isoTimestamp,
      revisionRequestReason:
        'Please re-quote for a Friday 06:00 shutdown window to remove the weekend overtime uplift and attach NICEIC isolation RAMS.',
      updatedAt: formatDemoTimestamp(24).isoTimestamp,
    },
  ];

  // Seed Phase 4: Active Magic-Link Contractor Portal Tokens & Pending Estates Review Submissions
  const demoContractorLinks: ContractorMagicLink[] = [
    {
      token: 'c_demoRfqBoiler2026jamCol03',
      orgId: DEMO_COMPANY_RECORD.id,
      companyName: DEMO_COMPANY_RECORD.name,
      scopeType: 'rfq_quote',
      status: 'active',
      expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      contractorEmail: demoContractor1?.email || 'quotes@hvacpartner.co.uk',
      rfqGroupId: 'RFQ-BLR-2026-01',
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      assetDescription: demoBoiler?.assetDescription || 'Primary Condensing Gas Boiler #1',
      building: demoBoiler?.building || 'London House',
      location: demoBoiler?.location || 'Basement Main Plant Room',
      title: 'RFQ: Commercial Boiler #1 Burner Control PCB & Combustion Overhaul',
      jobBrief:
        'Boiler #1 logged intermittent flame-failure lockouts during morning peak demand. Please submit an itemised quote covering OEM burner control PCB, ignition electrodes, Gas Safe labour, and CP15 combustion re-certification.',
      siteRules:
        'Sign in at London House Main Reception (photo ID required). Gas Safe & Hot Work permit must be signed off by Estates before isolation. Weekday attendance 07:30–16:30 preferred.',
      complianceWarnings: [
        'Public & Employers Liability Insurance (£10M) expires in 24 days — upload renewed schedule alongside your quote or RAMS.',
      ],
      instructions:
        'Provide itemised labour, parts/SKU, and call-out breakdown with VAT rate and quote validity date. Attach PDF quotation and task-specific RAMS.',
      allowedSubmissions: ['quote', 'certificate'],
      createdBy: 'Marcus Reid (Estates Manager)',
      createdAt: formatDemoTimestamp(80).isoTimestamp,
      updatedAt: formatDemoTimestamp(42).isoTimestamp,
    },
    {
      token: 'c_demoFirePo2026jamCollege01',
      orgId: DEMO_COMPANY_RECORD.id,
      companyName: DEMO_COMPANY_RECORD.name,
      scopeType: 'purchase_order',
      status: 'active',
      expiresAt: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000).toISOString(),
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'BAFE Fire & Security Ltd',
      contractorEmail: demoContractor2?.email || 'service@bafefire.co.uk',
      purchaseOrderId: 'DEMO-PO-0004',
      poNumber: 'PO-2026-0004',
      poGrossAmount: 576,
      assetId: demoFire?.id,
      assetCode: demoFire?.assetCode || 'FIR-01',
      assetDescription: demoFire?.assetDescription || 'Main Addressable Fire Alarm Panel',
      building: demoFire?.building || 'London House',
      location: demoFire?.location || 'Ground Floor Reception',
      title: 'BS 5839-1 6-Monthly Fire Alarm Servicing & Standby Battery Swap',
      instructions:
        'Sign in at Reception for plant room keys. Upload your signed BS 5839-1 certificate and final VAT invoice here once commissioning tests complete.',
      allowedSubmissions: ['attendance_eta', 'quote', 'certificate', 'invoice'],
      createdBy: 'Marcus Reid (Estates Manager)',
      createdAt: formatDemoTimestamp(135).isoTimestamp,
      updatedAt: formatDemoTimestamp(135).isoTimestamp,
    },
    {
      token: 'c_demoInsRenew2026jamCol02',
      orgId: DEMO_COMPANY_RECORD.id,
      companyName: DEMO_COMPANY_RECORD.name,
      scopeType: 'compliance_renewal',
      status: 'active',
      expiresAt: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000).toISOString(),
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      contractorEmail: demoContractor1?.email || 'compliance@hvacpartner.co.uk',
      title: 'Annual Public Liability Insurance (£10M), SafeContractor & RAMS Renewal',
      instructions:
        'Your current £10M Public & Employers Liability policy expires in 24 days. Please upload your renewed policy schedule and updated RAMS.',
      allowedSubmissions: ['certificate'],
      createdBy: 'Hannah Clarke (Compliance Lead)',
      createdAt: formatDemoTimestamp(48).isoTimestamp,
      updatedAt: formatDemoTimestamp(48).isoTimestamp,
    },
  ];

  const demoContractorSubmissions: ContractorPortalSubmission[] = [
    {
      id: 'DEMO-CSUB-RFQ-QUOTE-03',
      token: 'c_demoRfqBoiler2026jamCol03',
      orgId: DEMO_COMPANY_RECORD.id,
      scopeType: 'rfq_quote',
      submissionType: 'quote',
      rfqGroupId: 'RFQ-BLR-2026-01',
      contractorId: demoContractor1?.id,
      contractorName: demoContractor1?.companyName || 'Approved HVAC Specialist',
      submittedByName: 'Liam Walsh (Commercial Contracts Manager)',
      submittedByEmail: demoContractor1?.email || 'quotes@hvacpartner.co.uk',
      submittedAt: formatDemoTimestamp(10).isoTimestamp,
      assetId: demoBoiler?.id,
      assetCode: demoBoiler?.assetCode || 'BLR-01',
      building: demoBoiler?.building || 'London House',
      quotedGrossAmount: 1836.55,
      quoteValidUntil: formatOffsetDate(26),
      quoteRetentionPercent: 5,
      quoteVersion: 2,
      quoteGroupId: 'QG-BLR-OVERHAUL-A',
      quoteLineItems: [
        {
          id: 'sub-qt-1',
          description: 'OEM Commercial Burner Control PCB & Ignition Electrode Kit',
          category: 'parts',
          consumableId: 'SKU-BLR-PCB-500',
          quantity: 1,
          unitCost: 960,
          vatRate: 20,
        },
        {
          id: 'sub-qt-2',
          description: 'Gas Safe Commercial Engineer Labour & CP15 Commissioning (6 hrs)',
          category: 'labour',
          quantity: 6,
          unitCost: 92,
          vatRate: 20,
        },
        {
          id: 'sub-qt-3',
          description: 'Plant Room Attendance & Combustion Analyser Calibration',
          category: 'callout_fee',
          quantity: 1,
          unitCost: 85,
          vatRate: 20,
        },
      ],
      fileName: 'HVAC_Quote_QT20260001_v2_Revised.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 342100,
      storagePath: `contractor_portal/${DEMO_COMPANY_RECORD.id}/c_demoRfqBoiler2026jamCol03/HVAC_Quote_v2.pdf`,
      downloadUrl: '',
      ramsFileName: 'GasSafe_RAMS_Boiler_Overhaul_2026.pdf',
      ramsStoragePath: `contractor_portal/${DEMO_COMPANY_RECORD.id}/c_demoRfqBoiler2026jamCol03/GasSafe_RAMS.pdf`,
      ramsDownloadUrl: '',
      isLocalFallback: true,
      notes: 'Revised weekday pricing with 5% retention and task-specific Gas Safe RAMS attached.',
      reviewStatus: 'pending_review',
      updatedAt: formatDemoTimestamp(10).isoTimestamp,
    },
    {
      id: 'DEMO-CSUB-FIRE-CERT-01',
      token: 'c_demoFirePo2026jamCollege01',
      orgId: DEMO_COMPANY_RECORD.id,
      scopeType: 'purchase_order',
      submissionType: 'certificate',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'BAFE Fire & Security Ltd',
      submittedByName: 'Callum Brooks (Lead Fire Technician)',
      submittedByEmail: demoContractor2?.email || 'service@bafefire.co.uk',
      submittedAt: formatDemoTimestamp(6).isoTimestamp,
      purchaseOrderId: 'DEMO-PO-0004',
      poNumber: 'PO-2026-0004',
      assetId: demoFire?.id,
      assetCode: demoFire?.assetCode || 'FIR-01',
      building: demoFire?.building || 'London House',
      documentCategory: 'statutory_certificate',
      certificateType: 'Fire Alarm Inspection & Servicing (BS 5839)',
      certificateNumber: 'BAFE-5839-2026-4418',
      issuedDate: formatOffsetDate(0),
      expiryDate: formatOffsetDate(182),
      outcome: 'Pass',
      fileName: 'BS5839_1_6Monthly_Fire_Service_Cert_2026.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 492300,
      storagePath: `contractor_portal/${DEMO_COMPANY_RECORD.id}/c_demoFirePo2026jamCollege01/BS5839_2026.pdf`,
      downloadUrl: '',
      isLocalFallback: true,
      notes: 'All 68 devices tested satisfactory. 2x 12V 17Ah backup batteries replaced and load-tested.',
      reviewStatus: 'pending_review',
      updatedAt: formatDemoTimestamp(6).isoTimestamp,
    },
    {
      id: 'DEMO-CSUB-FIRE-INV-02',
      token: 'c_demoFirePo2026jamCollege01',
      orgId: DEMO_COMPANY_RECORD.id,
      scopeType: 'purchase_order',
      submissionType: 'invoice',
      contractorId: demoContractor2?.id,
      contractorName: demoContractor2?.companyName || 'BAFE Fire & Security Ltd',
      submittedByName: 'Claire Evans (Accounts Receivable)',
      submittedByEmail: 'accounts@bafefire.co.uk',
      submittedAt: formatDemoTimestamp(4).isoTimestamp,
      purchaseOrderId: 'DEMO-PO-0004',
      poNumber: 'PO-2026-0004',
      assetId: demoFire?.id,
      assetCode: demoFire?.assetCode || 'FIR-01',
      building: demoFire?.building || 'London House',
      invoicedGrossAmount: 576,
      invoiceNumber: 'INV-BAFE-7741',
      invoiceDate: formatOffsetDate(0),
      fileName: 'Invoice_INV-BAFE-7741_PO-2026-0004.pdf',
      contentType: 'application/pdf',
      fileSizeBytes: 174800,
      storagePath: `contractor_portal/${DEMO_COMPANY_RECORD.id}/c_demoFirePo2026jamCollege01/INV-BAFE-7741.pdf`,
      downloadUrl: '',
      isLocalFallback: true,
      notes: 'Exact match to PO-2026-0004 (£480.00 net + £96.00 VAT = £576.00 gross). 30-day terms.',
      reviewStatus: 'pending_review',
      updatedAt: formatDemoTimestamp(4).isoTimestamp,
    },
  ];

  // Enrich the public Interactive Live Demo with a full working calendar year of PPMs,
  // year-round call-outs & reactive jobs, grouped Asset 360 lifecycle data, and contractor contracts
  const enrichedDemo = buildWorkingYearEnrichmentForCompany({
    company: DEMO_COMPANY_RECORD,
    existingUsers: [],
    existingContractors: contractors,
    existingAssets: enrichedAssets,
    existingCallouts: normalizedCallouts,
    existingReactiveJobs: normalizedReactiveJobs,
    existingPpmRegimes: demoPpmRegimes,
    existingPurchaseOrders: demoPurchaseOrders,
    existingCostCodes: demoCostCodes,
    existingDocuments: demoDocuments,
    existingChangeLogs: changeLogs,
  });

  const demoExtinguishers: AssetItem[] = [
    {
      id: 'GC-LH-FE-01',
      assetCode: 'GC-LH-FE-01',
      assetDescription: '6kg CO2 Fire Extinguisher - Ground Floor Main Reception',
      building: 'London House',
      location: 'Ground Floor Main Reception',
      assetSystem: 'Fire & Life Safety',
      assetStatus: 'Active',
      assetGroup: 'Physical Asset',
      isVirtualParent: false,
      assetQuantity: 1,
      sfg20Tier: 'Statutory',
      sfg20Code: 'FIRE',
      bsriaRisk: 'High',
      ppmFrequency: 'Annual',
      lastCompletedDate: formatOffsetDate(-340),
      nextDueDate: formatOffsetDate(25),
      assignedTo: 'Chubb Fire & Security UK',
      manufacturer: 'Chubb',
      modelNumber: 'CO2-6KG-BSEN3',
      serialNumber: 'SN-CHUBB-CO2-9101',
      installDate: '2022-03-10',
      expectedLifeYears: 10,
      replacementCost: 145,
      orgId: DEMO_COMPANY_RECORD.id,
      updatedAt: '2026-01-10T09:00:00.000Z',
    },
    {
      id: 'GC-LH-FE-02',
      assetCode: 'GC-LH-FE-02',
      assetDescription: '6kg CO2 Fire Extinguisher - Level 1 Comms & Riser Cupboard',
      building: 'London House',
      location: 'Level 1 Comms & Riser Cupboard',
      assetSystem: 'Fire & Life Safety',
      assetStatus: 'Active',
      assetGroup: 'Physical Asset',
      isVirtualParent: false,
      assetQuantity: 1,
      sfg20Tier: 'Statutory',
      sfg20Code: 'FIRE',
      bsriaRisk: 'High',
      ppmFrequency: 'Annual',
      lastCompletedDate: formatOffsetDate(-375),
      nextDueDate: formatOffsetDate(-10), // Overdue SFG20 Statutory Red exception for group worst-case roll-up
      assignedTo: 'Chubb Fire & Security UK',
      manufacturer: 'Chubb',
      modelNumber: 'CO2-6KG-BSEN3',
      serialNumber: 'SN-CHUBB-CO2-9102',
      installDate: '2022-03-10',
      expectedLifeYears: 10,
      replacementCost: 145,
      orgId: DEMO_COMPANY_RECORD.id,
      updatedAt: '2026-01-10T09:00:00.000Z',
    },
    {
      id: 'GC-LH-FE-03',
      assetCode: 'GC-LH-FE-03',
      assetDescription: '6kg CO2 Fire Extinguisher - Basement Main Plantroom Entry',
      building: 'London House',
      location: 'Basement Main Plantroom Entry',
      assetSystem: 'Fire & Life Safety',
      assetStatus: 'Active',
      assetGroup: 'Physical Asset',
      isVirtualParent: false,
      assetQuantity: 1,
      sfg20Tier: 'Statutory',
      sfg20Code: 'FIRE',
      bsriaRisk: 'High',
      ppmFrequency: 'Annual',
      lastCompletedDate: formatOffsetDate(-340),
      nextDueDate: formatOffsetDate(25),
      assignedTo: 'Chubb Fire & Security UK',
      manufacturer: 'Chubb',
      modelNumber: 'CO2-6KG-BSEN3',
      serialNumber: 'SN-CHUBB-CO2-9103',
      installDate: '2022-03-10',
      expectedLifeYears: 10,
      replacementCost: 145,
      orgId: DEMO_COMPANY_RECORD.id,
      updatedAt: '2026-01-10T09:00:00.000Z',
    },
    {
      id: 'GC-LH-FE-04',
      assetCode: 'GC-LH-FE-04',
      // Intentional subtle typo ("Extingusher") so admins can test 1-click Typo Alias Merge in Same-Name grouping
      assetDescription: '6kg CO2 Fire Extingusher - Level 3 Plant Landing',
      building: 'London House',
      location: 'Level 3 Plant Landing',
      assetSystem: 'Fire & Life Safety',
      assetStatus: 'Active',
      assetGroup: 'Physical Asset',
      isVirtualParent: false,
      assetQuantity: 1,
      sfg20Tier: 'Statutory',
      sfg20Code: 'FIRE',
      bsriaRisk: 'High',
      ppmFrequency: 'Annual',
      lastCompletedDate: formatOffsetDate(-340),
      nextDueDate: formatOffsetDate(25),
      assignedTo: 'Chubb Fire & Security UK',
      manufacturer: 'Chubb',
      modelNumber: 'CO2-6KG-BSEN3',
      serialNumber: 'SN-CHUBB-CO2-9104',
      installDate: '2022-03-10',
      expectedLifeYears: 10,
      replacementCost: 145,
      orgId: DEMO_COMPANY_RECORD.id,
      updatedAt: '2026-01-10T09:00:00.000Z',
    },
  ];

  const finalDemoAssets = [
    ...enrichedDemo.assets,
    ...demoExtinguishers.filter((fe) => !enrichedDemo.assets.some((a) => a.id === fe.id)),
  ];

  const boilerIds = finalDemoAssets
    .filter((a) => !a.isVirtualParent && /hamworthy.*boiler/i.test(a.assetDescription))
    .map((a) => a.id);

  const demoExplicitGroups: ExplicitAssetGroup[] = [
    {
      id: 'GRP-LH-BOILER-BANK',
      orgId: DEMO_COMPANY_RECORD.id,
      name: 'London House Modular Boiler Bank',
      code: 'GRP-BLR-LH',
      building: 'London House',
      location: 'Basement Main Plant Room',
      assetSystem: 'Heating, Ventilation, Air Conditioning & Mechanical',
      assetIds: boilerIds,
      autoMatchRules: {
        building: 'London House',
        category: 'Heating, Ventilation, Air Conditioning & Mechanical',
        normalizedName: 'hamworthy wessex modumax modular gas condensing boiler',
      },
      installDate: '2016-09-12',
      expectedLifeYears: 15,
      warrantyExpiry: '2026-09-12',
      midLifeOverhaulDate: '2024-04-15',
      notes: 'Auto-matches all London House Hamworthy ModuMax modular boilers alongside manual members.',
      createdAt: '2025-01-15T09:00:00.000Z',
      updatedAt: '2026-02-01T09:00:00.000Z',
      createdBy: DEMO_USER_DISPLAY_NAME,
    },
  ];

  const demoAliasRules: AssetNameAliasRule[] = [];

  return {
    assets: finalDemoAssets,
    contractors: enrichedDemo.contractors,
    callouts: enrichedDemo.callouts,
    reactiveJobs: enrichedDemo.reactiveJobs,
    personalJobs,
    changeLogs: enrichedDemo.changeLogs,
    documents: enrichedDemo.documents,
    ppmRegimes: enrichedDemo.ppmRegimes,
    purchaseOrders: enrichedDemo.purchaseOrders,
    quotes: demoQuotes,
    commercialVisibilitySettings: demoCommercialVisibilitySettings,
    costCodes: enrichedDemo.costCodes,
    contractorLinks: demoContractorLinks,
    contractorSubmissions: demoContractorSubmissions,
    explicitGroups: demoExplicitGroups,
    aliasRules: demoAliasRules,
  };
}

export const DEMO_PREVIEW_COUNTS: DemoPreviewCounts = computeDemoPreviewCounts(
  buildGoodenoughDemoBundle()
);

