#!/usr/bin/env node
/**
 * Automatic Super User Platform Release Changelog Generator (Phase 1 onwards)
 *
 * - Curates rich, structured release notes for every milestone delivered from
 *   Phase 1 (`cf62dba`, PR #1) through PR #17 (`a7c4948`).
 * - Automatically scans `git log cf62dba^..HEAD` on every build/dev run so any
 *   future commits or merged Pull Requests are appended to the Super User
 *   Software Release Change Log automatically without manual editing.
 * - Safe in shallow clones or zip deployments without `.git`: keeps the
 *   committed generated file intact when Git history is unavailable.
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_FILE = path.join(ROOT_DIR, 'src', 'data', 'generatedReleaseChangelog.ts');
const PHASE_1_COMMIT = 'cf62dba';

/**
 * Curated structured release notes keyed by short commit SHA (7 chars).
 * Any future commits beyond these SHAs are automatically formatted from Git!
 */
const CURATED_RELEASES = {
  cf62dba: {
    version: 'v1.1.0',
    phase: 'Phase 1',
    prNumber: 1,
    badge: 'Phase 1 · Compliance Vault',
    type: 'compliance',
    title: 'Phase 1 — Compliance Certificate & Document Vault',
    summary:
      'Introduced Firebase Storage-backed Compliance Certificate & Document Vault with UK statutory document categories, expiry traffic-light alerts, and tenant-isolated storage/Firestore rules.',
    keyChanges: [
      {
        category: 'Certificate & Document Vault',
        items: [
          'Added dedicated Document Vault view with search, building/category filters, and expiry status tracking (Valid, Expiring Soon, Expired).',
          'Enabled direct PDF/image uploads to Firebase Storage scoped per company with metadata stored in Firestore.',
          'Linked compliance certificates (CP12 Gas Safety, EICR, LOLER, BS 5839 Fire Alarm, L8 Legionella, F-Gas, PAT) directly to Asset Passports, Contractors, and PPM completions.',
        ],
      },
      {
        category: 'Security & Storage Rules',
        items: [
          'Enforced company-isolated Firestore and Firebase Storage rules preventing cross-tenant document reads or uploads.',
        ],
      },
    ],
  },
  fdea32d: {
    version: 'v1.2.0',
    phase: 'Phase 2',
    prNumber: 2,
    badge: 'Phase 2 · Multi-Frequency PPM & SFG20',
    type: 'compliance',
    title: 'Phase 2 — Multi-Frequency PPM Regimes & SFG20 Checklists',
    summary:
      'Upgraded preventive maintenance from single-schedule assets to unlimited multi-frequency PPM regimes per asset with built-in SFG20 task checklists, numeric test readings, and automatic remedial defect logging.',
    keyChanges: [
      {
        category: 'Multi-Frequency PPM Regimes',
        items: [
          'Added per-asset multi-frequency PPM schedules (e.g. Weekly Call-Point Test + 6-Monthly Service + Annual Certification on the same fire panel).',
          'Automatically synced each asset’s earliest upcoming due date and summary frequency from its active regimes.',
        ],
      },
      {
        category: 'SFG20 Checklists & Remedial Sign-Off',
        items: [
          'Built reusable SFG20/statutory checklist templates with Pass/Fail/N/A steps and numeric readings (water temperatures, pressures, durations).',
          'Added one-click remedial work order generation whenever checklist steps fail during PPM sign-off.',
        ],
      },
    ],
  },
  '26f2d9b': {
    version: 'v1.3.0',
    phase: 'UI Polish',
    prNumber: 3,
    badge: 'UI Polish Sprint',
    type: 'enhancement',
    title: 'UI Polish Sprint — Cmd+K Quick Jump, Building Health Cards & Executive Register',
    summary:
      'Delivered high-contrast executive polish while preserving the top navigation bar: universal Cmd+K / Ctrl+K quick jump palette, building compliance health cards, and refined Asset Register ergonomics.',
    keyChanges: [
      {
        category: 'Navigation & Productivity',
        items: [
          'Added Cmd+K / Ctrl+K global Quick Jump command palette for instant navigation across assets, buildings, contractors, and views.',
          'Introduced Building Health Cards on the Home Overview showing per-building compliance scores, overdue counts, and active callouts.',
          'Polished the Executive Asset Register table typography, status badges, and inline action clarity.',
        ],
      },
    ],
  },
  '4cb6699': {
    version: 'v1.3.1',
    phase: 'Marketing',
    prNumber: 4,
    badge: 'Marketing · Multi-Page Showcase',
    type: 'enhancement',
    title: 'Marketing Multi-Page Upgrade — Dedicated Module Pages & Live Screenshots',
    summary:
      'Expanded the public marketing homepage so every top-bar navigation module has its own dedicated overview page with real application screenshots and feature breakdowns.',
    keyChanges: [
      {
        category: 'Public Marketing Site',
        items: [
          'Created dedicated module explainer views aligned with every top-bar section of Estates CAFM.',
          'Captured and embedded real, high-resolution UI screenshots across core workflows.',
        ],
      },
    ],
  },
  '3da8453': {
    version: 'v1.4.0',
    phase: 'Phase 3',
    prNumber: 5,
    badge: 'Phase 3 · Finance & POs',
    type: 'feature',
    title: 'Phase 3 — Job Costing, Purchase Orders, Budgets & Asset TCO',
    summary:
      'Launched end-to-end Estates Finance: Purchase Order creation with PDF export and document uploads, contractor quotes/invoices, configurable approval thresholds, annual cost code budgets, and Asset Total Cost of Ownership (TCO) roll-ups.',
    keyChanges: [
      {
        category: 'Purchase Orders & Job Costing',
        items: [
          'Built full Purchase Order & Job Costing hub with line items, VAT calculation, PDF generation, and uploaded PO/quote/invoice attachments.',
          'Added configurable GBP approval thresholds with Approve/Reject manager workflows.',
        ],
      },
      {
        category: 'Budgets, Asset TCO & Homepage Showcase',
        items: [
          'Added Cost Code Budget tracking (Allocated vs. Committed vs. Invoiced spend) and per-asset TCO cost histories.',
          'Updated the public marketing site with Phase 3 Job Costing & PO showcase and screenshots.',
        ],
      },
    ],
  },
  aa87136: {
    version: 'v1.4.1',
    phase: 'Reliability',
    badge: 'Stability Fix',
    type: 'fix',
    title: 'Firebase Quota Resilience & Stale Chunk Recovery',
    summary:
      'Hardened runtime resilience by recovering gracefully from stale lazy-loaded React chunks after deploys and optimising Firestore read listeners against quota limits.',
    keyChanges: [
      {
        category: 'Reliability & Performance',
        items: [
          'Added automatic stale chunk reload recovery when users keep tabs open across new production deploys.',
          'Optimised Firestore quota error handling and local-cache fallback messaging.',
        ],
      },
    ],
  },
  '24683a9': {
    version: 'v1.4.2',
    phase: 'UI Polish',
    badge: 'UI Refinement',
    type: 'enhancement',
    title: 'Home Overview Header Light-Theme Refinement',
    summary:
      'Refined the Home Overview header styling for crisp high-contrast light-mode readability across desktop and tablet screens.',
    keyChanges: [
      {
        category: 'Interface Styling',
        items: [
          'Standardised Home Overview header surfaces, borders, and contrast ratios to match the light-mode design system.',
        ],
      },
    ],
  },
  '8090dcc': {
    version: 'v1.4.3',
    phase: 'Marketing',
    prNumber: 6,
    badge: 'Marketing · Positioning',
    type: 'enhancement',
    title: 'Homepage Positioning — Built for UK Mid-Size Portfolios (5–50 Buildings)',
    summary:
      'Added explicit target-audience positioning on the homepage highlighting independent colleges, schools/MATs, heritage estates, charities, hotels, and 5–50 building UK portfolios.',
    keyChanges: [
      {
        category: 'Homepage Messaging',
        items: [
          'Added "Who Estates CAFM Is Built For" target sector section with UK statutory readiness and transparent pricing positioning.',
        ],
      },
    ],
  },
  '05ec1ce': {
    version: 'v1.5.0',
    phase: 'Phase 4',
    prNumber: 7,
    badge: 'Phase 4 · Contractor Portal',
    type: 'feature',
    title: 'Phase 4 — Magic-Link Contractor Portal, Estates Review Queue & Security Rules',
    summary:
      'Built passwordless, time-limited Magic-Link dispatch links for external contractors to confirm ETAs, upload certificates/photos/VAT invoices into a quarantined Firebase Storage path, and submit work into an Estates Manager Review Queue.',
    keyChanges: [
      {
        category: 'External Magic-Link Contractor Portal',
        items: [
          'Added one-click Magic-Link generation from Purchase Orders, Callouts, and Assets with expiry controls and link revocation.',
          'Built branded public contractor submission page supporting ETA updates, work notes, invoice values, and quarantined file uploads.',
        ],
      },
      {
        category: 'Estates Review Queue & Security',
        items: [
          'Added Estates Review Queue with Accept/Reject workflow that promotes approved certificates into the Document Vault and updates linked POs/Callouts.',
          'Deployed updated firestore.rules and storage.rules enforcing strict /contractor_portal/ quarantine rules.',
        ],
      },
    ],
  },
  c684678: {
    version: 'v1.5.1',
    phase: 'Phase 4',
    prNumber: 8,
    badge: 'Phase 4 · Marketing Showcase',
    type: 'enhancement',
    title: 'Phase 4 Marketing Showcase — Module 10 Guide & Contractor Portal Screenshots',
    summary:
      'Added Module 10 (Magic-Link Contractor Portal) interactive showcase and 4 live screenshots to the public marketing homepage.',
    keyChanges: [
      {
        category: 'Marketing Showcase',
        items: [
          'Published dedicated Module 10 walkthrough covering contractor link dispatch, mobile uploads, and Estates sign-off.',
        ],
      },
    ],
  },
  '1c04611': {
    version: 'v1.6.0',
    phase: 'Billing',
    prNumber: 10,
    badge: 'Billing · Stripe Links',
    type: 'feature',
    title: 'Stripe Subscription Billing & Homepage Subscribe CTAs',
    summary:
      'Launched initial Stripe subscription checkout links, customer billing portal access, and transparent £166/user/month pricing displays across the app and landing page.',
    keyChanges: [
      {
        category: 'Subscription Billing',
        items: [
          'Integrated Stripe subscription checkout and Customer Billing Portal links inside Company Billing settings and marketing CTAs.',
        ],
      },
    ],
  },
  f531933: {
    version: 'v1.7.0',
    phase: 'Security',
    prNumber: 11,
    badge: 'Security · Single Session',
    type: 'compliance',
    title: 'Single-Session ("One Device at a Time") Login Enforcement',
    summary:
      'Added real-time active-session tracking in Firestore so signing into an account on a new device automatically signs out older concurrent sessions to prevent credential sharing.',
    keyChanges: [
      {
        category: 'Session Security',
        items: [
          'Implemented per-user active session tokens with real-time onSnapshot invalidation and clear "Signed out on another device" notice.',
          'Updated firestore.rules to protect user session documents per authenticated UID and Super Admin.',
        ],
      },
    ],
  },
  '9c944c8': {
    version: 'v1.8.0',
    phase: 'Billing',
    prNumber: 12,
    badge: 'Billing · Auto Per-Seat Stripe',
    type: 'feature',
    title: 'Automatic Per-User Stripe Billing, Cloud Functions v2 & Live Seat Sync',
    summary:
      'Upgraded billing to full server-side per-seat Stripe subscriptions via Cloud Functions v2 (europe-west2) with automatic proration whenever company users are added or removed, plus live webhook sync into Firestore.',
    keyChanges: [
      {
        category: 'Server-Side Stripe Functions v2',
        items: [
          'Deployed createCheckoutSession, createPortalSession, syncCompanySeatsWithStripe, and stripeWebhook Cloud Functions backed by Secret Manager.',
          'Enforced strict server-only writes to tenant billing fields in firestore.rules.',
        ],
      },
      {
        category: 'Live Seat Pricing UI',
        items: [
          'Displayed live seat count × £166/month pricing previews and automatic pro-rated Stripe updates when adding or deleting team members.',
        ],
      },
    ],
  },
  '084deb1': {
    version: 'v1.9.0',
    phase: 'Onboarding',
    prNumber: 13,
    badge: 'Self-Serve Onboarding',
    type: 'feature',
    title: '4-Step Self-Serve Company Sign-Up & Onboarding Wizard',
    summary:
      'Built a complete 4-step self-serve company registration wizard (Company Details → Initial Team Roster & PINs → Live Per-Seat Price Review → Immediate Stripe Checkout) that auto-provisions tenant workspaces upon payment.',
    keyChanges: [
      {
        category: 'Self-Serve Provisioning',
        items: [
          'Added CompanyOnboardingWizard modal allowing new organisations to enter company profile, admin details, and initial users before checkout.',
          'Wired Stripe webhook completion to automatically create the company record, company code, and initial team roster.',
        ],
      },
    ],
  },
  '696bb3e': {
    version: 'v1.9.1',
    phase: 'Onboarding',
    prNumber: 14,
    badge: 'Onboarding · Homepage CTA',
    type: 'enhancement',
    title: 'Wire "Request Company Workspace" Homepage Buttons to Onboarding Wizard',
    summary:
      'Connected all homepage "Request Company Workspace" CTA buttons directly into the 4-step Self-Serve Company Onboarding Wizard.',
    keyChanges: [
      {
        category: 'Conversion Flow',
        items: [
          'Replaced static workspace request links with direct launch of the self-serve Company Onboarding Wizard across homepage CTAs.',
        ],
      },
    ],
  },
  '98dfe1f': {
    version: 'v2.0.0',
    phase: 'Super Admin',
    prNumber: 15,
    badge: 'Super Admin · v1 + Stripe SDK Fix',
    type: 'feature',
    title: 'Super Admin Platform Control Dashboard, Cross-Company PIN Reset & Multi-Company Change Log',
    summary:
      'Introduced the Super Admin Platform Control Dashboard with cross-company 6-digit PIN resets, multi-company Change Log scope switching, and upgraded the Stripe SDK to v23 (`2026-12-16.endive`) to resolve Stripe Managed Payments API compatibility.',
    keyChanges: [
      {
        category: 'Super Admin Operations',
        items: [
          'Built cross-company user directory with server-side 6-digit PIN reset and Force Sign-Out controls.',
          'Added Super Admin Company Scope switcher ("All Companies" or single tenant) to the Change Log view.',
        ],
      },
      {
        category: 'Stripe API Compatibility Fix',
        items: [
          'Upgraded functions Stripe SDK to v23 (2026-12-16.endive) to support Stripe Managed Payments checkout sessions.',
        ],
      },
    ],
  },
  b736a05: {
    version: 'v2.0.1',
    phase: 'Super Admin',
    prNumber: 16,
    badge: 'Super Admin · Navigation Fix',
    type: 'fix',
    title: 'Super Admin Auto-Landing & Persistent Exit-Company Navigation Bar',
    summary:
      'Ensured Super Admins automatically land on their Platform Dashboard on sign-in and always have a persistent one-click button to exit any inspected company workspace back to the Platform Dashboard.',
    keyChanges: [
      {
        category: 'Super Admin Navigation',
        items: [
          'Defaulted Super Admin sign-in landing route to the Platform Control Dashboard instead of a tenant Home view.',
          'Added persistent top-bar "Super Admin Dashboard / Exit to Super Admin" control and clean Platform Mode header.',
        ],
      },
    ],
  },
  a7c4948: {
    version: 'v2.1.0',
    phase: 'Super Admin',
    prNumber: 17,
    badge: 'Super Admin · 7-Module Console',
    type: 'feature',
    title: '7-Module Super User (Platform Admin) Console, Governance API & Security Guardrails',
    summary:
      'Expanded the Super User Dashboard into a comprehensive 7-module Platform Control Console with left-hand sidebar navigation, server-side governance Cloud Functions, immutable audit logging with JSON diffs, master compliance libraries, staged CSV/JSON onboarding imports, GDPR export/delete, and live system broadcasts & maintenance mode.',
    keyChanges: [
      {
        category: 'Core Security & Governance API',
        items: [
          'Enforced super_admin claims/rules server-side across Firestore rules and new superAdminPlatformAction Cloud Function v2.',
          'Added append-only platform_audit_logs with mandatory logging on every governance mutation and impersonation start/exit.',
          'Upgraded persistent impersonation banner ("IMPERSONATING: [Tenant Name] — Read/Write Mode — [Exit Impersonation]").',
        ],
      },
      {
        category: '7 Left-Sidebar Platform Modules',
        items: [
          '0. Platform Overview (6 KPI cards, billing alerts, critical audit stream) & 1. Tenants Directory with Slide-Over Governance Drawer (suspend/reactivate with reason, trial extension, grace seats, feature flag overrides, impersonation).',
          '2. Global Users & Role Permission Matrices + 3. Billing & Stripe Webhook Sync Logs with 1-click Re-sync Tenant Status.',
          '4. Master PPM & Compliance Libraries (versioned SFG20/L8/BS 5839/CP12 templates & Asset Blueprints) + 5. Global Audit Log with JSON Diffs, Job Monitor, CSV/JSON Staging Import, GDPR Export & Guarded Tenant Delete.',
          '6. Targeted System Broadcast Banners, Global Feature Flags (with single-tenant canary rollout), and Guarded Read-Only Maintenance Mode.',
        ],
      },
    ],
  },
  '2cb5567': {
    version: 'v2.2.0',
    phase: 'Compliance & Audit',
    prNumber: 18,
    badge: 'Audit · Company-Isolated Change Log',
    type: 'compliance',
    title: 'Company-Isolated User Change Logging & Automatic Phase 1+ Super User Release Log',
    summary:
      'Wired every user-initiated edit across all CAFM modules (desktop and mobile) into each company’s strictly isolated Change Log, hardened Firestore orgId rules, and introduced the automatic Phase 1+ Software Release Change Log strictly for Super Users.',
    keyChanges: [
      {
        category: 'Strict Company Isolation & Full Action Coverage',
        items: [
          'Hardened firestore.rules on company changelog collections to validate matching orgId alongside tenant membership.',
          'Wired automatic change logging across Reactive Breakdown Jobs (desktop + mobile app), QR Portal triage, Personal & Assigned Jobs, Cost Code Budgets, PO PDF exports, PPM SLA Targets, and custom Navigation Layouts.',
        ],
      },
      {
        category: 'Automatic Super User Release Log',
        items: [
          'Added scripts/generate-release-changelog.mjs hooked into predev and prebuild so every release from Phase 1 onwards is automatically captured for Super Users only.',
        ],
      },
    ],
  },
  dab7dfa: {
    version: 'v2.2.1',
    phase: 'Super Admin',
    prNumber: 19,
    badge: 'Super Admin · Sidebar Release Log',
    type: 'enhancement',
    title: 'Software Change Log (Phase 1+) Added Directly to Super User Left Sidebar',
    summary:
      'Promoted the Phase 1+ Software Change Log to a dedicated top-level navigation item in the Super User Console left-hand sidebar with a live release count badge.',
    keyChanges: [
      {
        category: 'Super User Navigation',
        items: [
          'Added "Software Change Log" directly to the Super User Console left sidebar for 1-click access to every software release from Phase 1 onwards.',
        ],
      },
    ],
  },
  '26ba322': {
    version: 'v2.3.0',
    phase: 'Backups & Security',
    prNumber: 20,
    badge: 'Backups · 3-Slot Cloud Rollback',
    type: 'feature',
    title: 'Company Admin 3-Slot Full Database Backups, Safe Rollback & Homepage Security Showcase',
    summary:
      'Launched a clean 3-slot rolling full-database backup & Safe Rollback card directly on the Company Admin page covering all Phase 1–4 modules, backed by tenant-isolated Firebase Storage + Firestore rules, plus a dedicated Data Security & Backups homepage section with 3 real screenshots.',
    keyChanges: [
      {
        category: '3-Slot Company Database Backups & Safe Rollback',
        items: [
          'Added CompanyBackupsCard to the Company Admin page displaying 3 rolling slots (Latest, Previous, Oldest) with Auto Daily rotation, manual "Create Backup Now", 1-click JSON download, and uploaded file restore.',
          'Captured all 13 company datasets (Assets, PPM Regimes, SFG20 Checklists, Compliance Documents, Contractors, Callouts, Reactive Jobs, POs, Cost Codes, Contractor Portal, Team Roster & Change Log) in tenant-isolated Firebase Storage (up to 25 MB).',
          'Built Guarded Safe Rollback Modal featuring live Before → After record count diffs, Full vs. Specific Module restore, Pre-Rollback Safety Backup toggle, and typed RESTORE confirmation.',
          'Deployed hardened firestore.rules (admin-only company_backups) and storage.rules (/tenants/{companyId}/backups/*.json).',
        ],
      },
      {
        category: 'Homepage Data Security & Backups Showcase',
        items: [
          'Added a dedicated "Data Security, Multi-Tenant Isolation & 3-Slot Backups" section on the homepage with 3 real 1440×900 app screenshots, interactive tab switcher, and live Demo Mode "Try 3-Slot Backups Live" walkthrough.',
        ],
      },
    ],
  },
  '405e61d': {
    version: 'v2.4.0',
    phase: 'UI Polish',
    prNumber: 21,
    badge: 'UI Polish · Universal Drawers',
    type: 'enhancement',
    title: 'Universal Slide-Over Sidebar Drawers Across All Modules',
    summary:
      'Converted all remaining centered pop-out modal windows across the entire application to the shared SlideOverDrawer shell so every module window, wizard, confirmation dialog, and inspector opens consistently just like clicking an asset.',
    keyChanges: [
      {
        category: 'Admin, Backups & Platform Governance Drawers',
        items: [
          'Converted Company Admin Safe Rollback modal, Super User Grace Capacity Override modal, Audit Event Before/After JSON Diff inspector, and Cloud Sync nested restore/purge confirmation dialogs to SlideOverDrawer panels.',
        ],
      },
      {
        category: 'Onboarding, Auth, Demo & PWA Drawers',
        items: [
          'Converted the 4-step Self-Serve Company Onboarding Wizard, Post-Checkout Workspace Ready handover modal, modal Sign-In prompt (preserving the full-page login gate), Private Workspace Inquiry form, Demo Read-Only notice, and iOS PWA install guide into slide-over drawers.',
        ],
      },
      {
        category: 'Operational, Confirmation & Quick Jump Drawers',
        items: [
          'Converted global ConfirmationDialog (stacked at z-[60] above module drawers), single & batch Asset delete confirmations, Contractor & Callout delete confirmations, Reporter Fault Photo inspector, Clear Change Log confirmation, and the Cmd+K / Ctrl+K Quick Jump Command Palette into slide-over drawers.',
        ],
      },
    ],
  },
  '6531f67': {
    version: 'v2.4.1',
    phase: 'Security & Governance',
    prNumber: 22,
    badge: 'Super User · Access & Routing Fix',
    type: 'fix',
    title: 'Super User-Only Software Change Log & No-Impersonation Routing',
    summary:
      'Locked the Software Change Log strictly to the Super User Console so regular users and Company Admins only ever see their own company operational audit trail, and fixed Super User header navigation so clicking Software Change Log stays in Platform Dashboard without entering IMPERSONATING mode.',
    keyChanges: [
      {
        category: 'Strict Super User Isolation',
        items: [
          'Removed the Software Releases tab and PlatformReleaseChangelogPanel completely from the tenant ChangeLogView so company users can never view software release notes.',
          'Added an explicit isSuperAdmin guard inside PlatformReleaseChangelogPanel as defense-in-depth.',
        ],
      },
      {
        category: 'Super User Navigation Fix',
        items: [
          'Lifted superAdminModule state to App.tsx and wired the Super User top-bar Software Change Log button directly to the software-changelog module inside Platform Dashboard (never triggering the yellow IMPERSONATING banner or company workspace view).',
          'Removed the old sidebar Multi-Company Change Log link that unexpectedly shifted Super Users into company impersonation mode.',
        ],
      },
    ],
  },
  '8dfec25': {
    version: 'v2.4.2',
    phase: 'Codebase Maintenance',
    badge: 'Refactor · Cleanup',
    type: 'enhancement',
    title: 'Route Parsing Utilities Extraction & Dead Code Cleanup',
    summary:
      'Extracted dedicated public/portal route parsing utilities into src/utils/routeParsers.ts and removed legacy unused components, imports, and static images to keep the bundle lean.',
    keyChanges: [
      {
        category: 'Architecture & Bundle Hygiene',
        items: [
          'Extracted reusable route parsing helpers into src/utils/routeParsers.ts.',
          'Removed superseded legacy components (CalloutLogView, ModulesShowcase, NewReactiveJobModal, SuperAdminUsersPanel), unused imports, and unreferenced image assets.',
        ],
      },
    ],
  },
  f70aeed: {
    version: 'v2.4.3',
    phase: 'Security & Governance',
    prNumber: 23,
    badge: 'Company Isolation · Audit Hygiene',
    type: 'compliance',
    title: 'Hide Super User Sign-Ins from Company Change Logs & Harden Per-Company Isolation',
    summary:
      'Prevented Platform Super User sign-ins, sign-outs, and Super Admin entries from ever being written to or shown in any company Change Log, and hardened strict per-company orgId isolation across localStorage, Firestore subscriptions, and Demo Mode.',
    keyChanges: [
      {
        category: 'Super User Exclusion from Company Logs',
        items: [
          'Stopped recording Super User Google Sign-In, Sign-Out, and Super Admin navigation layout updates into company change logs in App.tsx.',
          'Added centralized write-time guards in recordSessionChange and saveChangeLogEntryToCloud so Super Admin entries can never be persisted into company changelog collections.',
          'Added isSuperAdminChangeLogEntry filtering so historical Super User sign-in/sign-out and impersonation test entries already in storage or Firestore are never shown to companies.',
        ],
      },
      {
        category: 'Strict Per-Company Change Log Isolation',
        items: [
          'Hardened filterSessionChangesForCompany and Firestore change log reads (subscribeToChangeLogs, fetchChangeLogsFromCloud, seedChangeLogsToCloud) to stamp and enforce exact companyId matching so no company can ever view another company’s change logs.',
          'Explicitly scoped company user PIN sign-ins and PIN setup writes to targetCompanyId and cleared in-memory sessionChanges immediately on sign-out.',
        ],
      },
    ],
  },
  '502bd1a': {
    version: 'v2.5.0',
    phase: 'UI Polish',
    prNumber: 24,
    badge: 'UX Redesign · Visual Home Overview',
    type: 'enhancement',
    title: 'Visual User Home Page Redesign — Calm Action-First Estates Overview',
    summary:
      'Redesigned the user Home Overview into a calmer, more visual, less data-dense command centre with 4 spacious KPI tiles, 2-column Campus Building Health cards with compliance rings, and a prioritized Needs Attention Today action feed—while keeping Work Queue and Insights 1 click away.',
    keyChanges: [
      {
        category: 'Visual Home Overview Layout',
        items: [
          'Created VisualHomeOverview with 4 spacious KPI tiles (Compliance Health circular ring, Overdue PPMs, Open Faults, and Expiring Certs) that drill directly into each module.',
          'Built a clean 2-column Campus Building Health card grid with architectural icons, live colour-coded compliance rings, asset/open-job pills, and click-to-scope filtering.',
          'Added a prioritized Needs Attention Today visual action feed with colour-coded priority stripes, pastel UK building-services system icons, and 1-click Sign Off, Open Job, Log Test, and Renew actions.',
        ],
      },
      {
        category: 'Seamless Navigation & Progressive Disclosure',
        items: [
          'Replaced the dense multi-row Home header with an airy Welcome back / Estates Overview bar, today’s date pill, building switcher, Cmd+K Quick Jump, and a 3-mode switcher (Overview default | Work Queue | Insights).',
          'Moved secondary shortcuts (Certificate Vault, Job Costing & POs, Audit Trail, PDF Export, Quick Guide, 24/7 Emergency) into a quiet bottom strip so the primary workspace stays calm and clutter-free.',
        ],
      },
    ],
  },
  d1d6740: {
    version: 'v2.6.0',
    phase: 'UI Polish',
    prNumber: 25,
    badge: 'UX Redesign · Visual Workspace Sprint',
    type: 'enhancement',
    title: 'Visual UX Simplification Sprint — Asset Cards, PPM Action Board, Reactive Kanban & Homepage Refresh',
    summary:
      'Extended the calm, visual UX redesign across the Asset Register, Monthly PPM Schedule, and Reactive Breakdowns Dispatch Board—preserving 1-click access to all power-user tables, calendars, and matrices—and refreshed the public marketing homepage with 4 live 1440×900 screenshots.',
    keyChanges: [
      {
        category: 'Asset Register — Visual Plant Cards (Cards | Table Toggle)',
        items: [
          'Added AssetVisualCardGrid as the default Cards view inside AssetTable with pastel UK building-services system icons, quiet building/location subtitles, single traffic-light compliance pills (Compliant, Due in Xd, Overdue), open fault chips, and next service dates.',
          'Introduced one-click System Category filter pills (All Assets, Heating & Boilers, Fire & Life Safety, Water & L8, Electrical, Lifts & LOLER) plus a persisted Cards | Table switcher retaining full BSRIA Risk triage and Comfortable/Compact table rows.',
        ],
      },
      {
        category: 'PPM Schedule — Calm 3-Column Visual Action Board',
        items: [
          'Built PpmActionBoardView and made Action Board the default view in MonthlyPpmScheduleView with a monthly compliance progress bar above three clear columns: Overdue, Due This Week, and Upcoming This Month.',
          'Equipped each task card with pastel system icon badges, frequency pills, target schedule dates, assignee initials, and 1-click Sign Off buttons while keeping Contractor Board, Calendar Grid, and 12-Month Matrix 1 click away.',
        ],
      },
      {
        category: 'Reactive Faults — Visual 3-Column Kanban Default',
        items: [
          'Set the 3-column Dispatch Board (New & Reported → In Progress / Dispatched → Completed / Closed) as the default view in ReactiveBreakdownView with 1-click Table View switching.',
          'Added Priority Filter Pills (All Faults, Emergency, Urgent, Routine), 4px left priority stripes, inline fault photo thumbnails when attached, SLA indicators, and circular assignee initials avatars.',
        ],
      },
      {
        category: 'Marketing Homepage & Module Screenshots',
        items: [
          'Captured 4 new 1440×900 live Light Mode screenshots (Home Overview, Asset Cards, PPM Action Board, Reactive Kanban) and updated the hero interactive preview switcher and module pages across EstatesLandingPage, MarketingFeaturePage, and marketingRoutes.',
        ],
      },
    ],
  },
  '5b5d76d': {
    version: 'v2.7.0',
    phase: 'Executive Reporting',
    prNumber: 26,
    badge: 'Governance · Board Compliance Pack',
    type: 'feature',
    title: '1-Click Monthly Governor / Board Compliance Pack — Live Presentation Mode & 16:9 Executive PDF',
    summary:
      'Added an Admin-only Monthly Governor / Board Compliance Pack builder with a built-in full-screen 7-slide Live Presentation Mode inside Estates CAFM and a matching multi-slide landscape PDF exporter for schools, colleges, MATs, and charities.',
    keyChanges: [
      {
        category: 'Live Board Compliance Data Engine & RAG Scoring',
        items: [
          'Built boardCompliancePack.ts to compile live overall & per-building RAG status (GREEN / AMBER / RED), statutory PPM compliance vs board SLA target, Certificate Vault health, monthly reactive demand, annual Cost Code budget utilisation, 3-way match variance, and auto-surfaced compliance risks.',
          'Added 12-month reporting period selection, Entire Estate or single-building scoping, and automatic per-company/per-month draft persistence.',
        ],
      },
      {
        category: 'Admin Slide-Over Studio & Full-Screen 7-Slide Presentation Mode',
        items: [
          'Created BoardCompliancePackDrawer (strictly admin-gated in live workspaces via isAdmin || isDemoMode) accessible in 1 click from the Home header, Home quick-access strip, and Header Data menu.',
          'Built BoardPackPresentationView with 7 high-contrast boardroom slides (Executive Summary, Building Health, Statutory PPM, Certificate Vault, Reactive & SLA, Financial Control, Risks & Decisions), keyboard navigation (←/→/Space/F/G/Esc), Slide Overview Grid, and browser fullscreen support.',
        ],
      },
      {
        category: '16:9 Landscape Board Pack PDF & Company Audit Logging',
        items: [
          'Created boardPackPdfGenerator.ts to export all included slides as executive A4 landscape PDF pages with RAG banners, KPI cards, auto-formatted tables, and a Chair Governance Sign-Off block.',
          'Logged Company Admin live presentation launches and PDF exports into the company’s isolated change log while preserving Super User log exclusion.',
        ],
      },
    ],
  },
  db34838: {
    version: 'v2.7.1',
    phase: 'Marketing',
    prNumber: 27,
    badge: 'Marketing · Board Pack Showcase',
    type: 'enhancement',
    title: 'Homepage Showcase — Monthly Governor & Board Compliance Pack Live Deck & Screenshots',
    summary:
      'Added a Board Pack preview tab to the homepage hero gallery plus a dedicated 3-tab Monthly Governor & Board Compliance Pack showcase section featuring 3 verified 1440×900 live screenshots.',
    keyChanges: [
      {
        category: 'Public Marketing Homepage Showcase',
        items: [
          'Added a Board Pack tab directly inside the interactive hero screenshot switcher on EstatesLandingPage.',
          'Created the dedicated #board-compliance-pack interactive 3-tab showcase section (Live Boardroom Deck Slide 1, Building Health Scorecard Slide 2, and 1-Click Admin Pack Studio) with a Try Board Pack Live CTA.',
          'Published 3 real 1440×900 Light Mode screenshots (board-pack-presentation.png, board-pack-buildings.png, board-pack-studio.png) to public/screenshots/.',
        ],
      },
    ],
  },
  '4d89a27': {
    version: 'v2.8.0',
    phase: 'Contractors & SLAs',
    prNumber: 28,
    badge: 'Contractors · Contracts & Call-Out History',
    type: 'feature',
    title: 'Contractor Contracts, Expiry Warnings & Unified Call-Out History',
    summary:
      'Extended the Contractors register and Contractor Passport with multi-contract lifecycle tracking, dynamic expiry warnings (30/60/90-day windows), historical renewal archiving, tenant-scoped Firestore validation, and a unified Call-Out History across Breakdowns, PPMs, and Asset service logs.',
    keyChanges: [
      {
        category: 'Contract Lifecycle Model, Validation & Security Rules',
        items: [
          'Extended ContractorSupplier with structured multi-contract records (contractId, contractRef, title, startDate, endDate, noticePeriodDays, status, scopeSummary, documentRef, isPrimary) plus backwards-compatible fallback for legacy contractRenewalDate fields.',
          'Built contractorContracts.ts with dynamic Expired / Expiring Soon / Active / Renewed status evaluation, graceful "No end date set" rolling agreements, and inline validation blocking endDate < startDate or overlapping active contract ranges.',
          'Updated firestore.rules (isValidContractor) to validate tenant-scoped contract fields and array bounds.',
        ],
      },
      {
        category: 'Contractor Directory, Passport Card & Renewal Drawer',
        items: [
          'Added Contract Period (Start → End) and exception-styled Contract Status columns/indicators across both Table and Grid views in ContractorsView, plus an Expiring / Expired quick filter pill, 30/60/90-day threshold selector, and Excel/CSV export columns.',
          'Added a Service Contract & Term summary card to ContractorPassportModal with Days Remaining / Overdue countdowns, expandable historical contracts list, and ContractorContractModal slide-over drawer for adding, editing, renewing, and deleting contracts with company audit trail logging.',
        ],
      },
      {
        category: 'Unified Contractor Call-Out History',
        items: [
          'Built ContractorCalloutHistoryPanel aggregating and deduplicating contractor-linked Breakdowns, PPM schedules/completions, and Asset service logs with tenant isolation.',
          'Added 4 summary counters (Total Call-Outs, Breakdowns, PPMs, Assets Affected), Type/Date Range/Search filters, and click-to-open navigation straight into underlying Asset Passports and Call-Out Detail drawers.',
        ],
      },
    ],
  },
  '76303f2': {
    version: 'v2.9.0',
    phase: 'Relational CAFM',
    prNumber: 29,
    badge: 'Relational · Linked Records & Stacked Drawers',
    type: 'feature',
    title: 'Bidirectional Relational Linking, Stacked Drawers & Lifecycle Traceability',
    summary:
      'Wired up full bidirectional relational linking and visual record navigation across Assets, Contractors, PPM Schedules, Reactive Work Orders / Call-Outs, and Purchase Orders with stacked slide-over drawers, breadcrumb navigation, inline EntityChips, horizontal Lifecycle Traceability Strips, and standardised Connected Records panels.',
    keyChanges: [
      {
        category: 'Relational Foreign Keys, Security Rules & Resolver Engine',
        items: [
          'Standardised optional foreign-key fields across AssetItem (contractorId, orgId), AssetPpmRegime (contractorId), CalloutRecord (ppmRegimeId, ppmRegimeName), ReactiveBreakdownJob (contractorId, contractorName, ppmRegimeId, ppmRegimeName), and PurchaseOrderRecord (ppmRegimeId, ppmRegimeName, additionalAssetIds), with matching allowlists and validation in firestore.rules.',
          'Built relationalGraph.ts and useConnectedRecords to resolve, tenant-scope, and deduplicate connected records in all 5 directions — including legacy text/name fallbacks, reactive-mirror call-out deduplication, inherited PO assets, and net/gross aggregate PO spend.',
        ],
      },
      {
        category: 'Universal Stacked Drawers, Breadcrumbs & Inline EntityChips',
        items: [
          'Built useDrawerStack and DrawerBreadcrumbBar so opening linked records pushes onto a cycle-safe navigation stack with "← Back to [Type]: [Label]", full clickable ancestor trail, "Close All", and non-breaking ?record=type:id URL deep-link sync.',
          'Created calm neutral EntityChip badges and integrated clickable relational chips into AssetTable, JobCostingView, and Connected Records rows.',
        ],
      },
      {
        category: 'Lifecycle Traceability Strips & Connected Records Across All 5 Drawers',
        items: [
          'Created single-row LifecycleTraceabilityStrip (Asset → PPM / Breakdown → Contractor → PO) with clickable nodes and "+ Link" / "+ Create PO" actions at the top of PPM Schedule, Call-Out, Reactive Breakdown, and Purchase Order drawers.',
          'Added dedicated PpmScheduleDetailDrawer and standardised ConnectedRecordsPanel across Asset, Contractor (with Contract Status Bar), PPM, Reactive/Call-Out, and Purchase Order (with Cost Allocation Summary) drawers, including an inline Link / Unlink Record picker with company-isolated audit trail logging.',
        ],
      },
    ],
  },
  '92c332d': {
    version: 'v2.10.0',
    phase: 'Lifecycle & Asset 360',
    prNumber: 30,
    badge: 'Asset 360° · Grouped Plant & Lifecycle',
    type: 'feature',
    title: 'Asset 360° & Grouped Assets Visual Overview, Risk-Honest Roll-Up & Homepage Showcase',
    summary:
      'Delivered a unified Asset 360° & Grouped Assets screen so estates teams can monitor single assets or entire grouped plant systems (boilers, AHUs, risers) from installation to expected end-of-life without averaging away risk, complete with a Group Editor drawer, pre-scoped PDF Audit Bundle export, and an interactive 3-tab marketing homepage showcase.',
    keyChanges: [
      {
        category: 'Risk-Honest Aggregation Engine, Schema & Security Rules',
        items: [
          'Extended AssetItem with parentGroupId, parentGroupName, manufacturer, modelNumber, serialNumber, installDate, warrantyExpiry, expectedLifeYears, midLifeOverhaulDate, and replacementCost, and extended ComplianceDocument with commissioning/warranty categories plus verifiedAt/verifiedBy stamps across src/types.ts, documentVaultService.ts, and firestore.rules.',
          'Built src/utils/asset360.ts (tenant-scoped resolveAssetGroups, resolveGroupForAsset, and buildAsset360Data) to sum additive spend and call-out counts while always surfacing worst-case compliance risks (oldest unit lifespan, oldest overdue statutory PPM, soonest expiring certificate, and open remedials).',
        ],
      },
      {
        category: 'Unified Asset 360° Screen, Group Editor & PDF Audit Bundle',
        items: [
          'Created Asset360View with Group View / Single Asset mode switching, breadcrumb trail, clickable sub-asset chips with exception dots, a 4-strip summary row (Lifecycle bar with warranty & mid-life overhaul markers, SFG20 Red/Pink vs Optimal PPM split, Reactives & Call-Outs, Cost & POs), 5-tab Unified Activity Timeline, Paperwork & Compliance Vault (View, Verify, Update, Upload), and horizontal stacked Cost Breakdown & PO Allocation.',
          'Built AssetGroupEditorDrawer slide-over for creating/editing plant groups and managing member sub-assets, plus exportAsset360AuditBundlePdf for 1-click pre-scoped Audit Bundle PDF downloads with company audit logging.',
          'Wired 1-click Asset 360° entry points across AssetTable, AssetVisualCardGrid, AssetPassportModal, AssetEditWindowModal, and App.tsx.',
        ],
      },
      {
        category: 'Marketing Homepage Showcase & Real Screenshots',
        items: [
          'Added an Asset 360° tab to the homepage hero preview switcher, a dedicated 3-tab #asset-360-lifecycle showcase section with a 1-click Try Asset 360° Live sandbox launch, and a Module 02 Asset Register showcase card backed by 3 real 1440×900 Light Mode screenshots.',
        ],
      },
    ],
  },
  '4a83cb8': {
    version: 'v2.11.0',
    phase: 'Performance & Caching',
    prNumber: 31,
    badge: 'Performance · SWR Cache & Code Splitting',
    type: 'enhancement',
    title: 'Module Load Performance Optimisation, Tenant SWR Caching, Code Splitting & Pagination',
    summary:
      'Eliminated multi-second delays when opening or switching CAFM modules by introducing a tenant-isolated Stale-While-Revalidate (SWR) TTL cache, demand-gating secondary Firestore collections, replacing always-on reference listeners with bounded cached reads, code-splitting heavy PDF/Excel/chart/admin bundles, and adding progressive pagination across high-volume lists.',
    keyChanges: [
      {
        category: 'Tenant SWR Cache, Bounded Queries & Listener Reduction',
        items: [
          'Created src/utils/clientDataCache.ts (with 90/90 passing unit tests including clientDataCache.test.ts) providing strict tenant-keyed SWR caching, in-flight request deduplication, and full cache clearing on sign-out.',
          'Demand-gated secondary Firestore fetches in App.tsx (Compliance Documents, PPM Regimes/Templates, Purchase Orders/Cost Codes, and Contractor Portal links/submissions) behind localStorage hydration and per-tenant SWR caching, and replaced always-on onSnapshot listeners for Contractors (2m TTL) and Change Logs (bounded to 150 records, 60s TTL) with cached one-off reads.',
          'Fixed the up-to-40-token N+1 fan-out in fetchContractorSubmissionsFromCloud (now capped at 10 active unexpired links) and bounded all 6 Super Admin getDocs queries in platformAdminService.ts and superAdminService.ts with limit() + SWR caching.',
        ],
      },
      {
        category: 'Route-Level Code Splitting & Heavy Library Deferral',
        items: [
          'Code-split all 8 Super Admin console panels inside CompaniesManagementView (reducing its bundle from 221.01 kB to 26.64 kB — an 88% drop) and hydrated its platform snapshot immediately from SWR cache.',
          'Extracted zero-dependency SVG ComplianceRing and lazy-loaded Recharts widgets in HomeOverviewView and DataHubView so default Visual Home no longer downloads 523 kB of vendor-charts.',
          'Converted Asset360View and BoardCompliancePackDrawer PDF exports plus DataHubView Excel template downloads (via extracted assetExportScopes.ts) to dynamic import()s, deferring 422 kB vendor-pdf and 430 kB vendor-xlsx until explicitly clicked, and replaced generic spinners with layout-matched ModuleSkeletonFallback.',
        ],
      },
      {
        category: 'Progressive Pagination & O(1) Table Lookups',
        items: [
          'Added reusable LoadMoreBar progressive pagination (default 30–40 rows with Load More / Show All while keeping exports complete) across Asset360View timeline, ChangeLogView (with cross-company SWR caching), JobCostingView, DocumentVaultView, and ContractorsView.',
          'Replaced per-row linear assets.find() and contractors.find() scans in DocumentVaultView with memoized O(1) Map lookups.',
        ],
      },
    ],
  },
  '5a96833': {
    version: 'v2.12.0',
    phase: 'Full-Year Working Estates & Demos',
    prNumber: 32,
    badge: 'Calendar Year PPMs · Working Company Sync',
    type: 'feature',
    title: 'Full-Year Working Company Datasets, Jan–Dec Calendar PPM Schedule & 1-Click All-Company Sync',
    summary:
      'Updated every company workspace (all live Firestore tenants, newly seeded companies, and the public Interactive Live Demo) to showcase a realistic full-year working CAFM environment across Jan–Dec of the current calendar year, complete with team users, grouped Asset 360 plant, completed + active + upcoming PPMs, year-round call-outs & reactive jobs, contractor contracts, purchase orders, certificates, and company-isolated change logs.',
    keyChanges: [
      {
        category: 'Full Calendar Year (Jan–Dec) PPM Schedule Horizon',
        items: [
          'Added buildCalendarYearPpmSchedule in src/utils/monthlyPpmSchedule.ts sharing slot-bucketing logic with buildRolling12MonthPpmSchedule.',
          'Updated MonthlyPpmScheduleView to default to the full current calendar year (Jan–Dec) with the active month pre-selected and a clean switcher to toggle between Calendar Year (Jan–Dec) and Rolling 12M across Action Board, Contractor Board, Visual Calendar, and the 12-Month Matrix.',
        ],
      },
      {
        category: 'Idempotent Full-Year Working Company Enricher & All-Company Firestore Sync',
        items: [
          'Built src/utils/workingCompanyYearData.ts (with 93/93 passing tests including workingCompanyYearData.test.ts) and src/utils/workingCompanyYearSync.ts to enrich every active company non-destructively while preserving all existing custom users, PINs, assets, and edits.',
          'Ensures every company has realistic named staff users, 5+ contractors with Active/Expiring Soon/Renewed service contracts, Asset 360 lifecycle metadata & named plant groups, Jan–prior-month completed PPM logs plus a live current-month working mix, multi-frequency SFG20 regimes, 12 year-round call-outs & 12 reactive jobs, 6 UK Nominal Cost Codes & 8 POs, 8 statutory/contractor certificates, and strictly company-attributed change logs.',
        ],
      },
      {
        category: 'Public Interactive Live Demo, Seeder & Super Admin 1-Click Control',
        items: [
          'Wired the full-year enricher into demoCompaniesSeeder.ts and liveDemoData.ts so both newly seeded companies and prospective homepage visitors immediately see a realistic working year.',
          'Added automatic one-time annual sync on Super Admin sign-in in App.tsx plus an audited 1-click "Sync Working Data" button with live per-company progress in CompaniesManagementView.',
        ],
      },
    ],
  },
  '1a52a10': {
    version: 'v2.13.0',
    phase: 'Commercial & Procurement',
    prNumber: 33,
    badge: 'Quotes & POs · Contractor RFQ · Customer View',
    type: 'feature',
    title: 'Quote-to-PO Commercial Workflow, Contractor Portal RFQ & Customer Commercial View',
    summary:
      'Delivered an end-to-end commercial pipeline linking contractor quotes, Purchase Orders, Work Orders, PPMs, and Assets with versioned multi-bid comparison, 3-way Quoted vs. PO vs. Invoiced variance tracking, a scoped Contractor Portal RFQ submission experience with automatic award locking, and a tenant-controlled Customer Commercial View with lazy PDF/CSV exports and full audit logging.',
    keyChanges: [
      {
        category: 'Quote-to-PO Commercial Model, Versioning & 3-Way Variance',
        items: [
          'Extended domain schemas and Firestore collections with tenant-scoped quotes and commercial_settings (plus relational PO links across quoteId, quoteNumber, quoteVersion, workOrderId, calloutId, ppmRegimeId, assetIds, and quotedTotalSnapshot).',
          'Built src/utils/commercialQuotes.ts (100/100 passing unit tests including commercialQuotes.test.ts) and src/services/quotesService.ts supporting versioned quotes (v1, v2), structured line items (labour, parts/consumableId, call-out, VAT, optional retention), validity countdowns, multi-bid normalisation, and Quoted vs. PO vs. Invoiced 3-way variance indicators.',
          'Created QuoteEditorDrawer and QuoteComparisonDrawer (side-by-side multi-bid comparison with lowest-bid highlighting, award locking, and 1-click Convert Quote to PO snapshotting) integrated into JobCostingView and EntityCostingPanel.',
        ],
      },
      {
        category: 'Contractor Portal RFQ Submission, Compliance Warnings & Locking',
        items: [
          'Added RFQ Quote scope support to ShareContractorLinkModal, ContractorMagicLinkPage, and ContractorReviewQueueModal so contractors receive a scoped job brief, site rules, photos, structured line-item entry, and RAMS/supporting document uploads.',
          'Surfaced contractor compliance/contract expiry warnings directly inside the portal and enforced quote edit locking once awarded or superseded (both in the UI and via Firestore security rules on public submissions).',
        ],
      },
      {
        category: 'Customer Commercial View, Visibility Controls & Security Rules',
        items: [
          'Built CustomerCommercialDrawer accessible from Asset, Reactive Work Order, Call-Out, Contractor, and Job Costing views with customer Approve / Request Revision actions, full company audit trail logging, CSV export, and lazily loaded PDF export (src/utils/commercialPdfExport.ts keeping vendor-pdf deferred).',
          'Added tenant/admin commercial visibility toggles (hide/show internal notes, labour-rate breakdowns, supplier cost vs. client total, and contractor identities) and updated firestore.rules with strict validation for quotes, commercial_settings, PO links, and RFQ magic-link submissions.',
        ],
      },
    ],
  },
  '329b03f': {
    version: 'v2.14.0',
    phase: 'Commercial & Procurement',
    prNumber: 34,
    badge: 'Quote/PO UX · Comparison Matrix · Visibility Toggle',
    type: 'enhancement',
    title: 'Quote/PO Lifecycle Strip, Radio Comparison Matrix, Inline Visibility Toggles & Site Commercial Links',
    summary:
      'Elevated the Quote-to-PO commercial workflow with clickable Asset -> Breakdown/PPM -> Quotes -> PO lifecycle strips, a radio-selectable Side-by-Side Quote Comparison Matrix (with Recommended bid badge, Ex VAT/VAT/Inc VAT, Lead Time, Labour vs. Parts split, Warranty, RAMS PDF badges, Compliance Status dots, and 3-way variance summary), inline Client-Facing visibility toggles inside Quote/PO drawers, Contractor Portal lead time & warranty fields, and Site-scoped Quotes & POs links.',
    keyChanges: [
      {
        category: 'Quote/PO Lifecycle Traceability & Schema Extensions',
        items: [
          'Extended LifecycleTraceabilityStrip with a clickable Quotes slot and wired the horizontal Asset -> Breakdown / PPM -> Quotes (count) -> PO (status) chain across QuoteEditorDrawer, QuoteComparisonDrawer, and PurchaseOrderModal.',
          'Added optional leadTime and warrantyPeriod fields across src/types.ts, commercialQuotes.ts, quotesService.ts, liveDemoData.ts, and firestore.rules (isValidQuote & isValidContractorSubmission), preserved through quote revisions, PO snapshot conversion, and CSV export.',
          'Fixed a null-unsafe .slice() guard on optional dropdown descriptions inside QuoteEditorDrawer.',
        ],
      },
      {
        category: 'Side-by-Side Quote Comparison Matrix & Sticky Award Footer',
        items: [
          'Upgraded QuoteComparisonDrawer with radio-selectable contractor columns, automatic Recommended (lowest compliant bid) selection via evaluateContractorComplianceStatus & buildQuoteComparisonMatrix (101/101 passing tests), Total Ex VAT / VAT / Total Inc VAT, Lead Time, Labour vs. Parts proportion bars, Warranty, Validity Date, RAMS PDF badges, and live Compliance Status dots.',
          'Added a Quoted vs. PO vs. Invoiced 3-way variance summary strip directly underneath the matrix and sticky footer controls for Request Revision (with inline audit-logged reason input) and Convert Quote to PO.',
        ],
      },
      {
        category: 'Inline Customer Visibility Toggles, Contractor Portal & Site Links',
        items: [
          'Added an inline Show Client-Facing View toggle directly inside QuoteEditorDrawer, PurchaseOrderModal, and QuoteComparisonDrawer to preview client totals while hiding internal notes, supplier margins, and restricted labour rates.',
          'Added Lead Time and Warranty inputs to the Contractor Portal RFQ quote submission form and Revision History in ContractorMagicLinkPage, plus Site-scoped Quotes & POs buttons on VisualHomeOverview and BuildingHealthGrid.',
        ],
      },
    ],
  },
  '48db756': {
    version: 'v2.15.0',
    phase: 'Connected CAFM Graph',
    prNumber: 35,
    badge: '10-Module Visual Map · Multi-Asset Cost Split · Homepage Showcase',
    type: 'feature',
    title: 'Visual Connection Map (10-Module Relational Graph), Multi-Asset PO Cost Split, In-House Job Escalations & Homepage Showcase',
    summary:
      'Connected all 10 operational and commercial CAFM modules bidirectionally with a zero-bloat interactive Visual Connection Map (pure React + SVG), Multi-Asset Purchase Order %/£ Cost Allocation, 1-Click In-House Job escalation links to Call-Outs and POs, updated Firestore rules, and a dedicated 3-tab Connected CAFM showcase on the public marketing homepage with real 1440×900 Light Mode screenshots.',
    keyChanges: [
      {
        category: '10-Module Bidirectional Relational Graph & Schema',
        items: [
          'Expanded RelationalEntityType and resolveConnectedRecords in src/utils/relationalGraph.ts across all 10 modules with strict tenant isolation: Assets, Contractors, PPM Schedules, Contractor Call-Outs, Reactive Breakdowns, In-House Jobs (personal_job), Contractor Quotes, Purchase Orders, Cost Code Budgets, and Compliance Vault Documents.',
          'Extended PurchaseOrderRecord with PurchaseOrderAssetAllocation[], personalJobId, and personalJobTitle, and added escalation links (linkedCalloutId/Ref, linkedReactiveJobId/Ref, linkedPoId/Number, linkedQuoteId, linkedContractorId/Name) to PersonalJob in src/types.ts and firestore.rules.',
          'Updated EntityChip, LifecycleTraceabilityStrip, DrawerBreadcrumbBar, useDrawerStack, and ConnectedRecordsPanel to support all 10 module types cleanly.',
        ],
      },
      {
        category: 'Interactive Visual Connection Map Explorer',
        items: [
          'Built VisualConnectionMapDrawer (lazy-loaded 7.24 kB gzipped chunk with zero external graph libraries) on a minimalist dot-grid light canvas with curved SVG Bezier connectors, click-to-pivot navigation, persistent ← Back breadcrumb trail, Visual Map / List View toggle, 7 module filter pills, inline + Link Record bar, and ↗ deep links into full slide-over drawers.',
          'Wired Visual Map launch triggers into every entity drawer (Asset, Contractor, Call-Out, Reactive Breakdown, PPM Schedule, Purchase Order, In-House Job) plus PO cards and Cost Code Budget cards in JobCostingView.',
        ],
      },
      {
        category: 'Multi-Asset PO Cost Allocation & In-House Job Escalations',
        items: [
          'Created src/utils/assetCostAllocation.ts and MultiAssetCostAllocationCard inside PurchaseOrderModal with a proportional split bar, editable % and £ rows, 1-click Equal Split, and + Attach Another Asset searchable picker, propagating exact proportional PO shares into asset costSummary roll-ups (105/105 passing unit tests).',
          'Added 1-click Escalate to Contractor Call-Out and Raise Purchase Order actions inside PersonalJobModal and VisualConnectionMapDrawer with automatic bidirectional back-linking on save.',
        ],
      },
      {
        category: 'Marketing Homepage Showcase',
        items: [
          'Added a Visual Map tab to the hero preview switcher and a new 3-tab #connected-cafm-map showcase section in EstatesLandingPage.tsx featuring three live 1440×900 Light Mode screenshots (connection-map-po-hub.png, connection-map-asset-hub.png, po-multi-asset-cost-split.png) and a 1-click Explore Visual Connection Map Live CTA.',
        ],
      },
    ],
  },
  '935dcdd': {
    version: 'v2.16.0',
    phase: 'Unified Visual Architecture',
    prNumber: 36,
    badge: 'Shared Visual Primitives · 4-Scope Universal Timeline · SHA-256 Audit Bundles',
    type: 'feature',
    title: 'Unified Visual & Connected-Records Architecture, 4-Scope Universal Timeline, Dispatch Desk Upgrades & Homepage Showcase',
    summary:
      'Standardised shared visual primitives (<LifecycleChain />, <EntityChip />, <StatusHairline />, <ExceptionDot />, <CostBreakdownBar />) and a single 4-scope Universal Visual Timeline across Assets & Asset Groups, Contractors, PPM Schedules, Reactive Dispatch, Quotes & POs, and Compliance Bundles, stamped with deterministic SHA-256 tamper-evident audit seals and showcased on the marketing homepage with 4 live Light Mode screenshots and a 3-step Day-1 rollout guide for new companies.',
    keyChanges: [
      {
        category: 'Shared Visual Primitives',
        items: [
          'Created <StatusHairline />, <ExceptionDot />, and getSfg20CriticalityMeta (Red Statutory, Pink Mandatory, Amber Optimal, Green Discretionary) in src/components/shared/StatusHairline.tsx for Dual SLA timers and Asset Lifespan bars.',
          'Created <CostBreakdownBar /> and computePoCostBreakdown in src/components/shared/CostBreakdownBar.tsx splitting spend across PPM Maintenance, Reactive Repairs, and Spares & Parts with compact drawer-safe legends.',
          'Standardised <LifecycleChain /> (src/components/shared/LifecycleChain.tsx & LifecycleTraceabilityStrip.tsx) with wrap-friendly 5-node chains (Site / Asset → PPM / Breakdown → Quote → PO → Invoice / Cert) and extended <EntityChip /> with optional status dots and hover summaries.',
        ],
      },
      {
        category: '4-Scope Universal Visual Timeline',
        items: [
          'Built pure, strictly tenant-isolated timeline engine src/utils/universalTimeline.ts and shared React component src/components/shared/UniversalVisualTimeline.tsx (10.90 kB gzipped) supporting Day, Week, Month, Quarter, and Year zoom, Today divider, window steppers, right-edge tick alignment, and clash detection.',
          'Wired all 4 timeline scopes: Global Dispatch (People & Contractors 08:00–18:00 shift view + collapsible Assets & Groups), Single Asset 360 (with repeat-fault ↻ Nx in 30d cues), Grouped Asset 360 (worst-case roll-ups & clashes), and Contractor Profile (Site / Asset rows, PO chips, cert dots, dashed Pending Confirmation visits & amber accreditation expiry gates).',
        ],
      },
      {
        category: 'Connected Visual Cards & SHA-256 Compliance Bundles',
        items: [
          'Upgraded ReactiveBreakdownView with a clickable 5-stage flow bar (New → Assigned → In Progress → On Hold / Parts → Completed Today), Engineer Shift Capacity load bars, Dual Triage & Fix SLA progress hairlines, 1-click Assign Engineer popovers with Trade Match hints, and the Dispatch Timeline sub-tab.',
          'Upgraded ContractorPassportModal with 3 summary KPIs (YTD PO Spend, On-Time SLA, Active Jobs), History & Schedule Timeline, side-by-side Compliance Accreditations & PO Spend Breakdown (<CostBreakdownBar /> + clickable single-line PO rows), and 1-click SHA-256 Contractor Audit Bundle PDF export.',
          'Added Compliance Audit Bundle Builder (#compliance-bundle-builder) in DataHubView with clickable SFG20 Red/Pink/Amber/Green filter pills, live preview counts, and deterministic SHA-256 tamper-evident manifest seals stamped across Data Hub, Asset 360, and Contractor PDF exports (110/110 passing unit tests; vendor-pdf/xlsx/charts remain deferred).',
        ],
      },
      {
        category: 'Marketing Homepage Showcase for New Companies',
        items: [
          'Added a new 4-tab #unified-visual-architecture section and updated Hero Preview tabs in EstatesLandingPage.tsx with 4 live 1440×900 Light Mode screenshots (unified-dispatch-desk.png, unified-dispatch-timeline.png, unified-contractor-profile.png, unified-compliance-bundles.png) plus a 3-step Day-1 rollout walkthrough explaining how new companies go live seamlessly.',
        ],
      },
    ],
  },
  '55307f2': {
    version: 'v2.17.0',
    phase: 'Asset Grouping & Inspections',
    prNumber: 37,
    badge: 'Auto Same-Name Grouping · Explicit autoMatchRules · Per-Unit Pass/Fail/N/A',
    type: 'feature',
    title: 'Automatic Same-Name / Type Asset Grouping, Explicit Asset Groups (autoMatchRules), Typo Alias Merge & Group Pass/Fail/N/A Inspections',
    summary:
      'Added Automatic Same-Name (Site-Scoped) and Type/Category grouping alongside Explicit Asset Groups (asset_groups with assetIds[] and optional autoMatchRules) across the Asset Register, Asset 360, PPM Inspections, Universal Plant Timeline, and Compliance Audit Bundles—keeping every serial-level record intact while surfacing worst-case exceptions and per-asset Pass / Fail / N/A sign-offs.',
    keyChanges: [
      {
        category: 'Explicit Groups, Normalization & Typo Alias Merging',
        items: [
          'Added ExplicitAssetGroup (asset_groups with assetIds[] + optional autoMatchRules for site/category/normalizedName/aliases) and AssetNameAliasRule (asset_group_aliases) in src/types.ts, src/firebase.ts, src/services/assetGroupService.ts, and strict tenant-isolated validators in firestore.rules.',
          'Built src/utils/assetGrouping.ts with case-insensitive/trimmed/plural/unit-index normalization (normalizeAssetNameForGrouping), automatic Levenshtein typo detection (suggestPotentialTypoAliases), and manual alias merging via AssetAliasMergeDrawer.tsx without mutating serial-level AssetItem records.',
          'Added live Auto-Match Rules configuration and matched-assets preview inside AssetGroupEditorDrawer.tsx.',
        ],
      },
      {
        category: 'Risk-Honest Roll-Up Cards & Multi-Asset Pass / Fail / N/A Sign-Off',
        items: [
          'Added Group by: None | Same Name (Site-Scoped) | Type / Category | Explicit Groups + Merge Aliases button to AssetTable.tsx and created AssetGroupedCardsView.tsx showing additive unit counts, YTD/lifetime PO spend, clickable linked PO chips, worst-case risk banners (soonest cert expiry, overdue SFG20 Red/Pink task, open remedials, schedule clashes), and expandable serial-level unit tables.',
          'Upgraded CompletePpmModal.tsx and src/utils/ppmCompletion.ts for grouped/multi-asset inspections with per-asset Pass | Fail | N/A radio selectors, SN: serial/tag badges, live outcome counters, inline defect/N/A notes, remedial due-date holds on failed units, and targeted defect escalation.',
        ],
      },
      {
        category: 'Asset 360, Plant Timeline & Group-Scoped Audit Bundles',
        items: [
          'Extended Asset360View.tsx with Explicit | Same Name (Site) | Type / Category group mode switching alongside the Group View / Single Asset toggle, plus Inspect Group (N), Merge Aliases, and Save Explicit Group promotion.',
          'Extended universalTimeline.ts and UniversalVisualTimeline.tsx with Explicit | Same Name | Category toggles in Global Assets & Groups mode with inline sub-asset expansion.',
          'Added a Group / Same-Name Scope selector inside DataHubView Compliance Audit Bundle Builder (#compliance-bundle-builder) and 1-click SHA-256 tamper-evident PDF exports scoped to any explicit group or same-name set (115/115 passing unit tests).',
        ],
      },
    ],
  },
  '14e3747': {
    version: 'v2.18.0',
    phase: 'Brand & Marketing Pages',
    prNumber: 38,
    badge: 'Asset 360° & Visual Map Brand Pillars · Dedicated Pages',
    type: 'feature',
    title: 'EstatesCAFM Asset 360° & Visual Map Flagship Brand Pillars, Dedicated Pages & Live Screenshots',
    summary:
      'Elevated Asset 360° and Visual Map as signature brand pillars of EstatesCAFM for managing assets, lifecycles, and commercial costing—adding dedicated #/asset-360 and #/visual-map pages, fresh 1440×900 Light Mode live screenshots, a prominent homepage Signature Brand Pillars showcase, top navigation links, and direct live Visual Map sandbox launch.',
    keyChanges: [
      {
        category: 'Dedicated Branded Pages (#/asset-360 & #/visual-map)',
        items: [
          'Added top-level marketing routes (#/asset-360 and #/visual-map) plus exported 4-screenshot galleries (ASSET_360_PAGE_SCREENSHOTS & VISUAL_MAP_PAGE_SCREENSHOTS) in marketingRoutes.ts.',
          'Built full dedicated flagship pages in MarketingFeaturePage.tsx featuring brand heroes, 4-pillar summary strips, 4 zoomable live screenshots each, 6 asset/costing capability cards, 3-step workflows, cross-brand bridges, and direct sandbox launch CTAs.',
          'Added both signature brand pillars to the top of the Modules Hub (#/modules), primary top navigation bar, Modules dropdown header, mobile menu, and Footer.',
        ],
      },
      {
        category: 'Homepage Brand Elevation & Fresh Live Screenshots',
        items: [
          'Captured crisp 1440×900 Light Mode live screenshots of Automatic Same-Name Grouping (asset-360-auto-grouping.png) and the Side-by-Side Quote-to-PO Comparison Matrix (visual-map-quote-comparison.png).',
          'Updated the Hero headline/copy and defaulted the interactive Hero preview to Asset 360° with Visual Map alongside it, each linking straight to its dedicated page.',
          'Added a new Signature to EstatesCAFM: Asset 360° & Visual Map 2-column showcase directly beneath the Hero KPI strip plus a unifying brand architecture loop bar, and expanded both deep-dive showcases (#asset-360-lifecycle & #connected-cafm-map) to 4 interactive tabs.',
        ],
      },
      {
        category: 'Direct Live Visual Map Launch & Verification',
        items: [
          'Extended handleEnterDemoMode in App.tsx to support targetView "visual-map", opening the interactive JAM College sandbox directly into the Visual Connection Map overlay centered on multi-asset PO-2026-0002.',
          'Expanded marketingPages.test.ts with route parsing, serialization, and on-disk screenshot checks for both flagship pages (116/116 unit tests passing, 0 lint errors, 4/4 live browser QA checks passing).',
        ],
      },
    ],
  },
  '1867683': {
    version: 'v2.19.0',
    phase: 'Security & RBAC',
    prNumber: 41,
    badge: '3-Tier RBAC · Query Redaction · Controlled Self-Assign',
    type: 'compliance',
    title: '3-Tier Role-Based Access Control (Admin / Engineer / Standard User), Query-Layer Redaction & Role-Tailored UX',
    summary:
      'Implemented a clean 3-tier RBAC and UX tailoring architecture across the CAFM platform for Admin, Engineer, and Standard User roles—layering lightweight sub-role permission flags, server/query-layer field redaction, immutable compliance audit guardrails, a tenant-level Engineer Self-Assign toggle with atomic job claiming, a mobile-first Engineer shift deck, and a zero-training Standard User self-service portal.',
    keyChanges: [
      {
        category: 'Core Roles, Sub-Role Flags & Query-Layer Field Redaction',
        items: [
          'Standardised base roles (admin, engineer, standard_user) with optional boolean flags (canApprovePOs, canManageCompliance, isReadOnlyClientApprover), tradeTags, siteIds, and tenant-level allowEngineerSelfAssign (default false).',
          'Enforced query-layer and API-level stripping of internalNotes, internalMargin, costCentreNotes, and supplierRawQuotes for engineer and standard_user roles alongside strict tenant isolation in firestore.rules.',
          'Added immutable audit guardrails preventing hard-deletion of completed SFG20 audit logs, approved POs, or closed compliance records—requiring void/archive with a mandatory reason.',
        ],
      },
      {
        category: 'Controlled Engineer Self-Assign & Mobile-First Shift UX',
        items: [
          'Tailored the Engineer experience to My Assigned Jobs, Today’s Timeline, Log Fault, and an optional Open Pool restricted to routine/non-statutory jobs matching the engineer’s tradeTags and siteIds.',
          'Implemented atomic Claim Job locking with claimedByEngineerAt audit timestamps and Admin override support, plus thumb-friendly Start / Hold / Complete controls and offline IndexedDB sync queueing.',
        ],
      },
      {
        category: 'Zero-Training Standard User Portal & Verification',
        items: [
          'Built an ultra-minimal Standard User portal exposing only Report a Fault and My Requests (no sidebar, no asset costs, no internal notes, no raw P1/P2/P3 SLA jargon), QR auto-fill, duplicate-job deflection, and a 4-step status stepper with 1-tap Fixed / Still an issue confirmation.',
          'Added dedicated RBAC and redaction unit test suites covering route guards, field stripping, and atomic Open Pool claiming.',
        ],
      },
    ],
  },
  'dc301d3': {
    version: 'v2.20.0',
    phase: 'Connected Operations',
    prNumber: 41,
    badge: 'Unified Connected Hub · [RAMS][CERT][PO][INV] · Hover-Peek',
    type: 'feature',
    title: 'Unified Connected Hub (Workstream Canvas, Connector Map & Paperwork Gate), Completeness Badges & Global EntityChip Hover-Peek Cards',
    summary:
      'Launched the Unified Connected Hub workspace unifying POs, Reactive Work Orders, Contractor Callouts, Paperwork/Certificates, and PPM schedules into three visual modes—Workstream Canvas, Hover-to-Illuminate SVG Connector Map, and Split-Pane Paperwork & 3-Way Match Gate—backed by cross-module [RAMS][CERT][PO][INV] completeness micro-badges and Portal-rendered Hover-Peek Cards on every EntityChip across the entire app.',
    keyChanges: [
      {
        category: 'Unified Connected Hub — 3 Interactive Visual Tabs',
        items: [
          'Workstream Canvas: 5-stage horizontal job chains (Asset/PPM -> Reactive/Callout -> Contractor & RAMS -> Purchase Order -> Paperwork & Sign-Off) with inline completeness badges and dashed amber "+ Raise Purchase Order" / "+ Request / Upload PDF" action cards.',
          'Hover-to-Illuminate Connector Map: 4-column interactive SVG Bezier graph (Assets & PPMs -> Reactives & Callouts -> Contractors & Quotes -> POs & Paperwork) where hovering or pinning any node illuminates its full cross-module chain while dimming unrelated records.',
          'Split-Pane Paperwork & 3-Way Match Gate: Left-hand job queue paired with a right-hand verification gate checking Quote -> PO -> Invoice alignment and RAMS/Certificate status with 1-click Verify & Approve.',
        ],
      },
      {
        category: 'Cross-Module [RAMS][CERT][PO][INV] Badges & Global Hover-Peek Cards',
        items: [
          'Built src/utils/connectedHubEngine.ts and src/components/ConnectedPaperworkBadges.tsx to compute and display live [RAMS], [CERT], [PO], and [INV] status micro-badges across Reactive rows, PO tables, Contractor call-out histories, and Hub cards.',
          'Upgraded EntityChip.tsx with Portal-rendered Hover-Peek Cards (auto viewport-clamped above/below) showing live connected asset, contractor, PPM, PO, compliance, and paperwork snapshots on hover without leaving the current screen.',
        ],
      },
      {
        category: 'Navigation Integration & Verification',
        items: [
          'Added Connected Hub to the main navigation sidebar, wired deep-linking from connected records and dashboards, and added comprehensive unit tests in connectedHub.test.ts (128/128 unit tests passing, 0 lint errors).',
        ],
      },
    ],
  },
  '014830a': {
    version: 'v2.20.1',
    phase: 'Marketing Showcase',
    badge: 'Homepage Showcase · 3 Live Light-Mode Screenshots',
    type: 'enhancement',
    title: 'Homepage Unified Connected Hub 3-Tab Showcase & Live Light-Mode Screenshots',
    summary:
      'Updated the EstatesCAFM marketing homepage with three freshly captured 1440×900 Light Mode live screenshots of the Unified Connected Hub (Workstream Canvas, Hover-to-Illuminate Connector Map, and Split-Pane Paperwork Gate with live EntityChip Hover-Peek Card), prepended them to the Hero interactive preview, and added a dedicated #unified-connected-hub-showcase section with direct sandbox launch.',
    keyChanges: [
      {
        category: 'Live Light-Mode Product Screenshots & Hero Preview',
        items: [
          'Captured and published three 1440×900 Light Mode screenshots under public/screenshots/ (connected-hub-workstreams.png, connected-hub-connector-map.png, connected-hub-paperwork-gate.png).',
          'Prepended Connected Hub, Connector Map, and Paperwork Gate tabs to HERO_PREVIEW_TABS in EstatesLandingPage.tsx and defaulted the Hero preview to the live Workstream Canvas.',
        ],
      },
      {
        category: 'Dedicated Homepage Showcase & Direct Sandbox Launch',
        items: [
          'Added the interactive 3-tab #unified-connected-hub-showcase section with 16:10 thumbnail selectors, feature highlights, and a "Try Connected Hub Live" CTA launching the JAM College sandbox straight into #unified-connected-hub-view.',
        ],
      },
    ],
  },
  ad50288: {
    version: 'v2.21.0',
    phase: 'UK SEO & Growth',
    badge: 'UK SEO · 6 Dedicated Landing Pages · JSON-LD · Sitemap',
    type: 'enhancement',
    title: 'UK Search Engine Optimisation (SEO), 6 Dedicated Landing Pages, Dynamic Metadata, JSON-LD & Technical Crawler Files',
    summary:
      'Completed a full UK facilities management SEO audit and upgrade for Estates CAFM (https://estatescafm.com)—standardising brand spelling and British English throughout, introducing clean History API paths, dynamic per-route metadata and Schema.org JSON-LD (SoftwareApplication + FAQPage + BreadcrumbList), 6 dedicated high-intent landing pages (including /vs/legacy-cafm and /pricing), a visible homepage UK Buyer FAQ, and robots.txt + sitemap.xml.',
    keyChanges: [
      {
        category: 'On-Page Metadata, Social Previews & Schema.org JSON-LD',
        items: [
          'Created src/utils/marketingSeo.ts enforcing unique <title> (< 60 chars), <meta name="description"> (< 155 chars), canonical URLs (https://estatescafm.com/...), Open Graph (en_GB), Twitter Card tags, and dynamic Schema.org JSON-LD on every route.',
          'Updated index.html with lang="en-GB", concise UK CAFM metadata, canonical tag, Open Graph/Twitter previews, and static SoftwareApplication (GBP currency) + FAQPage JSON-LD blocks.',
        ],
      },
      {
        category: '6 Dedicated UK SEO Pages & Clean Crawlable Internal Linking',
        items: [
          'Built src/components/marketing/SeoLandingPages.tsx implementing /features/ppm-scheduling, /features/reactive-maintenance, /features/compliance-asset-register, /solutions/small-maintenance-teams, /vs/legacy-cafm (7-criteria objective comparison table with zero competitor names), and /pricing (transparent GBP per-seat & portfolio plans).',
          'Upgraded marketing navigation and footer links to semantic crawlable <a href="/..."> paths using History API routing (preserving legacy #/... hash compatibility), refined homepage Hero copy for UK search intent, added the visible #faq section, and standardised Estates CAFM brand spelling and descriptive alt texts.',
        ],
      },
      {
        category: 'Technical SEO Files & Automated Verification',
        items: [
          'Added public/robots.txt (disallowing private /app/, /admin/, /super-admin/, /api/, /portal/, and /mobile/ paths) and public/sitemap.xml listing all 23 public marketing URLs, plus Workbox navigateFallbackDenylist in vite.config.ts.',
          'Expanded marketingPages.test.ts with automated SEO validation checks across all 23 routes, JSON-LD schemas, robots.txt, and sitemap.xml (130/130 unit tests passing, 0 lint errors, live browser QA verified).',
        ],
      },
    ],
  },
  '59d93bb': {
    version: 'v2.21.1',
    phase: 'UK SEO & Growth',
    badge: 'Dedicated /faq Page · Verbatim FAQPage JSON-LD · Sitemap',
    type: 'enhancement',
    title: 'Dedicated /faq Page for UK Facilities Managers with Accessible Q&As, Route-Scoped FAQPage JSON-LD & Sitemap Sync',
    summary:
      'Added a dedicated, crawlable /faq page matching Estates CAFM’s minimalist light-mode design system—featuring the 5 UK-focused facilities management questions and answers expanded by default with accessible ARIA accordions, dynamic per-route metadata and verbatim FAQPage JSON-LD synchronisation, navigation/footer links, and sitemap.xml inclusion.',
    keyChanges: [
      {
        category: 'Dedicated /faq Route & Accessible UI',
        items: [
          'Added { kind: "seo-faq" } to marketingRoutes.ts (/faq, #/faq, #faq) and built the dedicated /faq view in SeoLandingPages.tsx with Breadcrumbs, <h1> Estates CAFM FAQ, expanded-by-default accessible ARIA accordion panels keeping all answer text in the DOM, Expand/Collapse all control, and bottom CTAs to /pricing and /vs/legacy-cafm.',
          'Linked /faq cleanly from the desktop top navigation bar, mobile drawer, homepage #faq section, footer Solutions & Compare column, and cross-page SEO guide cards.',
        ],
      },
      {
        category: 'Route-Scoped Metadata, Verbatim FAQPage JSON-LD & Sitemap',
        items: [
          'Added DEDICATED_FAQ_PAGE_ITEMS and /faq metadata in marketingSeo.ts (unique 53-char title, 140-char British English description, canonical https://estatescafm.com/faq, Open Graph & Twitter Card tags) and upgraded upsertDynamicJsonLd to keep #estates-cafm-jsonld-faq strictly synced to the active route without duplicate FAQPage scripts.',
          'Added https://estatescafm.com/faq to public/sitemap.xml and expanded marketingPages.test.ts to verify /faq routing, metadata limits, verbatim 5-question FAQPage JSON-LD, and sitemap presence.',
        ],
      },
    ],
  },
  eaec5f7: {
    version: 'v2.21.2',
    phase: 'Marketing & Pricing',
    badge: 'Pricing Page Cleanup · Single GBP Per-Seat Plan',
    type: 'fix',
    title: 'Simplified /pricing Page to Single Transparent GBP Per-Seat Plan',
    summary:
      'Removed the unrequested Multi-Site & Trust Portfolio (10+ Seats · Volume Pricing / Custom GBP) card from the /pricing page so prospective UK customers see only the single transparent Standard Per-Seat Plan (£166 per user / month excl. UK VAT) alongside the included workspace features.',
    keyChanges: [
      {
        category: 'Pricing Page Cleanup',
        items: [
          'Removed the Multi-Site & Trust Portfolio / Custom GBP tier card and Request Portfolio Quote CTA from src/components/marketing/SeoLandingPages.tsx.',
          'Rebalanced /pricing into a crisp 12-column split pairing the single £166 per user / month plan card directly alongside the Included in every Estates CAFM workspace feature list.',
        ],
      },
    ],
  },
  '67e5b7e': {
    version: 'v2.21.3',
    phase: 'Field Mobile & Reliability',
    badge: 'Standalone Mobile PWA Offline Queue · Pending Sync',
    type: 'enhancement',
    title: 'Standalone Mobile Engineer PWA IndexedDB Offline Queue & 10-Module End-to-End Verification',
    summary:
      'Wired the IndexedDB offline action queue and live Pending Sync header badge directly into the standalone Mobile Engineer PWA (/?engineer=1) so field engineers working in zero-signal plant rooms can queue Start, Pause, Resume, and Complete transitions offline and auto-sync on reconnect—alongside full live end-to-end verification of all 10 core Estates CAFM modules.',
    keyChanges: [
      {
        category: 'Standalone Mobile Engineer PWA Offline Queueing',
        items: [
          'Integrated offlineEngineerQueue (listPendingEngineerActions, enqueueEngineerOfflineAction, flushEngineerOfflineQueue) into src/components/reactive/EngineerMobilePage.tsx for Start, Pause, Resume, and Complete actions when offline.',
          'Added a live Offline / Pending Sync (N) badge in the sticky mobile header bar with automatic queue flushing on browser online reconnect and manual 1-tap sync.',
        ],
      },
      {
        category: 'Full 10-Capability Live Production Verification',
        items: [
          'Verified all 10 standard workspace capabilities end-to-end on the production build with 0 localhost console errors and 130/130 passing unit tests: 10 Connected Modules, SFG20 PPM & 52-Week Matrix, Reactive Kanban + Zero-Login QR Portal, Asset Register + Asset 360° + Same-Name Grouping, Visual Map + Multi-Asset PO Splits, Certificate Vault 30-Day Alerts, Contractor Magic Link + Quote Comparison, Installable Mobile PWA + 6-Digit PIN + Offline Queue, 3 Rolling Cloud Backups + 1-Click JSON Export, and Multi-Tenant Isolation + Immutable Audit Trail.',
        ],
      },
    ],
  },
  da93309: {
    version: 'v2.21.4',
    phase: 'Navigation & Governance',
    badge: 'Main Navigation · Prominent Board Presentations',
    type: 'enhancement',
    title: 'Prominent Board Presentations Entry in Main Navigation Bar',
    summary:
      'Elevated the Governor & Board Compliance Pack Studio directly into the primary main navigation bar as a prominent Board Presentations button (Admin & Demo Sandbox) so executives and estates admins can launch live presentations and 16:9 PDF packs in one click.',
    keyChanges: [
      {
        category: 'Main Navigation & Customisation',
        items: [
          'Added board-presentations ("Board Presentations") to DEFAULT_MAIN_BAR_IDS, NAV_SECTIONS, and createCompactNavigationLayout in src/utils/navigationLayout.ts (requiresAdmin: true, isAction: true), automatically appearing in the top bar for existing and new Admin layouts while staying hidden from Engineers and Standard Users.',
          'Wired the prominent orange-tinted Board Presentations button (#view-board-presentations-btn) in src/components/Header.tsx, aligned the Data menu label, and added icon/tint support in src/components/settings/NavigationCustomizerView.tsx.',
        ],
      },
    ],
  },
  '8bb70d1': {
    version: 'v2.21.5',
    phase: 'Navigation & Governance',
    badge: 'Manager Section · Monthly & Yearly (Annual) Board Studio',
    type: 'feature',
    title: 'Dedicated Board Presentations Manager Section with Monthly / Yearly (Annual) Switcher',
    summary:
      'Upgraded Board Presentations into a dedicated full-page workspace section for Managers and Admins with a Monthly / Yearly (Annual) period switcher, live 12-month Jan–Dec reactive & PO spend trend charts across the Studio, interactive 16:9 Live Deck, and 16:9 Annual PDF export.',
    keyChanges: [
      {
        category: 'Dedicated Manager Section & RBAC',
        items: [
          'Promoted board-presentations to a full-page workspace view (BoardCompliancePackStudio) in src/App.tsx, src/utils/rbac.ts, src/utils/navigationLayout.ts, src/components/Header.tsx, and src/components/settings/NavigationCustomizerView.tsx.',
          'Expanded access via requiresManagerOrAdmin and canAccessBoardPack so Estates Managers, Company Admins, Super Admins, and Demo Sandbox sessions can author and present decks while keeping Engineers and Standard Users strictly isolated.',
        ],
      },
      {
        category: 'Monthly / Yearly (Annual) Period Engine, Live Deck & PDF',
        items: [
          'Added BoardReportPeriodType ("monthly" | "annual"), getRecentReportYears, formatReportPeriodLabel, and 12-month Jan–Dec monthlyBreakdown aggregation to src/utils/boardCompliancePack.ts with separate draft persistence per month/year and new unit tests (131/131 passing).',
          'Added Monthly vs Yearly (Annual) segmented cadence controls, 12-Month Trajectory preview card, and quick-jump Live Deck Outline in src/components/reports/BoardCompliancePackDrawer.tsx.',
          'Enhanced src/components/reports/BoardPackPresentationView.tsx and src/utils/boardPackPdfGenerator.ts with 12-month Jan–Dec Reactive Volume and PO Expenditure bar charts/tables, safe vertical slide centring, and Annual_<YYYY> PDF filenames.',
        ],
      },
    ],
  },
  '61ad2e1': {
    version: 'v2.22.0',
    phase: 'Helpdesk & AI Learning',
    badge: 'Visual Helpdesk · Floating Gemini AI · Super Admin Learning Loop',
    type: 'feature',
    title: 'Full-Depth Visual Helpdesk (16 Sections, 81 Buttons, 41 Screenshots), Floating Gemini AI Assistant & Learning Insights',
    summary:
      'Built a complete full-page Visual Operations Manual & Button Reference documenting every module, button, cross-module connection, workflow, and annotated screenshot across Estates CAFM — paired with a persistent floating Gemini AI natural-language Helpdesk button and a Super Admin Helpdesk AI & Learning panel to review user questions, spot feature requests, and teach curated answers.',
    keyChanges: [
      {
        category: 'Full-Page Visual Helpdesk & Master Button Directory',
        items: [
          'Created structured 16-section Helpdesk Knowledge Graph in src/data/helpdeskKnowledgeBase.ts covering 81 documented buttons, exact screen locations, Connects To mappings, step-by-step workflows, RBAC visibility, and 41 live annotated screenshots (including newly captured Board Presentations Annual Studio, Data Hub, My Jobs, and Customize Navigation screenshots).',
          'Built src/components/helpdesk/HelpdeskView.tsx with category sidebar, instant search, role filters, Visual Section Guides with click-to-zoom lightbox, and a searchable All Buttons A–Z directory.',
          'Added helpdesk ("Helpdesk & Guides") across src/utils/rbac.ts (available to all roles), src/utils/navigationLayout.ts, src/components/Header.tsx, src/components/settings/NavigationCustomizerView.tsx, and src/App.tsx.',
        ],
      },
      {
        category: 'Floating Gemini AI Assistant & Server-Side Grounding',
        items: [
          'Added POST /api/helpdesk/ask in server.ts powered by @google/genai (Gemini 2.5 Flash) grounded dynamically on the Helpdesk Knowledge Graph, approved Super Admin learned Q&As, latest release changelog entries, and the user’s current view/RBAC role — with automatic local Knowledge Graph fallback when offline or unconfigured.',
          'Built src/components/helpdesk/FloatingHelpdeskWidget.tsx persistent bottom-right launcher ("Ask Helpdesk AI") with context-aware starter prompts, matching button pills, screenshot preview cards, direct module jumps, and 👍/👎 feedback.',
          'Added src/utils/helpdeskEngine.ts, src/services/helpdeskAiService.ts, and 6 new unit tests in src/utils/__tests__/helpdeskEngine.test.ts (137/137 tests passing).',
        ],
      },
      {
        category: 'Super Admin Helpdesk AI & Learning Insights + Firestore Rules',
        items: [
          'Added PlatformHelpdeskLearningPanel.tsx inside Super Admin Console (CompaniesManagementView.tsx) showing anonymised user queries, helpfulness ratings, screen hotspots, auto-detected Feature Requests ("What Users Want"), and 1-click "Teach Helpdesk" CRUD audited via logAdminAction.',
          'Added tenant-safe Firestore rules for helpdesk_learned_qa (signed-in read; Super Admin write) and helpdesk_queries (signed-in create & feedback update; Super Admin read/delete) in firestore.rules.',
        ],
      },
    ],
  },
  e71e20d: {
    version: 'v2.23.0',
    phase: 'Job Lifecycle & Commercial Governance',
    badge: 'P0/P1 Fixes · P2 UK CAFM Suite · Rules Audit PASS',
    type: 'compliance',
    title: 'End-to-End Job Lifecycle Overhaul: All P0/P1 Fixes, Commercial PO Governance, Contractor PPM Portal, Spares Stock, SLA Pause & Security Hardening',
    summary:
      'Completed a full end-to-end remediation and UK CAFM upgrade across every reactive, PPM, contractor, quote, purchase order, spares, and compliance workflow — fixing all 11 P0 critical bugs, 9 P1 cross-module handoffs and spend contradictions, delivering 7 P2 industry-standard CAFM features, and hardening Firestore (4/5) and Storage (5/5) rules with independent security audit sign-off.',
    keyChanges: [
      {
        category: 'P0 Critical Bug Fixes (Zero Crashes & Data Integrity)',
        items: [
          'Fixed Quote-to-PO conversion crash by returning the persisted PurchaseOrderRecord from handleSavePurchaseOrder and back-populating linked PO references onto Contractor Magic Links.',
          'Fixed PurchaseOrderModal edit metadata loss (preserving quote links, snapshots, paidDate, invoicedNetAmount), FloatingHelpdeskWidget z-index occlusion over slide-over drawers, and read-only Client Approver quote decisions via targeted updateDoc.',
          'Fixed unauthenticated QR portal 2nd-ticket alert abort, site selection override, Standard User photo compression & persistent notification preferences, requester confirmation targeted updateDoc, and cross-tab live Contractor Portal inbox sync.',
        ],
      },
      {
        category: 'P1 Cross-Module Handoffs, Failed-PPM Quarantine & 4-Way Spend Alignment',
        items: [
          'Added explicit In-House vs Contractor selector and Failed Inspection Quarantine (holding nextDueDate + optional Under Repair status + auto-creating tracked remedial ReactiveBreakdownJobs for every failed unit) inside CompletePpmModal and ppmCompletion.ts.',
          'Fixed bulk/grouped PPM regime advancement and ppm_schedules cloud sync, multi-asset certificate linking (additionalAssetIds), RAMS PDF auto-filing, contractor insurance auto-update, callout attendance progression, and FIFO offline engineer queue chaining.',
          'Aligned spend calculations across Asset 360°, Job Costing, Board Compliance Packs, Contractor Passports, and Customer Commercial View (excluding draft POs, applying proportional multi-asset allocation splits, using invoiced gross when invoiced/paid, and folding in-house labour + parts into Asset 360° TCO).',
        ],
      },
      {
        category: 'P2 Industry-Standard UK CAFM Upgrades',
        items: [
          'Added governed PO workflow state machine (src/utils/poWorkflow.ts) with 1-click Submit/Approve/Issue/Invoice/Mark Paid buttons, Segregation of Duties above delegated threshold, and 3-Way Invoice Match Tolerance Hold with audited override.',
          'Added Hard Compliance Gate (src/utils/contractorComplianceGate.ts) blocking dispatch/PO issue for Suspended suppliers or expired Public Liability Insurance unless an Admin records an audited override.',
          'Built Contractor PPM Execution Portal (scopeType: "ppm") with interactive SFG20 Pass/Fail checklists & cert uploads, Spares & Stock Inventory (inventoryService.ts + SparesInventoryPanel.tsx) with barcode auto-deduction and low-stock reorder alerts, and In-House Labour & Parts Costing.',
          'Added SLA Pause-on-Hold clock subtraction, mandatory Reactive Closure Gate (Failure Cause Code, Remedy Code, Customer Sign-Off), Two-Way Client Updates, Internal Notes, Digital Permit-to-Work (PTW), Dispatch Bulk Reassign, Zero-Login Public Ticket Status Tracker, and Tenant Notifications Feed + POST /api/notifications/dispatch.',
        ],
      },
      {
        category: 'Firebase Security Rules Audit & Automated Verification',
        items: [
          'Hardened firestore.rules (independent security audit: 4/5 PASS) and storage.rules (5/5 PASS) closing 2-step update-to-delete audit bypasses, binding public contractor submissions strictly to active companies & link scope, scoping standard_user reactive_jobs queries to reporterUid, enforcing append-only tenant changelogs, and locking down Storage paths fail-closed.',
          'Added 9 new unit tests in src/utils/__tests__/jobLifecycleUpgrades.test.ts (146/146 unit tests passing), verified zero TypeScript errors, clean production build, and full 6-part live browser E2E QA in JAM College Demo Mode.',
        ],
      },
    ],
  },
  a0483e7: {
    version: 'v2.24.0',
    phase: 'Usability & Daily Triage',
    badge: 'Quick Create · Action Inbox · Morning Triage',
    type: 'enhancement',
    title: 'Universal + New Quick Create, Live Action Inbox Drawer & Inline Morning Triage on Home',
    summary:
      'Eliminated repetitive tab-switching for Estates Admins and Managers by adding a universal + New Quick Create menu and Live Action Inbox Bell in the top header alongside an inline "Needs Your Action Today" Morning Triage Queue directly beneath the Home KPI strip.',
    keyChanges: [
      {
        category: 'Universal + New Quick Create Menu & Live Action Inbox Bell (Option 1)',
        items: [
          'Upgraded the top-header + New dropdown (#header-quick-create-btn) with 1-click access to all 6 daily CAFM actions — Log Reactive Fault, Raise Contractor Callout, New Purchase Order, Sign Off PPM, Upload Certificate, and New Plant Asset — plus Personal Job and 24/7 Emergency Directory links, strictly RBAC-scoped.',
          'Added the Live Action Inbox Bell (#header-action-inbox-btn) with real-time pending/unread badge right beside + New.',
          'Built ActionInboxDrawer inside the standard SlideOverDrawer shell with All / Approvals / Alerts / Feed filter pills, Mark all read, and 1-click inline actions (Approve PO with Segregation of Duties governance validation, Inspect, Review Upload, Assign Now, Sign Off PPM, Send Renewal Link, Open Vault, and Restock PO).',
        ],
      },
      {
        category: 'Inline Morning Triage Queue on Home Dashboard (Option 2)',
        items: [
          'Mounted the "Needs Your Action Today" queue (#home-morning-triage) directly beneath the 4 KPI cards on the Home Overview, automatically scoped when clicking any Building Health card.',
          'Added All / Faults / PPMs / Approvals / Compliance filter pills and inline 1-click triage controls: inline engineer assignment dropdown + Assign on urgent/emergency faults, Sign Off PPM, View + Approve on pending Purchase Orders, Review & File on contractor uploads, Send Renewal Link / Open Vault on expiring compliance items, and a calm collapsed "All caught up" bar when zero urgent items exist.',
        ],
      },
      {
        category: 'Shared RBAC Engine & Verification',
        items: [
          'Built pure RBAC- and building-scoped triage engine (src/utils/actionInboxEngine.ts) ensuring zero commercial, PO, or renewal exposure to Standard Users or Engineers.',
          'Added unit test coverage in src/utils/__tests__/actionInboxEngine.test.ts (149/149 unit tests passing), verified zero TypeScript errors, clean production build, and full live browser E2E QA in JAM College Demo Mode.',
        ],
      },
    ],
  },
  '905ec47': {
    version: 'v2.25.0',
    phase: 'Executive UI & Navigation',
    badge: 'Light Sidebar Shell · 56px Top Bar · Visual Polish',
    type: 'enhancement',
    title: 'Expandable Light Sidebar Shell, Single 56px Top Utility Bar & Visual Polish',
    summary:
      'Unified the Estates CAFM application chrome into a minimalist high-contrast light executive shell (with full Dark Mode support), replacing the double-row dark header with a collapsible 256px/64px expandable sidebar, a single 56px top utility bar, a slim 36px Demo + RBAC ribbon, docked AI Helpdesk controls, and tightened Morning Triage interactions.',
    keyChanges: [
      {
        category: 'Expandable Collapsible Sidebar (256px Tree · 64px Icon Rail · Mobile Drawer)',
        items: [
          'Built SidebarNav (src/components/layout/SidebarNav.tsx) and sidebarNavigation.ts grouping every Estates CAFM module under collapsible Operations, Compliance & Suppliers, and Governance & Admin sections while honouring Navigation Customiser rules, RBAC permissions, and Super Admin gates.',
          'Added inline expandable sub-option trees with 1px guide lines deep-linking directly into Workstream Canvas, Connector Map, Paperwork Gate, All Assets, Asset 360° & Groups, QR Sticker Studio, Action Board, 52-Week Matrix, Calendar View, Kanban & Dispatch, Occupant QR Portal, Vendor Directory, Magic Link Inbox, Purchase Orders, Quotes & RFQs, and Spares & Stock.',
          'Added a 64px collapsed icon rail mode with hover flyout popovers (#sidebar-rail-flyout) for wide tables, plus an unobstructed 390px mobile slide-over drawer (#mobile-sidebar-drawer).',
        ],
      },
      {
        category: 'Single-Row 56px Top Utility Bar & Unified 36px Demo Ribbon',
        items: [
          'Refactored Header.tsx into a single-row 56px pure-white (and Dark Mode aware) utility bar featuring the current module title & count pill, Search (⌘K), one dark charcoal + New primary CTA, Action Inbox Bell, Data dropdown, compact ? Help menu (Standards, SOP, Guided Tour, Visual Manual, AI Helpdesk), Theme toggle, and Account / Impersonation menu.',
          'Consolidated the stacked Demo Sandbox and RBAC Role Preview bars into a single slim 36px ribbon in DemoShowcaseBanner.tsx, reclaiming ~130px of above-the-fold workspace.',
        ],
      },
      {
        category: 'Docked AI Helpdesk & Morning Triage Polish',
        items: [
          'Docked the AI Helpdesk trigger into the bottom of the sidebar and suppressed the bottom-right floating launcher pill on desktop so it never overlaps table rows or triage buttons (while preserving it on the sidebar-free Standard User Portal).',
          'Removed duplicated Board Pack and ⌘K buttons from HomeOverviewView.tsx, replaced MorningTriageQueue wide select + disabled Assign controls with a 1-click Assign ▾ popover, and fixed hard mid-word title slicing in actionInboxEngine.ts.',
          'Added 4 new unit tests in src/utils/__tests__/sidebarNavigation.test.ts (153/153 passing) and verified full desktop, Dark Mode, RBAC, and 390x844 mobile browser QA.',
        ],
      },
    ],
  },
  '4c2bd04': {
    version: 'v2.25.1',
    phase: 'Marketing & Helpdesk Docs',
    badge: '25 Live UX Screenshots · Action Inbox Showcase',
    type: 'enhancement',
    title: 'Refreshed Homepage & Helpdesk Screenshots for the Expandable Light Sidebar Shell',
    summary:
      'Recaptured 25 live 1440×900 desktop screenshots across every Estates CAFM module showing the new Expandable Light Sidebar Shell, Single 56px Top Utility Bar, Inline Morning Triage Queue, and Live Action Inbox Drawer — updating both the public marketing Homepage and the in-app Helpdesk & Guides manual.',
    keyChanges: [
      {
        category: '25 Refreshed Live Workspace Screenshots',
        items: [
          'Recaptured core workspace screenshots in public/screenshots/ including Home Overview, Command Palette, Customise Navigation, all 3 Connected Hub views, Asset Register, Asset 360° (Group, Auto-Grouping & Single Lifecycle), PPM Schedule, Reactive & Dispatch Desk/Timeline, Contractors, Certificate Vault, Compliance Audit Bundles, Job Costing POs & Quotes, Board Presentations Studio, Audit Trail, Risk & Compliance, My Jobs, and Data Hub.',
          'Added a new live capture (public/screenshots/action-inbox-drawer.png) showcasing the slide-over Action Inbox Bell & Drawer with Approvals, Alerts, and Feed filters.',
        ],
      },
      {
        category: 'Homepage Hero & In-App Helpdesk Manual Updates',
        items: [
          'Updated the Homepage hero showcase in EstatesLandingPage.tsx with the refreshed Home & Triage tab plus a dedicated Action Inbox showcase tab.',
          'Updated Helpdesk Sections 01 (Global Navigation) and 02 (Home Overview) in helpdeskKnowledgeBase.ts with the new Expandable Sidebar, 64px Icon Rail, + New ▾ Quick Create, Action Inbox Bell, Docked AI Helpdesk, and Morning Triage callouts & workflows.',
          'Verified all 44 Homepage images and Helpdesk screenshots render crisply with zero broken images and zero console errors (153/153 tests passing).',
        ],
      },
    ],
  },
  '118c07d': {
    version: 'v2.25.2',
    phase: 'Executive UI & Navigation',
    badge: 'Coloured Sidebar Icons · White Logo Tile',
    type: 'enhancement',
    title: 'Distinct Colour-Coded Sidebar Icons & Consistent Pure-White Brand Logo Tile',
    summary:
      'Enhanced sidebar scannability across both expanded (256px) and collapsed (64px) rail states by assigning every Estates CAFM module icon its own distinct, high-contrast colour and standardising the top-left company logo container onto a crisp pure-white tile.',
    keyChanges: [
      {
        category: 'Sidebar Icon Scannability & Brand Polish',
        items: [
          'Assigned unique light/dark-mode colours to all 17 sidebar module icons and bottom utilities in src/components/layout/SidebarNav.tsx (Blue Home, Indigo Connected Hub, Cyan Asset Register, Emerald PPM Schedule, Orange Reactive & Callouts, Violet My Jobs, Teal Certificate Vault, Green Job Costing & POs, Rose Audit Trail, Red Risk & Compliance, Sky Contractors, Amber Board Presentations, Fuchsia Helpdesk & Guides, Purple Data Hub, Slate Change Log, Lime Users & Backups, Pink Super Admin).',
          'Updated the Estates CAFM logo wrapper in SidebarNav.tsx to a consistent pure-white (#FFFFFF) tile with subtle 1px border in both expanded and collapsed sidebar modes.',
          'Verified 153/153 unit tests passing, 0 TypeScript errors, clean production build, and live browser visual QA across expanded and collapsed states.',
        ],
      },
    ],
  },
  '20295d6': {
    version: 'v2.26.0',
    phase: 'Compliance & Marketing Showcase',
    badge: 'SFG20 Document Vault · Legal Reminders · 28 Refreshed Screenshots',
    type: 'feature',
    title: 'SFG20 Compliance Folder Vault, Automated Legal Upload Reminders, /document-vault Page & 28 Refreshed Screenshots',
    summary:
      'Upgraded the Compliance Certificate & Document Vault into an SFG20-structured folder explorer with plain-English file guidance, 100% downloadable files & folder .zip archives, automated UK statutory upload reminders (synced into Home Morning Triage & Action Inbox), a dedicated /document-vault marketing page alongside Asset 360° & Visual Map, and 28 recaptured colour-sidebar screenshots across Homepage & Helpdesk.',
    keyChanges: [
      {
        category: 'SFG20 Compliance Folder Explorer & 100% Downloadable Files',
        items: [
          'Built src/utils/sfg20DocumentVault.ts organising all estate documents into 10 UK SFG20 folders (Fire & Life Safety, Gas & Boilers, Electrical & Fixed Wire, Water Hygiene & L8, Lifting & LOLER, HVAC & F-Gas, Asbestos & H&S, Contractors/RAMS/Insurance, POs/Quotes/Invoices, O&M Manuals/Warranties) with 3 live grouping modes (SFG20 Discipline, Building / Site, Document Type) and plain-English descriptions of every file.',
          'Built zero-dependency PKZIP archive builder (src/utils/simpleZip.ts) and src/utils/vaultDownloadHelpers.ts so 100% of files support 1-click Preview & Download (fetching exact binaries or generating branded SFG20 Compliance Record PDFs) plus 1-click Download Folder (.zip) and Download All (.zip) with an SFG20 CSV audit index and manifest.',
          'Upgraded DocumentVaultView.tsx and DocumentUploadModal.tsx with Split Folder Inspector (persistent left folder tree, inline drag-and-drop auto-filing, folder-level legal gap strip) and pre-filled Upload Certificate / Renewal workflows.',
        ],
      },
      {
        category: 'Automated SFG20 Legal Paperwork Reminders & Triage Sync',
        items: [
          'Added the SFG20 Legal Reminders tab cross-checking all SFG20 Red (Statutory) and Pink (Mandatory) assets, PPM regimes, certificates, and contractor Public Liability Insurance against a configurable 30d / 60d / 90d window with exact UK legislation citations, 1-click Upload Certificate pre-fill, Chase Contractor Magic Links, and landscape Legal Gap Report PDF export.',
          'Wired missing SFG20 Red statutory certificate gaps directly into Home Morning Triage (Compliance filter) and the Live Action Inbox Bell in src/utils/actionInboxEngine.ts.',
        ],
      },
      {
        category: 'Homepage 3-Pillar Showcase, /document-vault Page & 28 Refreshed Screenshots',
        items: [
          'Elevated Compliance Document Vault alongside Asset 360° and Visual Map across the Homepage header, Features dropdown, mobile drawer, 3-column Signature Brand Pillars grid, interactive 4-view homepage showcase, Modules Hub, footer, SEO metadata, and public/sitemap.xml, plus a dedicated /document-vault flagship page.',
          'Recaptured all 28 Homepage & Helpdesk desktop screenshots (1440×900 Light Mode) showcasing the colour-coded left sidebar icons, pure-white Estates CAFM logo tile, and updated Helpdesk Certificate Vault guide.',
          'Verified 157/157 unit tests passing (including 4 new SFG20 Vault & PKZIP tests), 0 TypeScript errors, clean production build, and live browser QA.',
        ],
      },
    ],
  },
  f0a9b7e: {
    version: 'v2.27.0',
    phase: 'Gold-Standard SFG20 Compliance',
    badge: '4-Colour SFG20 · Tailoring Register · BESA CSV Diff · Labour Forecast',
    type: 'compliance',
    title: 'Gold-Standard SFG20 Compliance Suite — 4-Colour Governance, Tailoring Register, BESA CSV Diff, Resource Planner & Closed-Loop Gate',
    summary:
      'Delivered the full 6-pillar UK SFG20 compliance governance suite: official 4-colour SFG20 criticality (Red Statutory, Pink Mandatory, Amber Optimal, Green Discretionary), SFG20 skill/competency mismatch checks, risk-justified regime tailoring register, SFG20 compliance tolerance windows & 7-day statutory certificate chase hold, Bring-Your-Own BESA SFG20 CSV importer with version diffing, 12-month In-House vs Contractor labour forecast, closed-loop statutory remedial re-test sign-off, and live Firestore rules support.',
    keyChanges: [
      {
        category: '4-Colour SFG20 Criticality, Tolerance Windows & Tailoring Register',
        items: [
          'Extended SFG20Tier across types, AssetRegimesPanel, HomeOverviewView, MaintenanceCompletionChart, cafmDataEngine, and firestore.rules to support the official 4-colour SFG20 model: Statutory (Red), Mandatory (Pink), Optimal (Amber), and Discretionary (Green).',
          'Built src/utils/sfg20ComplianceEngine.ts and src/components/compliance/Sfg20ComplianceHubView.tsx under Risk & Compliance (with sidebar sub-items for Risk Heatmap & KPIs, SFG20 Governance & Tailoring, and SFG20 Resource & Sign-Off).',
          'Added SFG20 Compliance Tolerance Window tracking (On Time, Within SFG20 Tolerance ±0–30d, Breached Statutory SLA, Open Remedials / Cert Hold) and a Tailoring & Deviation Register enforcing mandatory risk-assessment justification whenever Red/Pink regimes deviate from baseline frequency.',
        ],
      },
      {
        category: 'Bring-Your-Own BESA SFG20 CSV Importer & Statutory Certificate Chase Hold',
        items: [
          'Added a Bring-Your-Own BESA SFG20 Licence & Schedule CSV Importer (with downloadable template CSV & sample SFG20 v2027.01 preview) that diffs frequency, criticality, labour-hour, and version updates against active regimes and applies approved changes in 1 click without redistributing proprietary BESA text.',
          'Enhanced CompletePpmModal.tsx and ppmCompletion.ts with a 7-day "Awaiting Contractor Certificate" chase hold option that automatically surfaces a high-priority SFG20 Legal Reminder in the Document Vault and holds the Closed-Loop Gate open until the certificate is uploaded.',
        ],
      },
      {
        category: '12-Month SFG20 Labour Forecast, Skill-Set Competency & Closed-Loop Sign-Off',
        items: [
          'Built the 12-month stacked In-House Engineer vs Specialist Contractor man-hour forecast chart, 8 SFG20 Skill-Set capacity meters (Gas Safe, Electrical/18th Ed, L8 Water Hygiene, BAFE Fire, LOLER/LEIA Lift, F-Gas/HVAC, Asbestos/H&S, General/Caretaker) with automatic competency-gap alerts, Closed-Loop Statutory Remedial & Re-Test Sign-Off drawer, and 1-click SFG20 Audit Pack PDF export.',
          'Verified 161/161 unit tests passing (including 4 new SFG20 compliance engine test suites), 0 TypeScript errors, clean production build, and live browser QA across Light & Dark Mode.',
        ],
      },
    ],
  },
  '8ba6eae': {
    version: 'v2.28.0',
    phase: 'UK HSE Permits & Contractor Access Control',
    badge: 'Digital Permits-to-Work · 60-Min Fire-Watch · Reception QR Kiosk',
    type: 'feature',
    title: 'Digital Permits-to-Work (PTW), Zero-Hardware Reception QR Kiosk, Emergency Muster Roll, Homepage & Helpdesk Showcase',
    summary:
      'Replaced paper clipboard permits and standalone contractor sign-in subscriptions with an integrated UK HSE Permits-to-Work & Contractor Sign-In Gate: live automated Public Liability Insurance, RAMS, and CAR 2012 Asbestos verification, 60-minute Hot Works fire-watch countdowns, Dual Digital Signatures, automatic Vault PDF filing, 1-click Emergency Fire Muster Roll, Zero-Hardware Reception QR Kiosk, Firestore rules, Homepage showcase, and Helpdesk Section 17.',
    keyChanges: [
      {
        category: 'Permits-to-Work & Contractor Sign-In Gate Command Desk',
        items: [
          'Built src/utils/permitToWorkEngine.ts and src/components/permits/PermitsAndGateView.tsx under Contractors & Suppliers → Permits & Sign-In Gate with 4 live exception KPI cards (Contractors On Site Now, Active Permits-to-Work, Blocked at Gate, Hot Works Fire-Watch Active).',
          'Added Live On-Site & Gate Log with automated PLI/Accreditation/RAMS/Asbestos checks, red Blocked at Gate exception recovery (1-click Send Renewal Magic Link + Admin Override with mandatory audit justification), and 1-click Emergency Fire Muster Roll PDF & CSV export.',
          'Wired Blocked at Gate arrivals and active Hot Works Fire-Watch countdowns directly into Home Morning Triage and the Live Action Inbox Bell (src/utils/actionInboxEngine.ts).',
        ],
      },
      {
        category: 'Digital PTW Drawer (60-Min Hot Works Timer, Dual Signatures & Vault Auto-Filing)',
        items: [
          'Built src/components/permits/DigitalPermitDrawer.tsx supporting 6 UK HSE high-risk permit types (Hot Works, Working at Height, Electrical Isolation LOTO, Confined Space, Roof Access, Excavation) with clickable Lifecycle Chain, Fire Alarm Panel Zone isolation logging, mandatory CAR 2012 Asbestos warning acknowledgement, and live ticking 60-minute post-work Fire-Watch timer.',
          'Added Dual Digital Signatures (Issuing Estates Officer + Accepting Competent Person with interactive signature canvas), branded A4 Permit PDF export, automatic filing into the SFG20 Document Vault (Asbestos & H&S folder), and immutable Firestore security rules (permits_to_work & contractor_site_visits).',
        ],
      },
      {
        category: 'Zero-Hardware Reception QR Kiosk, Homepage Showcase & Helpdesk Section 17',
        items: [
          'Built src/components/permits/ReceptionQrKioskModal.tsx with scannable reception QR code, printable A4 Reception QR Poster, zero-login Mobile Contractor Arrival Gate, Digital Site Pass issuance, and 1-tap Sign Out auto-logging verified site hours back to linked Reactive Jobs.',
          'Added 3 live 1440×900 Light Mode screenshots to public/screenshots/, updated the Homepage Hero carousel + dedicated interactive 3-view Permits & Sign-In Gate showcase section, and added Helpdesk Section 17 documenting every button and workflow (indexed for Gemini AI Helpdesk Q&A).',
          'Verified 164/164 unit tests passing (including 3 new PTW & Gate engine suites), 0 TypeScript errors, clean production build, and live browser QA across all 3 screens.',
        ],
      },
    ],
  },
  '93402f5': {
    version: 'v2.29.0',
    phase: 'Contractor Attendance & Commercial Spend Control',
    badge: 'On-Site Log · Monthly/Yearly Visual Guide · Quotes & POs',
    type: 'feature',
    title: 'Admin & Manager Contractor On-Site Log, Monthly/Yearly Visual Attendance Guide & Commercial Quote/PO Tie-In',
    summary:
      'Added a dedicated Admin & Manager On-Site Log & Cost Guide under Contractors & Suppliers showing exactly who is on site, when they attended, and where they worked across Monthly (day-by-day) and Yearly (12-month Jan–Dec) visual guides tied directly into Contractor Profiles, Quotes, Purchase Orders, and Invoiced Costs.',
    keyChanges: [
      {
        category: 'Contractor On-Site Log & Commercial Cost Guide (Admin & Manager)',
        items: [
          'Built src/utils/contractorAttendanceEngine.ts and src/components/contractors/ContractorOnSiteLedgerView.tsx under Contractors & Suppliers → On-Site Log & Cost Guide (RBAC-gated to Admin and Manager roles via sidebarNavigation.ts and App.tsx).',
          'Added 4 executive KPI cards (Period Sign-Ins, Verified On-Site Hours + effective £/hr, PO Spend Tied to Visits with Quoted vs. PO vs. Invoiced variance alerts, and Unlinked Visits / Gate Alerts).',
          'Built interactive Monthly (Days 1–31 with clickable Active Days chips) and Yearly (12-Month Jan–Dec paired Visits vs. PO Spend £) visual guides plus a Building & Zone Presence breakdown card.',
        ],
      },
      {
        category: 'Commercial Quote → PO → Invoiced Alignment & Exports',
        items: [
          'Integrated shared CostBreakdownBar (PPM Maintenance vs. Reactive Repairs vs. Spares & Parts) alongside a 3-way Quote → PO → Invoiced Commercial Tracker and 12-month Contractor Presence & Spend Matrix.',
          'Built chronological Who / When / Where & Commercial Log table with clickable Contractor Passport, Asset, Permit, Quote, and PO chips, 1-click "+ Raise PO" prefilled directly from unlinked visits, plus CSV and A4 Landscape PDF exports.',
        ],
      },
      {
        category: 'Tight Integration Across Contractors & Suppliers',
        items: [
          'Added clickable live "On Site Now (X YTD)" and "X visits YTD" pills to Vendor Directory cards (ContractorsView.tsx) and a dedicated 12-month On-Site Sign-In Attendance card inside ContractorPassportModal.tsx.',
          'Added a quick "Monthly / Yearly Log & Spend" button in PermitsAndGateView.tsx, enriched Demo Mode with realistic 12-month historical sign-in visits, and verified 166/166 unit tests passing with live browser QA.',
        ],
      },
    ],
  },
  '34ed429': {
    version: 'v2.30.0',
    phase: 'End-to-End Job Lifecycle Visibility',
    badge: '7-Stage Job Pipeline · Homepage & Helpdesk Screenshots',
    type: 'feature',
    title: '7-Stage Visual Job Lifecycle Pipeline (Live Collections), Homepage Showcase & Helpdesk Visual Guide Update',
    summary:
      'Launched the Visual Job Lifecycle Pipeline — End-to-End Tracker as the flagship default view under Reactive & Callouts, joining all live tenant collections across 7 connected operational, safety, and commercial stages, paired with live 1440×900 Light Mode screenshots across the Main Landing Page and Helpdesk Knowledge Base.',
    keyChanges: [
      {
        category: '7-Stage Visual Job Lifecycle Pipeline (Live Collections)',
        items: [
          'Built src/utils/jobLifecyclePipelineEngine.ts and src/components/reactive/VisualJobLifecyclePipelineView.tsx joining live reactiveJobs, callouts, personalJobs, quotes, purchaseOrders, permitsToWork, contractorSiteVisits, complianceDocuments, assets, and contractors in real time.',
          'Added the interactive 7-step Hero Progress Stepper (1. Reported QR → 2. In-House Triage → 3. Quotes Compared → 4. PO Approved £ → 5. Gate & PTW → 6. Cert & Vault → 7. Invoiced & Paid) with live ticking 60-min Hot Works Fire-Watch badges, rose-red Blocked at Gate highlights, and clickable stage circles.',
          'Built the multi-row Live Swimlane Table with compact 7-node milestone bars, Owner pills, Paperwork readiness (RAMS / PTW / CERT / PO), Value (£ / Pending PO / In-House), All | In-House | Contractor | Exceptions | Completed tabs, 25-row pagination, CSV export, and 1-click context-aware Next Action buttons.',
        ],
      },
      {
        category: 'Homepage & Helpdesk Live Screenshots',
        items: [
          'Captured spotless 1440×900 Light Mode screenshots (public/screenshots/job-lifecycle-pipeline.png and public/screenshots/contractor-onsite-ledger.png) and featured them across the Main Landing Page Hero Carousel, Unified Visual Architecture showcase, and 4-slide Permits & Contractor Sign-In Gate showcase.',
          'Updated Helpdesk Section 5 (Reactive & Callouts) and Section 17 (Permits & Sign-In Gate) in src/data/helpdeskKnowledgeBase.ts with both live screenshots, numbered callouts, and full button guides indexed for Gemini AI Helpdesk Q&A.',
          'Verified 167/167 unit tests passing, 0 TypeScript errors, clean production build, and live browser QA.',
        ],
      },
    ],
  },
  a910c76: {
    version: 'v2.31.0',
    phase: 'Site-Wide Visual Pipelines',
    badge: 'All 6 Modules · Single & Grouped Assets',
    type: 'feature',
    title: 'Full Site-Wide Visual Lifecycle Pipeline Rollout (Single & Grouped Assets), Home Launchpad & Homepage/Helpdesk Screenshots',
    summary:
      'Extended the Hero Connected Stepper + Multi-Row Milestone Swimlane Table + 1-Click Next Action visual pipeline architecture across every core module of Estates CAFM—unifying Single Assets and Grouped Assets across PPM Schedules, Quotes & POs, Certificate Vault, Contractors & Sign-In Gate, Asset Register, My Jobs, and Home Overview—paired with 4 live 1440×900 Light Mode screenshots on the Homepage and Helpdesk.',
    keyChanges: [
      {
        category: 'Shared Visual Pipeline Component & 6 Module Engines',
        items: [
          'Built reusable src/components/shared/VisualLifecyclePipeline.tsx supporting 4, 5, 6, and 7-stage Hero Connected Stepper cards, Multi-Row Swimlane tables with segmented exception filters, 25-row pagination, single-line group chips, and RFC 4180 CSV export.',
          'Built pure engine src/utils/siteWideVisualPipelines.ts with full Single Asset and Grouped Asset resolution (Explicit Groups + Same-Name Site Sets) across all 6 modules: 6-stage SFG20 PPM Pipeline, 6-stage Commercial Quote & PO Pipeline (with multi-asset cost splits & 3-way match variance alerts), 5-stage Statutory Compliance Vault Pipeline, 5-stage Contractor Access & PTW Pipeline, 5-stage Asset & Grouped Plant Lifecycle Pipeline, and 4-stage In-House My Jobs Pipeline.',
          'Added 6 unit tests in src/utils/__tests__/siteWideVisualPipelines.test.ts bringing the full suite to 173/173 passing.',
        ],
      },
      {
        category: 'Site-Wide Module Integration & Home Launchpad',
        items: [
          'Wired Visual Pipeline views cleanly alongside every existing tab/view in MonthlyPpmScheduleView.tsx, JobCostingView.tsx, DocumentVaultView.tsx, PermitsAndGateView.tsx, AssetTable.tsx, and PersonalJobTrackerView.tsx while preserving 100% of existing views, tenant isolation, and RBAC rules.',
          'Added a compact 6-tile Site-Wide Visual Lifecycle Pipelines launchpad strip to Home Overview (VisualHomeOverview.tsx) with live active counts, exception dots, and 1-click navigation straight into each module pipeline.',
        ],
      },
      {
        category: 'Homepage & Helpdesk Live Screenshots',
        items: [
          'Captured 4 verified 1440×900 Light Mode screenshots (ppm-visual-pipeline.png, commercial-po-pipeline.png, compliance-vault-pipeline.png, asset-lifecycle-pipeline.png) with zero horizontal clipping and zero console errors.',
          'Featured all 4 live screenshots across EstatesLandingPage.tsx (Hero Preview Tabs, Unified Visual Architecture showcase, Asset 360° showcase, and Document Vault showcase) and embedded them with numbered callouts in src/data/helpdeskKnowledgeBase.ts (Asset Register, PPM Schedule, Certificate Vault, and Job Costing & POs).',
        ],
      },
    ],
  },
  aab8329: {
    version: 'v2.32.0',
    phase: 'White-Label Company Branding',
    badge: 'Onboarding Step 2 · Users & Branding · Live White-Label',
    type: 'feature',
    title: 'White-Label Company Logo & Brand Customisation (Onboarding Step 2, Users & Branding Studio, Branded Staff Welcome Cards, Portals & PDFs)',
    summary:
      'Delivered end-to-end tenant-scoped white-label Company Logo & Brand Customisation across self-serve onboarding, Users & Backups administration, the Workspace Sidebar, Top Utility Bar, Staff Sign-In modal, Branded Staff Welcome Cards, Public QR Fault Portal, Reception Contractor Gate, Contractor Magic Link Portal, and exported Purchase Order & Board Compliance Pack PDFs—paired with 2 live 1440×900 Light Mode screenshots on the Homepage and Helpdesk.',
    keyChanges: [
      {
        category: 'Branding Engine, Security Rules & Unit Tests',
        items: [
          'Added CompanyBrandingConfig on CompanyRecord (src/types.ts), pure branding engine (src/utils/companyBranding.ts) with 6 executive colour swatches, custom hex normalisation, live WCAG AA/AAA contrast verification, client-side logo resizer/compressor (PNG/WebP/SVG), and :root CSS custom properties.',
          'Updated firestore.rules to permit Company Admins to save tenant-scoped branding on /companies/{companyId} via updateCompanyBrandingInCloud without modifying billing fields.',
          'Added 6 unit tests in src/utils/__tests__/companyBranding.test.ts bringing the full suite to 179/179 passing.',
        ],
      },
      {
        category: 'Onboarding Step 2 & Users & Branding Studio',
        items: [
          'Built reusable split-screen src/components/shared/CompanyBrandingCustomizer.tsx featuring logo upload onto a crisp #FFFFFF tile, executive colour swatches, WCAG contrast pill, Workspace Display Name, PO Prefix, PDF footer, scope switches, and real-time miniature preview of Sidebar, Staff Sign-In & QR Portal, and PO PDF letterhead.',
          'Upgraded CompanyOnboardingWizardModal.tsx to 5 steps (Company → Logo & Branding → Team & Seats → Estate Setup → Review & Pay) and forwarded branding in startSelfServeCompanySignupApi.',
          'Added Team & Users | Company Logo & Branding tab switcher and Branded Staff Welcome & Sign-In Handover Cards (auto-opened on user creation and via row Invite Card action with Copy Branded Invite & Open in Email) inside UserManagementView.tsx.',
        ],
      },
      {
        category: 'Site-Wide Live White-Labelling, Homepage & Helpdesk',
        items: [
          'Wired live tenant branding across SidebarNav.tsx (pure #FFFFFF white logo tile in both collapsed and expanded states plus active left accent bar while keeping SFG20 amber/red alerts locked), Header.tsx (+ New CTA), GoogleSignInPromptModal.tsx, ReceptionQrKioskModal.tsx, ContractorMagicLinkPage.tsx, purchaseOrderPdf.ts, boardPackPdfGenerator.ts, and synced Public QR Fault Portal branding via saveTenantBranding.',
          'Captured 2 verified 1440×900 Light Mode screenshots (company-branding-studio.png and onboarding-branding-wizard.png), added a dedicated White-Label Company Logo & Brand Customisation showcase section + Hero Preview tab to EstatesLandingPage.tsx, and documented all buttons and workflows in src/data/helpdeskKnowledgeBase.ts.',
        ],
      },
    ],
  },
};

function parsePrNumber(subject) {
  const match = subject.match(/\(#(\d+)\)\s*$/);
  return match ? Number(match[1]) : undefined;
}

function cleanCommitTitle(subject) {
  return subject
    .replace(/\s*\(#\d+\)\s*$/, '')
    .replace(/^(feat|fix|refactor|perf|chore|docs|style|test)(\([^)]+\))?:\s*/i, '')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function inferReleaseType(subject) {
  const lower = subject.toLowerCase();
  if (/^fix(\(|:)|\bfix\b|\bbug\b|\bhotfix\b/.test(lower)) return 'fix';
  if (/\bsecurity\b|\bcompliance\b|\brules\b|\bsfg20\b|\bstatutory\b|\bvault\b|\bsession\b/.test(lower)) {
    return 'compliance';
  }
  if (/^feat(\(|:)|\bphase\s+\d+\b|\bbuild\b|\badd\b/.test(lower)) return 'feature';
  return 'enhancement';
}

function inferPhaseLabel(subject) {
  const phaseMatch = subject.match(/\b(Phase\s+\d+)\b/i);
  if (phaseMatch) return phaseMatch[1].replace(/^phase/i, 'Phase');
  const scopeMatch = subject.match(/^[a-z]+\(([^)]+)\):/i);
  if (scopeMatch) {
    return scopeMatch[1]
      .split(/[-_]/g)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  return 'Platform Update';
}

function buildAutoEntryFromGit(commit, indexAfterCurated) {
  const prNumber = parsePrNumber(commit.subject);
  const type = inferReleaseType(commit.subject);
  const phase = inferPhaseLabel(commit.subject);
  const title = cleanCommitTitle(commit.subject) || commit.subject;

  const bodyLines = (commit.body || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter((line) => line.length > 0 && !/^co-authored-by:/i.test(line));

  let touchedFilesSummary = [];
  try {
    const rawFiles = execSync(`git show --pretty="" --name-only ${commit.fullHash}`, {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const files = rawFiles
      .split(/\r?\n/)
      .map((f) => f.trim())
      .filter((f) => f && f !== 'src/data/generatedReleaseChangelog.ts');
    if (files.length > 0) {
      const shown = files.slice(0, 6);
      const extra = files.length > 6 ? ` (+${files.length - 6} more files)` : '';
      touchedFilesSummary = [`Updated ${files.length} file${files.length === 1 ? '' : 's'}: ${shown.join(', ')}${extra}.`];
    }
  } catch {
    // Ignore git stat failure
  }

  const keyItems = bodyLines.length > 0 ? bodyLines.slice(0, 8) : [title];
  const keyChanges = [
    {
      category: 'Automated Release Notes',
      items: keyItems,
    },
  ];
  if (touchedFilesSummary.length > 0) {
    keyChanges.push({
      category: 'Modified Files',
      items: touchedFilesSummary,
    });
  }

  return {
    version: prNumber ? `v2.${1 + indexAfterCurated}.0` : `v2.1.${indexAfterCurated}`,
    date: commit.date,
    title,
    badge: prNumber ? `${phase} · PR #${prNumber}` : `${phase} · Auto-Logged`,
    type,
    summary: bodyLines[0] || `${title} (automatically captured from repository history).`,
    phase,
    ...(prNumber ? { prNumber } : {}),
    commitHash: commit.shortHash,
    source: 'git_auto',
    keyChanges,
  };
}

function readGitCommitsFromPhase1() {
  try {
    const rangeCheck = execSync(`git rev-parse --verify ${PHASE_1_COMMIT}`, {
      cwd: ROOT_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (!rangeCheck) return null;

    const raw = execSync(
      `git log --reverse --format="%H%x1f%h%x1f%ad%x1f%s%x1f%b%x1e" --date=short ${PHASE_1_COMMIT}^..HEAD`,
      {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 10 * 1024 * 1024,
      }
    );

    return raw
      .split('\x1e')
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => {
        const [fullHash, shortHash, date, subject, body = ''] = chunk.split('\x1f');
        return {
          fullHash: (fullHash || '').trim(),
          shortHash: (shortHash || '').trim(),
          date: (date || '').trim(),
          subject: (subject || '').trim(),
          body: (body || '').trim(),
        };
      })
      .filter((c) => c.shortHash && c.subject);
  } catch {
    return null;
  }
}

function buildReleaseList() {
  const gitCommits = readGitCommitsFromPhase1();

  // If .git is unavailable (e.g. zip/shallow build container), preserve existing generated file if present
  if (!gitCommits || gitCommits.length === 0) {
    if (fs.existsSync(OUTPUT_FILE)) {
      console.log('[changelog:sync] Git history unavailable; keeping committed generatedReleaseChangelog.ts');
      return null;
    }
    // Fallback to curated list in chronological order then reversed
    return Object.entries(CURATED_RELEASES)
      .map(([shortHash, meta]) => ({
        ...meta,
        date: '2026-12-27',
        commitHash: shortHash,
        source: 'curated',
      }))
      .reverse();
  }

  const chronologicalEntries = [];
  let autoIndex = 0;

  for (const commit of gitCommits) {
    const curated = CURATED_RELEASES[commit.shortHash];
    if (curated) {
      chronologicalEntries.push({
        version: curated.version,
        date: commit.date,
        title: curated.title,
        badge: curated.badge,
        type: curated.type,
        summary: curated.summary,
        phase: curated.phase,
        ...(curated.prNumber ? { prNumber: curated.prNumber } : {}),
        commitHash: commit.shortHash,
        source: 'curated',
        keyChanges: curated.keyChanges,
      });
    } else {
      // Skip noise commits that only regenerate the changelog itself or duplicate merge wrappers
      if (/^chore\(changelog\):/i.test(commit.subject)) continue;
      if (/^Merge pull request #\d+/i.test(commit.subject)) continue;
      autoIndex += 1;
      chronologicalEntries.push(buildAutoEntryFromGit(commit, autoIndex));
    }
  }

  // Return newest first
  return chronologicalEntries.reverse();
}

const releases = buildReleaseList();
if (releases) {
  const fileContent = `/* eslint-disable */
// AUTO-GENERATED by scripts/generate-release-changelog.mjs
// Captures all Estates CAFM software changes from Phase 1 (${PHASE_1_COMMIT}) onwards.
// Automatically refreshed on every \`npm run dev\` / \`npm run build\`.

import type { AppChangeLogEntry } from '../types';

export const GENERATED_RELEASE_CHANGELOG: AppChangeLogEntry[] = ${JSON.stringify(releases, null, 2)};
`;

  const existing = fs.existsSync(OUTPUT_FILE) ? fs.readFileSync(OUTPUT_FILE, 'utf8') : null;
  if (existing !== fileContent) {
    fs.writeFileSync(OUTPUT_FILE, fileContent, 'utf8');
    console.log(
      `[changelog:sync] Wrote ${releases.length} Phase 1+ release entries to src/data/generatedReleaseChangelog.ts`
    );
  } else {
    console.log(`[changelog:sync] Up to date (${releases.length} Phase 1+ release entries).`);
  }
}
