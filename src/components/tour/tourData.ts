export interface TourStepMeta {
  id: string;
  stepNumber: number;
  pillar: 'Fast' | 'Clean' | 'Solid Workflow';
  shortTitle: string;
  title: string;
  subtitle: string;
  durationHint: string;
  highlights: string[];
}

export const PRODUCT_TOUR_STEPS: TourStepMeta[] = [
  {
    id: 'ppm-planner',
    stepNumber: 1,
    pillar: 'Fast',
    shortTitle: 'SFG20 Planner',
    title: '52-Week SFG20 Planner & Clean Asset Register',
    subtitle:
      'Filter hundreds of statutory and operational assets with zero page reloads. Click any scheduled week cell below to sign off a service visit and watch compliance update immediately.',
    durationHint: '10 sec',
    highlights: [
      'Collapsible-by-default filter drawers keep your plant register fast and uncluttered',
      'SFG20 statutory schedules with month-aware 3-stage PPM status steppers',
      'One-click completion automatically rolls forward the next due date',
    ],
  },
  {
    id: 'qr-reporter',
    stepNumber: 2,
    pillar: 'Fast',
    shortTitle: 'QR Fault Intake',
    title: 'Zero-Login Public QR Fault Reporter',
    subtitle:
      'Stick a printable QR label on any plant item or room door. Staff or occupants scan with their camera and submit a reactive fault in under 20 seconds—no account or app install.',
    durationHint: '10 sec',
    highlights: [
      'Auto-fills exact building, floor, and asset ID directly from the QR label',
      'Zero accounts or password friction for building occupants and duty staff',
      'Routes straight into the reactive triage queue with live Job Status Steppers',
    ],
  },
  {
    id: 'offline-pin',
    stepNumber: 3,
    pillar: 'Solid Workflow',
    shortTitle: 'Offline PWA & PIN',
    title: 'Offline Engineer Job Card & 6-Digit PIN Login',
    subtitle:
      'Technicians unlock their mobile queue in two seconds with a 6-digit PIN while managers keep Google Sign-In. Toggle offline mode below to test basement work with instant sync.',
    durationHint: '10 sec',
    highlights: [
      'Frictionless 6-digit PIN field login with zero password-reset bottlenecks',
      'Installable PWA captures checklists and timers offline in basements and plant rooms',
      'Queues local changes automatically and syncs the moment signal returns',
    ],
  },
  {
    id: 'remedial-lifecycle',
    stepNumber: 4,
    pillar: 'Solid Workflow',
    shortTitle: 'Job Lifecycles',
    title: 'Visual Job Status Steppers & Remedial Audit Trail',
    subtitle:
      'Every reactive job, PPM, callout, and remedial work order displays a clear visual status stepper from initial flag through contractor verification and permanent sign-off.',
    durationHint: '10 sec',
    highlights: [
      'Unified visual status steppers across Home, Reactives, PPMs, Callouts, and My Jobs',
      'Instant amber On Hold and red Overdue clarity without cluttered status walls',
      'Immutable timestamped audit trail linked directly to the parent plant asset',
    ],
  },
  {
    id: 'nav-and-po',
    stepNumber: 5,
    pillar: 'Clean',
    shortTitle: 'Custom Nav & POs',
    title: 'Drag-and-Drop Navigation & PO Cost Tracking',
    subtitle:
      'Keep your workspace calm by arranging your own top navigation bar, and track contractor Purchase Orders directly against jobs without juggling separate finance spreadsheets.',
    durationHint: '10 sec',
    highlights: [
      'Drag and drop sections between your Main Top Bar and More Dropdown Menu',
      'Link every Purchase Order straight to its job reference, asset, and contractor',
      'Self-serve Data Hub imports/exports and transparent Stripe per-seat billing',
    ],
  },
];

export interface TourPpmAssetRow {
  id: string;
  assetCode: string;
  assetName: string;
  building: string;
  sfg20Code: string;
  statutory: boolean;
  frequency: string;
  contractor: string;
  weeks: Record<number, 'completed' | 'scheduled' | 'due'>;
}

export const TOUR_PPM_WEEKS = [1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49] as const;

export const INITIAL_TOUR_PPM_ROWS: TourPpmAssetRow[] = [
  {
    id: 'ppm-1',
    assetCode: 'BLR-NW-01',
    assetName: 'Main Gas Boiler #1 (450kW)',
    building: 'North Wing',
    sfg20Code: '05-01',
    statutory: true,
    frequency: 'Quarterly',
    contractor: 'Apex Mechanical Ltd',
    weeks: { 1: 'completed', 13: 'completed', 25: 'due', 37: 'scheduled', 49: 'scheduled' },
  },
  {
    id: 'ppm-2',
    assetCode: 'FA-MH-01',
    assetName: 'Addressable Fire Alarm Panel',
    building: 'Meridian House',
    sfg20Code: '12-01',
    statutory: true,
    frequency: 'Quarterly',
    contractor: 'Sentinel Fire & Life Safety',
    weeks: { 5: 'completed', 17: 'completed', 29: 'due', 41: 'scheduled' },
  },
  {
    id: 'ppm-3',
    assetCode: 'LFT-MH-02',
    assetName: 'Passenger Lift B (LOLER)',
    building: 'Meridian House',
    sfg20Code: '22-03',
    statutory: true,
    frequency: '6-Monthly',
    contractor: 'Vanguard Vertical Transport',
    weeks: { 9: 'completed', 33: 'due' },
  },
  {
    id: 'ppm-4',
    assetCode: 'AHU-NW-04',
    assetName: 'Roof Air Handling Unit 04',
    building: 'North Wing',
    sfg20Code: '03-04',
    statutory: false,
    frequency: 'Quarterly',
    contractor: 'In-House Estates Team',
    weeks: { 1: 'completed', 13: 'completed', 25: 'scheduled', 37: 'scheduled', 49: 'scheduled' },
  },
  {
    id: 'ppm-5',
    assetCode: 'LEG-EW-01',
    assetName: 'Cold Water Storage Tank & Sentinel Taps',
    building: 'East Block',
    sfg20Code: '30-02',
    statutory: true,
    frequency: 'Monthly',
    contractor: 'ClearWater Hygiene UK',
    weeks: {
      1: 'completed',
      5: 'completed',
      9: 'completed',
      13: 'completed',
      17: 'completed',
      21: 'completed',
      25: 'due',
      29: 'scheduled',
      33: 'scheduled',
      37: 'scheduled',
      41: 'scheduled',
      45: 'scheduled',
      49: 'scheduled',
    },
  },
];

export interface TourRemedialStage {
  key: 'flagged' | 'scoped' | 'assigned' | 'verified';
  label: string;
  actor: string;
  timestamp: string;
  note: string;
}

export const TOUR_REMEDIAL_STAGES: TourRemedialStage[] = [
  {
    key: 'flagged',
    label: 'Reported',
    actor: 'D. Kowalski (Engineer)',
    timestamp: '14 Oct · 09:18',
    note: 'Failed discharge pressure test on pressurisation unit PU-02 during SFG20 05-01 quarterly visit.',
  },
  {
    key: 'scoped',
    label: 'In Progress',
    actor: 'R. Patel (Estates Manager)',
    timestamp: '14 Oct · 11:42',
    note: 'Classified Statutory High Priority. Expansion vessel replacement + relief valve re-test scoped.',
  },
  {
    key: 'assigned',
    label: 'Parts / On Hold',
    actor: 'Apex Mechanical Ltd',
    timestamp: '15 Oct · 08:30',
    note: 'PO-2026-0418 issued (£1,140). Expansion vessel allocated; plant room isolation booked for 07:00.',
  },
  {
    key: 'verified',
    label: 'Completed',
    actor: 'R. Patel (Estates Manager)',
    timestamp: '16 Oct · 14:05',
    note: 'Commissioning certificate uploaded, pressure held at 2.4 bar, asset returned to Statutory Compliant.',
  },
];

export interface TourPurchaseOrder {
  poNumber: string;
  jobRef: string;
  contractor: string;
  workSummary: string;
  building: string;
  budgetGbp: number;
  actualGbp: number;
  status: 'Approved' | 'Invoiced' | 'Pending Approval';
}

export const INITIAL_TOUR_POS: TourPurchaseOrder[] = [
  {
    poNumber: 'PO-2026-0418',
    jobRef: 'REM-1094',
    contractor: 'Apex Mechanical Ltd',
    workSummary: 'Expansion vessel & PRV replacement (BLR-NW-01)',
    building: 'North Wing',
    budgetGbp: 1250,
    actualGbp: 1140,
    status: 'Approved',
  },
  {
    poNumber: 'PO-2026-0421',
    jobRef: 'PPM-2041',
    contractor: 'Sentinel Fire & Life Safety',
    workSummary: 'Q3 addressable fire panel & sounder certification',
    building: 'Meridian House',
    budgetGbp: 890,
    actualGbp: 890,
    status: 'Invoiced',
  },
  {
    poNumber: 'PO-2026-0425',
    jobRef: 'REQ-4812',
    contractor: 'Vanguard Vertical Transport',
    workSummary: 'Lift B door operator sensor replacement & safety check',
    building: 'Meridian House',
    budgetGbp: 680,
    actualGbp: 645,
    status: 'Pending Approval',
  },
  {
    poNumber: 'PO-2026-0429',
    jobRef: 'PPM-2058',
    contractor: 'ClearWater Hygiene UK',
    workSummary: 'Monthly Legionella sentinel temp log & TMV servicing',
    building: 'East Block',
    budgetGbp: 420,
    actualGbp: 420,
    status: 'Invoiced',
  },
];
