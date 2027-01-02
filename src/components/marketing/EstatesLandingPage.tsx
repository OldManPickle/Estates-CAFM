import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  Compass,
  CreditCard,
  Database,
  Download,
  FolderOpen,
  GraduationCap,
  HeartHandshake,
  History,
  Hotel,
  Landmark,
  Layers,
  Lock,
  Menu,
  Moon,
  Network,
  Palette,
  Play,
  Presentation,
  QrCode,
  RotateCcw,
  School,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { BRAND_ICON_SRC, BRAND_NAME } from '../../utils/branding';
import {
  DEFAULT_STRIPE_PRICE_LABEL,
  getStripePaymentLinkBaseUrl,
} from '../../utils/stripePaymentLinks';
import {
  buildGoodenoughDemoBundle,
  computeDemoPreviewCounts,
  type DemoPreviewCounts,
  type GoodenoughDemoBundle,
} from '../../data/liveDemoData';
import plantroomImg from '../../assets/images/engineer_tablet_plantroom_1797022829850.jpg';
import campusImg from '../../assets/images/estate_campus_architecture_1797022832859.jpg';
import { LiveSpeedSandbox } from './LiveSpeedSandbox';
import { MarketingFeaturePage } from './MarketingFeaturePage';
import {
  MARKETING_MODULE_PAGES,
  getActiveTopSection,
  parseMarketingRoute,
  routeToPath,
  type MarketingRoute,
} from './marketingRoutes';
import {
  HOMEPAGE_FAQS,
  applyMarketingSeoMetadata,
} from '../../utils/marketingSeo';

export type LandingDemoTargetView =
  | 'home'
  | 'connected-hub'
  | 'table'
  | 'asset-360'
  | 'visual-map'
  | 'ppm-schedule'
  | 'risk-intelligence'
  | 'contractors'
  | 'reactive'
  | 'callouts'
  | 'audit-trail'
  | 'document-vault'
  | 'job-costing'
  | 'my-jobs'
  | 'data-hub'
  | 'customize-nav'
  | 'changelog'
  | 'users';

interface EstatesLandingPageProps {
  onLaunchGuidedTour: (initialView?: LandingDemoTargetView) => void;
  onOpenSignIn: () => void;
  onOpenRequestAccess: () => void;
  onOpenOnboardingWizard?: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onOpenOccupantPortal?: (mode?: 'report' | 'track') => void;
  demoBundle?: GoodenoughDemoBundle;
  demoPreviewCounts?: DemoPreviewCounts;
}

const HERO_PREVIEW_TABS = [
  {
    id: 'job-lifecycle-pipeline',
    label: '7-Stage Job Pipeline',
    src: '/screenshots/job-lifecycle-pipeline.png',
    url: 'estatescafm.com/app/reactive — Visual Job Lifecycle Pipeline (7-Stage End-to-End Tracker)',
    caption: 'Visual Job Lifecycle Pipeline: Track every in-house and contractor job across all 7 stages — Reported (QR) → Triage → Quotes → PO → Gate & PTW → Cert & Vault → Paid — with 1-click Next Actions',
    route: { kind: 'module-detail', slug: 'reactive-qr' } as MarketingRoute,
  },
  {
    id: 'ppm-visual-pipeline',
    label: 'SFG20 PPM Pipeline',
    src: '/screenshots/ppm-visual-pipeline.png',
    url: 'estatescafm.com/app/ppm-schedule — SFG20 PPM Lifecycle Pipeline (Single & Grouped Assets)',
    caption: 'SFG20 PPM Lifecycle Pipeline: Track single units and grouped asset sets across 6 visual stages — Scheduled → Contractor Booked → RAMS & Gate → SFG20 Checklist → Cert to Vault → PO & Closed',
    route: { kind: 'module-detail', slug: 'ppm-schedule' } as MarketingRoute,
  },
  {
    id: 'commercial-po-pipeline',
    label: 'Quotes & PO Pipeline',
    src: '/screenshots/commercial-po-pipeline.png',
    url: 'estatescafm.com/app/job-costing — Commercial, Quote & PO Pipeline (Multi-Asset Splits)',
    caption: 'Commercial, Quote & PO Pipeline: Visualise every quote, approved PO, verified contractor site visit, 3-way invoice match variance, and grouped multi-asset cost split across 6 connected stages',
    route: { kind: 'module-detail', slug: 'job-costing' } as MarketingRoute,
  },
  {
    id: 'compliance-vault-pipeline',
    label: 'Compliance Pipeline',
    src: '/screenshots/compliance-vault-pipeline.png',
    url: 'estatescafm.com/app/document-vault — Statutory Compliance Vault Pipeline (Single & Grouped)',
    caption: 'Statutory Compliance Pipeline: Track every CP12, EICR, LOLER, L8 & Fire certificate from SFG20 rule & 60-day reminder through upload, expiry countdown gate, and SHA-256 verification',
    route: { kind: 'document-vault' } as MarketingRoute,
  },
  {
    id: 'asset-lifecycle-pipeline',
    label: 'Asset & Group Pipeline',
    src: '/screenshots/asset-lifecycle-pipeline.png',
    url: 'estatescafm.com/app/assets — Asset & Grouped Plant Lifecycle Pipeline',
    caption: 'Asset & Grouped Plant Pipeline: Track identical grouped fleets and single serial assets across Commissioning, Active Service, Mid-Life Overhaul, End-of-Life Watch & Lifetime PO Spend',
    route: { kind: 'asset-360' } as MarketingRoute,
  },
  {
    id: 'connected-hub-workstreams',
    label: 'Connected Hub',
    src: '/screenshots/connected-hub-workstreams.png',
    url: 'estatescafm.com/app/connected-hub — End-to-End Connected Workstreams',
    caption: 'Unified Connected Hub: 5-stage horizontal workstreams linking Assets, Reactives, Callouts, Contractors, POs & Paperwork with 1-click missing-link fixes',
    route: { kind: 'visual-map' } as MarketingRoute,
  },
  {
    id: 'connected-hub-connector',
    label: 'Connector Map',
    src: '/screenshots/connected-hub-connector-map.png',
    url: 'estatescafm.com/app/connected-hub — 4-Column Hover-to-Illuminate Connector Map',
    caption: 'Hover or pin any Asset, Breakdown, Contractor, or PO to illuminate its full 4-column SVG thread across the entire estate',
    route: { kind: 'visual-map' } as MarketingRoute,
  },
  {
    id: 'connected-hub-gate',
    label: 'Paperwork Gate',
    src: '/screenshots/connected-hub-paperwork-gate.png',
    url: 'estatescafm.com/app/connected-hub — Split-Pane Paperwork Gate & Hover-Peek Cards',
    caption: 'Inline [RAMS][CERT][PO][INV] badges, 3-way PO invoice match gate, Magic Link cert requests & live Hover-Peek Cards on every chip',
    route: { kind: 'visual-map' } as MarketingRoute,
  },
  {
    id: 'asset-360',
    label: 'Asset 360°',
    src: '/screenshots/asset-360-group-overview.png',
    url: 'estatescafm.com/app/asset-360 — Asset 360° & Grouped Plant Lifecycle',
    caption: 'Estates CAFM Asset 360°: Monitor single units, automatic same-name sets & plant banks with lifespan bars, SFG20 compliance & PO costing',
    route: { kind: 'asset-360' } as MarketingRoute,
  },
  {
    id: 'connection-map',
    label: 'Visual Map',
    src: '/screenshots/connection-map-po-hub.png',
    url: 'estatescafm.com/app/visual-map — 10-Module Asset & Costing Graph',
    caption: 'Estates CAFM Visual Map: Trace any PO, multi-asset cost split, Contractor, Quote, Job, Cost Code or Certificate in one clickable graph',
    route: { kind: 'visual-map' } as MarketingRoute,
  },
  {
    id: 'document-vault',
    label: 'Document Vault',
    src: '/screenshots/certificate-vault.png',
    url: 'estatescafm.com/app/document-vault — SFG20 Folders & Legal Upload Reminders',
    caption: 'Estates CAFM Document Vault: 10 UK SFG20 folders with plain-English guidance, automated legal upload reminders & 1-click file/ZIP downloads',
    route: { kind: 'document-vault' } as MarketingRoute,
  },
  {
    id: 'ptw-gate',
    label: 'Permits & Sign-In Gate',
    src: '/screenshots/ptw-gate-command-desk.png',
    url: 'estatescafm.com/app/contractors — Digital Permits-to-Work & Reception QR Gate',
    caption: 'Replace paper permits & standalone £5k/yr sign-in apps: live PLI/RAMS/Asbestos gate checks, 60-min Hot Works fire-watch & Emergency Muster Roll',
    route: { kind: 'module-detail', slug: 'contractor-portal' } as MarketingRoute,
  },
  {
    id: 'contractor-onsite-ledger',
    label: 'On-Site Log & Cost',
    src: '/screenshots/contractor-onsite-ledger.png',
    url: 'estatescafm.com/app/contractors — Monthly & Yearly Contractor On-Site Log & Cost Guide',
    caption: 'Admin & Manager visual guide showing who was on site, when & which building they worked in — tied directly into Quotes, Purchase Orders, Invoiced spend & £/hr',
    route: { kind: 'module-detail', slug: 'contractor-portal' } as MarketingRoute,
  },
  {
    id: 'company-branding',
    label: 'Company Branding',
    src: '/screenshots/company-branding-studio.png',
    url: 'estatescafm.com/app/users — Company Logo & Brand Customisation Studio',
    caption: 'White-Label Company Branding: Upload your organisation logo on a crisp white tile, select a WCAG-verified brand colour, and sync instantly to the Sidebar, Staff Welcome Cards, QR Fault Portal, Reception Gate & PDFs',
    route: { kind: 'module-detail', slug: 'home-overview' } as MarketingRoute,
  },
  {
    id: 'home',
    label: 'Home & Triage',
    src: '/screenshots/home-overview.png',
    url: 'estatescafm.com/app/home — Expandable Light Sidebar & Morning Triage',
    caption: 'Expandable light sidebar with inline sub-trees, single 56px utility bar, KPI health rings & inline Needs Your Action Today triage queue',
    route: { kind: 'module-detail', slug: 'home-overview' } as MarketingRoute,
  },
  {
    id: 'action-inbox',
    label: 'Action Inbox',
    src: '/screenshots/action-inbox-drawer.png',
    url: 'estatescafm.com/app/home — Live Action Inbox & + New Quick Create',
    caption: 'Slide-over Action Inbox Bell with Approvals, Alerts & Feed pills plus 1-click PO approval, PPM sign-off & contractor renewal dispatch',
    route: { kind: 'module-detail', slug: 'home-overview' } as MarketingRoute,
  },
  {
    id: 'assets',
    label: 'Smart Grouping',
    src: '/screenshots/asset-360-auto-grouping.png',
    url: 'estatescafm.com/app/assets — Same-Name & Explicit Asset Groups',
    caption: 'Automatic Same-Name (Site-Scoped) & Explicit Asset Grouping with YTD spend, linked POs & worst-case statutory risk',
    route: { kind: 'asset-360' } as MarketingRoute,
  },
  {
    id: 'ppm-board',
    label: 'PPM Action Board',
    src: '/screenshots/ppm-schedule.png',
    url: 'estatescafm.com/app/ppm-schedule',
    caption: 'Calm 3-column Overdue → Due This Week → Upcoming board with monthly compliance bar & 1-click Sign Off',
    route: { kind: 'module-detail', slug: 'ppm-schedule' } as MarketingRoute,
  },
  {
    id: 'reactive',
    label: 'Dispatch Desk',
    src: '/screenshots/unified-dispatch-desk.png',
    url: 'estatescafm.com/app/reactive — Dispatch & SLA Desk',
    caption: '5-stage flow bar, live Engineer Shift Capacity load bars, Dual SLA hairlines & 1-click Trade-Match assignment',
    route: { kind: 'module-detail', slug: 'reactive-qr' } as MarketingRoute,
  },
  {
    id: 'board-pack',
    label: 'Board Pack',
    src: '/screenshots/board-pack-presentation.png',
    url: 'estatescafm.com/app — Live Boardroom Presentation',
    caption: '1-click Monthly Governor & Board Compliance Pack with full-screen 7-slide live presentation & 16:9 PDF export',
    route: { kind: 'compliance' } as MarketingRoute,
  },
  {
    id: 'contractor-portal',
    label: 'Contractor Portal',
    src: '/screenshots/contractor-portal-public.png',
    url: 'estatescafm.com/?contractor=c_demoFirePo2026...',
    caption: 'Zero-login magic links for contractor ETAs, certificates, quotes & 3-way match invoices',
    route: { kind: 'module-detail', slug: 'contractor-portal' } as MarketingRoute,
  },
  {
    id: 'backups',
    label: '3-Slot Backups',
    src: '/screenshots/company-backups-slots.png',
    url: 'estatescafm.com/app/users — Company Backups',
    caption: '3 rolling full-database cloud backups with 1-click JSON download & Safe Rollback',
    route: { kind: 'compliance' } as MarketingRoute,
  },
] as const;

const CONNECTED_HUB_SHOWCASE_SCREENSHOTS = [
  {
    id: 'workstreams',
    label: 'Workstream Canvas',
    badge: '5-Stage Live Threads',
    src: '/screenshots/connected-hub-workstreams.png',
    url: 'estatescafm.com/app/connected-hub — Connected Operations Workstream Canvas',
    alt: 'Estates CAFM Unified Connected Hub Workstream Canvas showing 4 summary KPIs (Active Threads, Missing Paperwork, Missing PO, 3-Way Matched), exception filter pills, and 5-stage horizontal workflows connecting Asset / Trigger, Reactive / Callout / PPM, Contractor & Quote, Purchase Order, and Paperwork & Sign-Off with dashed amber Raise Purchase Order and Request / Upload PDF action cards',
    headline: 'See every Asset, Callout, PPM, PO & Certificate threaded left-to-right',
    caption:
      'Stop tab-hopping to find stalled jobs. Click Missing PO or Missing Paperwork to isolate exceptions instantly, then fix broken links right in the row via dashed amber + Raise Purchase Order or + Request / Upload PDF cards.',
    points: [
      '5-stage visual pipeline links Asset → Reactive/Callout/PPM → Contractor/Quote → PO → Paperwork',
      'Dashed amber missing-link cards let coordinators convert quotes, raise POs, or request certs in 1 click',
      'Inline [RAMS] [CERT] [PO] [INV] micro-badges highlight compliance and commercial gaps across every row',
      'Respects 3-Tier RBAC automatically—hiding PO totals and quotes from restricted roles',
    ],
  },
  {
    id: 'connector-map',
    label: 'Hover-to-Illuminate Map',
    badge: '4-Column SVG Connector',
    src: '/screenshots/connected-hub-connector-map.png',
    url: 'estatescafm.com/app/connected-hub — 4-Column Hover-to-Illuminate Connector Map',
    alt: 'Estates CAFM 4-Column Hover-to-Illuminate Visual Module Connector showing Assets & Groups, PPMs & Reactives, Contractors, and POs & Paperwork connected by curved SVG Bezier paths with Primary Heating & Boiler Plant pinned and illuminated across BRK-3101, Aqua Legionella Hygiene Ltd, and L8 Legionella Water Sample Certificate while unrelated nodes softly dim',
    headline: 'Hover any Asset, Contractor, or PO to light up its full estate thread',
    caption:
      'Understand complex building plant relationships in one glance. Hover or pin any card across Assets & Groups, PPMs & Reactives, Contractors, and POs & Paperwork to trace smooth SVG connector curves while unrelated cards gently dim.',
    points: [
      'Live curved SVG Bezier paths link Assets, PPMs, Reactives, Callouts, Contractors, POs & Certificates',
      'Works bidirectionally—pin a Boiler Plant, a Contractor, or a PO to see every upstream and downstream link',
      'Bottom summary bar tallies open jobs, contractors, committed PO spend & exceptions with 1-click Asset 360° jump',
      'Double-click any card on the board to open its full slide-over drawer without losing context',
    ],
  },
  {
    id: 'paperwork-gate',
    label: 'Paperwork Gate & Hover-Peek',
    badge: '3-Way Match + Peek Cards',
    src: '/screenshots/connected-hub-paperwork-gate.png',
    url: 'estatescafm.com/app/connected-hub — Split-Pane Paperwork Gate & EntityChip Hover-Peek',
    alt: 'Estates CAFM Split-Pane Connected Thread & Paperwork Gate showing Active Work & Commercial Queue on the left with [RAMS][CERT][PO][INV] pills, Connected Lifecycle Chain and 3-card Paperwork & 3-Way Match Gate on the right, and a live Portal Hover-Peek Card open over Asset chip GC-WGH-CAL-01 displaying SFG20 Red status, Building, Next PPM, Open Jobs, and £744 PO Spend',
    headline: 'Verify RAMS, chase missing certs via Magic Link & preview any record on hover',
    caption:
      'Bring compliance paperwork and finance approvals onto one calm split-pane screen—and hover any Asset, Contractor, Callout, or PO chip anywhere in Estates CAFM to pop a crisp Hover-Peek Card before you even click.',
    points: [
      '3 visual document cards verify RAMS PDF, Statutory/Completion Certificate & Supplier Invoice vs PO 3-way match',
      '1-click Magic Link button sends a zero-login upload link straight to the contractor for missing certificates',
      'Global Portal Hover-Peek Cards on every EntityChip preview status, next PPM, open jobs & £ spend with zero clipping',
      'Keyboard ↑ / ↓ queue navigation lets compliance and finance leads clear sign-offs without modal hopping',
    ],
  },
] as const;

const UNIFIED_VISUAL_ARCHITECTURE_SCREENSHOTS = [
  {
    id: 'job-lifecycle-pipeline',
    label: '7-Stage Job Pipeline',
    badge: 'End-to-End Tracker',
    src: '/screenshots/job-lifecycle-pipeline.png',
    url: 'estatescafm.com/app/reactive — Visual Job Lifecycle Pipeline (7-Stage End-to-End Tracker)',
    alt: 'Estates CAFM Visual Job Lifecycle Pipeline showing the expanded 7-step horizontal progress stepper (Reported QR, In-House Triage, Quotes, PO Pending Approval, Gate and Hot Works PTW 41:54 Fire Watch, Cert and Vault, Invoiced and Paid) and multi-row active swimlane table with Blocked at Gate exception highlight, Paperwork badges, GBP values, and 1-click Next Action buttons',
    headline: 'See every step of every in-house & contractor job across 7 connected stages',
    caption:
      'Replace fragmented status tabs with one unmistakable visual pipeline. Click any active job to inspect its 7-stage progress bar from QR report through triage, quotes, Purchase Order approval, Reception Gate & Hot Works PTW, Certificate Vault, and Paid Invoice—with a single 1-click Next Action button on every row.',
    points: [
      '7 connected stages: Reported (QR) → In-House Triage → Quotes → PO Approved (£) → Gate & PTW → Cert & Vault → Invoiced & Paid',
      'Live exception highlights surface Blocked at Gate (expired PLI) in rose red and active 60-min Hot Works Fire-Watch timers in amber',
      'Click any stage circle or row to jump straight to the Quote, PO, Permit-to-Work, Asset Passport, or Vault Certificate',
      'Instant In-House, Contractor, Exceptions, and Completed filters with 1-click Resolve Block, Approve PO, View PTW & Sign Off Cert actions',
    ],
  },
  {
    id: 'ppm-visual-pipeline',
    label: '6-Stage SFG20 PPM Pipeline',
    badge: 'Single & Grouped Assets',
    src: '/screenshots/ppm-visual-pipeline.png',
    url: 'estatescafm.com/app/ppm-schedule — SFG20 PPM Lifecycle Pipeline (Single & Grouped Assets)',
    alt: 'Estates CAFM SFG20 PPM Lifecycle Pipeline showing 6-stage connected horizontal stepper for grouped Eyebolts and Fall Arrest Anchorage System and multi-row swimlane table combining Grouped Assets and Single Assets with RAMS Missing alerts, Overdue badges, linked PO spend, and 1-click Resolve Overdue, Upload Cert, and Complete Checklist buttons',
    headline: 'Manage planned maintenance across single units & grouped asset fleets visually',
    caption:
      'Every SFG20 Red (Statutory), Pink (Mandatory), Amber, and Green schedule—whether a single lift or a grouped bank of boilers or fire extinguishers—moves across one clear 6-stage pipeline with RAMS checks, checklist completion, Vault certificates, and linked PO values.',
    points: [
      'Unified Single & Grouped Asset rows: group identical fire extinguishers, boilers, or eyebolts while keeping serial records intact',
      '6 visual stages: Scheduled (SFG20) → Contractor Booked → RAMS & Gate OK → SFG20 Checklist → Cert to Vault → PO & Closed',
      'Exception sorting automatically floats Overdue tasks and RAMS Missing gates to the top with 1-click Resolve Overdue & Upload Cert',
      'Click any asset, group chip, contractor pill, or PO amount to open Asset 360°, Contractor Passport, or Purchase Order instantly',
    ],
  },
  {
    id: 'commercial-po-pipeline',
    label: '6-Stage Quotes & PO Pipeline',
    badge: '3-Way Match & Split POs',
    src: '/screenshots/commercial-po-pipeline.png',
    url: 'estatescafm.com/app/job-costing — Commercial, Quote & PO Pipeline (Single & Multi-Asset Splits)',
    alt: 'Estates CAFM Commercial Quote and PO Pipeline showing 6-stage connected stepper for PO-2026-0001 with Grouped Primary Heating Network chip and multi-row swimlane table featuring Grouped Split POs, +£156 3-way match variance alert, Pending Quotes, and 1-click Approve PO, Review Variance, and Convert to PO actions',
    headline: 'Connect every Quote, Purchase Order, site visit & multi-asset split in one visual tracker',
    caption:
      'See commercial control at a glance without digging through spreadsheets. Every contractor quote and Purchase Order tracks across 6 stages—automatically surfacing multi-asset/grouped cost splits, verified contractor attendance, and 3-way invoice variances in amber or red.',
    points: [
      '6 commercial stages: Job & Asset Linked → Quotes Compared → PO Approved → Verified On Site → 3-Way Match → Paid & Synced',
      'Surfaces Grouped Plant & Multi-Asset Split POs directly alongside individual asset orders so TCO reconciles automatically',
      'Flags invoice variances immediately (e.g. +£156 vs Quote) before Finance authorises payment',
      '1-click Approve PO (£), Review Variance, Compare Quotes, and Convert to PO directly from every pipeline row',
    ],
  },
  {
    id: 'dispatch-desk',
    label: 'Reactive & SLA Dispatch',
    badge: 'Live Capacity & Dual SLAs',
    src: '/screenshots/unified-dispatch-desk.png',
    url: 'estatescafm.com/app/reactive — In-House Reactive & Dispatch Desk',
    alt: 'Estates CAFM Reactive and Dispatch Desk showing 4 KPI cards, clickable 5-stage workflow bar (New, Assigned, In Progress, On Hold / Parts, Completed Today), Engineer Shift Capacity load bars, Dual Triage and Fix SLA progress hairlines, and 1-click Assign Engineer popover with Trade Match indicator',
    headline: 'Dispatch engineers in 1 click with live shift capacity, Dual SLAs & trade-match hints',
    caption:
      'Give your estates helpdesk instant calm clarity over every open fault. Filter the entire queue with the clickable 5-stage flow bar, check engineer workload at a glance, monitor separate Triage and Fix SLA hairlines, and assign the right trade-matched engineer without leaving the board.',
    points: [
      'Clickable 5-stage workflow bar (New → Assigned → In Progress → On Hold / Parts → Completed Today) with live counts',
      'Engineer Shift Capacity cards show active workload bars (e.g. 2/5 live) and filter the queue in 1 click',
      'Dual SLA progress hairlines (Triage SLA & Fix SLA) turn amber near breach and red on overdue exceptions',
      '1-click Assign Engineer popover surfaces automatic Trade Match indicators so plumbing, electrical & HVAC jobs go to the right specialist',
    ],
  },
  {
    id: 'dispatch-timeline',
    label: 'Universal Plant Timeline',
    badge: '4 Scopes · Clash Detection',
    src: '/screenshots/unified-dispatch-timeline.png',
    url: 'estatescafm.com/app/reactive — Universal Dispatch & Plant Timeline (Assets & Groups)',
    alt: 'Estates CAFM Universal Visual Timeline in Assets and Groups mode at Quarter zoom showing 22 scheduled items, 3 Schedule Clashes warning pill, vertical TODAY divider separating past history from upcoming work, collapsible parent heating plant group with sub-assets, and clickable timeline bars',
    headline: 'One Universal Timeline across Shifts, Plant Groups, Single Assets & Contractors',
    caption:
      'Stop jumping between disconnected calendars. One shared visual timeline powers your Global Dispatch Desk (08:00–18:00 shift view + collapsible plant groups), Asset 360° (with repeat-fault ↻ 3x in 30d cues), and Contractor Profiles—with a crisp vertical TODAY divider separating completed history from upcoming work.',
    points: [
      'Zoom effortlessly across Day (08:00–18:00 shift), Week, Month, Quarter, and Year windows with 1-click Today jump',
      'Automatic overlapping-work clash detection highlights double-booked plant or engineers in exception red',
      'Collapsible parent plant groups roll up worst-case exceptions across every boiler, AHU, chiller, or lift in the bank',
      'Click any timeline bar or chip to open its full slide-over drawer without losing your place',
    ],
  },
  {
    id: 'contractor-profile',
    label: 'Contractor Profile & Spend',
    badge: 'Expiry Gates & PO Breakdown',
    src: '/screenshots/unified-contractor-profile.png',
    url: 'estatescafm.com/app/contractors — Contractor Passport, History Timeline & PO Spend',
    alt: 'Estates CAFM Contractor Profile slide-over drawer for Apex HVAC showing History and Schedule Timeline grouped by Site and Asset with amber accreditation expiry warning before scheduled visits, side-by-side Compliance Certificates and Accreditations list, and PO Spend Breakdown bar splitting PPM Maintenance, Reactive Repairs, and Spares and Parts with clickable PO rows',
    headline: 'Catch expiring accreditations before a contractor arrives—and track every pound spent',
    caption:
      'Every supplier profile combines their History & Schedule Timeline (grouped by Site & Asset), automated insurance/accreditation expiry warnings before upcoming visits, a unified PPM vs. Reactive vs. Spares cost breakdown bar, and 1-click SHA-256 Contractor Audit Bundle exports.',
    points: [
      'Amber accreditation expiry gates alert you automatically if a contract, insurance, or RAMS expires before a booked visit',
      'Side-by-side Compliance Certificates & PO Spend Breakdown split every contractor’s spend across PPM, Reactive & Spares',
      'Click any PO row to open its full Quote-to-PO Lifecycle Chain (Asset → Job → Quote → PO → Invoice) with Client-Facing redaction toggle',
      'Export a SHA-256 stamped Contractor Audit Bundle PDF directly from the drawer header',
    ],
  },
  {
    id: 'compliance-bundles',
    label: 'SHA-256 Compliance Bundles',
    badge: 'Tamper-Evident Audits',
    src: '/screenshots/unified-compliance-bundles.png',
    url: 'estatescafm.com/app/data-hub — Compliance Audit Bundle Builder (SFG20 & SHA-256)',
    alt: 'Estates CAFM Compliance Audit Bundle Builder in Data Hub showing deterministic SHA-256 manifest digest seal, clickable SFG20 Red Statutory, Pink Mandatory, Amber Optimal, and Green Discretionary filter pills, live preview KPI counters for Assets Included, Certificates, Overdue items, and Linked Call-Outs, plus One-Click Statutory SFG20 Compliance Packs',
    headline: 'Inspect SFG20 Red/Pink/Amber/Green scope live—and export SHA-256 tamper-evident audit packs',
    caption:
      'When insurers, Ofsted, CQC, or statutory auditors ask for proof, toggle SFG20 criticality tiers to preview exact asset, certificate, and overdue counts in real time—then generate a cryptographically sealed PDF audit bundle from Data Hub, any Asset 360°, or any Contractor Profile.',
    points: [
      'Interactive SFG20 criticality pills (Red Statutory, Pink Mandatory, Amber Optimal, Green Discretionary) update preview counts live',
      'Deterministic SHA-256 tamper-evident manifest digest stamped onto every page footer of exported audit bundles',
      'One-click Statutory SFG20 Compliance Packs, Overdue ≤30d Exception Packs, and Certificate Vault CSV indexes',
      'Zero heavy upfront load—PDF & Excel generators stay deferred until clicked so everyday navigation stays instant',
    ],
  },
] as const;

const CONNECTED_CAFM_SCREENSHOTS = [
  {
    id: 'po-hub',
    label: 'PO-Centered Visual Map',
    badge: '10 Connected Modules',
    src: '/screenshots/connection-map-po-hub.png',
    url: 'estatescafm.com/app — Visual Connection Map > PO-2026-0002',
    alt: 'Estates CAFM Visual Connection Map centered on Purchase Order PO-2026-0002 showing curved SVG links to 2 linked assets with 60% / £532.80 and 40% / £355.20 cost splits, originating In-House Job, Contractor with compliance expiry dot, converted Quote, Cost Code 6200 budget bar, and 3 Compliance Vault documents',
    headline: 'See every Asset, Job, Quote, Contractor, Budget & Certificate linked to any Purchase Order',
    caption:
      'Never ask “which boiler was this invoice for?” again. Open the interactive Visual Connection Map from any PO to trace its originating in-house job or contractor call-out, proportional multi-asset cost split, approved quote, UK nominal cost code budget, supplier compliance status, and uploaded certificates on one calm canvas.',
    points: [
      'Connects all 10 CAFM modules bidirectionally: Assets, PPMs, In-House Jobs, Breakdowns, Call-Outs, Contractors, Quotes, POs, Cost Codes & Certificates',
      'Live 3-way commercial match (Quoted vs. PO vs. Invoiced) and Cost Code budget progress right on the map',
      'Filter by module pills, switch to List View, or click + Link Record to repair missing associations in seconds',
    ],
  },
  {
    id: 'asset-hub',
    label: 'Click-to-Pivot Asset Hub',
    badge: 'Zero Context Loss',
    src: '/screenshots/connection-map-asset-hub.png',
    url: 'estatescafm.com/app — Visual Map > PO-2026-0002 > GC-WGH-LIFT-01',
    alt: 'Estates CAFM Visual Connection Map after clicking GC-WGH-LIFT-01 showing persistent Back breadcrumb trail back to PO-2026-0002, center Asset card with £1,492.80 allocated spend, linked In-House Jobs, statutory LOLER PPM schedules, Contractors, Quotes, POs with 60% split badge, and Cost Codes',
    headline: 'Click any node to pivot the entire graph—and jump back with persistent breadcrumbs',
    caption:
      'Every card on the map is live and clickable. Click an asset from a Purchase Order and the graph immediately pivots onto that asset—revealing its exact proportional spend share, statutory PPM schedules, in-house jobs, attending contractors, cost codes, and compliance certificates without losing your trail.',
    points: [
      'Persistent breadcrumb trail (← Back · PO-2026-0002 > GC-WGH-LIFT-01) lets you traverse unlimited hops cleanly',
      'Asset Allocated Spend sums exact proportional PO splits (£532.80 at 60% + £960.00 = £1,492.80) automatically',
      'Click ↗ on any node to jump straight into its full slide-over drawer with the breadcrumb stack preserved',
    ],
  },
  {
    id: 'po-cost-split',
    label: 'Multi-Asset Cost Split & Drawer',
    badge: 'Exact Asset TCO',
    src: '/screenshots/po-multi-asset-cost-split.png',
    url: 'estatescafm.com/app/job-costing — Edit Purchase Order PO-2026-0002',
    alt: 'Estates CAFM Purchase Order slide-over drawer showing Visual Map header launcher, horizontal Lifecycle Traceability strip, Multi-Asset Cost Allocation proportional split bar allocating 60% (£532.80) to GC-WGH-LIFT-01 and 40% (£355.20) to GC-WGH-EYE-002 with Equal Split and Attach Another Asset controls, and the 10-module Connected Records panel below',
    headline: 'Split one multi-asset PO across plant units so Asset 360° & TCO figures stay exact',
    caption:
      'When a contractor services two boilers or inspects multiple lifts on a single invoice, allocate exact % or £ shares across every linked asset inside the slide-over drawer. Plus escalate any In-House Job into a Contractor Call-Out or Purchase Order in 1 click—keeping every link synced automatically.',
    points: [
      'Editable % and £ split controls with 1-click Equal Split and + Attach Another Asset searchable picker',
      'Horizontal Lifecycle Traceability strip and 10-module Connected Records panel inside every entity drawer',
      '1-click In-House Job escalation to Contractor Call-Out or Purchase Order with automatic bidirectional back-linking',
    ],
  },
  {
    id: 'quote-comparison',
    label: 'Quote-to-PO Comparison Matrix',
    badge: 'Commercial Control',
    src: '/screenshots/visual-map-quote-comparison.png',
    url: 'estatescafm.com/app/job-costing — Side-by-Side Quote Comparison (RFQ-BLR-2026-01)',
    alt: 'Estates CAFM Side-by-Side Quote Comparison drawer showing Lifecycle Chain strip, Show Client-Facing View toggle, two competing contractor bids with Ex VAT, VAT, Inc VAT, Lead Time, Labour vs Parts split, Warranty, RAMS PDF badges, Compliance status dots, Request Revision, and Convert Quote to PO',
    headline: 'Compare competing bids side by side—and convert straight into a linked PO',
    caption:
      'Review multiple contractor quotes in one clean matrix showing Ex VAT, VAT, Inc VAT, Lead Time, Labour vs. Parts split, Warranty, RAMS PDFs, and accreditation expiry dots. Toggle Client-Facing View to hide internal margins, then click Convert Quote to PO to link the winning bid directly onto Visual Map & Asset 360°.',
    points: [
      'Clickable Lifecycle Chain (Asset → Breakdown / PPM → Quotes → PO) keeps commercial decisions tied to plant',
      'Built-in Client-Facing View toggle redacts internal margins & labour rates for stakeholder sign-off',
      '1-click Convert Quote to PO snapshots the accepted quote and feeds exact spend into nominal budgets & TCO',
    ],
  },
] as const;

const ASSET_360_SCREENSHOTS = [
  {
    id: 'asset-lifecycle-pipeline',
    label: 'Asset & Grouped Plant Pipeline',
    badge: '5-Stage Lifecycle · Groups',
    src: '/screenshots/asset-lifecycle-pipeline.png',
    url: 'estatescafm.com/app/assets — Asset & Grouped Plant Lifecycle Pipeline (Single & Grouped)',
    alt: 'Estates CAFM Asset and Grouped Plant Lifecycle Pipeline showing 5-stage horizontal stepper for Grouped Duplex Submersible Sewage Ejector and Sump Pump Set at 81% Lifespan (End-of-Life Watch) and multi-row swimlane table with Grouped Assets and Single Assets, PPM Overdue highlights, Linked PO counts, Lifetime PO Spend, and Open Group 360 buttons',
    headline: 'Visualise every single asset & grouped plant fleet from commissioning to replacement',
    caption:
      'Switch the Asset Register into Visual Pipeline mode to track every grouped plant set (such as modular boiler banks, fire extinguisher sets, or sump pumps) and single serial unit across 5 lifecycle stages—with live lifespan %, overdue PPM alerts, contractor ownership, and lifetime PO spend.',
    points: [
      '5 visual lifecycle stages: Commissioned → In Service → Mid-Life Overhaul → End-of-Life Watch → Replace / Retire',
      'Shows Grouped Plant Sets (×2, ×3, ×4 units) alongside Single Serial Assets with 1-click Open Group 360° drill-down',
      'Links every asset and group directly to its servicing contractor, SFG20 PPM status, and cumulative Lifetime PO Spend (£)',
    ],
  },
  {
    id: 'group-overview',
    label: 'Grouped Plant & Lifecycle View',
    badge: 'Group Roll-Up · Risk-Honest',
    src: '/screenshots/asset-360-group-overview.png',
    url: 'estatescafm.com/app/assets — Asset 360° Group View (4 Units)',
    alt: 'Estates CAFM Asset 360 Group View showing Parent Primary Heating & Ventilation Network with 4 clickable sub-asset chips, Group View / Single Asset toggle, Lifecycle & Lifespan bar with warranty and mid-life overhaul markers, SFG20 statutory vs optimal PPM compliance split, Open Remedials, and YTD PO spend',
    headline: 'Monitor whole boiler banks, AHU sets & risers—without averaging away risk',
    caption:
      'Group related equipment into logical plant systems and inspect combined performance in one unified view. Additive metrics (spend, call-outs, unit counts) roll up cleanly, while compliance and lifecycle cards always surface the oldest unit, soonest expiring certificate, or open remedial.',
    points: [
      'Visual Lifecycle & Lifespan bar tracking Installed → Expected End-of-Life, Warranty End & Mid-Life Overhaul milestones',
      'Separates SFG20 Red/Pink (Statutory/Mandatory) PPM compliance from Amber/Green (Optimal/Discretionary) tasks',
      'One-click Export Audit Bundle PDF pre-scoped to the entire plant group plus Edit Group member management',
    ],
  },
  {
    id: 'auto-grouping',
    label: 'Auto Same-Name & Smart Groups',
    badge: 'Zero Manual Roll-Ups',
    src: '/screenshots/asset-360-auto-grouping.png',
    url: 'estatescafm.com/app/assets — Group by Same Name (Site-Scoped) & Explicit Groups',
    alt: 'Estates CAFM Asset Register in Same Name (Site-Scoped) grouping mode showing grouped fire extinguishers and modular gas condensing boilers with YTD and Lifetime spend, linked PO chips, worst-case risk banners, and Group 360 and Inspect buttons',
    headline: 'Group identical boilers, extinguishers & AHUs automatically—with serials preserved',
    caption:
      'Switch the register to Same Name (Site-Scoped), Type/Category, or Explicit Groups with autoMatchRules and typo alias merging. Every group card totals YTD & Lifetime spend, displays linked PO chips, flags worst-case statutory risks, and launches Group 360° or Per-Unit Pass/Fail/N/A inspections in 1 click.',
    points: [
      'Automatic Same-Name (Site-Scoped) grouping plus Explicit Groups with autoMatchRules & alias typo merge',
      'Totals YTD & lifetime spend alongside linked PO chips directly on each grouped plant card',
      'Run multi-asset PPM inspections with per-serial Pass / Fail / N/A sign-offs & 1-click SHA-256 Group Audit Bundles',
    ],
  },
  {
    id: 'single-lifecycle',
    label: 'Single-Asset Lifecycle Drill-Down',
    badge: 'Instant Unit Toggle',
    src: '/screenshots/asset-360-single-lifecycle.png',
    url: 'estatescafm.com/app/assets — Single Asset 360° (GC-LH-BOIL-01)',
    alt: 'Estates CAFM Single Asset 360 view drilled down into Hamworthy Wessex ModuMax Modular Gas Condensing Boiler 01 showing breadcrumb trail back to its plant group, 69% elapsed lifespan bar with 4y 8m remaining, warranty and overhaul markers, PPM compliance, open remedials, and PO links',
    headline: 'Switch effortlessly between plant group performance and individual unit lifecycles',
    caption:
      'Click any sub-asset chip or toggle between Group View and Single Asset without losing context. Plan multi-year CapEx replacements accurately by seeing exact elapsed life percentages, remaining service years, warranty cut-offs, and mid-life overhauls per unit.',
    points: [
      'Dedicated breadcrumb navigation (Asset Register → Plant Group → Individual Unit) with 1-click return',
      'Instant visibility of OEM make/model, elapsed lifespan %, warranty expiry, and overhaul history for CapEx planning',
      'Subtle exception dots on sub-asset chips immediately flag which unit in a bank needs attention',
    ],
  },
  {
    id: 'timeline-vault',
    label: 'Unified Timeline, Vault & Cost Split',
    badge: 'Audit & TCO Ready',
    src: '/screenshots/asset-360-timeline-vault.png',
    url: 'estatescafm.com/app/assets — Unified Timeline, Paperwork Vault & Cost Allocation',
    alt: 'Estates CAFM Asset 360 lower view displaying the 5-tab Unified Activity Timeline with clickable entity chips, Paperwork & Compliance Vault with Verified by staff stamp and expiry countdowns, and horizontal stacked Cost Breakdown splitting PPM Maintenance, Reactive Repairs, and Spares & Parts',
    headline: 'Every visit, certificate, modification & pound spent—verified in one chronological feed',
    caption:
      'Stop hunting through separate folders for gas certs, contractor call-outs, and invoices. Filter the chronological timeline by PPM Visits, Reactives, Contractor Call-Outs, or POs, verify compliance paperwork with staff audit stamps, and track exact PPM vs. Reactive vs. Spares cost allocation.',
    points: [
      'Chronological Unified Activity Timeline with clickable EntityChips pushing onto the stacked record drawer',
      'Paperwork & Compliance Vault with View, staff Verify (audit-logged), Update & + Upload Document controls',
      'Horizontal stacked cost bar breaking down PPM Maintenance, Reactive Repairs, and Spares & Parts spend',
    ],
  },
] as const;

const DOCUMENT_VAULT_SCREENSHOTS = [
  {
    id: 'compliance-vault-pipeline',
    label: '5-Stage Compliance Pipeline',
    badge: 'Single & Grouped Certs',
    src: '/screenshots/compliance-vault-pipeline.png',
    url: 'estatescafm.com/app/document-vault — Statutory Compliance Vault Pipeline',
    alt: 'Estates CAFM Statutory Compliance Vault Pipeline showing 5-stage horizontal stepper for SAFED-2026-1904 LOLER 6-Month Thorough Examination Report expiring in 18 days and multi-row swimlane table with Expired BS 5839 Fire Alarm certificate, Grouped Heating Network CP15 gas certificate, SHA-256 verification status, and Upload Renewed PDF, Renew Certificate, and Verify and Seal buttons',
    headline: 'Track every statutory certificate across 5 audit stages—for single & grouped assets',
    caption:
      'See every legal certificate move visually from Statutory Rule Active and 60-day Reminder through Certificate Uploaded, Expiry Gate countdown, and SHA-256 Verified & Sealed. Expired certificates float automatically to the top in rose red with a 1-click Upload Renewed PDF button.',
    points: [
      '5 audit stages: Statutory Rule Active → 60d Reminder Sent → Certificate Uploaded → Expiry Gate → Verified & Sealed',
      'Supports both Single-Asset certificates (LOLER, EICR, Fire Panel) and Grouped-Asset certificates (Heating Network CP15 ×4)',
      '1-click Upload Renewed PDF, Renew Certificate, and Verify & Seal actions right from every pipeline row',
    ],
  },
  {
    id: 'folder-explorer',
    label: 'SFG20 Folder Explorer',
    badge: '10 UK SFG20 Folders',
    src: '/screenshots/certificate-vault.png',
    url: 'estatescafm.com/app/document-vault — SFG20 Compliance Folder Explorer',
    alt: 'Estates CAFM SFG20 Compliance Certificate and Document Vault showing 4 KPI cards, SFG20 Red Coverage ring, Statutory Upload Reminders banner, and 10 SFG20 discipline folders with plain-English descriptions, ZIP and Upload buttons',
    headline: 'Every certificate, RAMS PDF, PO & manual organised into UK SFG20 folders',
    caption:
      'No more hunting through messy shared drives before an inspection. Switch seamlessly between SFG20 Discipline, Building / Site, and Document Type folders—with every folder clearly explaining what documents belong inside, exact UK legislation, and 1-click ZIP downloads.',
    points: [
      '4 executive KPI cards track SFG20 Red Statutory Coverage %, Missing Legal Certs, Expiring renewals & Total Size',
      'Group folders dynamically by SFG20 Discipline, Building / Site, or Document Type in one click',
      'Download any single folder or your entire estate vault as a structured .zip with an SFG20 CSV audit index',
    ],
  },
  {
    id: 'split-folder',
    label: 'Split Folder Inspector',
    badge: 'Drag-Drop & ZIP',
    src: '/screenshots/vault-folder-inspector.png',
    url: 'estatescafm.com/app/document-vault — Split Folder Contents View',
    alt: 'Estates CAFM Document Vault Split Folder Inspector open to Fire and Life Safety showing persistent left Vault Folders tree, breadcrumb, UK legislation standard, inline drag-and-drop upload bar, folder reminders, and 1-click Preview and Download buttons',
    headline: 'Browse folders with a persistent tree, drag-and-drop uploads & 1-click downloads',
    caption:
      'Click into any SFG20 discipline to inspect its contents alongside a persistent left-hand folder tree. Drag and drop any PDF or photo directly into the folder to auto-tag its UK compliance standard, view plain-English file summaries, and preview or download every file in 1 click.',
    points: [
      'Inline drag-and-drop zone auto-fills category, SFG20 standard, and building on upload',
      'Folder-level legal reminders highlight missing or expired certificates right inside the folder',
      '1-click Preview, Download, and Download Folder (.zip) on 100% of files available to your team',
    ],
  },
  {
    id: 'legal-reminders',
    label: 'SFG20 Legal Reminders',
    badge: '30d / 60d / 90d Alerts',
    src: '/screenshots/vault-legal-reminders.png',
    url: 'estatescafm.com/app/document-vault — SFG20 Legal Paperwork Reminders',
    alt: 'Estates CAFM SFG20 Legal Paperwork Reminders and Gap Tracker displaying MISSING CERT and SFG20 Red Statutory badges, UK legislation citations, configurable 30d 60d 90d expiry window, Export Legal Gap Report PDF, Chase Contractor, and Upload Certificate buttons',
    headline: 'Automatic reminders whenever legally required certificates are missing or expiring',
    caption:
      'Estates CAFM cross-checks every SFG20 Red (Statutory) and Pink (Mandatory) asset, regime, certificate, and contractor insurance policy against your chosen 30, 60, or 90-day renewal window—and syncs alerts straight into Home Morning Triage and the Live Action Inbox.',
    points: [
      'Flags MISSING, EXPIRED, and DUE IN Xd certificates with exact UK legislation (RRO 2005, Gas Safety 1998, EAWR 1989, L8, LOLER)',
      '1-click Upload Certificate pre-fills the exact Asset, Category & UK Standard; Chase Contractor sends a Magic Link',
      'Export a board-ready Legal Gap Report PDF in one click for governors, insurers, or HSE audits',
    ],
  },
  {
    id: 'all-files',
    label: 'All Files Register',
    badge: '100% Downloadable',
    src: '/screenshots/vault-all-files.png',
    url: 'estatescafm.com/app/document-vault — Searchable All Files Register',
    alt: 'Estates CAFM Document Vault All Files register table showing plain-English document descriptions, clickable SFG20 Folder chips, linked Asset and Contractor chips, colour-coded expiry badges, and Preview and Download buttons on every file',
    headline: 'Instant search, plain-English descriptions & 1-click downloads across every file',
    caption:
      'Filter across Document Types, Expiry States, and Buildings to locate any statutory certificate, RAMS PDF, quote, or O&M manual in seconds. Every row links straight to its Asset Passport or Contractor Profile and downloads cleanly with zero dead links.',
    points: [
      'Every record displays a plain-English description of what it is alongside its SFG20 folder chip',
      'Click any Asset or Contractor chip to jump straight to its full slide-over passport',
      '1-click Preview & Download works on every single file—plus CSV Index & full-vault ZIP exports',
    ],
  },
] as const;

const PTW_GATE_SCREENSHOTS = [
  {
    id: 'command-desk',
    label: 'Command Desk & Live Gate',
    badge: 'Blocks Expired PLI',
    src: '/screenshots/ptw-gate-command-desk.png',
    url: 'estatescafm.com/app/contractors — Permits-to-Work & Contractor Sign-In Gate',
    alt: 'Estates CAFM Permits-to-Work and Contractor Sign-In Gate Command Desk showing 4 live exception KPI cards, red Blocked at Gate alert for expired Public Liability Insurance, active Hot Works Fire-Watch countdown, and Emergency Muster Roll PDF button',
    headline: 'Know every contractor on site & block expired insurance automatically at reception',
    caption:
      'Replace clipboards and separate £5,000/yr visitor sign-in apps. The live Command Desk shows every visiting engineer on campus, cross-checks Public Liability Insurance, RAMS, and Asbestos acknowledgement in real time, and flags Blocked at Gate exceptions with 1-click Magic Link renewals.',
    points: [
      '4 live KPI cards: Contractors On Site Now, Active Permits-to-Work, Blocked at Gate & Hot Works Fire-Watch',
      '1-click Emergency Fire Evacuation Muster Roll PDF & CSV export of everyone signed onto site',
      'Automatic Blocked at Gate alerts synced straight into Home Morning Triage & Action Inbox Bell',
    ],
  },
  {
    id: 'digital-ptw',
    label: 'Digital Permit & 60-Min Fire-Watch',
    badge: 'Dual Digital Signatures',
    src: '/screenshots/ptw-digital-permit-drawer.png',
    url: 'estatescafm.com/app/contractors — Digital Permit-to-Work (PTW-2027-014)',
    alt: 'Estates CAFM Digital Permit-to-Work slide-over drawer showing clickable Lifecycle Chain, Hot Works safety checklist, live 60-minute post-work Fire-Watch countdown timer, UK HSE Asbestos CAR 2012 advisory, and Dual Digital Signatures',
    headline: 'Digital UK HSE Permits-to-Work with live 60-minute Hot Works fire-watch control',
    caption:
      'Issue shift-limited Hot Works, Working at Height, Electrical Isolation (LOTO), Confined Space, Roof Access, and Excavation permits linked directly to Assets, Breakdowns, and POs. Signed permit PDFs auto-file into your SFG20 Compliance Document Vault with zero manual uploading.',
    points: [
      'Clickable Lifecycle Chain: Asset → Breakdown / Job → Contractor → Purchase Order → Permit-to-Work',
      'Live ticking 60-minute post-work Hot Works Fire-Watch timer & Fire Alarm Panel Zone isolation log',
      'Mandatory CAR 2012 Asbestos warning box, Dual Digital Signatures & immutable closed-permit HSE archive',
    ],
  },
  {
    id: 'qr-kiosk',
    label: 'Zero-Hardware Reception QR Kiosk',
    badge: '30-Sec Mobile Check-In',
    src: '/screenshots/ptw-reception-qr-kiosk.png',
    url: 'estatescafm.com/app/contractors — Zero-Hardware Reception QR Kiosk & Arrival Gate',
    alt: 'Estates CAFM Zero-Hardware Reception QR Kiosk and Mobile Contractor Arrival Gate showing scannable QR code, live Automated Compliance Gate checks for PLI, accreditation, RAMS, and CAR 2012 Asbestos acknowledgement',
    headline: 'Zero extra kiosk hardware — scan at reception, verify compliance & log verified hours',
    caption:
      'Display the live QR Kiosk on any reception tablet or print the A4 Reception QR Poster for your plant room door. Visiting engineers check in on their phone in 30 seconds, receive a Digital Site Pass, and sign out on departure to auto-log verified hours onto the linked job.',
    points: [
      'Printable A4 Reception QR Poster & shareable Gate URL — works on any smartphone or iPad',
      'Live Automated Compliance Gate checks PLI expiry, trade accreditation, RAMS & Asbestos Register',
      '1-tap Sign Out auto-records exact duration on site onto the linked Breakdown / PO to stop over-billing',
    ],
  },
  {
    id: 'onsite-cost-ledger',
    label: 'On-Site Log & Cost Guide',
    badge: 'Monthly & Yearly Spend',
    src: '/screenshots/contractor-onsite-ledger.png',
    url: 'estatescafm.com/app/contractors — Admin & Manager Contractor On-Site Log & Commercial Guide',
    alt: 'Estates CAFM Admin and Manager Contractor On-Site Log and Commercial Guide showing 2027 Yearly 12-month visual chart comparing on-site visits against PO spend, Where Contractors Were On Site building breakdown, Work-Type Cost Split bar, and Quote to PO to Invoiced 3-way commercial tracker',
    headline: 'Track who was on site, when & where — tied directly to Quotes, POs & Invoiced spend',
    caption:
      'Give Estates Admins and Managers a full Monthly (day-by-day) and Yearly (Jan–Dec) visual attendance guide connected to commercial spend. See exactly which buildings each contractor worked in, verified on-site hours, effective £/hr rates, Quote → PO → Invoiced variance, and unlinked visits needing a PO.',
    points: [
      'Monthly (Days 1–31) & Yearly (Jan–Dec) visual attendance vs. PO spend charts with 1-click drill-down',
      'Where Contractors Were On Site building & zone breakdown plus 12-month Contractor Presence Matrix',
      '3-way Quote → PO → Invoiced tracker, 1-click + Raise PO for unlinked visits, plus CSV & A4 PDF reports',
    ],
  },
] as const;

const BOARD_PACK_SCREENSHOTS = [
  {
    id: 'presentation',
    label: 'Live Boardroom Deck (Slide 1)',
    badge: 'Full-Screen Presenter',
    src: '/screenshots/board-pack-presentation.png',
    url: 'estatescafm.com/app — Live Boardroom Presentation (1 / 7)',
    alt: 'Estates CAFM full-screen Boardroom Presentation Mode showing Slide 1 Executive Summary & Board Assurance with live RAG status, 100% PPM compliance ring, Certificate Vault health, Open Faults, YTD Spend, and Director Commentary',
    headline: 'Present live to Governors & Trustees directly inside Estates CAFM',
    caption:
      'Skip hours of copy-pasting spreadsheets into PowerPoint before committee meetings. Company Admins click Board Pack to compile 7 crisp executive slides from live estate data and present full-screen with keyboard shortcuts (← / → / F / G).',
    points: [
      'Automatic GREEN / AMBER / RED Board Assurance status with instant executive summary',
      'Covers PPM Statutory SLA, Certificate Vault, Reactive Demand, Cost Code Budgets & Risks',
      'Built-in 7-slide presenter dock, Slide Overview Grid, fullscreen mode & 1-click 16:9 PDF export',
    ],
  },
  {
    id: 'buildings',
    label: 'Building Health Scorecard (Slide 2)',
    badge: 'Multi-Building RAG',
    src: '/screenshots/board-pack-buildings.png',
    url: 'estatescafm.com/app — Estate Compliance & Building Health (2 / 7)',
    alt: 'Board Compliance Pack Slide 2 showing per-building compliance rings, RED/AMBER/GREEN RAG badges, asset counts, overdue PPMs, open faults, and certificate alerts across every campus building',
    headline: 'Instant per-building compliance rings and RAG assurance across your campus',
    caption:
      'Every building on your estate gets its own executive scorecard showing live PPM compliance percentage, overdue statutory counts, active reactive faults, and expiring compliance certificates.',
    points: [
      'Spot exactly which building needs attention in under 5 seconds during a Governor review',
      'Filter the entire 7-slide pack to a single building or present the whole multi-site portfolio',
      'Every number updates live from your Assets, SFG20 PPM schedules, Vault & POs',
    ],
  },
  {
    id: 'studio',
    label: '1-Click Admin Pack Studio',
    badge: 'Admin Only',
    src: '/screenshots/board-pack-studio.png',
    url: 'estatescafm.com/app — Monthly Governor / Board Compliance Pack Studio',
    alt: 'Slide-over Admin Board Compliance Pack Studio drawer showing live Board Assurance preview, 12-month reporting selector, estate scope, committee presets, slide toggles, and Present Live Deck / Download PDF buttons',
    headline: 'Tailor committee commentary, decisions & slides in under 60 seconds',
    caption:
      'Restricted strictly to Company Admins in live workspaces. Pick any of the last 12 months, select committee presets (Board of Governors, Resources & Estates, Trustees), customise your narrative and CapEx requests, then Present Live or Download PDF.',
    points: [
      'Auto-generates your Director’s Commentary and Governor Decisions from live metrics',
      'Drafts save automatically per company & reporting month—zero lost prep work',
      'Exports a matching multi-slide 16:9 landscape PDF with a formal Chair Sign-Off block',
    ],
  },
] as const;

const SECURITY_BACKUP_SCREENSHOTS = [
  {
    id: 'slots',
    label: '3 Rolling Cloud Backups',
    badge: 'Company Admin',
    src: '/screenshots/company-backups-slots.png',
    url: 'estatescafm.com/app/users — Company Database Backups',
    alt: 'Company Admin Database Backups card displaying 3 rolling cloud backup slots (Latest, Previous, Oldest) with Auto Daily and Manual badges, record counts, Download and Roll Back buttons',
    headline: '3 rolling full-database backups—always ready to download or restore',
    caption:
      'Every company automatically retains its 3 most recent full backups (Auto Daily + Manual) covering Assets, PPM Regimes, Contractors, POs & Budgets, Compliance Documents, Reactive Jobs, Contractor Portal, Team Roster & Change Log.',
    points: [
      'Stored in strictly company-isolated cloud storage (up to 25 MB per snapshot)',
      '1-click Download (.json) gives Company Admins offline archive copies anytime',
      'Click "Create Backup Now" before bulk imports or major schedule updates',
    ],
  },
  {
    id: 'rollback',
    label: 'Safe Rollback Preview',
    badge: 'Mistake Recovery',
    src: '/screenshots/company-backups-rollback-modal.png',
    url: 'estatescafm.com/app/users — Safe Company Rollback',
    alt: 'Safe Company Rollback modal showing live Before to After Record Preview table, Pre-Rollback Safety Backup checkbox, and typed RESTORE confirmation guardrail',
    headline: 'Preview exact Before → After counts before rolling back a mistake',
    caption:
      'If a user accidentally deletes assets, edits PPM schedules, or imports the wrong spreadsheet, roll back cleanly to any of your 3 slots—or upload a previously downloaded .json backup file.',
    points: [
      'Live Before → After table highlights every module count change in advance',
      'Roll back your entire database or cherry-pick specific modules only',
      'Auto-saves a Pre-Rollback Safety Backup first & requires typing RESTORE',
    ],
  },
  {
    id: 'audit',
    label: 'Company-Isolated Change Log',
    badge: 'Audit & Privacy',
    src: '/screenshots/company-isolated-changelog.png',
    url: 'estatescafm.com/app/changelog — Company-Isolated Audit Stream',
    alt: 'Estates CAFM Change Log showing green Company-Isolated Audit Stream badge, audit metrics, user attribution filters, and timestamped modification history',
    headline: 'Every user edit logged automatically—strictly isolated to your company',
    caption:
      'Database security rules enforce hard multi-tenant isolation on every collection and file path. Only verified users inside your organisation can view your change log, assets, documents, or backups.',
    points: [
      'Every desktop & mobile update is stamped with verified user identity & time',
      'Single-Session ("One Device at a Time") protection prevents login sharing',
      '1-click CSV & TXT audit exports for HSE inspectors, insurers, and boards',
    ],
  },
] as const;

const COMPANY_BRANDING_SCREENSHOTS = [
  {
    id: 'branding-studio',
    label: 'Users & Branding Studio',
    badge: 'Live White-Label',
    src: '/screenshots/company-branding-studio.png',
    url: 'estatescafm.com/app/users — Company Logo & Workspace Brand Customisation',
    alt: 'Estates CAFM Users and Branding studio showing logo upload on pure white background, 6 executive brand colour swatches with WCAG AAA contrast check, Workspace Display Name, PO Prefix, and live split-screen preview updating the sidebar, staff sign-in, and PO PDF letterhead',
    headline: 'Your logo, your colours — synced live across every screen, portal & PDF',
    caption:
      'Upload your organisation’s crest or logo once (displayed cleanly on a pure white tile), choose a WCAG-verified brand colour, and watch your sidebar, top CTA buttons, Branded Staff Welcome Cards, QR Fault Portal, Reception Contractor Gate, and Purchase Order PDFs update immediately.',
    points: [
      'Pure #FFFFFF white logo tile in both collapsed and expanded sidebar states',
      '6 curated executive colour swatches + custom hex picker with live WCAG AA/AAA contrast check',
      'Statutory SFG20 amber warnings and overdue red alerts stay locked so risks are never hidden',
      'Instant Branded Staff Welcome & Sign-In Handover Cards every time you add a team member',
    ],
  },
  {
    id: 'onboarding-step2',
    label: 'Onboarding Step 2 · Branding',
    badge: 'Day-One Ready',
    src: '/screenshots/onboarding-branding-wizard.png',
    url: 'estatescafm.com/onboarding — Step 2: Company Logo & Brand Customisation',
    alt: 'Estates CAFM 5-step Company Onboarding Wizard showing Step 2 Logo and Branding with Deep Navy swatch, WCAG AAA badge, STJ-PO Purchase Order Prefix, and live split-screen preview of Sidebar, Staff Sign-In, QR Portal, and PO PDF letterhead',
    headline: 'White-label your private workspace during onboarding — in under 60 seconds',
    caption:
      'New companies don’t have to wait for enterprise IT or paid customisation projects. Step 2 of self-serve onboarding lets you upload your logo, set your PO prefix and PDF footer, and preview your branded workspace before you invite your first engineer.',
    points: [
      '5-step guided setup: Company → Logo & Branding → Team & Seats → Estate Setup → Review & Pay',
      'Real-time split-screen preview of Sidebar, Staff Sign-In & QR Fault Portal, and PO PDF letterhead',
      'Strictly tenant-scoped — your branding applies only to your organisation’s private workspace',
      'Update logo, colours, or letterhead footer anytime later in Users & Backups → Company Logo & Branding',
    ],
  },
] as const;

export const EstatesLandingPage: React.FC<EstatesLandingPageProps> = ({
  onLaunchGuidedTour,
  onOpenSignIn,
  onOpenRequestAccess,
  onOpenOnboardingWizard,
  isDarkMode,
  onToggleTheme,
  onOpenOccupantPortal,
  demoBundle: externalDemoBundle,
  demoPreviewCounts: externalDemoPreviewCounts,
}) => {
  const [activeRoute, setActiveRoute] = useState<MarketingRoute>(() => {
    if (typeof window === 'undefined') return { kind: 'home' };
    return parseMarketingRoute(window.location.hash, window.location.pathname);
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [modulesDropdownOpen, setModulesDropdownOpen] = useState(false);
  const [activeHeroPreviewId, setActiveHeroPreviewId] = useState<string>('job-lifecycle-pipeline');
  const [activeConnectedHubShotId, setActiveConnectedHubShotId] = useState<string>('workstreams');
  const [activeUnifiedArchShotId, setActiveUnifiedArchShotId] = useState<string>('job-lifecycle-pipeline');
  const [activeConnectedMapShotId, setActiveConnectedMapShotId] = useState<string>('po-hub');
  const [activeAsset360ShotId, setActiveAsset360ShotId] = useState<string>('group-overview');
  const [activeDocumentVaultShotId, setActiveDocumentVaultShotId] = useState<string>('folder-explorer');
  const [activePtwGateShotId, setActivePtwGateShotId] = useState<string>('command-desk');
  const [activeBoardPackShotId, setActiveBoardPackShotId] = useState<string>('presentation');
  const [activeBrandingShotId, setActiveBrandingShotId] = useState<string>('branding-studio');
  const [activeSecurityShotId, setActiveSecurityShotId] = useState<string>('slots');
  const modulesDropdownRef = useRef<HTMLDivElement | null>(null);

  const demoBundle = useMemo(
    () => externalDemoBundle ?? buildGoodenoughDemoBundle(),
    [externalDemoBundle]
  );

  const previewCounts = useMemo(
    () => externalDemoPreviewCounts ?? computeDemoPreviewCounts(demoBundle),
    [externalDemoPreviewCounts, demoBundle]
  );

  // Dynamically update document title, meta description, canonical URL, OG/Twitter tags & JSON-LD
  useEffect(() => {
    applyMarketingSeoMetadata(activeRoute);
  }, [activeRoute]);

  // Sync browser Back/Forward navigation with marketing pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncRouteFromLocation = () => {
      setActiveRoute(parseMarketingRoute(window.location.hash, window.location.pathname));
    };
    window.addEventListener('hashchange', syncRouteFromLocation);
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncRouteFromLocation);
      window.removeEventListener('popstate', syncRouteFromLocation);
    };
  }, []);

  // Close Modules dropdown on outside click or Escape
  useEffect(() => {
    if (!modulesDropdownOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        modulesDropdownRef.current &&
        !modulesDropdownRef.current.contains(e.target as Node)
      ) {
        setModulesDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModulesDropdownOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [modulesDropdownOpen]);

  const navigateToRoute = (nextRoute: MarketingRoute) => {
    setActiveRoute(nextRoute);
    setMobileMenuOpen(false);
    setModulesDropdownOpen(false);
    if (typeof window !== 'undefined') {
      const targetPath = routeToPath(nextRoute);
      if (window.location.pathname !== targetPath || window.location.hash) {
        window.history.pushState({}, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLaunchTour = (targetView: LandingDemoTargetView = 'home') => {
    setMobileMenuOpen(false);
    setModulesDropdownOpen(false);
    onLaunchGuidedTour(targetView);
  };

  const handleSignIn = () => {
    setMobileMenuOpen(false);
    setModulesDropdownOpen(false);
    onOpenSignIn();
  };

  const handleRequestAccess = () => {
    setMobileMenuOpen(false);
    setModulesDropdownOpen(false);
    onOpenRequestAccess();
  };

  const activeTopSection = getActiveTopSection(activeRoute);
  const activeHeroTab =
    HERO_PREVIEW_TABS.find((t) => t.id === activeHeroPreviewId) || HERO_PREVIEW_TABS[0];

  const navLinkClass = (section: ReturnType<typeof getActiveTopSection>) =>
    `relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      activeTopSection === section
        ? 'text-slate-950 dark:text-white font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-[2px] after:rounded-full after:bg-[#EA580C]'
        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
    }`;

  return (
    <div
      id="estates-landing-page"
      className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased"
    >
      {/* Clean 3-Zone Top Bar — Every Section Opens Its Own Dedicated Page */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateToRoute({ kind: 'home' });
            }}
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            <img
              src={BRAND_ICON_SRC}
              alt="Estates CAFM logo"
              className="w-7 h-7 rounded-md object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
            />
            <span>{BRAND_NAME}</span>
          </a>

          {/* Zone 2: Dedicated Section Pages Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-4 lg:gap-5 text-sm font-medium"
          >
            <a
              id="landing-nav-asset-360-link"
              href={routeToPath({ kind: 'asset-360' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'asset-360' });
              }}
              className={`inline-flex items-center gap-1.5 ${navLinkClass('asset-360')}`}
            >
              <Layers className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Asset 360°</span>
            </a>

            <a
              id="landing-nav-visual-map-link"
              href={routeToPath({ kind: 'visual-map' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'visual-map' });
              }}
              className={`inline-flex items-center gap-1.5 ${navLinkClass('visual-map')}`}
            >
              <Network className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Visual Map</span>
            </a>

            <a
              id="landing-nav-document-vault-link"
              href={routeToPath({ kind: 'document-vault' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'document-vault' });
              }}
              className={`inline-flex items-center gap-1.5 ${navLinkClass('document-vault')}`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Document Vault</span>
            </a>

            {/* Modules & Features Dropdown + Hub Page Link */}
            <div className="relative" ref={modulesDropdownRef}>
              <button
                type="button"
                aria-expanded={modulesDropdownOpen}
                aria-haspopup="menu"
                onClick={() => setModulesDropdownOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 ${
                  activeTopSection === 'features' || activeTopSection === 'solutions'
                    ? navLinkClass(activeTopSection)
                    : navLinkClass('modules')
                }`}
              >
                <span>Features</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    modulesDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {modulesDropdownOpen && (
                <div
                  role="menu"
                  aria-label="Platform features and module pages"
                  className="absolute left-1/2 -translate-x-1/2 mt-3 w-[740px] max-w-[94vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl p-3 z-50 animate-fadeIn"
                >
                  {/* Signature Brand Pillars Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <a
                      role="menuitem"
                      href={routeToPath({ kind: 'asset-360' })}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToRoute({ kind: 'asset-360' });
                      }}
                      className="p-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors flex items-start gap-2.5"
                    >
                      <Layers className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold">Asset 360°</span>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-orange-500/20 text-orange-300">
                            Signature
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                          Grouped plant lifecycles, auto-grouping &amp; TCO costing
                        </p>
                      </div>
                    </a>
                    <a
                      role="menuitem"
                      href={routeToPath({ kind: 'visual-map' })}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToRoute({ kind: 'visual-map' });
                      }}
                      className="p-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors flex items-start gap-2.5"
                    >
                      <Network className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold">Visual Map</span>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-orange-500/20 text-orange-300">
                            Signature
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                          10-module asset &amp; PO cost graph with split allocations
                        </p>
                      </div>
                    </a>
                    <a
                      role="menuitem"
                      href={routeToPath({ kind: 'document-vault' })}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToRoute({ kind: 'document-vault' });
                      }}
                      className="p-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors flex items-start gap-2.5"
                    >
                      <FolderOpen className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold">Document Vault</span>
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-emerald-500/20 text-emerald-300">
                            SFG20
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                          SFG20 folders, legal upload reminders &amp; 1-click ZIPs
                        </p>
                      </div>
                    </a>
                  </div>

                  {/* Core UK CAFM Solution Guides */}
                  <div className="pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Core UK CAFM Solutions
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          {
                            route: { kind: 'seo-ppm-scheduling' } as MarketingRoute,
                            title: 'SFG20 PPM Scheduling',
                            desc: '52-week compliance matrix, digital checklists & auto roll-overs',
                          },
                          {
                            route: { kind: 'seo-reactive-maintenance' } as MarketingRoute,
                            title: 'Reactive Maintenance Tracking',
                            desc: 'QR fault reporting, visual Kanban & 6-digit PIN mobile PWA',
                          },
                          {
                            route: { kind: 'seo-compliance-asset-register' } as MarketingRoute,
                            title: 'Compliance & Asset Register',
                            desc: 'HSE L8, BS 5839, CP15, LOLER, EICR & BSRIA risk scoring',
                          },
                          {
                            route: { kind: 'seo-small-teams' } as MarketingRoute,
                            title: 'Small Maintenance Teams',
                            desc: 'Lightweight UK CAFM for schools, colleges & lean estates teams',
                          },
                        ] as const
                      ).map((guide) => (
                        <a
                          key={guide.title}
                          role="menuitem"
                          href={routeToPath(guide.route)}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToRoute(guide.route);
                          }}
                          className="p-2 rounded-xl hover:bg-orange-50/70 dark:hover:bg-orange-950/30 transition-colors block"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {guide.title}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {guide.desc}
                          </p>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="px-2.5 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Dedicated Module Guides &amp; Screenshots
                    </span>
                    <a
                      href={routeToPath({ kind: 'modules-hub' })}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToRoute({ kind: 'modules-hub' });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                    >
                      <span>View All 10 Modules</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {MARKETING_MODULE_PAGES.map((mod) => {
                      const isCurrent =
                        activeRoute.kind === 'module-detail' && activeRoute.slug === mod.slug;
                      return (
                        <a
                          key={mod.slug}
                          role="menuitem"
                          href={routeToPath({ kind: 'module-detail', slug: mod.slug })}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToRoute({ kind: 'module-detail', slug: mod.slug });
                          }}
                          className={`p-2 rounded-xl transition-colors flex items-start gap-2.5 ${
                            isCurrent
                              ? 'bg-orange-50/80 dark:bg-orange-950/40'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="text-[11px] font-mono font-bold text-slate-400 dark:text-slate-500 mt-0.5 shrink-0">
                            {mod.number}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {mod.shortLabel}
                              </span>
                              {mod.badge && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 shrink-0">
                                  {mod.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 line-clamp-1">
                              {mod.navDescription}
                            </p>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <a
              id="landing-nav-vs-legacy-link"
              href={routeToPath({ kind: 'seo-vs-legacy-cafm' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'seo-vs-legacy-cafm' });
              }}
              className={navLinkClass('vs-legacy')}
            >
              vs Legacy CAFM
            </a>

            <a
              id="landing-nav-pricing-link"
              href={routeToPath({ kind: 'seo-pricing' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'seo-pricing' });
              }}
              className={navLinkClass('pricing')}
            >
              Pricing
            </a>

            <a
              id="landing-nav-faq-link"
              href={routeToPath({ kind: 'seo-faq' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'seo-faq' });
              }}
              className={navLinkClass('faq')}
            >
              FAQ
            </a>

            <a
              href={routeToPath({ kind: 'compliance' })}
              onClick={(e) => {
                e.preventDefault();
                navigateToRoute({ kind: 'compliance' });
              }}
              className={navLinkClass('compliance')}
            >
              Compliance
            </a>

            <button
              type="button"
              onClick={handleSignIn}
              className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          {/* Zone 3: Primary CTA + Mobile Drawer Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              id="landing-nav-launch-demo-btn"
              type="button"
              onClick={() => handleLaunchTour('home')}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Guided Tour
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 max-h-[80vh] overflow-y-auto">
            <div className="flex flex-col gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
              <a
                href={routeToPath({ kind: 'home' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'home' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                Home Overview
              </a>
              <a
                href={routeToPath({ kind: 'asset-360' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'asset-360' });
                }}
                className="py-2 text-left font-semibold text-[#EA580C] dark:text-orange-400 hover:underline inline-flex items-center gap-2"
              >
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>Asset 360° (Lifecycle &amp; Costing)</span>
              </a>
              <a
                href={routeToPath({ kind: 'visual-map' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'visual-map' });
                }}
                className="py-2 text-left font-semibold text-[#EA580C] dark:text-orange-400 hover:underline inline-flex items-center gap-2"
              >
                <Network className="w-4 h-4" aria-hidden="true" />
                <span>Visual Map (10-Module Graph)</span>
              </a>
              <a
                href={routeToPath({ kind: 'document-vault' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'document-vault' });
                }}
                className="py-2 text-left font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-2"
              >
                <FolderOpen className="w-4 h-4" aria-hidden="true" />
                <span>Document Vault (SFG20 Folders &amp; Reminders)</span>
              </a>
              <div className="pl-3 border-l-2 border-orange-200 dark:border-orange-900/60 space-y-1 my-1">
                <a
                  href={routeToPath({ kind: 'seo-ppm-scheduling' })}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToRoute({ kind: 'seo-ppm-scheduling' });
                  }}
                  className="block py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#EA580C]"
                >
                  SFG20 PPM Scheduling
                </a>
                <a
                  href={routeToPath({ kind: 'seo-reactive-maintenance' })}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToRoute({ kind: 'seo-reactive-maintenance' });
                  }}
                  className="block py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#EA580C]"
                >
                  Reactive Maintenance Tracking
                </a>
                <a
                  href={routeToPath({ kind: 'seo-compliance-asset-register' })}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToRoute({ kind: 'seo-compliance-asset-register' });
                  }}
                  className="block py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#EA580C]"
                >
                  Compliance &amp; Asset Register
                </a>
                <a
                  href={routeToPath({ kind: 'seo-small-teams' })}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToRoute({ kind: 'seo-small-teams' });
                  }}
                  className="block py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#EA580C]"
                >
                  Small Maintenance Teams
                </a>
              </div>
              <a
                href={routeToPath({ kind: 'seo-vs-legacy-cafm' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'seo-vs-legacy-cafm' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                Estates CAFM vs Legacy CAFM
              </a>
              <a
                href={routeToPath({ kind: 'seo-pricing' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'seo-pricing' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                Pricing (GBP)
              </a>
              <a
                href={routeToPath({ kind: 'seo-faq' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'seo-faq' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                FAQ
              </a>
              <a
                href={routeToPath({ kind: 'modules-hub' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'modules-hub' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                All 10 Modules (Hub)
              </a>
              <div className="pl-3 border-l-2 border-slate-200 dark:border-slate-800 space-y-1 my-1">
                {MARKETING_MODULE_PAGES.map((mod) => (
                  <a
                    key={mod.slug}
                    href={routeToPath({ kind: 'module-detail', slug: mod.slug })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'module-detail', slug: mod.slug });
                    }}
                    className="block w-full text-left py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white"
                  >
                    {mod.number} · {mod.shortLabel}
                  </a>
                ))}
              </div>
              <a
                href={routeToPath({ kind: 'live-speed' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'live-speed' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                Live Speed Proof
              </a>
              <a
                href={routeToPath({ kind: 'field-proof' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'field-proof' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                Field &amp; Mobile Proof
              </a>
              <a
                href={routeToPath({ kind: 'compliance' })}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'compliance' });
                }}
                className="py-2 text-left hover:text-slate-950 dark:hover:text-white"
              >
                Compliance &amp; Security
              </a>
              <div className="pt-2 mt-1 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <button
                  type="button"
                  onClick={handleRequestAccess}
                  className="block w-full py-2 text-left hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  Request Company Access
                </button>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="block w-full py-2 text-left font-semibold text-slate-950 dark:text-white cursor-pointer"
                >
                  Sign In
                </button>
                {onOpenOccupantPortal && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenOccupantPortal('report');
                    }}
                    className="block w-full py-2 text-left text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    QR Fault Portal
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-2 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>Switch to {isDarkMode ? 'Light' : 'Dark'} Mode</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Route Body: Either Dedicated Section/Module Page OR Punchy Homepage */}
      <main id="top" className="flex-1">
        {activeRoute.kind !== 'home' ? (
          <MarketingFeaturePage
            route={activeRoute}
            demoBundle={demoBundle}
            onNavigateRoute={navigateToRoute}
            onLaunchTour={handleLaunchTour}
            onRequestAccess={handleRequestAccess}
            onOpenOnboardingWizard={onOpenOnboardingWizard}
            onOpenOccupantPortal={onOpenOccupantPortal}
          />
        ) : (
          <>
            {/* 1. HERO — Sharp Proposition + Interactive Live Product Screenshot Preview */}
            <section className="py-14 sm:py-18 lg:py-20 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
                  {/* Left Proposition Column */}
                  <div className="lg:col-span-5 flex flex-col justify-center space-y-5">
                    <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                      Estates CAFM · Lightweight UK CAFM Software · SFG20 &amp; BSRIA
                    </p>

                    <h1 className="text-[clamp(2.1rem,3.6vw,3.35rem)] font-bold tracking-tight leading-[1.08] text-slate-950 dark:text-white [text-wrap:balance]">
                      Lightweight UK CAFM software for SFG20 PPMs, reactive tracking &amp; compliance.
                    </h1>

                    <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      Built for small-to-medium UK maintenance teams, <strong className="text-slate-900 dark:text-white">Estates CAFM</strong> unites your <strong className="text-slate-900 dark:text-white">asset register</strong>, <strong className="text-slate-900 dark:text-white">SFG20 PPM scheduling</strong>, <strong className="text-slate-900 dark:text-white">reactive maintenance tracking</strong>, <strong className="text-slate-900 dark:text-white">statutory compliance</strong> vault, and Purchase Order costing—powered by <strong className="text-slate-900 dark:text-white">Asset 360°</strong> and <strong className="text-slate-900 dark:text-white">Visual Map</strong>.
                    </p>

                    <div className="flex flex-wrap items-center gap-3.5 pt-1">
                      <button
                        id="landing-hero-launch-tour-btn"
                        type="button"
                        onClick={() => handleLaunchTour('home')}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current shrink-0" />
                        <span>Launch Live JAM College Tour</span>
                      </button>

                      <button
                        id="landing-hero-request-access-btn"
                        type="button"
                        onClick={handleRequestAccess}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Request Company Workspace</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <span>Zero-login interactive sandbox</span>
                      <span aria-hidden="true">·</span>
                      <span>6-digit PIN mobile access</span>
                      <span aria-hidden="true">·</span>
                      {onOpenOnboardingWizard ? (
                        <button
                          id="landing-hero-subscribe-link"
                          type="button"
                          onClick={onOpenOnboardingWizard}
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span>Create Workspace &amp; Subscribe ({DEFAULT_STRIPE_PRICE_LABEL})</span>
                        </button>
                      ) : (
                        <a
                          id="landing-hero-subscribe-link"
                          href={getStripePaymentLinkBaseUrl()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span>Subscribe Online ({DEFAULT_STRIPE_PRICE_LABEL})</span>
                        </a>
                      )}
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="font-semibold text-slate-800 dark:text-slate-200 hover:underline cursor-pointer"
                      >
                        Already have a workspace? Sign in
                      </button>
                    </div>
                  </div>

                  {/* Right Interactive Real Product Screenshot Showcase */}
                  <div className="lg:col-span-7">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg overflow-hidden">
                      {/* Browser Frame Top + Live Screen Switcher */}
                      <div className="px-3.5 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                          <span className="ml-2 text-[11px] font-mono text-slate-400 hidden sm:inline">
                            {activeHeroTab.url}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Product preview screens">
                          {HERO_PREVIEW_TABS.map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              role="tab"
                              aria-selected={activeHeroTab.id === tab.id}
                              onClick={() => setActiveHeroPreviewId(tab.id)}
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                activeHeroTab.id === tab.id
                                  ? 'bg-[#EA580C] text-white'
                                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Real Live Product Screenshot */}
                      <div className="bg-slate-100 dark:bg-slate-950 aspect-[16/10] overflow-hidden">
                        <img
                          src={activeHeroTab.src}
                          alt={activeHeroTab.caption}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>

                      {/* Caption & Deep-Dive Page Link */}
                      <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {activeHeroTab.caption}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateToRoute(activeHeroTab.route)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          <span>See Full Guide &amp; Screenshots</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Full-Width 4-Column Live Estate KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => navigateToRoute({ kind: 'asset-360' })}
                    className="cafm-card-lift cafm-surface-card text-left rounded-xl p-5 cursor-pointer"
                  >
                    <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {previewCounts.assets}
                    </div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                      Asset 360° Plant Records
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {previewCounts.statutoryAssets} Statutory SFG20 + Smart Groups
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToRoute({ kind: 'visual-map' })}
                    className="cafm-card-lift cafm-surface-card text-left rounded-xl p-5 cursor-pointer"
                  >
                    <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      10
                    </div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                      Visual Map Linked Modules
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Assets ↔ Jobs ↔ Quotes ↔ PO Splits
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToRoute({ kind: 'document-vault' })}
                    className="cafm-card-lift cafm-surface-card text-left rounded-xl p-5 cursor-pointer"
                  >
                    <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {demoBundle.documents.length}
                    </div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                      SFG20 Document Vault
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      10 statutory folders &amp; legal reminders
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToRoute({ kind: 'module-detail', slug: 'contractors-callouts' })}
                    className="cafm-card-lift cafm-surface-card text-left rounded-xl p-5 cursor-pointer"
                  >
                    <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {previewCounts.contractors}
                    </div>
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1">
                      Specialist Contractors
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Linked SLAs &amp; 24/7 contacts
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* 1B. SIGNATURE TO ESTATESCAFM — Asset 360° & Visual Map Flagship Brand Pillars */}
            <section
              id="signature-brand-pillars"
              className="py-16 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div className="max-w-3xl space-y-2.5">
                    <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                      <Sparkles className="w-4 h-4" />
                      <span>Signature to Estates CAFM · Asset Management, Cost Control &amp; SFG20 Compliance</span>
                    </p>
                    <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                      Three flagship engines built into the heart of Estates CAFM: Asset 360°, Visual Map &amp; Document Vault.
                    </h2>
                    <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      Every Estates CAFM workspace comes powered by <strong className="text-slate-900 dark:text-white">Asset 360°</strong> for full single &amp; grouped plant lifecycle costing, <strong className="text-slate-900 dark:text-white">Visual Map</strong> to trace every job, contractor, quote, and PO split, and our <strong className="text-slate-900 dark:text-white">Compliance Document Vault</strong> for SFG20-structured folders, legal upload reminders, and 1-click ZIP downloads.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Brand Pillar 01: Estates CAFM Asset 360° */}
                  <article className="cafm-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 overflow-hidden flex flex-col justify-between shadow-xs">
                    <div>
                      <a
                        href={routeToPath({ kind: 'asset-360' })}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToRoute({ kind: 'asset-360' });
                        }}
                        className="block relative aspect-[16/10] bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                      >
                        <img
                          src="/screenshots/asset-360-group-overview.png"
                          alt="Estates CAFM Asset 360 Group Overview displaying parent plant group, lifecycle bar, SFG20 compliance split, and PO spend"
                          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/90 text-white text-[11px] font-bold tracking-wide">
                            <Layers className="w-3.5 h-3.5 text-orange-400" />
                            <span>Asset 360°</span>
                          </span>
                          <span className="px-2 py-1 rounded-md bg-[#EA580C] text-white text-[10px] font-bold uppercase tracking-wider">
                            Lifecycle &amp; TCO
                          </span>
                        </div>
                      </a>

                      <div className="p-5 sm:p-6 space-y-3.5">
                        <div className="space-y-1.5">
                          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                            Complete asset lifecycle, smart grouping &amp; Total Cost of Ownership
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            Inspect a single boiler or automatically group identical units (boilers, fire extinguishers, AHUs) by site &amp; name—monitoring elapsed life, statutory risk, and PPM vs. Reactive vs. Spares spend.
                          </p>
                        </div>

                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                            <span>Automatic Same-Name &amp; Explicit Plant Groups with serials intact</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                            <span>Installed → End-of-Life bars with Warranty &amp; Overhaul markers</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                            <span>YTD &amp; Lifetime Asset TCO split across PPM, Reactive &amp; Spares</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2.5">
                      <button
                        id="landing-pillar-open-asset-360-btn"
                        type="button"
                        onClick={() => navigateToRoute({ kind: 'asset-360' })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition-colors cursor-pointer"
                      >
                        <span>Explore Asset 360°</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLaunchTour('asset-360')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Try Live</span>
                      </button>
                    </div>
                  </article>

                  {/* Brand Pillar 02: Estates CAFM Visual Map */}
                  <article className="cafm-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 overflow-hidden flex flex-col justify-between shadow-xs">
                    <div>
                      <a
                        href={routeToPath({ kind: 'visual-map' })}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToRoute({ kind: 'visual-map' });
                        }}
                        className="block relative aspect-[16/10] bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                      >
                        <img
                          src="/screenshots/connection-map-po-hub.png"
                          alt="Estates CAFM Visual Map centered on PO-2026-0002 showing 60% and 40% multi-asset cost splits, Contractor, Quote, Cost Code budget bar, and Compliance Vault documents"
                          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/90 text-white text-[11px] font-bold tracking-wide">
                            <Network className="w-3.5 h-3.5 text-orange-400" />
                            <span>Visual Map</span>
                          </span>
                          <span className="px-2 py-1 rounded-md bg-[#EA580C] text-white text-[10px] font-bold uppercase tracking-wider">
                            10-Module Graph
                          </span>
                        </div>
                      </a>

                      <div className="p-5 sm:p-6 space-y-3.5">
                        <div className="space-y-1.5">
                          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                            Click-to-pivot 10-module graph for jobs, PO splits &amp; budget control
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            Open any Purchase Order, Asset, Quote, or Job to see every connected record on one interactive canvas—with multi-asset invoice splits, 3-way match variance alerts, and UK cost code bars.
                          </p>
                        </div>

                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                            <span>Links Assets, PPMs, Jobs, Contractors, Quotes, POs &amp; Certs</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                            <span>Split shared contractor POs (e.g. 60% / 40%) across multiple assets</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                            <span>Compare bids, catch invoice overruns &amp; pivot with breadcrumbs</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2.5">
                      <button
                        id="landing-pillar-open-visual-map-btn"
                        type="button"
                        onClick={() => navigateToRoute({ kind: 'visual-map' })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition-colors cursor-pointer"
                      >
                        <span>Explore Visual Map</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLaunchTour('visual-map')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Try Live</span>
                      </button>
                    </div>
                  </article>

                  {/* Brand Pillar 03: Estates CAFM Compliance Certificate & Document Vault */}
                  <article className="cafm-card-lift rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 overflow-hidden flex flex-col justify-between shadow-xs">
                    <div>
                      <a
                        href={routeToPath({ kind: 'document-vault' })}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToRoute({ kind: 'document-vault' });
                        }}
                        className="block relative aspect-[16/10] bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                      >
                        <img
                          src="/screenshots/certificate-vault.png"
                          alt="Estates CAFM SFG20 Compliance Certificate and Document Vault showing statutory folders, legal upload reminders, and ZIP downloads"
                          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/90 text-white text-[11px] font-bold tracking-wide">
                            <FolderOpen className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Document Vault</span>
                          </span>
                          <span className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider">
                            SFG20 Compliance
                          </span>
                        </div>
                      </a>

                      <div className="p-5 sm:p-6 space-y-3.5">
                        <div className="space-y-1.5">
                          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                            SFG20 folders, legal upload reminders &amp; 1-click ZIP downloads
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            Organise CP15, EICR, LOLER, L8, RAMS, insurance &amp; O&amp;M manuals into 10 UK SFG20 folders—with automated statutory gap reminders, drag-and-drop filing, and instant folder ZIP exports.
                          </p>
                        </div>

                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>Group folders by SFG20 Discipline, Building, or Document Type</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>Legal reminders for Missing, Expired &amp; 30/60/90d renewals</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>100% downloadable files + structured SFG20 folder .zip bundles</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    <div className="px-5 sm:px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2.5">
                      <button
                        id="landing-pillar-open-document-vault-btn"
                        type="button"
                        onClick={() => navigateToRoute({ kind: 'document-vault' })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer"
                      >
                        <span>Explore Document Vault</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLaunchTour('document-vault')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Try Live</span>
                      </button>
                    </div>
                  </article>
                </div>

                {/* Unifying Brand Architecture Strip */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-white px-5 py-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className="px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 font-bold uppercase tracking-wider text-[10px]">
                      The Estates CAFM Loop
                    </span>
                    <span className="text-white font-semibold">Asset 360° Lifecycle &amp; TCO</span>
                    <span className="text-slate-500">↔</span>
                    <span className="text-white font-semibold">Visual Map 10-Module Graph</span>
                    <span className="text-slate-500">↔</span>
                    <span className="text-emerald-300 font-semibold">SFG20 Document Vault &amp; Legal Reminders</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs">
                    <a
                      href="#asset-360-lifecycle"
                      className="text-orange-400 hover:text-orange-300 font-semibold whitespace-nowrap"
                    >
                      4 Asset 360° Views ↓
                    </a>
                    <span className="text-slate-600" aria-hidden="true">|</span>
                    <a
                      href="#connected-cafm-map"
                      className="text-orange-400 hover:text-orange-300 font-semibold whitespace-nowrap"
                    >
                      4 Visual Map Views ↓
                    </a>
                    <span className="text-slate-600" aria-hidden="true">|</span>
                    <a
                      href="#document-vault-showcase"
                      className="text-emerald-400 hover:text-emerald-300 font-semibold whitespace-nowrap"
                    >
                      4 Document Vault Views ↓
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. LIVE SPEED PROOF — Interactive Browser Filter Bench */}
            <LiveSpeedSandbox
              assets={demoBundle.assets}
              onLaunchDemoAtView={(view) => handleLaunchTour(view)}
            />

            {/* 3. COMPLETE PLATFORM — Visual 10-Module Directory Linking to Dedicated Screenshot Pages */}
            <section
              id="modules"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="max-w-3xl space-y-3">
                    <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                      <Sparkles className="w-4 h-4" />
                      <span>Complete Platform · 10 Dedicated Module Guides</span>
                    </p>
                    <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                      Everything your estates team runs daily—each with full screenshots.
                    </h2>
                    <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      Click any module below to inspect its dedicated guide page with zoomed product screenshots, full feature breakdown, and live sandbox entry.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateToRoute({ kind: 'modules-hub' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 self-start md:self-auto"
                  >
                    <span>Open Full Modules Hub</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {MARKETING_MODULE_PAGES.map((mod) => {
                    const thumb = mod.screenshots[0];
                    if (mod.slug === 'contractor-portal') {
                      return (
                        <article
                          key={mod.slug}
                          className="sm:col-span-2 lg:col-span-3 cafm-card-lift rounded-2xl border border-teal-200 dark:border-teal-800/80 bg-white dark:bg-slate-900 overflow-hidden shadow-xs"
                        >
                          <div className="grid grid-cols-1 lg:grid-cols-12">
                            <a
                              href={routeToPath({ kind: 'module-detail', slug: mod.slug })}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateToRoute({ kind: 'module-detail', slug: mod.slug });
                              }}
                              className="lg:col-span-6 relative aspect-[16/10] lg:aspect-auto bg-slate-100 dark:bg-slate-950 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-hidden group"
                            >
                              <img
                                src={thumb.src}
                                alt={thumb.alt}
                                loading="lazy"
                                className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                              />
                              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded bg-slate-900/90 text-white text-[10px] font-mono font-bold">
                                  {mod.number}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-teal-600 text-white text-[10px] font-bold uppercase tracking-wide">
                                  New · {mod.badge}
                                </span>
                              </div>
                            </a>

                            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-5">
                              <div className="space-y-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                                  {mod.eyebrow}
                                </p>
                                <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                                  {mod.headline}
                                </h3>
                                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {mod.subheadline}
                                </p>
                                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-700 dark:text-slate-300">
                                  <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                                    <span>Zero contractor accounts or password resets</span>
                                  </li>
                                  <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                                    <span>1-click Accept &amp; File into Document Vault</span>
                                  </li>
                                  <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                                    <span>Live 3-way match warning on overrun invoices</span>
                                  </li>
                                  <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                                    <span>Revocable, time-limited links with quarantined uploads</span>
                                  </li>
                                </ul>
                              </div>

                              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => navigateToRoute({ kind: 'module-detail', slug: mod.slug })}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors cursor-pointer"
                                >
                                  <span>Explore Contractor Portal &amp; 4 Screenshots</span>
                                  <ArrowRight className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLaunchTour(mod.demoView)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                                >
                                  <span>Try Contractor Inbox Live</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    }

                    return (
                      <article
                        key={mod.slug}
                        className="cafm-card-lift cafm-surface-card rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <a
                            href={routeToPath({ kind: 'module-detail', slug: mod.slug })}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateToRoute({ kind: 'module-detail', slug: mod.slug });
                            }}
                            className="block relative aspect-[16/10] bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 overflow-hidden group"
                          >
                            <img
                              src={thumb.src}
                              alt={thumb.alt}
                              loading="lazy"
                              className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-900/90 text-white text-[10px] font-mono font-bold">
                                {mod.number}
                              </span>
                              {mod.badge && (
                                <span className="px-1.5 py-0.5 rounded bg-[#EA580C] text-white text-[9px] font-bold uppercase tracking-wide">
                                  {mod.badge}
                                </span>
                              )}
                            </div>
                          </a>

                          <div className="p-4 space-y-1.5">
                            <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                              {mod.shortLabel}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                              {mod.navDescription}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => navigateToRoute({ kind: 'module-detail', slug: mod.slug })}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                          >
                            <span>Guide &amp; Screenshots</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLaunchTour(mod.demoView)}
                            className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                          >
                            Try Live
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 4. FIELD & CAMPUS PROOF — Working Bundled Photography + Links to Dedicated Pages */}
            <section
              id="field-proof"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="max-w-3xl space-y-3">
                    <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                      Plant Room to Boardroom · Built for Real Estates Teams
                    </p>
                    <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                      Fast enough for plant-room engineers. Rigorous enough for statutory audits.
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigateToRoute({ kind: 'field-proof' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 self-start md:self-auto"
                  >
                    <span>Explore Field Proof Page</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Card 1: Field & Plant Room */}
                  <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col">
                    <div className="aspect-[16/10] w-full bg-slate-900 overflow-hidden">
                      <img
                        src={plantroomImg}
                        alt="Estates engineer inspecting mechanical plant room equipment on a tablet"
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                      <div className="space-y-4">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          01 · Plant Room &amp; Field Operations
                        </p>
                        <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                          Scan a QR sticker, sign in with a 6-digit PIN, and close jobs on site
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          Occupants scan a branded QR poster to report faults in seconds with zero login. Engineers claim jobs on mobile with a 6-digit PIN, run live work timers, complete SFG20 checklists, and attach photos straight into asset history.
                        </p>
                        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 pt-1">
                          <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>Printable A4 QR asset stickers and company fault-reporting posters</span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>Installable PWA mobile job cards with live stopwatch &amp; pause tracking</span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>Live SFG20 numeric checks with automatic defect escalation on failure</span>
                          </li>
                        </ul>
                      </div>

                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2">
                        <button
                          type="button"
                          onClick={() => navigateToRoute({ kind: 'field-proof' })}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                        >
                          <span>View Mobile &amp; QR Screenshots</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchTour('reactive')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Try Dispatch Live</span>
                        </button>
                      </div>
                    </div>
                  </article>

                  {/* Card 2: Multi-Building Campus Governance */}
                  <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden flex flex-col">
                    <div className="aspect-[16/10] w-full bg-slate-900 overflow-hidden">
                      <img
                        src={campusImg}
                        alt="Multi-building UK university campus estate"
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                      <div className="space-y-4">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          02 · Multi-Building Compliance &amp; Audit Readiness
                        </p>
                        <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                          Centralise statutory certificates, spot problem plant, and export board packs
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          Keep CP15, LOLER, L8, BS 5839, and EICR certificates under live RAG expiry tracking, rank repeat-fault equipment in the Maintenance Audit Trail, and export board-ready PDF packs in one click.
                        </p>
                        <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 pt-1">
                          <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>Tenant-isolated Firebase Storage Certificate &amp; Document Vault</span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>Clickable BSRIA Risk × Building heatmaps &amp; Estate Building Health rings</span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                            <span>Verified Row-Level Security (RLS) multi-tenant data isolation</span>
                          </li>
                        </ul>
                      </div>

                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-2">
                        <button
                          type="button"
                          onClick={() => navigateToRoute({ kind: 'compliance' })}
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                        >
                          <span>View Compliance &amp; Security Page</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLaunchTour('document-vault')}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Open Certificate Vault</span>
                        </button>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            </section>

            {/* 5. WHO IT'S BUILT FOR — Target UK Estate Sectors (5–50 Buildings) */}
            <section
              id="who-its-for"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
                <div className="max-w-3xl space-y-3">
                  <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                    <Building2 className="w-4 h-4" />
                    <span>Who Estates CAFM Is Built For · 5–50 Building UK Portfolios</span>
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                    Fast, UK-statutory-ready operational control—without paying £20k+/yr or enduring legacy enterprise UI.
                  </h2>
                  <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    Purpose-built for hands-on UK estates teams managing 5 to 50 buildings who have outgrown spreadsheets and shared drives, but don&apos;t want six-month implementation consultants or bloated enterprise IWMS software.
                  </p>
                </div>

                {/* 6 Core Target UK Sectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[
                    {
                      icon: GraduationCap,
                      tone: 'text-[#EA580C] bg-orange-50 dark:bg-orange-950/50 border-orange-200/70 dark:border-orange-900/60',
                      title: 'Independent Colleges & Universities',
                      detail:
                        'Multi-building campuses, student accommodation, plant rooms, overlapping SFG20 regimes, and board-ready statutory packs.',
                    },
                    {
                      icon: School,
                      tone: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 border-teal-200/70 dark:border-teal-900/60',
                      title: 'Schools & Multi-Academy Trusts (MATs)',
                      detail:
                        'Per-site building health rings, automated CP15, LOLER, L8 & BS 5839 expiry tracking, and zero-login QR fault reporting for staff.',
                    },
                    {
                      icon: Landmark,
                      tone: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200/70 dark:border-amber-900/60',
                      title: 'Heritage & Residential Estates',
                      detail:
                        'Sensitive historic plant registers, specialist contractor SLAs, repeat-fault radar, and Asset TCO for repair-vs-replace decisions.',
                    },
                    {
                      icon: HeartHandshake,
                      tone: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/70 dark:border-emerald-900/60',
                      title: 'Charities & Non-Profits',
                      detail:
                        'Commercial-grade compliance, delegated PO approval limits, and nominal budget control—without draining charitable funds on £20k+/yr licences.',
                    },
                    {
                      icon: Hotel,
                      tone: 'text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 border-blue-200/70 dark:border-blue-900/60',
                      title: 'Hotels & Hospitality Groups',
                      detail:
                        'Fast QR breakdown dispatch from housekeeping and front desk, 24/7 emergency contractor escalations, and kitchen/HVAC PPM compliance.',
                    },
                    {
                      icon: Building2,
                      tone: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/70 dark:border-indigo-900/60',
                      title: 'Mid-Size UK Commercial Portfolios',
                      detail:
                        '5–50 building portfolios needing unified multi-site oversight, uploaded Finance POs, 3-way invoice match, and Sage/Xero CSV exports.',
                    },
                  ].map((sector) => {
                    const Icon = sector.icon;
                    return (
                      <div
                        key={sector.title}
                        className="cafm-surface-card rounded-2xl p-6 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center ${sector.tone}`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <h3 className="text-base font-bold text-slate-950 dark:text-white tracking-tight">
                            {sector.title}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {sector.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Why Estates Teams Switch — Clear 3-Way Positioning Strip */}
                <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-800">
                    <div className="space-y-1.5 md:pr-6">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                        Outgrown Spreadsheets?
                      </p>
                      <h3 className="text-sm font-bold text-white">
                        One source of truth with live expiry &amp; SLA alerts
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Replace scattered folders and static Excel trackers with linked SFG20 checklists, a searchable Certificate Vault, and instant audit packs.
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-5 md:pt-0 md:px-6">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-teal-400">
                        Tired of Legacy £20k+/yr CAFM?
                      </p>
                      <h3 className="text-sm font-bold text-white">
                        Sub-second speed &amp; go-live in days
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Skip slow page reloads, rigid forms, and 6-month consultancy rollouts. Import your register, print QR stickers, and launch across every building this week.
                      </p>
                    </div>

                    <div className="space-y-1.5 pt-5 md:pt-0 md:pl-6">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                        Need Native UK Compliance?
                      </p>
                      <h3 className="text-sm font-bold text-white">
                        Built for UK estates—not US factories
                      </h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Pre-configured with SFG20 tiers, BSRIA risk scoring, HSE L8 Legionella, CP15, LOLER, BS 5839, UK VAT rates, and nominal cost codes out of the box.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 4. UNIFIED CONNECTED HUB & HOVER-PEEK CARDS — 3-Tab Interactive Showcase */}
            <section
              id="unified-connected-hub-showcase"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              {(() => {
                const activeHubShot =
                  CONNECTED_HUB_SHOWCASE_SCREENSHOTS.find(
                    (s) => s.id === activeConnectedHubShotId
                  ) || CONNECTED_HUB_SHOWCASE_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                          <Network className="w-4 h-4" />
                          <span>Unified Connected Hub · Live Workstreams, Connector Map &amp; Paperwork Gate</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          Every PO, Reactive, Callout, PPM &amp; Certificate visually linked—and previewable on hover.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Switch between <strong className="text-slate-900 dark:text-white">Workstream Canvas</strong>, <strong className="text-slate-900 dark:text-white">Hover-to-Illuminate Connector Map</strong>, and the <strong className="text-slate-900 dark:text-white">Split-Pane Paperwork Gate</strong> to spot missing POs, chase certificates via Magic Link, and peek inside any linked record without leaving your screen.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-try-connected-hub-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('connected-hub')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition-colors cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>Try Connected Hub Live</span>
                        </button>
                        <button
                          id="landing-connected-hub-start-company-btn"
                          type="button"
                          onClick={onOpenOnboardingWizard || onOpenRequestAccess}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-[#F8FAFC] dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        >
                          <span>Start Company Setup</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* 3 Interactive Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {CONNECTED_HUB_SHOWCASE_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeHubShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`connected-hub-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveConnectedHubShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-orange-600 text-white border-slate-900 dark:border-orange-600 shadow-xs'
                                : 'bg-[#F8FAFC] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                          >
                            <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Live Screenshot Frame + Highlights */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-8">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-xl">
                          <div className="h-9 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              {activeHubShot.url}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                              {activeHubShot.badge}
                            </span>
                          </div>
                          <img
                            src={activeHubShot.src}
                            alt={activeHubShot.alt}
                            loading="lazy"
                            className="w-full h-auto block bg-white"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-900/5 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                            {activeHubShot.badge}
                          </span>
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeHubShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeHubShot.caption}
                          </p>
                        </div>

                        <ul className="space-y-2.5">
                          {activeHubShot.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2 grid grid-cols-3 gap-2">
                          {CONNECTED_HUB_SHOWCASE_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeHubShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveConnectedHubShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer bg-[#F8F9FA] ${
                                  selected
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM screenshot preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-[16/10] object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 4A. UNIFIED VISUAL & CONNECTED-RECORDS ARCHITECTURE — Interactive 4-Tab Showcase */}
            <section
              id="unified-visual-architecture"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950"
            >
              {(() => {
                const activeShot =
                  UNIFIED_VISUAL_ARCHITECTURE_SCREENSHOTS.find(
                    (s) => s.id === activeUnifiedArchShotId
                  ) || UNIFIED_VISUAL_ARCHITECTURE_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                          <CalendarRange className="w-4 h-4" />
                          <span>Unified Visual Architecture · One Design Language Across Every Module</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          One visual timeline, SLA language &amp; audit trail—from reactive dispatch to SHA-256 compliance packs.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          New companies don’t need months of training to run a high-compliance estate. Every module in <strong className="text-slate-900 dark:text-white">Estates CAFM</strong> shares the same calm, exception-first visual components—<strong className="text-slate-900 dark:text-white">Universal Timelines</strong>, <strong className="text-slate-900 dark:text-white">Dual SLA Hairlines</strong>, <strong className="text-slate-900 dark:text-white">Clickable Lifecycle Chains</strong>, and <strong className="text-slate-900 dark:text-white">PO Spend Breakdown Bars</strong>—so engineers, admins, and finance teams speak one clear visual language from Day 1.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-try-unified-timeline-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('reactive')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition-colors cursor-pointer"
                        >
                          <CalendarRange className="w-4 h-4" />
                          <span>Try Dispatch &amp; Timeline Live</span>
                        </button>
                        <button
                          id="landing-unified-start-company-btn"
                          type="button"
                          onClick={onOpenOnboardingWizard || onOpenRequestAccess}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                        >
                          <span>Launch Company Workspace</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {UNIFIED_VISUAL_ARCHITECTURE_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`unified-arch-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveUnifiedArchShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-orange-600 text-white border-slate-900 dark:border-orange-600 shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Screenshot Frame + Highlights */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-8">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-xl">
                          <div className="h-9 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              {activeShot.url}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                              {activeShot.badge}
                            </span>
                          </div>
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-auto block bg-slate-950"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-900/5 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                            {activeShot.badge}
                          </span>
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                        </div>

                        <ul className="space-y-2.5">
                          {activeShot.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2 grid grid-cols-4 gap-2">
                          {UNIFIED_VISUAL_ARCHITECTURE_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveUnifiedArchShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer ${
                                  selected
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM screenshot preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* How This Works for New Companies — 3-Step Day-1 Rollout Strip */}
                    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-slate-200 dark:border-slate-800">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                            Built for Fast Company Rollouts
                          </p>
                          <h3 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white mt-0.5">
                            How the Unified Connected Architecture works for new companies from Day 1
                          </h3>
                        </div>
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          Isolated tenant DB · Zero manual glue
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5">
                        <div className="space-y-2">
                          <div className="inline-flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-mono font-bold flex items-center justify-center">
                              01
                            </span>
                            <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                              Onboard sites, plant &amp; contractors in minutes
                            </h4>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            Create your private workspace with your buildings, engineers, and PINs, import your Excel asset list, and attach UK SFG20 statutory regimes and contractor insurance expiry dates automatically.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="inline-flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-mono font-bold flex items-center justify-center">
                              02
                            </span>
                            <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                              Every job, timeline &amp; PO stays auto-linked
                            </h4>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            When a fault is scanned via QR or raised by staff, it flows straight into the 5-stage Dispatch Desk, Engineer Shift Capacity bars, Universal Timeline, Contractor Quotes, and PO Cost Splits—with zero duplicate entry.
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="inline-flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-mono font-bold flex items-center justify-center">
                              03
                            </span>
                            <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                              Surface exceptions &amp; export SHA-256 proof
                            </h4>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            Amber and red highlights appear only when something needs attention—an SLA timer nearing breach, a scheduling clash, or a contractor certificate expiring before a booked visit—and 1 click exports tamper-evident SHA-256 audit packs.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 4B. CONNECTED CAFM & VISUAL CONNECTION MAP — Interactive 4-Tab Showcase */}
            <section
              id="connected-cafm-map"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              {(() => {
                const activeShot =
                  CONNECTED_CAFM_SCREENSHOTS.find((s) => s.id === activeConnectedMapShotId) ||
                  CONNECTED_CAFM_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                          <Network className="w-4 h-4" />
                          <span>Estates CAFM Visual Map · 10-Module Connected Asset &amp; Costing Graph</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          Every Asset, Job, Contractor, Quote, PO &amp; Certificate—visually connected in one click.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Most CAFM platforms trap your work orders, purchase orders, and certificates in disconnected silos. <strong className="text-slate-900 dark:text-white">Estates CAFM Visual Map links all 10 operational and finance modules bidirectionally</strong>—so your team can open any PO, asset, or in-house job, trace every linked record on an interactive hub-and-spoke map, split multi-asset invoices accurately, and click any card to move across sections without losing context.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-open-visual-map-page-btn"
                          type="button"
                          onClick={() => navigateToRoute({ kind: 'visual-map' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span>Full Visual Map Page</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          id="landing-try-connection-map-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('visual-map')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition-colors cursor-pointer"
                        >
                          <Network className="w-4 h-4" />
                          <span>Open Visual Map Live</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {CONNECTED_CAFM_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`connected-map-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveConnectedMapShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-orange-600 text-white border-slate-900 dark:border-orange-600 shadow-xs'
                                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Screenshot Frame + Highlights */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-8">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-xl">
                          <div className="h-9 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              {activeShot.url}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                              {activeShot.badge}
                            </span>
                          </div>
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-auto block bg-slate-950"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-900/5 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                            {activeShot.badge}
                          </span>
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                        </div>

                        <ul className="space-y-2.5">
                          {activeShot.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2 grid grid-cols-4 gap-2">
                          {CONNECTED_CAFM_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveConnectedMapShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer ${
                                  selected
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM screenshot preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 5. ASSET 360 & GROUPED PLANT LIFECYCLE — Interactive 4-Tab Showcase */}
            <section
              id="asset-360-lifecycle"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950"
            >
              {(() => {
                const activeShot =
                  ASSET_360_SCREENSHOTS.find((s) => s.id === activeAsset360ShotId) ||
                  ASSET_360_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                          <Layers className="w-4 h-4" />
                          <span>Estates CAFM Asset 360° · Smart Grouping, Lifecycles &amp; Total Cost of Ownership</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          Track the full lifecycle &amp; spend of any single asset—or an entire grouped plant system.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Whether you’re monitoring one critical chiller, automatically grouping identical fire extinguishers, or managing a bank of modular boilers, <strong className="text-slate-900 dark:text-white">Estates CAFM Asset 360°</strong> brings Installed → Expected End-of-Life progress, warranty and overhaul milestones, SFG20 compliance, verified certificates, and PPM vs. Reactive vs. Spares PO spend onto one calm screen.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-open-asset-360-page-btn"
                          type="button"
                          onClick={() => navigateToRoute({ kind: 'asset-360' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span>Full Asset 360° Page</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          id="landing-try-asset-360-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('asset-360')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition-colors cursor-pointer"
                        >
                          <Layers className="w-4 h-4" />
                          <span>Try Asset 360° Live</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {ASSET_360_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`asset-360-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveAsset360ShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-orange-600 text-white border-slate-900 dark:border-orange-600 shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Screenshot Frame + Highlights */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-8">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-xl">
                          <div className="h-9 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              {activeShot.url}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                              {activeShot.badge}
                            </span>
                          </div>
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-auto block bg-slate-950"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-900/5 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700">
                            {activeShot.badge}
                          </span>
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                        </div>

                        <ul className="space-y-2.5">
                          {activeShot.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2 grid grid-cols-4 gap-2">
                          {ASSET_360_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveAsset360ShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer ${
                                  selected
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM screenshot preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 5. SFG20 COMPLIANCE CERTIFICATE & DOCUMENT VAULT — Interactive 4-View Showcase */}
            <section
              id="document-vault-showcase"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              {(() => {
                const activeShot =
                  DOCUMENT_VAULT_SCREENSHOTS.find((s) => s.id === activeDocumentVaultShotId) ||
                  DOCUMENT_VAULT_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
                          <FolderOpen className="w-4 h-4" />
                          <span>Estates CAFM Document Vault · SFG20 Folders, Legal Reminders &amp; 1-Click ZIPs</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          Every statutory certificate organised into SFG20 folders—with automated legal upload reminders.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Stop chasing expired Gas Safe CP15, EICR, LOLER, and L8 paperwork across scattered drives. The <strong className="text-slate-900 dark:text-white">Compliance Certificate &amp; Document Vault</strong> gives every company a clean folder explorer explaining what belongs inside, flags missing or expiring statutory certs automatically, and lets users download any single file or entire folder as a <code className="text-xs font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">.zip</code> audit bundle in one click.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-open-document-vault-page-btn"
                          type="button"
                          onClick={() => navigateToRoute({ kind: 'document-vault' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span>Full Document Vault Page</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          id="landing-try-document-vault-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('document-vault')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer"
                        >
                          <FolderOpen className="w-4 h-4" />
                          <span>Try Document Vault Live</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {DOCUMENT_VAULT_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`document-vault-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveDocumentVaultShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600 shadow-xs'
                                : 'bg-[#F8FAFC] dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Screenshot Frame + Highlights */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-8">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-xl">
                          <div className="h-9 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              {activeShot.url}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                              {activeShot.badge}
                            </span>
                          </div>
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-auto block bg-slate-950"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            {activeShot.badge}
                          </span>
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                        </div>

                        <ul className="space-y-2.5">
                          {activeShot.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2 grid grid-cols-4 gap-2">
                          {DOCUMENT_VAULT_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveDocumentVaultShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer ${
                                  selected
                                    ? 'border-emerald-600 ring-2 ring-emerald-600/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM Document Vault preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 5A-0. DIGITAL PERMITS-TO-WORK (PTW) & ZERO-HARDWARE CONTRACTOR SIGN-IN GATE */}
            <section
              id="permits-to-work-gate"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950"
            >
              {(() => {
                const activeShot =
                  PTW_GATE_SCREENSHOTS.find((s) => s.id === activePtwGateShotId) ||
                  PTW_GATE_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-amber-700 dark:text-amber-400">
                          <ShieldCheck className="w-4 h-4" />
                          <span>UK HSE Permits-to-Work · Zero-Hardware Reception QR Gate · Muster Roll</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          Replace paper permits &amp; separate £5k/yr contractor sign-in apps in one live gate.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Stop letting uninsured contractors onto site on paper clipboards. Our built-in <strong className="text-slate-900 dark:text-white">Permits-to-Work &amp; Contractor Sign-In Gate</strong> verifies Public Liability Insurance, RAMS, and CAR 2012 Asbestos acknowledgement live on arrival, enforces <strong className="text-slate-900 dark:text-white">60-minute Hot Works fire-watch countdowns</strong> with Dual Digital Signatures, and auto-files every signed Permit PDF into your SFG20 Document Vault.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-try-ptw-gate-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('contractors')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-950 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-100 transition cursor-pointer shadow-sm"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>Try Permits &amp; Sign-In Gate Live</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive 3-View Switcher */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                      {/* Left Selector Cards */}
                      <div className="lg:col-span-4 space-y-3">
                        {PTW_GATE_SCREENSHOTS.map((shot, idx) => {
                          const isActive = shot.id === activeShot.id;
                          return (
                            <button
                              key={shot.id}
                              type="button"
                              onClick={() => setActivePtwGateShotId(shot.id)}
                              className={`w-full text-left p-4 rounded-xl border transition cursor-pointer ${
                                isActive
                                  ? 'bg-white dark:bg-slate-900 border-slate-950 dark:border-amber-400 shadow-sm ring-1 ring-slate-950/10 dark:ring-amber-400/20'
                                  : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-[11px] font-mono font-bold text-slate-400">
                                  0{idx + 1}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    isActive
                                      ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                                  }`}
                                >
                                  {shot.badge}
                                </span>
                              </div>
                              <div className="text-sm font-bold text-slate-950 dark:text-white">
                                {shot.label}
                              </div>
                              {isActive && (
                                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                                  {shot.points.map((pt) => (
                                    <li key={pt} className="flex items-start gap-1.5">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                      <span>{pt}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Right Screenshot Frame */}
                      <div className="lg:col-span-8 space-y-4">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg">
                          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              {activeShot.url}
                            </div>
                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                              Live Demo Screenshot
                            </span>
                          </div>
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-auto block"
                          />
                        </div>

                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                              {activeShot.headline}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {activeShot.caption}
                            </p>
                          </div>
                        </div>

                        {/* Quick Thumbnails */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {PTW_GATE_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActivePtwGateShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer ${
                                  selected
                                    ? 'border-amber-600 ring-2 ring-amber-600/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM Permits-to-Work preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 5A. MONTHLY GOVERNOR / BOARD COMPLIANCE PACK — Interactive Live Deck Showcase */}
            <section
              id="board-compliance-pack"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              {(() => {
                const activeShot =
                  BOARD_PACK_SCREENSHOTS.find((s) => s.id === activeBoardPackShotId) ||
                  BOARD_PACK_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-[#EA580C] dark:text-orange-400">
                          <Presentation className="w-4 h-4" />
                          <span>Built for Schools, Colleges, MATs &amp; Charities · Admin Reporting</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          1-Click Monthly Governor &amp; Board Compliance Pack—presented live inside the software.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Stop spending half a day assembling committee slide decks before board meetings. Company Admins generate a live <strong className="text-slate-900 dark:text-white">7-slide Executive Assurance Presentation &amp; 16:9 PDF</strong> straight from your Assets, SFG20 PPMs, Certificate Vault, Reactive Dispatch, and Cost Code Budgets.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-try-board-pack-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('home')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors cursor-pointer"
                        >
                          <Presentation className="w-4 h-4" />
                          <span>Try Board Pack Live</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {BOARD_PACK_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`board-pack-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveBoardPackShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-orange-600 text-white border-slate-900 dark:border-orange-600 shadow-xs'
                                : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono text-[11px] opacity-75">0{idx + 1}</span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Interactive Screenshot Frame + Highlights */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                      <div className="lg:col-span-8">
                        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-xl">
                          <div className="h-9 px-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              {activeShot.url}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/30 shrink-0">
                              {activeShot.badge}
                            </span>
                          </div>
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-auto block bg-slate-950"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="space-y-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-orange-50 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-800/70">
                            {activeShot.badge}
                          </span>
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                        </div>

                        <ul className="space-y-2.5">
                          {activeShot.points.map((pt) => (
                            <li
                              key={pt}
                              className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-2 grid grid-cols-3 gap-2">
                          {BOARD_PACK_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveBoardPackShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border transition cursor-pointer ${
                                  selected
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                                    : 'border-slate-200 dark:border-slate-700 opacity-70 hover:opacity-100'
                                }`}
                                title={thumb.label}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM screenshot preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 5A-2. WHITE-LABEL COMPANY LOGO & BRAND CUSTOMISATION — Dedicated Showcase */}
            <section
              id="company-branding-showcase"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              {(() => {
                const activeShot =
                  COMPANY_BRANDING_SCREENSHOTS.find((s) => s.id === activeBrandingShotId) ||
                  COMPANY_BRANDING_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-slate-900 dark:text-white">
                          <Palette className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                          <span>White-Label Company Logo &amp; Brand Customisation</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                          Make Estates CAFM look and feel like your own organisation from day one.
                        </h2>
                        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Upload your organisation’s logo during Step 2 of onboarding or anytime inside{' '}
                          <strong className="text-slate-900 dark:text-white">Users &amp; Branding</strong>. Your brand
                          colour and pure-white logo tile sync automatically across the{' '}
                          <strong className="text-slate-900 dark:text-white">Workspace Sidebar</strong>,{' '}
                          <strong className="text-slate-900 dark:text-white">Branded Staff Welcome Cards</strong>,{' '}
                          <strong className="text-slate-900 dark:text-white">QR Fault Portal</strong>,{' '}
                          <strong className="text-slate-900 dark:text-white">Reception Contractor Gate</strong>, and
                          exported <strong className="text-slate-900 dark:text-white">Purchase Order &amp; Board Pack PDFs</strong>.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          id="landing-try-branding-studio-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('home')}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#111827] hover:bg-black dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-semibold text-xs sm:text-sm transition cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Try Branding Studio Live</span>
                        </button>
                        {onOpenOnboardingWizard && (
                          <button
                            id="landing-branding-start-onboarding-btn"
                            type="button"
                            onClick={onOpenOnboardingWizard}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 font-semibold text-xs sm:text-sm transition cursor-pointer"
                          >
                            <span>Customise Your Workspace</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {COMPANY_BRANDING_SCREENSHOTS.map((shot) => {
                        const isActive = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            type="button"
                            onClick={() => setActiveBrandingShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                              isActive
                                ? 'bg-[#111827] text-white border-[#111827] dark:bg-white dark:text-slate-950 dark:border-white'
                                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span>{shot.label}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                isActive
                                  ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {shot.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Split Showcase Layout */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                      <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {activeShot.url}
                          </span>
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                            Live Screenshot
                          </span>
                        </div>
                        <img
                          src={activeShot.src}
                          alt={activeShot.alt}
                          loading="lazy"
                          className="w-full h-auto block"
                        />
                      </div>

                      <div className="lg:col-span-4 space-y-5">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F9FA] dark:bg-slate-950 p-5 space-y-3.5">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                            {activeShot.badge}
                          </span>
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                          <ul className="space-y-2 pt-1">
                            {activeShot.points.map((pt) => (
                              <li
                                key={pt}
                                className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                              >
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Thumbnail Switcher */}
                        <div className="grid grid-cols-2 gap-2.5">
                          {COMPANY_BRANDING_SCREENSHOTS.map((thumb) => {
                            const selected = thumb.id === activeShot.id;
                            return (
                              <button
                                key={thumb.id}
                                type="button"
                                onClick={() => setActiveBrandingShotId(thumb.id)}
                                className={`rounded-lg overflow-hidden border-2 transition cursor-pointer bg-white dark:bg-slate-950 text-left ${
                                  selected
                                    ? 'border-[#111827] dark:border-white shadow-xs'
                                    : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                                }`}
                              >
                                <img
                                  src={thumb.src}
                                  alt={`Estates CAFM Company Branding preview: ${thumb.label}`}
                                  loading="lazy"
                                  className="w-full aspect-video object-cover object-top"
                                />
                                <div className="px-2 py-1.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                  {thumb.label}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 5B. DATA SECURITY, ISOLATION & 3-SLOT COMPANY BACKUPS — Dedicated Screenshot Showcase */}
            <section
              id="data-security-backups"
              className="py-20 sm:py-24 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950"
            >
              {(() => {
                const activeShot =
                  SECURITY_BACKUP_SCREENSHOTS.find((s) => s.id === activeSecurityShotId) ||
                  SECURITY_BACKUP_SCREENSHOTS[0];
                return (
                  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                    {/* Header */}
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="max-w-3xl space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck className="w-4 h-4" />
                          <span>Data Security, Multi-Tenant Isolation &amp; 3-Slot Backups</span>
                        </p>
                        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                          Your estates database is strictly isolated, backed up automatically, and reversible in clicks.
                        </h2>
                        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                          Every organisation gets its own encrypted, server-enforced workspace with <strong className="text-slate-900 dark:text-white">3 rolling full-database backups</strong> on the Company Admin page—so you can download a complete copy anytime or roll back safely if a user makes a mistake.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 shrink-0">
                        <button
                          id="landing-try-backups-live-btn"
                          type="button"
                          onClick={() => handleLaunchTour('users')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer"
                        >
                          <Database className="w-4 h-4" />
                          <span>Try 3-Slot Backups Live</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateToRoute({ kind: 'compliance' })}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span>Compliance &amp; Security Page</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Screenshot Tabs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {SECURITY_BACKUP_SCREENSHOTS.map((shot, idx) => {
                        const isSelected = shot.id === activeShot.id;
                        return (
                          <button
                            key={shot.id}
                            id={`security-shot-tab-${shot.id}`}
                            type="button"
                            onClick={() => setActiveSecurityShotId(shot.id)}
                            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                              isSelected
                                ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600 shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span
                              className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              0{idx + 1}
                            </span>
                            <span>{shot.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Featured Real Screenshot + Explainer Card */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                      {/* Left: Real App Screenshot in Crisp Browser Frame */}
                      <div className="lg:col-span-8 bg-slate-100 dark:bg-slate-950 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col">
                        <div className="px-4 py-2.5 bg-slate-900 text-slate-300 flex items-center justify-between gap-3 border-b border-slate-800">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                          </div>
                          <div className="flex-1 max-w-md mx-auto px-3 py-1 rounded bg-slate-800/90 border border-slate-700 text-[11px] font-mono text-slate-300 truncate text-center flex items-center justify-center gap-1.5">
                            <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span className="truncate">{activeShot.url}</span>
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0 hidden sm:inline">
                            Live App Capture
                          </span>
                        </div>
                        <div className="relative bg-white dark:bg-slate-950 flex-1 overflow-hidden">
                          <img
                            src={activeShot.src}
                            alt={activeShot.alt}
                            loading="lazy"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </div>

                      {/* Right: Plain-English Security & Backup Breakdown */}
                      <div className="lg:col-span-4 p-6 sm:p-7 flex flex-col justify-between gap-6">
                        <div className="space-y-4">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{activeShot.badge}</span>
                          </span>
                          <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white leading-snug">
                            {activeShot.headline}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {activeShot.caption}
                          </p>
                          <ul className="space-y-2.5 pt-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                            {activeShot.points.map((pt) => (
                              <li key={pt} className="flex items-start gap-2.5">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                <span>{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Thumbnail Switcher Strip */}
                        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Click any screenshot to inspect
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {SECURITY_BACKUP_SCREENSHOTS.map((thumb) => {
                              const active = thumb.id === activeShot.id;
                              return (
                                <button
                                  key={thumb.id}
                                  type="button"
                                  onClick={() => setActiveSecurityShotId(thumb.id)}
                                  className={`rounded-lg overflow-hidden border-2 transition cursor-pointer text-left ${
                                    active
                                      ? 'border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-500/20'
                                      : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                                  }`}
                                  title={thumb.label}
                                >
                                  <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <img
                                      src={thumb.src}
                                      alt={`Estates CAFM screenshot preview: ${thumb.label}`}
                                      loading="lazy"
                                      className="w-full h-full object-cover object-top"
                                    />
                                  </div>
                                  <div className="px-1.5 py-1 bg-white dark:bg-slate-900 text-[10px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                                    {thumb.label}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 4 Core Security & Backup Architecture Pillars */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      <div className="cafm-surface-card rounded-xl p-5 space-y-2">
                        <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                          <Lock className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                          Strict Multi-Tenant Isolation
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Server-enforced Firestore &amp; Storage security rules lock every asset, certificate, backup, and change log strictly to your company ID.
                        </p>
                      </div>

                      <div className="cafm-surface-card rounded-xl p-5 space-y-2">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                          <Download className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                          3 Rolling Cloud Backups + Export
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Your Company Admin page keeps 3 rolling full-database backups (Auto Daily + Manual) with 1-click JSON download anytime—no vendor lock-in.
                        </p>
                      </div>

                      <div className="cafm-surface-card rounded-xl p-5 space-y-2">
                        <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                          <RotateCcw className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                          Safe Rollback With Safety Net
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          Preview exact Before → After record counts, restore full or individual modules, and auto-capture a Pre-Rollback Safety Backup first.
                        </p>
                      </div>

                      <div className="cafm-surface-card rounded-xl p-5 space-y-2">
                        <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
                          <History className="w-4 h-4" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                          Single-Session &amp; Full Audit Trail
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          One-device-at-a-time login protection stops shared credentials, while every user change is automatically logged privately inside your company.
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>

            {/* 6. TRUST, DEDICATED UK GUIDES & BUYER FAQ */}
            <section className="py-14 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div className="cafm-surface-card rounded-xl p-5 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-400">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>UK Statutory Aligned</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Pre-mapped to SFG20 tiers, BSRIA risk scoring, HSE L8, BS 5839, CP15, LOLER, and EICR.
                    </p>
                  </div>

                  <div className="cafm-surface-card rounded-xl p-5 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                      <span>Isolated Multi-Tenant Cloud</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Company-scoped Firestore &amp; Storage paths with built-in Row-Level Security verification.
                    </p>
                  </div>

                  <div className="cafm-surface-card rounded-xl p-5 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Compass className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                      <span>Zero Consultant Fees</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Import your Excel asset register and go live across all buildings in days—not 6-month implementations.
                    </p>
                  </div>

                  <div className="cafm-surface-card rounded-xl p-5 space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <Play className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                      <span>Guided Pilot Onboarding</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Try the JAM College sandbox free today, then request a dedicated workspace tailored to your portfolio size.
                    </p>
                  </div>
                </div>

                {/* Crawl-Friendly Internal Links to Core UK CAFM Pages */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                      Explore dedicated UK CAFM guides &amp; comparisons
                    </h2>
                    <a
                      href={routeToPath({ kind: 'seo-pricing' })}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToRoute({ kind: 'seo-pricing' });
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline"
                    >
                      <span>View transparent GBP pricing</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    {(
                      [
                        {
                          route: { kind: 'seo-ppm-scheduling' } as MarketingRoute,
                          title: 'SFG20 PPM Scheduling Software',
                          desc: '52-week compliance matrix, digital checklists & auto roll-overs',
                        },
                        {
                          route: { kind: 'seo-reactive-maintenance' } as MarketingRoute,
                          title: 'Reactive Maintenance Tracking',
                          desc: 'QR fault portal, Kanban dispatch & 6-digit PIN mobile PWA',
                        },
                        {
                          route: { kind: 'seo-compliance-asset-register' } as MarketingRoute,
                          title: 'Statutory Compliance & Asset Register',
                          desc: 'HSE L8, BS 5839, CP15, LOLER, EICR & BSRIA plant tracking',
                        },
                        {
                          route: { kind: 'seo-small-teams' } as MarketingRoute,
                          title: 'CAFM for Small Maintenance Teams',
                          desc: 'Built for UK schools, colleges, charities & lean estates teams',
                        },
                        {
                          route: { kind: 'seo-vs-legacy-cafm' } as MarketingRoute,
                          title: 'Estates CAFM vs Legacy CAFM',
                          desc: 'Side-by-side comparison on setup speed, mobile UX & pricing',
                        },
                        {
                          route: { kind: 'seo-pricing' } as MarketingRoute,
                          title: 'Transparent UK Pricing (GBP)',
                          desc: `${DEFAULT_STRIPE_PRICE_LABEL} · All 10 CAFM modules included`,
                        },
                      ] as const
                    ).map((item) => (
                      <a
                        key={item.title}
                        href={routeToPath(item.route)}
                        onClick={(e) => {
                          e.preventDefault();
                          navigateToRoute(item.route);
                        }}
                        className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 p-3.5 transition-colors block"
                      >
                        <div className="flex items-center justify-between gap-2 font-bold text-slate-950 dark:text-white group-hover:text-[#EA580C] dark:group-hover:text-orange-400">
                          <span>{item.title}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-[#EA580C]" aria-hidden="true" />
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                          {item.desc}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* 6B. FREQUENTLY ASKED QUESTIONS (Matches FAQPage JSON-LD Schema) */}
            <section id="faq" className="py-16 sm:py-20 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                    Common Questions · UK CAFM &amp; SFG20
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                    Frequently asked questions about Estates CAFM
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Straight answers on SFG20 PPM scheduling, mobile engineer adoption, setup times, and transparent GBP pricing.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {HOMEPAGE_FAQS.map((faq) => (
                    <div
                      key={faq.question}
                      className="cafm-surface-card rounded-xl p-5 space-y-2"
                    >
                      <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                        {faq.question}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="text-center pt-1">
                  <a
                    href={routeToPath({ kind: 'seo-faq' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-faq' });
                    }}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#EA580C] dark:text-orange-400 hover:underline"
                  >
                    <span>Read the dedicated Estates CAFM FAQ page</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </section>

            {/* 7. CONVERSION — Direct Live Demo & Workspace Onboarding Band */}
            <section className="py-20 sm:py-24 bg-[#0F172A] text-white">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
                <p className="text-xs sm:text-sm font-semibold tracking-wide text-orange-400">
                  Ready in Minutes · Zero Implementation Consultants
                </p>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Walk through the live JAM College estate right now.
                </h2>
                <p className="text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
                  Test every module—from Building Health Cards, Multi-Frequency SFG20 Checklists, and the Certificate Vault to Job Costing &amp; POs, Reactive Dispatch, and the Maintenance Audit Trail—before onboarding your own sites.
                </p>

                <div className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 rounded-full bg-slate-800/80 border border-slate-700 text-xs sm:text-sm text-slate-200">
                  <span className="font-bold text-white font-mono tabular-nums">
                    {DEFAULT_STRIPE_PRICE_LABEL}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-slate-300">
                    All 10 CAFM modules included · Adjust seats anytime via Stripe
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                  <button
                    id="landing-cta-launch-tour-btn"
                    type="button"
                    onClick={() => handleLaunchTour('home')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                    <span>Start Interactive Guided Tour</span>
                  </button>

                  <button
                    id="landing-cta-subscribe-btn"
                    type="button"
                    onClick={handleRequestAccess}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold text-slate-950 bg-white hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                    <span>Request Company Workspace</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg text-sm font-semibold text-slate-200 border border-slate-700 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Sign In</span>
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Structured Multi-Column Footer Linking to Every Dedicated Page */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8 text-xs">
            <div className="space-y-3">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToRoute({ kind: 'home' });
                }}
                className="inline-flex items-center gap-2.5"
              >
                <img
                  src={BRAND_ICON_SRC}
                  alt="Estates CAFM logo"
                  className="w-6 h-6 rounded-sm object-contain bg-white border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
                />
                <span className="font-bold text-sm text-slate-900 dark:text-white">{BRAND_NAME}</span>
              </a>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                Lightweight UK Computer-Aided Facilities Management (CAFM) software built around <strong className="text-slate-700 dark:text-slate-200">Asset 360°</strong>, <strong className="text-slate-700 dark:text-slate-200">Visual Map</strong>, SFG20 compliance, and plant-room speed.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
                Solutions &amp; Compare
              </div>
              <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
                <li>
                  <a
                    href={routeToPath({ kind: 'seo-ppm-scheduling' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-ppm-scheduling' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    SFG20 PPM Scheduling
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'seo-reactive-maintenance' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-reactive-maintenance' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    Reactive Maintenance Tracking
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'seo-compliance-asset-register' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-compliance-asset-register' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    Compliance &amp; Asset Register
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'seo-small-teams' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-small-teams' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    Small Maintenance Teams
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'seo-vs-legacy-cafm' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-vs-legacy-cafm' });
                    }}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400"
                  >
                    Estates CAFM vs Legacy CAFM
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'seo-pricing' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-pricing' });
                    }}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400"
                  >
                    Pricing (GBP)
                  </a>
                </li>
                <li>
                  <a
                    id="landing-footer-faq-link"
                    href={routeToPath({ kind: 'seo-faq' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'seo-faq' });
                    }}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400"
                  >
                    FAQ
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
                Platform Pages
              </div>
              <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
                <li>
                  <a
                    href={routeToPath({ kind: 'asset-360' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'asset-360' });
                    }}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400"
                  >
                    Estates CAFM Asset 360°
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'visual-map' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'visual-map' });
                    }}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400"
                  >
                    Estates CAFM Visual Map
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'document-vault' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'document-vault' });
                    }}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400"
                  >
                    Compliance Document Vault
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'live-speed' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'live-speed' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    Live Speed Proof
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'modules-hub' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'modules-hub' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    All 10 Modules Hub
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'field-proof' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'field-proof' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    Field &amp; Mobile Proof
                  </a>
                </li>
                <li>
                  <a
                    href={routeToPath({ kind: 'compliance' })}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToRoute({ kind: 'compliance' });
                    }}
                    className="hover:text-slate-950 dark:hover:text-white"
                  >
                    Compliance &amp; Security
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
                Popular Module Guides
              </div>
              <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
                {[...MARKETING_MODULE_PAGES.slice(0, 3), ...MARKETING_MODULE_PAGES.slice(-2)].map((m) => (
                  <li key={m.slug}>
                    <a
                      href={routeToPath({ kind: 'module-detail', slug: m.slug })}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToRoute({ kind: 'module-detail', slug: m.slug });
                      }}
                      className="hover:text-slate-950 dark:hover:text-white"
                    >
                      {m.shortLabel}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[11px] text-slate-900 dark:text-white">
                Workspace &amp; Access
              </div>
              <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
                <li>
                  <button
                    type="button"
                    onClick={() => handleLaunchTour('home')}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Launch Live JAM College Tour
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleRequestAccess}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Request Company Workspace
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    Workspace Sign In
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
                    className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                  >
                    {isDarkMode ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>Switch to {isDarkMode ? 'Light' : 'Dark'} Mode</span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400 dark:text-slate-500">
            <span>© {new Date().getFullYear()} {BRAND_NAME} · UK Estates &amp; Facilities Management</span>
            <span>UK GDPR Aligned · Multi-Tenant Isolated · SFG20 &amp; BSRIA Ready</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
