export type MarketingTopSectionId =
  | 'home'
  | 'asset-360'
  | 'visual-map'
  | 'document-vault'
  | 'live-speed'
  | 'modules'
  | 'features'
  | 'solutions'
  | 'vs-legacy'
  | 'pricing'
  | 'faq'
  | 'field-proof'
  | 'compliance';

export type MarketingModuleSlug =
  | 'home-overview'
  | 'asset-register'
  | 'ppm-schedule'
  | 'certificate-vault'
  | 'job-costing'
  | 'contractor-portal'
  | 'reactive-qr'
  | 'contractors-callouts'
  | 'audit-trail'
  | 'risk-compliance';

export type MarketingRoute =
  | { kind: 'home' }
  | { kind: 'asset-360' }
  | { kind: 'visual-map' }
  | { kind: 'document-vault' }
  | { kind: 'live-speed' }
  | { kind: 'modules-hub' }
  | { kind: 'module-detail'; slug: MarketingModuleSlug }
  | { kind: 'field-proof' }
  | { kind: 'compliance' }
  | { kind: 'seo-ppm-scheduling' }
  | { kind: 'seo-reactive-maintenance' }
  | { kind: 'seo-compliance-asset-register' }
  | { kind: 'seo-small-teams' }
  | { kind: 'seo-vs-legacy-cafm' }
  | { kind: 'seo-pricing' }
  | { kind: 'seo-faq' };

export interface MarketingScreenshotSpec {
  src: string;
  alt: string;
  caption: string;
  urlLabel: string;
  device?: 'desktop' | 'mobile';
  highlights: string[];
}

export interface MarketingFeatureItem {
  title: string;
  description: string;
}

export interface MarketingWorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface MarketingModulePageData {
  slug: MarketingModuleSlug;
  number: string;
  shortLabel: string;
  navDescription: string;
  badge?: string;
  demoView:
    | 'home'
    | 'table'
    | 'ppm-schedule'
    | 'document-vault'
    | 'job-costing'
    | 'reactive'
    | 'contractors'
    | 'audit-trail'
    | 'risk-intelligence';
  eyebrow: string;
  headline: string;
  subheadline: string;
  audiences: string[];
  screenshots: MarketingScreenshotSpec[];
  features: MarketingFeatureItem[];
  workflow: MarketingWorkflowStep[];
  complianceNote: string;
}

export const MARKETING_MODULE_PAGES: MarketingModulePageData[] = [
  {
    slug: 'home-overview',
    number: '01',
    shortLabel: 'Home & Building Health',
    navDescription: 'Building compliance rings, daily work hub & Cmd+K quick jump',
    badge: 'New UI',
    demoView: 'home',
    eyebrow: 'Module 01 · Single-Vantage Operations Hub',
    headline: 'Start every shift with live building health rings and instant ⌘K search.',
    subheadline:
      'Unite multi-building PPM compliance, expiring statutory certificates, overdue plant, reactive breakdowns, and your personal job queue in one calm command centre.',
    audiences: ['Estates Directors', 'Facilities Managers', 'Shift Supervisors'],
    screenshots: [
      {
        src: '/screenshots/home-overview.png',
        alt: 'Estates CAFM Visual Home Overview showing 4 visual KPI tiles, Campus Building Health cards with circular compliance rings, and Needs Attention Today feed',
        caption: 'Redesigned Visual Home Overview with 4 KPI tiles, 2-column Campus Building Health cards, and a calm Needs Attention Today feed.',
        urlLabel: 'estatescafm.com/app/home',
        device: 'desktop',
        highlights: [
          'Scannable 4-tile KPI strip (Compliance Score, Due This Week, Overdue, Open Faults) with 1-click drilldown',
          '2-column Campus Building Health cards with circular compliance rings and clean overdue/fault indicators',
          'Prioritised Needs Attention Today feed with 1-click Overview | Work Queue | Insights toggle',
        ],
      },
      {
        src: '/screenshots/command-palette.png',
        alt: 'Global Cmd+K Command Palette searching across plant assets, PPM regimes, certificates, and contractors',
        caption: 'Global ⌘K / Ctrl+K Command Palette jumps straight to any asset, regime, certificate, or contractor.',
        urlLabel: 'estatescafm.com/app — Quick Jump (⌘K)',
        device: 'desktop',
        highlights: [
          'Multi-token instant search across Asset Codes, Regimes, Certificates, and Contractors',
          'Full keyboard navigation (↑ / ↓ / Enter / Esc) from any workspace screen',
          'Quick-launch actions for New Asset, Log Callout, 24/7 Emergency, and Light/Dark mode',
        ],
      },
    ],
    features: [
      {
        title: 'Interactive Estate Building Health Grid',
        description:
          'Every building renders a live compliance ring alongside active asset counts, multi-frequency regimes, open reactive jobs, and certificate warnings.',
      },
      {
        title: 'Today’s Work Hub & Focus Triage',
        description:
          'Switch between Work Queue and Charts & Insights without leaving Home. Filter breakdowns, personal jobs, and due PPMs from one strip.',
      },
      {
        title: 'Live PPM SLA Target Tracker',
        description:
          'Set your campus SLA benchmark (90%–100%) and see exactly how many overdue tasks remain to hit board compliance targets.',
      },
      {
        title: 'Global ⌘K Command Palette',
        description:
          'Jump from anywhere in the CAFM to a boiler passport, expiring CP15 certificate, or emergency contractor in two keystrokes.',
      },
      {
        title: 'Certificate Vault Expiry Strip',
        description:
          'Automatic amber and rose banners highlight expired statutory certificates and upcoming 30-day renewals before audits arrive.',
      },
      {
        title: 'One-Click 24/7 Emergency Escalation',
        description:
          'Immediate access to out-of-hours specialist contractor phone numbers filtered by trade directly from the top command band.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Scan Building Health Rings',
        detail: 'Spot which building has overdue PPMs, open breakdowns, or expiring certificates in under 5 seconds.',
      },
      {
        step: '02',
        title: 'Click a Site or Hit ⌘K',
        detail: 'Scope Today’s Work Hub to a specific building or press ⌘K to jump straight to an asset code.',
      },
      {
        step: '03',
        title: 'Sign Off or Dispatch In-Place',
        detail: 'Complete due PPMs, open slide-over passports, or dispatch contractors without losing dashboard context.',
      },
    ],
    complianceNote:
      'Designed for UK Estates Directors who need daily statutory visibility across multi-building campuses without waiting for weekly spreadsheet rollups.',
  },
  {
    slug: 'asset-register',
    number: '02',
    shortLabel: 'Asset Register & Passports',
    navDescription: 'Visual plant cards, category filter pills, Table toggle & QR passports',
    demoView: 'table',
    eyebrow: 'Module 02 · Multi-Building Plant Register',
    headline: 'Every plant asset, SFG20 code, and QR passport—cleanly visualised or in full table mode.',
    subheadline:
      'Browse plant in a calm Visual Card Grid with pastel building-services icons and traffic-light compliance pills, or switch in one click to the high-density BSRIA compliance table.',
    audiences: ['Compliance Managers', 'Estates Administrators', 'Maintenance Engineers'],
    screenshots: [
      {
        src: '/screenshots/asset-register.png',
        alt: 'Estates CAFM Visual Asset Register displaying spacious plant cards with pastel system icons, system category filter pills, traffic-light status badges, and Cards/Table switcher',
        caption: 'Visual Asset Register with spacious plant cards, system category filter pills, and 1-click switch to Table mode.',
        urlLabel: 'estatescafm.com/app/assets',
        device: 'desktop',
        highlights: [
          'Spacious visual plant cards with pastel UK system icons (Heating, Fire, Water/L8, HVAC, Electrical, Lifts)',
          'One-click system category pills plus a single clear traffic-light status badge per card',
          'Instant Cards | Table toggle preserves full BSRIA risk triage and Comfortable/Compact table rows',
        ],
      },
      {
        src: '/screenshots/asset-passport-regimes.png',
        alt: 'Slide-over Asset Passport modal open to the PPM Schedule tab displaying Multi-Frequency PPM Regimes',
        caption: 'Right-hand slide-over Asset Passport keeps the register visible while inspecting specs, documents, regimes, and logs.',
        urlLabel: 'estatescafm.com/app/assets — Slide-Over Passport',
        device: 'desktop',
        highlights: [
          'Consistent slide-over drawer across Assets, Contractors, PPMs, and Callouts',
          'Built-in printable QR sticker generator and 1-click Asset Passport Compliance PDF',
          'Full maintenance history combining PPM sign-offs, contractor callouts, and reactive repairs',
        ],
      },
      {
        src: '/screenshots/asset-360-group-overview.png',
        alt: 'Asset 360 and Grouped Plant Lifecycle overview showing a 4-unit heating and ventilation network with elapsed lifespan bar, warranty and mid-life overhaul markers, SFG20 compliance split, and PO spend',
        caption: 'Asset 360° & Grouped Assets tracks single units or whole plant banks (boilers, AHUs, risers) from installation to expected end-of-life.',
        urlLabel: 'estatescafm.com/app/assets — Asset 360° & Grouped Plant',
        device: 'desktop',
        highlights: [
          'Toggle cleanly between Group View and Single Asset with risk-honest oldest-unit lifecycle bars',
          'Unified Activity Timeline, verified Paperwork Vault, and PPM/Reactive/Spares cost allocation',
          'One-click pre-scoped Audit Bundle PDF export for single assets or grouped plant systems',
        ],
      },
    ],
    features: [
      {
        title: 'Visual Plant Cards & Table Toggle',
        description:
          'Browse spacious asset cards filtered by system category, or switch in one click to the high-density compliance table.',
      },
      {
        title: 'Comfortable & Compact Density',
        description:
          'In Table view, switch between generous reading rows and high-density scanning rows—saved automatically per user.',
      },
      {
        title: 'Slide-Over Asset Passports',
        description:
          'Inspect specs, SFG20 scope, certificates, multi-frequency regimes, and full audit history without losing your register position.',
      },
      {
        title: 'Cohesive Bulk Action Toolbar',
        description:
          'Select multiple assets to Mark PPM Done, print batch A4 QR sticker sheets, align SFG20 intervals, clone, or batch-edit in seconds.',
      },
      {
        title: 'Smart Excel & CSV Ingestion',
        description:
          'Import existing estate asset registers via Excel/CSV with automatic SFG20 code mapping and duplicate protection.',
      },
      {
        title: 'Printable QR Asset Stickers',
        description:
          'Generate branded QR stickers that open the exact asset passport or fault-reporting form on any smartphone.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Filter by System or Risk',
        detail: 'Tap a system category pill in Cards view or use BSRIA triage in Table view to isolate target equipment.',
      },
      {
        step: '02',
        title: 'Inspect in the Slide-Over Passport',
        detail: 'Review statutory certificates, overlapping PPM regimes, and past breakdown logs side by side.',
      },
      {
        step: '03',
        title: 'Act Individually or in Bulk',
        detail: 'Sign off PPMs, log a callout, export a Compliance PDF Passport, or print QR labels straight from the card or row.',
      },
    ],
    complianceNote:
      'Every asset record tracks SFG20 statutory/mandatory tiers, BSRIA criticality scores, permit-to-work requirements, and immutable update timestamps.',
  },
  {
    slug: 'ppm-schedule',
    number: '03',
    shortLabel: 'Multi-Frequency PPM & SFG20',
    navDescription: '3-column Action Board, overlapping regimes & 14 UK SFG20 checklists',
    badge: 'Phase 2',
    demoView: 'ppm-schedule',
    eyebrow: 'Module 03 · Multi-Frequency PPMs & SFG20 Checklists',
    headline: 'Triage Overdue, Due This Week, and Upcoming PPMs in one calm 3-column Action Board.',
    subheadline:
      'Real plant rarely has just one service interval. Schedule overlapping In-House and Specialist Contractor regimes per asset, sign off in one click from the visual Action Board, or switch to Contractor Board, Calendar, and 12-Month Matrix views.',
    audiences: ['Compliance Leads', 'In-House Engineers', 'Contract Managers'],
    screenshots: [
      {
        src: '/screenshots/ppm-schedule.png',
        alt: 'Visual 3-column PPM Action Board showing monthly compliance progress bar and Overdue, Due This Week, and Upcoming This Month columns with 1-click Sign Off buttons',
        caption: 'Calm 3-column PPM Action Board (Overdue → Due This Week → Upcoming This Month) with monthly compliance progress bar and 1-click Sign Off.',
        urlLabel: 'estatescafm.com/app/ppm-schedule',
        device: 'desktop',
        highlights: [
          'Visual 3-column Action Board surfaces Overdue, Due This Week, and Upcoming tasks at a glance',
          'Monthly compliance progress bar tracks completed vs remaining scheduled visits live',
          'Switch in one click to Contractor Board, Monthly Calendar Grid, or 12-Month Matrix views',
        ],
      },
      {
        src: '/screenshots/ppm-checklist-modal.png',
        alt: 'Mark PPM Done slide-over modal displaying interactive SFG20 Combustion Monthly Commercial Boiler Plant Check with numeric pressure reading and certificate attachment',
        caption: 'Interactive SFG20 Checklist execution inside Mark PPM Done with live min/max threshold validation and certificate upload.',
        urlLabel: 'estatescafm.com/app/ppm-schedule — SFG20 Checklist Sign-Off',
        device: 'desktop',
        highlights: [
          '14 built-in UK statutory/mandatory templates (L8 Temps, TMV3, BS 5839, EmLt, CP15, AHU, F-Gas, LOLER, EICR)',
          'Numeric threshold checks flag breaches in real time (e.g., DHW < 50°C or LTHW outside 1.0–2.5 bar)',
          'Statutory step failures auto-flag Remedial Action Required and pre-fill Defect Escalation',
        ],
      },
      {
        src: '/screenshots/asset-passport-regimes.png',
        alt: 'Asset Passport PPM Schedule tab showing Multi-Frequency PPM Regimes panel with 1-click starter regime setup',
        caption: 'Configure overlapping regimes per asset with 1-click "Create Default UK Regimes" starter presets.',
        urlLabel: 'estatescafm.com/app/assets — Multi-Frequency Regimes',
        device: 'desktop',
        highlights: [
          'Independent frequency, assignee, next due date, checklist template, and certificate requirement per regime',
          'Completing a Weekly check rolls only the Weekly date forward without falsely closing the 6-Monthly service',
          'Full checklist pass/fail readings are saved to the maintenance log and Asset Passport PDF export',
        ],
      },
    ],
    features: [
      {
        title: 'Overlapping Multi-Frequency Regimes',
        description:
          'Attach Weekly In-House checks, Monthly checks, 6-Monthly statutory visits, and Annual certifications to a single asset.',
      },
      {
        title: '14 Built-In UK SFG20 Templates',
        description:
          'Ready-to-run statutory checklists for L8 Legionella, BS 5839 Fire, BS 5266 Emergency Lighting, Gas CP15, AHU, F-Gas, LOLER, and EICR.',
      },
      {
        title: 'Live Numeric Threshold Validation',
        description:
          'Enter temperatures, pressures, or durations and get immediate green/red validation against UK statutory bounds.',
      },
      {
        title: 'Automatic Remedial Escalation',
        description:
          'Any failed statutory step flags Remedial Action Required and launches a pre-filled reactive/contractor job containing the exact failed readings.',
      },
      {
        title: '3 Switchable Planning Views',
        description:
          'Move effortlessly between the Contractor Servicing Board, Monthly Calendar Grid, and 12-Month Matrix view.',
      },
      {
        title: 'Mandatory Certificate Gate',
        description:
          'Regimes flagged "Requires Certificate" prompt or enforce attaching the statutory PDF (CP15, LOLER, BAFE, EICR) at sign-off.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Apply Default UK Regimes in 1 Click',
        detail: 'Open any Boiler, Fire Panel, Calorifier, or Lift passport and add recommended overlapping SFG20 regimes.',
      },
      {
        step: '02',
        title: 'Execute Checklists & Readings',
        detail: 'Engineers record Pass/Fail checks and numeric readings while attaching the statutory PDF certificate.',
      },
      {
        step: '03',
        title: 'Auto-Roll Forward & Audit Trail',
        detail: 'Only the completed regime advances its Next Due Date while structured results save directly into the PDF audit log.',
      },
    ],
    complianceNote:
      'Built directly around UK statutory guidance: HSE ACOP L8 / HSG274, BS 5839-1, BS 5266-1, Gas Safety (CP15), LOLER 1998, F-Gas, and BS 7671 EICR.',
  },
  {
    slug: 'certificate-vault',
    number: '04',
    shortLabel: 'Certificate & Document Vault',
    navDescription: 'Central Firebase Storage vault with RAG expiry tracking & asset linking',
    badge: 'Phase 1',
    demoView: 'document-vault',
    eyebrow: 'Module 04 · Statutory Evidence & Document Vault',
    headline: 'Every CP15, LOLER, L8, BAFE, EICR, insurance policy, and RAMS—audit-ready in seconds.',
    subheadline:
      'Store compliance PDFs and site photos directly in isolated multi-tenant Firebase Storage, linked automatically to assets, contractors, and reactive jobs with automated RAG expiry tracking.',
    audiences: ['Compliance Officers', 'Health & Safety Leads', 'External Auditors'],
    screenshots: [
      {
        src: '/screenshots/certificate-vault.png',
        alt: 'Compliance Certificate & Document Vault showing Total Vault Documents, Expired Certificates, Expiring within 30 Days, Statutory Certificates KPI cards and searchable table',
        caption: 'Central Compliance Certificate & Document Vault with instant Expired, ≤30-Day Renewal, and Valid status triage.',
        urlLabel: 'estatescafm.com/app/document-vault',
        device: 'desktop',
        highlights: [
          'Instant KPI cards isolate Expired Certificates and renewals due within 30 days',
          'Filter by Category (Statutory Cert, Insurance, RAMS, O&M Manual, Photo), Expiry State, or Building',
          'Every certificate links straight to its parent Plant Asset or Approved Contractor',
        ],
      },
      {
        src: '/screenshots/ppm-checklist-modal.png',
        alt: 'Uploading a statutory compliance certificate directly inside the Mark PPM Done sign-off flow',
        caption: 'Attach statutory certificates right inside Mark PPM Done, Asset Passports, Contractor Profiles, or Mobile Job sign-off.',
        urlLabel: 'estatescafm.com/app/ppm-schedule — Inline Cert Upload',
        device: 'desktop',
        highlights: [
          'Upload PDFs up to 15 MB or site photos up to 5 MB with certificate number, outcome, and expiry date',
          'Strict tenant-scoped Firebase Storage rules guarantee zero cross-company file access',
          'One-click CSV Compliance Index export for insurance and governing-body audits',
        ],
      },
    ],
    features: [
      {
        title: 'UK Statutory Certificate Taxonomy',
        description:
          'Pre-configured types for Gas Safe CP15/CP17, Fixed Wire EICR, LOLER 6M/12M, L8 Legionella, BS 5839 Fire, BS 5266 EmLt, F-Gas, TMV3, Insurance, and RAMS.',
      },
      {
        title: 'Automated RAG Expiry Tracking',
        description:
          'Every dated certificate calculates live Valid, Expiring ≤30d, Expiring 31–60d, and Expired states surfaced on Home and Vault views.',
      },
      {
        title: 'Contextual Upload Everywhere',
        description:
          'Upload evidence inside PPM sign-off, Asset Passports, Contractor Passports, Reactive Jobs, or directly in the central Vault.',
      },
      {
        title: 'Pass / Advisory / Fail Outcomes',
        description:
          'Track inspection outcomes (e.g., LOLER Category B advisories or EICR C2 remedials) right alongside the certificate record.',
      },
      {
        title: 'Contractor Insurance & RAMS Governance',
        description:
          'Monitor £10M Public/Employers Liability expiry and annual SafeContractor RAMS packs per supplier.',
      },
      {
        title: 'Audit-Ready CSV Register Export',
        description:
          'Export a full structured certificate register index for trustees, insurers, or HSE inspections in one click.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Upload at Sign-Off or in Vault',
        detail: 'Attach the engineer’s PDF certificate with reference number, outcome, and renewal expiry date.',
      },
      {
        step: '02',
        title: 'Track Renewals Automatically',
        detail: 'Home Overview and Vault KPIs highlight expiring certificates 30 days ahead so nothing lapses silently.',
      },
      {
        step: '03',
        title: 'Produce Proof Instantly',
        detail: 'Open any Asset Passport or filter the Vault by building to download or present statutory proof in seconds.',
      },
    ],
    complianceNote:
      'All binary files are stored under tenant-isolated Firebase Storage paths (`tenants/{companyId}/...`) guarded by role-based Firestore & Storage security rules.',
  },
  {
    slug: 'reactive-qr',
    number: '05',
    shortLabel: 'Reactive Breakdowns & QR Mobile',
    navDescription: 'Zero-login QR fault reporting, 3-stage dispatch board & 6-digit PIN mobile PWA',
    demoView: 'reactive',
    eyebrow: 'Module 05 · Reactive Dispatch & Field Mobile',
    headline: 'From occupant QR scan to engineer stopwatch sign-off—without a single phone tag.',
    subheadline:
      'Put branded QR fault posters across every building so staff and residents report issues in seconds, while in-house engineers claim jobs on an installable mobile PWA using a fast 6-digit PIN.',
    audiences: ['Helpdesk Coordinators', 'In-House Engineers', 'Building Occupants'],
    screenshots: [
      {
        src: '/screenshots/reactive-dispatch.png',
        alt: 'Visual 3-column Reactive Kanban Dispatch Board showing New & Reported, In Progress / Dispatched, and Completed / Closed columns with priority pills and stripes',
        caption: 'Visual 3-column Kanban Dispatch Board (New & Reported → In Progress → Completed) with priority stripes, fault photos, and live timers.',
        urlLabel: 'estatescafm.com/app/reactive',
        device: 'desktop',
        highlights: [
          'Default 3-column visual Kanban board with Emergency/Urgent/Routine filter pills and 4px priority stripes',
          'Inline fault photo thumbnails, SLA warning pills, circular assignee avatars, and 1-click Table toggle',
          'Built-in QR Portal Studio generates branded company & room fault-reporting posters',
        ],
      },
      {
        src: '/screenshots/engineer-mobile.png',
        alt: 'Mobile 390x844 view of the Estates CAFM Engineer Breakdown Console PWA',
        caption: 'Installable Engineer Mobile PWA designed for plant rooms—fast 6-digit PIN access, live stopwatch, pause reasons, and photo evidence.',
        urlLabel: 'estatescafm.com/mobile',
        device: 'mobile',
        highlights: [
          'Zero-friction 6-digit PIN sign-in designed for phone screens in basements and risers',
          'Live work stopwatch tracks labour time with Pause for Parts / Access hold states',
          'Upload site photos and close jobs straight into the Asset Passport audit trail',
        ],
      },
    ],
    features: [
      {
        title: 'Zero-Login Branded QR Fault Portal',
        description:
          'Occupants scan a room or equipment QR poster, pick breakdown type and urgency, and submit with a photo in 20 seconds.',
      },
      {
        title: '3-Stage Live Dispatch Board',
        description:
          'Track every breakdown from Reported → Ongoing → Completed with real-time SLA overdue indicators.',
      },
      {
        title: 'Installable Engineer Mobile PWA',
        description:
          'Works like a native phone app with offline resilience, 6-digit PIN login, and thumb-friendly job actions.',
      },
      {
        title: 'Live Work Timer & Pause Reasons',
        description:
          'Engineers start, pause (awaiting parts / contractor / access), and complete jobs with accurate labour logs.',
      },
      {
        title: 'One-Click Escalation to External Contractor',
        description:
          'If an in-house fault requires a specialist, escalate straight into a linked Contractor Callout carrying full job notes.',
      },
      {
        title: 'Automatic Asset History Linking',
        description:
          'Every closed breakdown writes directly to the linked plant asset’s chronological Maintenance Audit Trail.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Occupant Scans QR Poster',
        detail: 'Fault arrives on the Dispatch Board pre-tagged with building, location, asset code, and urgency.',
      },
      {
        step: '02',
        title: 'Engineer Claims on Mobile',
        detail: 'Technician signs in via 6-digit PIN, starts the live work timer, and logs updates or pause reasons.',
      },
      {
        step: '03',
        title: 'Close with Photo & Notes',
        detail: 'Completion notes and photos sync instantly to the Asset Passport and management audit trail.',
      },
    ],
    complianceNote:
      'Supports full separation of public occupant submission routes from private tenant operational data via scoped Firestore rules.',
  },
  {
    slug: 'contractors-callouts',
    number: '06',
    shortLabel: 'Contractors & 24/7 Callouts',
    navDescription: 'Approved supplier directory, linked asset portfolios & emergency escalation',
    demoView: 'contractors',
    eyebrow: 'Module 06 · Supply Chain & Out-of-Hours Dispatch',
    headline: 'Every approved specialist contractor, SLA tier, and 24/7 emergency line—linked to your plant.',
    subheadline:
      'Stop hunting through Outlook threads when a boiler locks out at 10pm. Keep trades, SLAs, insurance expiry dates, linked plant portfolios, and contractor callout tickets in one directory.',
    audiences: ['Estates Managers', 'Duty Engineers', 'Procurement & Admin'],
    screenshots: [
      {
        src: '/screenshots/contractors-directory.png',
        alt: 'Contractors & Suppliers Directory showing trade filters, active suppliers, linked asset counts, and 24/7 emergency numbers',
        caption: 'Contractors Directory linking specialist suppliers directly to their maintained plant portfolio and 24/7 emergency numbers.',
        urlLabel: 'estatescafm.com/app/contractors',
        device: 'desktop',
        highlights: [
          'Live linked-asset counts show every piece of plant each specialist maintains',
          'Dedicated 24/7 Emergency Escalation Directory filtered by trade for duty staff',
          'Contractor Passports house insurance certificates, RAMS packs, and bulk PPM sign-off',
        ],
      },
      {
        src: '/screenshots/audit-trail.png',
        alt: 'Maintenance and Callout Audit Trail showing contractor callout history and repeat-fault rankings',
        caption: 'Every contractor callout feeds directly into the asset history and Maintenance Audit Trail.',
        urlLabel: 'estatescafm.com/app/audit-trail',
        device: 'desktop',
        highlights: [
          'Log Emergency, Urgent, and Routine callouts tied to exact buildings, assets, and job references',
          'Track attendance timestamps, parts on order, and shift handover updates cleanly',
          'Spot contractors with repeat callbacks on the same asset before contract renewal',
        ],
      },
    ],
    features: [
      {
        title: 'Approved Contractor Passports',
        description:
          'Slide-over supplier profiles showing primary contacts, 24/7 out-of-hours numbers, SLA levels, and contract renewal dates.',
      },
      {
        title: 'Live Asset Portfolio Linking',
        description:
          'See every plant item assigned to a contractor and bulk-complete their monthly PPM visit straight from their profile.',
      },
      {
        title: '24/7 Emergency Directory',
        description:
          'One-click trade-filtered directory with direct tel: links so duty engineers reach the right out-of-hours desk immediately.',
      },
      {
        title: 'Insurance & RAMS Vault Integration',
        description:
          'Attach Public/Employers Liability policies and SafeContractor RAMS packs directly inside each Contractor Passport.',
      },
      {
        title: 'End-to-End Callout Tracking',
        description:
          'Track callout status from dispatch through engineer attendance, temporary mitigation, parts-on-order, and resolution.',
      },
      {
        title: 'Pre-Filled Contractor Brief Emails',
        description:
          'Generate structured monthly PPM work briefs or escalation emails for any servicing contractor in one click.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Find Approved Trade in Seconds',
        detail: 'Filter by HVAC, Fire, Lifts, Water Hygiene, or Electrical—or open the 24/7 Emergency Directory.',
      },
      {
        step: '02',
        title: 'Log Linked Callout Ticket',
        detail: 'Tie the callout to the exact plant asset so the full history appears on both Asset and Contractor Passports.',
      },
      {
        step: '03',
        title: 'Track Attendance & Close Out',
        detail: 'Record attendance time, remedial notes, and upload the service worksheet PDF on completion.',
      },
    ],
    complianceNote:
      'Tracks supplier insurance expiries and approved RAMS validity alongside service delivery history for complete contractor governance.',
  },
  {
    slug: 'audit-trail',
    number: '07',
    shortLabel: 'Maintenance Audit Trail',
    navDescription: 'Problem Asset Radar ranking repeat breakdowns across PPMs, callouts & reactives',
    demoView: 'audit-trail',
    eyebrow: 'Module 07 · Repeat-Fault Intelligence & Audit Trail',
    headline: 'Spot failing plant early with automated Problem Asset Radar and immutable timelines.',
    subheadline:
      'Combine every completed PPM, specialist contractor callout, and in-house reactive breakdown into a single ranked intelligence view so capital replacement decisions are backed by hard data.',
    audiences: ['Estates Directors', 'Asset Managers', 'Capital Planning Teams'],
    screenshots: [
      {
        src: '/screenshots/audit-trail.png',
        alt: 'Maintenance & Callout Audit Trail showing Problem Asset Radar, fault analytics charts, and asset audit scores',
        caption: 'Maintenance & Callout Audit Trail automatically ranking repeat-fault assets across all workstreams.',
        urlLabel: 'estatescafm.com/app/audit-trail',
        device: 'desktop',
        highlights: [
          '0–100 Problem Asset Risk Score flags chronic breakdown equipment automatically',
          'Unified timeline merges PPM logs, contractor callouts, and in-house reactive repairs',
          'Flag assets as Watchlist, Under Review, or Replace Planned for CapEx board packs',
        ],
      },
      {
        src: '/screenshots/home-overview.png',
        alt: 'Home Overview showing live building health and quick jump to Maintenance Audit Trail',
        caption: 'Direct drill-down from Home Overview and Asset Register straight into any asset’s chronological timeline.',
        urlLabel: 'estatescafm.com/app/home',
        device: 'desktop',
        highlights: [
          'Export full Maintenance Audit Trail PDFs for insurance and committee reviews',
          'Zero manual cross-referencing between contractor spreadsheets and helpdesk logs',
          'Filter by building, asset system, audit review status, or repeat-fault threshold',
        ],
      },
    ],
    features: [
      {
        title: 'Automated Problem Asset Radar',
        description:
          'Ranks every asset by breakdown frequency, emergency callouts, overdue PPM exposure, and repeat faults.',
      },
      {
        title: 'Unified Chronological Timeline',
        description:
          'View every PPM checklist sign-off, contractor callout, and in-house repair for an asset in one linear audit log.',
      },
      {
        title: 'CapEx Review Workflow States',
        description:
          'Tag high-fault plant as Watchlist, Under Review, Replace Planned, or Resolved with timestamped manager notes.',
      },
      {
        title: 'Monthly Callout Volume Charts',
        description:
          'Visualise seasonal breakdown spikes across heating, cooling, lifts, and water systems.',
      },
      {
        title: 'Slide-Over Timeline Inspection',
        description:
          'Inspect any ranked asset’s complete evidence history in a slide-over drawer without losing your filtered radar.',
      },
      {
        title: 'Committee-Ready PDF Audit Export',
        description:
          'Generate formatted Audit Trail PDF packs showing repeat-fault evidence to justify lifecycle replacement budgets.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Review Top Problem Assets',
        detail: 'Open Audit Trail to see which boilers, lifts, or pumps are generating repeat callouts this quarter.',
      },
      {
        step: '02',
        title: 'Inspect Unified Evidence',
        detail: 'Click any asset to inspect every PPM reading, callout report, and repair duration in chronological order.',
      },
      {
        step: '03',
        title: 'Mark for Review & Export PDF',
        detail: 'Tag the asset as Replace Planned and export an evidence-backed PDF pack for the estates committee.',
      },
    ],
    complianceNote:
      'Maintains a complete immutable audit trail linking statutory inspections, checklist readings, certificates, and remedial repairs.',
  },
  {
    slug: 'risk-compliance',
    number: '08',
    shortLabel: 'Risk & BSRIA Intelligence',
    navDescription: 'Clickable BSRIA Risk × Building heatmaps, statutory KPIs & board PDF packs',
    demoView: 'risk-intelligence',
    eyebrow: 'Module 08 · Statutory Exposure & BSRIA Matrix',
    headline: 'Board-ready BSRIA Risk heatmaps and statutory compliance intelligence—clickable down to every asset.',
    subheadline:
      'Visualise statutory exposure, overdue clusters, and quarterly completion trends across every building. Click any heatmap cell to drill straight into the exact matching plant records.',
    audiences: ['Estates Directors', 'Governing Bodies', 'Insurers & Auditors'],
    screenshots: [
      {
        src: '/screenshots/risk-compliance.png',
        alt: 'Risk & Compliance BSRIA Risk and Building Compliance Distribution Grid heatmap',
        caption: 'Clickable BSRIA Risk × Building heatmap exposing Critical and High risk plant clusters across every site.',
        urlLabel: 'estatescafm.com/app/risk-intelligence',
        device: 'desktop',
        highlights: [
          'Click any Building × BSRIA Risk cell to filter the Asset Register to those exact assets',
          'Instant visibility of Critical, High, Medium, and Low criticality distribution per building',
          'Track quarterly completion trends and statutory compliance rate for board packs',
        ],
      },
      {
        src: '/screenshots/certificate-vault.png',
        alt: 'Compliance Certificate & Document Vault paired with Risk Intelligence for full audit readiness',
        caption: 'Paired directly with the Certificate Vault so every statutory KPI is backed by downloadable proof.',
        urlLabel: 'estatescafm.com/app/document-vault',
        device: 'desktop',
        highlights: [
          'Statutory SFG20 asset compliance tracked separately from Mandatory and Discretionary plant',
          'One-click Board Compliance PDF and Overdue Action Pack exports',
          'Multi-tenant Row-Level Security (RLS) audit panel verifies strict data isolation',
        ],
      },
    ],
    features: [
      {
        title: 'Clickable BSRIA Risk × Building Heatmap',
        description:
          'Spot where Critical and High risk assets are concentrated and jump straight into filtered register rows with one click.',
      },
      {
        title: 'Statutory vs Mandatory Breakdown',
        description:
          'Separate legally required SFG20 Statutory obligations from Mandatory and Discretionary maintenance.',
      },
      {
        title: 'Quarterly Completion Trend Analytics',
        description:
          'Compare current-quarter compliance performance against the previous four quarters to prove continuous improvement.',
      },
      {
        title: 'One-Click Board Compliance Packs',
        description:
          'Export formatted PDF, Excel, and CSV statutory compliance packs ready for trustees, governors, and insurers.',
      },
      {
        title: 'Cloud Snapshots & Recovery',
        description:
          'Daily automated snapshots and section-level cloud backups ensure operational data is always recoverable.',
      },
      {
        title: 'Built-In RLS Security Audit Panel',
        description:
          'Super admins can run live automated Row-Level Security probes verifying strict tenant data isolation.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Inspect the Risk Heatmap',
        detail: 'Identify Critical/High risk plant clusters across your estate buildings at a glance.',
      },
      {
        step: '02',
        title: 'Drill Down in One Click',
        detail: 'Click any heatmap cell or KPI card to jump straight to the underlying assets and overdue tasks.',
      },
      {
        step: '03',
        title: 'Export Board-Ready Evidence',
        detail: 'Download Compliance PDFs and Certificate Vault indexes for committee packs in seconds.',
      },
    ],
    complianceNote:
      'Aligned to BSRIA BG 29/BG 50 criticality scoring and SFG20 statutory maintenance governance standards across UK public and private estates.',
  },
  {
    slug: 'job-costing',
    number: '09',
    shortLabel: 'Job Costing & POs',
    navDescription: 'In-app & uploaded Finance POs, 3-way match, UK VAT budgets & Asset TCO',
    badge: 'Phase 3',
    demoView: 'job-costing',
    eyebrow: 'Module 09 · Commercial Control, Purchase Orders & Asset TCO',
    headline: 'Control estates spend from contractor quote to approved PO, final invoice, and Asset TCO.',
    subheadline:
      'Raise auto-numbered UK Purchase Orders or upload external Finance POs, attach contractor quotes and invoices straight into your Document Vault, catch invoice overruns automatically, and track annual budgets by nominal cost code.',
    audiences: ['Estates Directors', 'Finance Controllers', 'Facilities Managers'],
    screenshots: [
      {
        src: '/screenshots/job-costing-pos.png',
        alt: 'Job Costing, Purchase Orders & Budgets dashboard showing Committed Open POs, Actual Spend, Pending Approval, Variance Alerts, and UK Nominal Cost Code budget bars',
        caption: 'Executive commercial dashboard with delegated £1,000 approval limit, live KPIs, and UK nominal cost code budgets (6100–6600).',
        urlLabel: 'estatescafm.com/app/job-costing',
        device: 'desktop',
        highlights: [
          'Live Committed (Open POs) vs Actual Spend (Invoiced/Paid) rolled up across your estate budget',
          'Configurable delegated approval threshold (£500–£10,000) routes high-value POs for manager sign-off',
          'Clickable UK nominal cost code cards (6100–6600) filter the ledger in one click and allow inline budget edits',
        ],
      },
      {
        src: '/screenshots/job-costing-ledger.png',
        alt: 'Purchase Order ledger displaying Pending Approval Approve/Reject actions, External Finance PO FIN-88412, +£156.00 invoice variance alert, and clickable uploaded PDF document links',
        caption: 'Filterable PO ledger with 1-click Approve/Reject, External Finance PO tracking, 3-way match variance alerts, and Vault PDF links.',
        urlLabel: 'estatescafm.com/app/job-costing — PO Ledger',
        device: 'desktop',
        highlights: [
          'Inline Approve & Reject controls with timestamped audit trail for orders exceeding delegated spend limits',
          'Automatic amber & rose 3-way match badges flag final invoices exceeding approved PO gross (>10% or >£250)',
          'One-click branded Purchase Order PDF download and Sage / Xero / QuickBooks CSV ledger export',
        ],
      },
      {
        src: '/screenshots/purchase-order-modal.png',
        alt: 'Purchase Order & Job Costing slide-over drawer showing Quick Lump Sum / Detailed Line Items UK VAT calculator, 3-Way Match variance alert, and Commercial Documents synced to Document Vault',
        caption: 'Slide-over PO drawer with UK VAT (20% / 5% / 0%), live 3-way match check, and direct PDF uploads for POs, Quotes & Invoices.',
        urlLabel: 'estatescafm.com/app/job-costing — Edit PO & Upload Docs',
        device: 'desktop',
        highlights: [
          'Switch seamlessly between Quick Lump Sum (for fast contractor PDF logging) and Detailed Line Items',
          'Upload external Finance PO PDFs, contractor quotes, and final invoices directly into Firebase Storage Document Vault',
          'Every uploaded commercial document auto-links to the PO, Plant Asset, Contractor, and central Vault',
        ],
      },
      {
        src: '/screenshots/asset-passport-tco.png',
        alt: 'Asset Passport Costing & POs tab showing 12-Month TCO, Lifetime Spend, Open Committed, and linked Purchase Orders for a commercial boiler',
        caption: 'Asset Total Cost of Ownership (TCO) rolled directly onto every Asset Passport for repair-vs-replace decisions.',
        urlLabel: 'estatescafm.com/app/assets — Asset Passport (Costing & POs)',
        device: 'desktop',
        highlights: [
          'Instant 12-Month TCO, Lifetime Spend, and Open Committed metrics per boiler, lift, chiller, or panel',
          'Raise a new PO or upload a contractor quote directly from Asset Passports, Callouts, Reactive Jobs, or Contractors',
          'Spot high-spend problem plant before commissioning capital replacement proposals',
        ],
      },
    ],
    features: [
      {
        title: 'In-App Auto-Numbered POs & External Finance POs',
        description:
          'Generate sequential Estates POs (PO-2026-0001) with branded A4 PDFs, or record external Sage/Xero PO numbers and upload the Finance PO PDF directly.',
      },
      {
        title: 'Direct Quote, PO & Invoice PDF Uploads',
        description:
          'Attach supplier quotes, job costings, and final invoices inside the PO drawer—automatically stored in tenant-isolated Firebase Storage and visible in the Document Vault.',
      },
      {
        title: 'Automatic 3-Way Match Variance Alerts',
        description:
          'Compare Quoted Gross → Approved PO Gross → Final Invoiced Gross with live amber warnings and rose critical alerts when invoices overrun by >10% or >£250.',
      },
      {
        title: 'UK VAT (20% / 5% / 0%) & Delegated Approvals',
        description:
          'Log a quick lump sum or itemised Labour, Parts, Callout Fee, and Plant Hire lines. Orders above your configurable GBP limit automatically route for Manager sign-off.',
      },
      {
        title: 'Nominal Cost Codes & Annual Budget Bars',
        description:
          'Track spend across pre-configured UK estates nominal codes (6100–6600) with stacked Actual + Committed utilisation bars and inline annual budget management.',
      },
      {
        title: 'Asset TCO & Sage / Xero / QuickBooks CSV Export',
        description:
          'Every PO rolls up into 12-Month & Lifetime Asset TCO on the Asset Passport, and exports cleanly with Supplier Account Numbers and VAT splits for finance teams.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Upload Quote or Raise Estates PO',
        detail:
          'Create a PO from the Job Costing hub, Asset Passport, Callout, or Reactive Job—attach a contractor quote PDF or external Finance PO.',
      },
      {
        step: '02',
        title: 'Sign Off & Issue Branded PO PDF',
        detail:
          'Orders above your delegated spend limit route to Pending Approval; once approved, download a branded PO PDF ready to email to the supplier.',
      },
      {
        step: '03',
        title: 'Reconcile Invoice & Export to Finance',
        detail:
          'Upload the final invoice PDF to trigger automatic 3-way match variance checks, update Asset TCO, and export the reconciled ledger to Sage or Xero.',
      },
    ],
    complianceNote:
      'Built for UK estates commercial governance: supports standard 20%, reduced 5%, and 0% UK VAT rates, delegated approval audit trails, nominal cost code budgeting, and Sage / Xero / QuickBooks CSV reconciliation.',
  },
  {
    slug: 'contractor-portal',
    number: '10',
    shortLabel: 'Contractor Portal',
    navDescription: 'Zero-login magic links for contractor ETAs, quotes, certs & 3-way match invoices',
    badge: 'Phase 4',
    demoView: 'job-costing',
    eyebrow: 'Module 10 · Zero-Login Magic-Link Contractor Portal',
    headline: 'Let contractors upload ETAs, certificates, quotes & invoices—without creating a single login.',
    subheadline:
      'Issue a time-limited, revocable magic link scoped strictly to one Purchase Order, Callout, or Compliance Renewal. Contractors submit directly from their phone or office browser into your Estates Review Queue, where 1-click Accept & File updates your Document Vault, PO ledger, and Audit Trail automatically.',
    audiences: ['Estates Managers', 'Facilities Coordinators', 'External UK Contractors'],
    screenshots: [
      {
        src: '/screenshots/contractor-portal-public.png',
        alt: 'Isolated zero-login Contractor Magic-Link Portal showing PO-2026-0004, £576.00 approved PO value, site instructions, and Attendance, Quote, Certificate & Invoice upload tabs',
        caption: 'Isolated zero-login Contractor Portal scoped strictly to one PO — zero CAFM navigation, zero password friction.',
        urlLabel: 'estatescafm.com/?contractor=c_demoFirePo2026...',
        device: 'desktop',
        highlights: [
          'Zero account setup or password resets — contractors click the link and submit in under 60 seconds',
          'Strictly isolated to a single PO, Callout, or Compliance Renewal with zero visibility into other jobs or buildings',
          'Clear site access instructions, linked plant asset tag, approved PO value, and live link expiry badge',
        ],
      },
      {
        src: '/screenshots/contractor-review-queue.png',
        alt: 'Estates Contractor Portal Inbox & Review Queue drawer showing pending BS 5839-1 fire certificate and exact-match £576.00 final invoice with 1-click Accept & File and Request Revision buttons',
        caption: 'Estates Review Queue holds every contractor upload in Pending Review until 1-click Accept & File or Request Revision.',
        urlLabel: 'estatescafm.com/app/job-costing — Contractor Inbox',
        device: 'desktop',
        highlights: [
          'Nothing silently overwrites your POs, Callouts, or Certificate Vault — staff stay in complete control',
          '1-click Accept & File auto-files PDFs into Document Vault, updates PO invoice/quote figures, and logs an Audit Trail entry',
          '1-click Request Revision sends clear feedback directly back to the contractor’s magic-link page',
        ],
      },
      {
        src: '/screenshots/contractor-share-link-modal.png',
        alt: 'Share Contractor Magic Link slide-over drawer displaying generated https://estatescafm.com/?contractor= link, Copy URL, Open Email Draft, Preview Contractor Portal, expiry selector, and Revoke control',
        caption: 'Issue, preview, email, or revoke scoped magic links from any Purchase Order, Callout, or Contractor Passport.',
        urlLabel: 'estatescafm.com/app/job-costing — Issue Magic Link',
        device: 'desktop',
        highlights: [
          'Configure link expiry (7 / 14 / 30 / 60 days) and choose exactly which upload actions the contractor can use',
          'One-click Copy URL, pre-filled mailto: email draft with PO value & site notes, and live In-App Portal Preview',
          'Instant 1-click Revoke immediately invalidates the token if a supplier changes or work completes early',
        ],
      },
      {
        src: '/screenshots/contractor-portal-invoice.png',
        alt: 'Contractor Magic-Link Portal Final Invoice tab showing live +£72.00 (+12.5%) 3-way match warning against approved £576.00 PO gross and variation notes before submission',
        caption: 'Live 3-way match warning alerts contractors before submitting an invoice above the approved PO gross.',
        urlLabel: 'estatescafm.com/?contractor=... — Final Invoice',
        device: 'desktop',
        highlights: [
          'Catches invoice overruns at the point of upload — prompting contractors to explain agreed variations upfront',
          'Direct PDF & photo uploads quarantined in Firebase Storage (/contractor_portal/{orgId}/{token}/...) up to 15 MB',
          'Eliminates inbox chasing for BS 5839, CP15, LOLER, L8 certificates, RAMS packs, and VAT invoices',
        ],
      },
    ],
    features: [
      {
        title: 'Zero-Login, Single-Scope Magic Links',
        description:
          'Generate unguessable, time-limited links scoped to one Purchase Order, Reactive Callout, or Annual Compliance Renewal—no contractor user seats or password resets.',
      },
      {
        title: 'Four Configurable Contractor Upload Flows',
        description:
          'Toggle Attendance & ETA updates, Contractor Quotes / Job Costings, Statutory Certificates / RAMS / Insurance, and Final Invoices per link.',
      },
      {
        title: 'Estates Review Queue & 1-Click Accept & File',
        description:
          'Every upload arrives safely in Pending Review. Approving automatically files the PDF into Document Vault, links it to the PO/Asset/Contractor, and reconciles figures.',
      },
      {
        title: 'Live 3-Way Match Variance Prompting',
        description:
          'When a contractor enters an invoice gross exceeding the approved PO value, the portal flags the exact £ and % variance immediately and requests variation notes.',
      },
      {
        title: 'Annual Insurance, RAMS & Accreditation Renewal Links',
        description:
          'Send a compliance-only magic link directly from any Contractor Passport so suppliers self-upload renewed Public Liability, SafeContractor, CHAS, or Gas Safe PDFs.',
      },
      {
        title: 'Quarantined Storage & Instant Revocation',
        description:
          'Hardened Firestore & Storage rules prevent link enumeration (list disabled), enforce strict MIME/size limits, isolate tenant data, and allow instant 1-click token revocation.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Issue a Scoped Magic Link in One Click',
        detail:
          'Click Contractor Link on any Purchase Order, Callout, or Contractor Passport—pick an expiry window, copy the link, or launch the pre-filled email draft.',
      },
      {
        step: '02',
        title: 'Contractor Uploads Direct from Phone or Office',
        detail:
          'With zero login required, the engineer or accounts team confirms arrival ETA and uploads signed certificates, RAMS, quotes, or final VAT invoices.',
      },
      {
        step: '03',
        title: 'Review Queue: Accept & Auto-File to Vault',
        detail:
          'Inspect incoming submissions in Contractor Inbox, verify 3-way match, and click Accept & File to update the PO, Certificate Vault, and Audit Trail in one step.',
      },
    ],
    complianceNote:
      'Engineered with strict multi-tenant isolation: public magic links allow exact-token lookup only (directory listing blocked at Firestore rule level), uploads are quarantined per token, and staff sign-off is required before filing into statutory compliance records.',
  },
];

export const ASSET_360_PAGE_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/asset-360-group-overview.png',
    alt: 'Estates CAFM Asset 360 Group View showing Parent Primary Heating and Ventilation Network with 4 clickable sub-asset chips, elapsed lifespan bar, SFG20 compliance split, open remedials, and YTD PO spend',
    caption:
      'Asset 360° Group View monitors entire boiler banks, AHU sets, and risers—summing YTD/lifetime spend while surfacing worst-case statutory risk.',
    urlLabel: 'estatescafm.com/app/asset-360 — Grouped Plant Overview (4 Units)',
    device: 'desktop',
    highlights: [
      'Risk-honest roll-up sums YTD & lifetime PO spend without ever averaging away overdue statutory tasks or expiring certs',
      'Horizontal Lifecycle & Lifespan bar tracks Installed → Expected End-of-Life, Warranty End, and Mid-Life Overhaul markers',
      'Separates SFG20 Red/Pink (Statutory/Mandatory) PPM compliance from Amber/Green (Optimal) tasks with 1-click Audit Bundle export',
    ],
  },
  {
    src: '/screenshots/asset-360-auto-grouping.png',
    alt: 'Estates CAFM Asset Register in Same Name (Site-Scoped) grouping mode showing grouped fire extinguishers and modular gas condensing boilers with YTD and Lifetime spend, linked PO chips, worst-case risk banners, and Group 360 and Inspect buttons',
    caption:
      'Automatic Same-Name (Site-Scoped) & Explicit Asset Grouping clusters identical plant (boilers, fire extinguishers, AHUs) with serial-level records intact.',
    urlLabel: 'estatescafm.com/app/assets — Automatic Same-Name & Explicit Grouping',
    device: 'desktop',
    highlights: [
      'Group instantly by Same Name (Site-Scoped), Type/Category, or Explicit Asset Groups with optional autoMatchRules and alias typo merging',
      'Every grouped card rolls up YTD & Lifetime spend, linked PO chips, and worst-case overdue SFG20 or open remedial alerts',
      'Launch Group 360°, Per-Asset Pass/Fail/N/A Inspections, or SHA-256 Group Audit Bundles in 1 click while keeping serials intact',
    ],
  },
  {
    src: '/screenshots/asset-360-single-lifecycle.png',
    alt: 'Estates CAFM Single Asset 360 drilled down into Hamworthy Wessex ModuMax Modular Gas Condensing Boiler 01 showing breadcrumb trail back to plant group, elapsed lifespan percentage, remaining years, OEM details, and PO links',
    caption:
      'Toggle cleanly between Group View and Single Asset 360° to plan multi-year CapEx replacements unit by unit.',
    urlLabel: 'estatescafm.com/app/asset-360 — Single Asset Lifecycle (GC-LH-BOIL-01)',
    device: 'desktop',
    highlights: [
      'Persistent breadcrumb trail (Asset Register → Plant Group → Individual Unit) keeps context across every drill-down',
      'Exact elapsed lifespan %, remaining service years, warranty cut-offs, and overhaul dates back CapEx replacement proposals',
      'Exception dots on sub-asset chips instantly reveal which specific boiler, lift, or extinguisher in a set needs attention',
    ],
  },
  {
    src: '/screenshots/asset-360-timeline-vault.png',
    alt: 'Estates CAFM Asset 360 lower section displaying Unified Activity Timeline with clickable entity chips, Paperwork and Compliance Vault with staff Verified badges, and horizontal stacked Cost Breakdown splitting PPM Maintenance, Reactive Repairs, and Spares and Parts',
    caption:
      'Unified Activity Timeline, verified Paperwork Vault, and PPM vs. Reactive vs. Spares cost allocation in one calm view.',
    urlLabel: 'estatescafm.com/app/asset-360 — Timeline, Vault & Cost Allocation',
    device: 'desktop',
    highlights: [
      'Filter the chronological timeline by PPM Visits, Reactives, Contractor Call-Outs, or Purchase Orders with clickable chips',
      'Staff-verified Paperwork & Compliance Vault tracks expiry countdowns for CP15, LOLER, L8, OEM manuals & warranties',
      'Horizontal Cost Breakdown bar splits total asset spend across PPM Maintenance, Reactive Repairs & Spares/Parts',
    ],
  },
];

export const VISUAL_MAP_PAGE_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/connection-map-po-hub.png',
    alt: 'Estates CAFM Visual Map centered on Purchase Order PO-2026-0002 showing curved SVG connections to two linked assets with 60% / £532.80 and 40% / £355.20 cost splits, originating In-House Job, Contractor with compliance expiry indicator, converted Quote, Cost Code 6200 budget utilisation bar, and 3 Compliance Vault documents',
    caption:
      'PO-Centered Visual Map traces every pound from an approved Purchase Order to its split assets, quote, contractor, nominal budget, and certificates.',
    urlLabel: 'estatescafm.com/app/visual-map — PO-2026-0002 (10 Connected Modules)',
    device: 'desktop',
    highlights: [
      'Connects all 10 Estates CAFM modules bidirectionally: Assets, PPMs, In-House Jobs, Breakdowns, Call-Outs, Contractors, Quotes, POs, Cost Codes & Certificates',
      'Displays proportional multi-asset PO cost splits (60% / £532.80 & 40% / £355.20) alongside live 3-Way Match invoice variance alerts',
      'Shows live UK Nominal Cost Code budget utilisation (e.g. 6200 Reactive Repairs) and supplier compliance status right on the canvas',
    ],
  },
  {
    src: '/screenshots/connection-map-asset-hub.png',
    alt: 'Estates CAFM Visual Map pivoted onto Asset GC-WGH-LIFT-01 showing persistent breadcrumb trail back to PO-2026-0002, center Asset card with £1,492.80 allocated spend, statutory LOLER PPM schedules, linked In-House Jobs, Contractors, Quotes, POs with 60% split badge, and Cost Codes',
    caption:
      'Click any card to pivot the entire graph—following unlimited hops across assets, jobs, contractors, and spend with persistent breadcrumbs.',
    urlLabel: 'estatescafm.com/app/visual-map — PO-2026-0002 > GC-WGH-LIFT-01',
    device: 'desktop',
    highlights: [
      'Persistent breadcrumb trail (← Back · PO-2026-0002 > GC-WGH-LIFT-01) lets teams traverse across modules with zero lost context',
      'Asset Allocated Spend sums exact proportional PO splits automatically (£532.80 at 60% + £960.00 = £1,492.80)',
      'Click ↗ on any node to open its full slide-over drawer, or + Link Record to attach missing POs, jobs, or certificates on the spot',
    ],
  },
  {
    src: '/screenshots/po-multi-asset-cost-split.png',
    alt: 'Estates CAFM Purchase Order slide-over drawer showing Visual Map header button, horizontal Lifecycle Traceability Chain, Multi-Asset Cost Allocation proportional split bar allocating 60% (£532.80) and 40% (£355.20) across two assets with Equal Split and Attach Another Asset controls, and the 10-module Connected Records panel',
    caption:
      'Multi-Asset PO Cost Allocation splits shared contractor invoices cleanly across plant units so Asset 360° TCO figures stay exact.',
    urlLabel: 'estatescafm.com/app/job-costing — Multi-Asset Cost Split & Drawer',
    device: 'desktop',
    highlights: [
      'Allocate exact % or £ shares across multiple assets on one PO with 1-click Equal Split and + Attach Another Asset picker',
      'Top Lifecycle Traceability Strip (Asset → Job → Quote → PO → Invoice) jumps straight to any connected record or launches Visual Map',
      'Escalate any In-House Job into a Contractor Call-Out or Purchase Order in 1 click with automatic bidirectional back-linking',
    ],
  },
  {
    src: '/screenshots/visual-map-quote-comparison.png',
    alt: 'Estates CAFM Side-by-Side Quote Comparison drawer showing Lifecycle Chain strip, Show Client-Facing View toggle, two competing contractor bids with Ex VAT, VAT, Inc VAT, Lead Time, Labour vs Parts split, Warranty, RAMS PDF badges, Compliance status dots, Request Revision, and Convert Quote to PO',
    caption:
      'Compare competing contractor quotes side by side—then convert the winning bid straight into a linked PO that flows onto Visual Map & Asset 360°.',
    urlLabel: 'estatescafm.com/app/job-costing — Side-by-Side Quote Comparison',
    device: 'desktop',
    highlights: [
      'Compare Ex VAT, UK VAT, Inc VAT, Lead Time, Labour vs. Parts split, Warranty, RAMS PDFs & supplier accreditation expiry in one matrix',
      'Built-in Show Client-Facing View toggle redacts internal margins & labour rates when sharing commercial approvals with stakeholders',
      '1-click Convert Quote to PO snapshots the accepted bid and links it straight to the Asset, Cost Code, Contractor, and Visual Map',
    ],
  },
];

export const DOCUMENT_VAULT_PAGE_SCREENSHOTS: MarketingScreenshotSpec[] = [
  {
    src: '/screenshots/certificate-vault.png',
    alt: 'Estates CAFM SFG20 Compliance Certificate and Document Vault showing 4 KPI cards, SFG20 Red Coverage ring, Statutory Upload Reminders banner, Folder View grouped by SFG20 Discipline, and plain-English folder cards with ZIP and Upload actions',
    caption:
      'SFG20 Compliance Folder Explorer organises all certificates, RAMS, POs, and manuals into 10 UK statutory folders—with plain-English descriptions of what belongs inside.',
    urlLabel: 'estatescafm.com/app/document-vault — SFG20 Folder Explorer',
    device: 'desktop',
    highlights: [
      '4 executive KPI cards track SFG20 Red Statutory Coverage %, Missing Legal Certs, Expiring renewals, and Total Files & Size',
      'Switch instantly between Folder View grouped by SFG20 Discipline, Building / Site, or Document Type',
      'Every folder displays UK legislation, file counts, exception pills, 1-click Download ZIP, and pre-tagged Upload',
    ],
  },
  {
    src: '/screenshots/vault-folder-inspector.png',
    alt: 'Estates CAFM Document Vault Split Folder Inspector open to Fire and Life Safety showing persistent left Vault Folders tree, breadcrumb, UK legislation standard, inline drag-and-drop upload bar, folder reminders, and 1-click Preview and Download buttons',
    caption:
      'Split Folder Inspector pairs a persistent folder tree with inline drag-and-drop auto-filing, folder-level legal gaps, and 1-click Preview, Download & ZIP.',
    urlLabel: 'estatescafm.com/app/document-vault — Fire & Life Safety Folder',
    device: 'desktop',
    highlights: [
      'Drag and drop any PDF or certificate photo directly into a folder to auto-tag its SFG20 category, legislation, and building',
      'Every file explains what it is in plain English alongside linked Asset / Contractor chips, Pass/Fail badges, and expiry countdowns',
      '1-click Preview, single-file Download, and Download Folder (.zip) bundle files with an audit CSV index & manifest',
    ],
  },
  {
    src: '/screenshots/vault-legal-reminders.png',
    alt: 'Estates CAFM SFG20 Legal Paperwork Reminders and Gap Tracker displaying MISSING CERT and SFG20 Red Statutory badges, UK legislation citations, configurable 30d 60d 90d expiry window, Export Legal Gap Report PDF, Chase Contractor, and Upload Certificate buttons',
    caption:
      'Automated SFG20 Legal Paperwork Reminders flag missing, expired, and soon-to-expire statutory certificates with exact UK legislation and 1-click remediation.',
    urlLabel: 'estatescafm.com/app/document-vault — SFG20 Legal Reminders',
    device: 'desktop',
    highlights: [
      'Cross-checks every SFG20 Red (Statutory) and Pink (Mandatory) asset, regime, certificate, and contractor insurance policy',
      'Configurable 30d / 60d / 90d renewal alert windows per company—synced automatically into Home Morning Triage & Action Inbox',
      '1-click Upload Certificate pre-fills the exact Asset, Category, and UK Standard; Chase Contractor sends a zero-login Magic Link',
    ],
  },
  {
    src: '/screenshots/vault-all-files.png',
    alt: 'Estates CAFM Document Vault All Files register table showing plain-English document descriptions, clickable SFG20 Folder chips, linked Asset and Contractor chips, colour-coded expiry badges, and Preview and Download buttons on every file',
    caption:
      'Searchable All Files Register makes 100% of company documents instantly previewable and downloadable—with zero dead links.',
    urlLabel: 'estatescafm.com/app/document-vault — All Files Register',
    device: 'desktop',
    highlights: [
      'Filter across Document Types, Expiry States (Expired, ≤30d, 31–60d, Valid), Buildings, and instant keyword search',
      '100% of records support 1-click Preview & Download (fetching exact uploaded files or generating branded SFG20 Compliance PDFs)',
      'Export the full vault as a structured SFG20 .zip archive or CSV audit index in one click for HSE inspectors and governors',
    ],
  },
];

export function getMarketingModuleBySlug(
  slug: string
): MarketingModulePageData | undefined {
  return MARKETING_MODULE_PAGES.find((m) => m.slug === slug);
}

export function routeToPath(route: MarketingRoute): string {
  switch (route.kind) {
    case 'home':
      return '/';
    case 'asset-360':
      return '/asset-360';
    case 'visual-map':
      return '/visual-map';
    case 'document-vault':
      return '/document-vault';
    case 'live-speed':
      return '/live-speed';
    case 'modules-hub':
      return '/modules';
    case 'module-detail':
      return `/modules/${route.slug}`;
    case 'field-proof':
      return '/field-proof';
    case 'compliance':
      return '/compliance';
    case 'seo-ppm-scheduling':
      return '/features/ppm-scheduling';
    case 'seo-reactive-maintenance':
      return '/features/reactive-maintenance';
    case 'seo-compliance-asset-register':
      return '/features/compliance-asset-register';
    case 'seo-small-teams':
      return '/solutions/small-maintenance-teams';
    case 'seo-vs-legacy-cafm':
      return '/vs/legacy-cafm';
    case 'seo-pricing':
      return '/pricing';
    case 'seo-faq':
      return '/faq';
  }
}

export function routeToHash(route: MarketingRoute): string {
  return `#${routeToPath(route)}`;
}

/**
 * Parses either clean path routes (`/features/ppm-scheduling`, `/vs/legacy-cafm`, `/pricing`,
 * `/faq`, `/asset-360`, `/visual-map`, `/document-vault`, `/modules/ppm-schedule`) or legacy hash routes
 * into a typed MarketingRoute.
 */
export function parseMarketingRoute(hash: string, pathname = '/'): MarketingRoute {
  const cleanHash = (hash || '').trim();
  let normalized = '';

  if (cleanHash.startsWith('#/')) {
    normalized = cleanHash.slice(1).toLowerCase();
  } else if (
    cleanHash === '#asset-360' ||
    cleanHash === '#visual-map' ||
    cleanHash === '#document-vault' ||
    cleanHash === '#live-speed' ||
    cleanHash === '#modules' ||
    cleanHash === '#field-proof' ||
    cleanHash === '#compliance' ||
    cleanHash === '#pricing' ||
    cleanHash === '#faq'
  ) {
    normalized = `/${cleanHash.slice(1).toLowerCase()}`;
  } else if (pathname && pathname !== '/' && !pathname.startsWith('/portal') && !pathname.startsWith('/mobile')) {
    normalized = pathname.toLowerCase();
  }

  normalized = normalized.replace(/\/+$/, '');

  if (normalized === '/features/ppm-scheduling') return { kind: 'seo-ppm-scheduling' };
  if (normalized === '/features/reactive-maintenance') return { kind: 'seo-reactive-maintenance' };
  if (normalized === '/features/compliance-asset-register') {
    return { kind: 'seo-compliance-asset-register' };
  }
  if (normalized === '/solutions/small-maintenance-teams') return { kind: 'seo-small-teams' };
  if (normalized === '/vs/legacy-cafm') return { kind: 'seo-vs-legacy-cafm' };
  if (normalized === '/pricing') return { kind: 'seo-pricing' };
  if (normalized === '/faq') return { kind: 'seo-faq' };

  if (normalized === '/asset-360' || normalized === '/modules/asset-360') {
    return { kind: 'asset-360' };
  }
  if (normalized === '/visual-map' || normalized === '/modules/visual-map') {
    return { kind: 'visual-map' };
  }
  if (normalized === '/document-vault' || normalized === '/certificate-vault') {
    return { kind: 'document-vault' };
  }
  if (normalized === '/live-speed') return { kind: 'live-speed' };
  if (normalized === '/modules') return { kind: 'modules-hub' };
  if (normalized === '/field-proof') return { kind: 'field-proof' };
  if (normalized === '/compliance') return { kind: 'compliance' };

  if (normalized.startsWith('/modules/')) {
    const slug = normalized.slice('/modules/'.length);
    const matched = getMarketingModuleBySlug(slug);
    if (matched) {
      return { kind: 'module-detail', slug: matched.slug };
    }
    return { kind: 'modules-hub' };
  }

  return { kind: 'home' };
}

export function getActiveTopSection(route: MarketingRoute): MarketingTopSectionId {
  switch (route.kind) {
    case 'home':
      return 'home';
    case 'asset-360':
      return 'asset-360';
    case 'visual-map':
      return 'visual-map';
    case 'document-vault':
      return 'document-vault';
    case 'live-speed':
      return 'live-speed';
    case 'modules-hub':
    case 'module-detail':
      return 'modules';
    case 'seo-ppm-scheduling':
    case 'seo-reactive-maintenance':
    case 'seo-compliance-asset-register':
      return 'features';
    case 'seo-small-teams':
      return 'solutions';
    case 'seo-vs-legacy-cafm':
      return 'vs-legacy';
    case 'seo-pricing':
      return 'pricing';
    case 'seo-faq':
      return 'faq';
    case 'field-proof':
      return 'field-proof';
    case 'compliance':
      return 'compliance';
  }
}
