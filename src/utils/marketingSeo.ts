import {
  getMarketingModuleBySlug,
  routeToPath,
  type MarketingModuleSlug,
  type MarketingRoute,
} from '../components/marketing/marketingRoutes';

export const SITE_ORIGIN = 'https://estatescafm.com';
export const SITE_BRAND = 'Estates CAFM';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/screenshots/connected-hub-workstreams.png`;
export const DEFAULT_OG_IMAGE_ALT =
  'Estates CAFM lightweight UK CAFM software workspace showing connected SFG20 PPMs, reactive maintenance jobs, purchase orders, and statutory compliance certificates';

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export const HOMEPAGE_FAQS: SeoFaqItem[] = [
  {
    question: 'What is Estates CAFM and who is it designed for?',
    answer:
      'Estates CAFM is a lightweight UK Computer-Aided Facilities Management (CAFM) platform built for small-to-medium maintenance teams, schools, colleges, charities, care groups, and commercial estates. It replaces spreadsheets and slow legacy CAFM suites with fast SFG20 PPM scheduling, reactive maintenance tracking, asset registers, and statutory compliance.',
  },
  {
    question: 'Does Estates CAFM support UK SFG20 PPM scheduling and statutory compliance?',
    answer:
      'Yes. Estates CAFM aligns planned preventative maintenance (PPM) regimes with UK SFG20 statutory tiers (Red Statutory, Pink Mandatory, Amber Optimal, and Green Discretionary), BSRIA risk scoring, HSE L8 Legionella controls, BS 5839 fire safety, CP15 gas safety, LOLER, and EICR compliance tracking.',
  },
  {
    question: 'How quickly can a small maintenance team go live?',
    answer:
      'Most UK estates teams import their existing Excel or CSV asset register, configure buildings and 6-digit engineer PINs, and go live within days—not the 3-to-6-month consultant-led roll-outs typical of legacy enterprise CAFM software.',
  },
  {
    question: 'How does Estates CAFM pricing work in GBP?',
    answer:
      'Estates CAFM uses transparent per-seat GBP pricing with all core CAFM modules included—covering Asset Register, Asset 360°, SFG20 PPM Scheduling, Reactive Maintenance, Certificate Vault, Purchase Orders, and Contractor Portal—with flexible seat adjustments and no hidden implementation consultant fees.',
  },
  {
    question: 'Can engineers complete jobs and checklists on mobile phones without complex training?',
    answer:
      'Yes. Field engineers sign in with a 6-digit PIN on the installable mobile Progressive Web App (PWA), scan QR codes, log before-and-after photos, complete digital SFG20 checklists, and close jobs in a few taps—even in low-signal plant rooms with offline sync queueing.',
  },
  {
    question: 'How is our estate data secured and backed up?',
    answer:
      'Every organisation runs inside a strictly isolated multi-tenant workspace enforced by server-side security rules, single-session login protection, an immutable compliance audit trail, and 3 rolling self-service full-database backups downloadable in JSON format anytime.',
  },
];

export const DEDICATED_FAQ_PAGE_ITEMS: SeoFaqItem[] = [
  {
    question: 'Does Estates CAFM support SFG20 maintenance schedules?',
    answer:
      'Yes. Estates CAFM is built around UK planned preventative maintenance (PPM) workflows and supports SFG20-aligned task scheduling. You can map maintenance frequencies and asset-specific tasks directly to your asset register, using clear criticality cues—such as Red for statutory, Pink for mandatory, Amber for optimal, and Green for discretionary tasks—so your team focuses on high-risk obligations first. (Note: Organisations using live SFG20 library updates will still need an active SFG20 licence from BESA.)',
  },
  {
    question: 'How does Estates CAFM help with UK statutory compliance and audits?',
    answer:
      'Estates CAFM keeps statutory compliance logs, certificates, and asset histories together in one auditable record. Rather than digging through spreadsheets or shared drives during an inspection, you can track key UK requirements—including Legionella (L8) water hygiene monitoring, gas safety checks, fixed-wire (EICR) and PAT testing, fire alarm/emergency lighting tests, and LOLER inspections—directly against each asset, with automatic due-date visibility and remedial follow-ups.',
  },
  {
    question: 'Is it easy for field engineers to use on mobile without heavy training?',
    answer:
      'Yes. Unlike traditional legacy CAFM systems that bury basic tasks behind cluttered menus, Estates CAFM uses a clean, mobile-friendly interface designed specifically for field engineers on the move. Engineers can view assigned reactive or PPM jobs, update statuses, add notes, and close tasks in just a few taps—requiring minimal training and no bloated desktop software.',
  },
  {
    question: 'How much does Estates CAFM cost, and are there long-term enterprise contracts?',
    answer:
      'Estates CAFM uses straightforward, transparent per-seat pricing in GBP with no hidden setup fees or lengthy, locked-in enterprise quotes. You only pay for the users you need, making it practical for small-to-medium maintenance teams, schools, colleges, and single- or multi-site estates that want modern CAFM capabilities without enterprise-level budgets.',
  },
  {
    question: 'Do we need to migrate everything at once to get started?',
    answer:
      'No. You can start small and get value quickly. Most teams begin by importing their core asset register, setting up priority statutory PPM schedules, and logging reactive maintenance tickets—then expanding workflows at their own pace. Because there is no heavy IT rollout or months-long onboarding project, you can typically get your team up and running in days rather than months.',
  },
];

export interface MarketingSeoMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImage: string;
  ogImageAlt: string;
  ogType: 'website';
  jsonLd: Record<string, unknown>[];
}

export function buildSoftwareApplicationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Estates CAFM',
    alternateName: 'Estates CAFM UK Facilities Management Software',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Computer-Aided Facilities Management (CAFM) & CMMS',
    operatingSystem: 'Web, iOS, Android (Progressive Web App)',
    url: `${SITE_ORIGIN}/`,
    image: DEFAULT_OG_IMAGE,
    inLanguage: 'en-GB',
    description:
      'Lightweight UK CAFM software for estates and small-to-medium maintenance teams. Unifies SFG20 PPM scheduling, reactive maintenance tracking, asset registers, statutory compliance certificates, and purchase order costing.',
    areaServed: {
      '@type': 'Country',
      name: 'United Kingdom',
    },
    offers: {
      '@type': 'Offer',
      price: '166',
      priceCurrency: 'GBP',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: '166',
        priceCurrency: 'GBP',
        unitText: 'per user per month',
        billingDuration: 'P1M',
      },
      availability: 'https://schema.org/InStock',
      url: `${SITE_ORIGIN}/pricing`,
    },
    featureList: [
      'SFG20 Planned Preventative Maintenance (PPM) Scheduling',
      'Reactive Maintenance Tracking & QR Fault Portal',
      'UK Asset Register & Asset 360° Lifecycle Costing',
      'Statutory Compliance Vault (HSE L8, BS 5839, CP15, LOLER, EICR)',
      'Visual Map & Multi-Asset Purchase Order Cost Splits',
      'Mobile Engineer PWA with 6-Digit PIN Access',
    ],
  };
}

export function buildFaqPageSchema(faqs: SeoFaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function buildBreadcrumbSchema(
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_ORIGIN}${item.path}`,
    })),
  };
}

const MODULE_SEO_TITLES: Record<MarketingModuleSlug, { title: string; description: string }> = {
  'home-overview': {
    title: 'Estate Building Health Hub | Estates CAFM',
    description:
      'Monitor multi-building PPM compliance rings, expiring statutory certificates, open breakdowns, and Cmd+K search in Estates CAFM.',
  },
  'asset-register': {
    title: 'UK Plant & Asset Register Software | Estates CAFM',
    description:
      'Track building plant, BSRIA risk scores, smart same-name asset groups, and slide-over asset passports in Estates CAFM.',
  },
  'ppm-schedule': {
    title: '52-Week SFG20 PPM Schedule | Estates CAFM',
    description:
      'Run multi-frequency SFG20 PPM regimes with interactive task checklists, numeric readings, and automated roll-overs in Estates CAFM.',
  },
  'certificate-vault': {
    title: 'Statutory Certificate Vault UK | Estates CAFM',
    description:
      'Store and verify CP15, LOLER, HSE L8, BS 5839, EICR, insurance, and RAMS documents with 30-day expiry alerts in Estates CAFM.',
  },
  'job-costing': {
    title: 'Job Costing & Purchase Orders | Estates CAFM',
    description:
      'Compare contractor quotes side by side, issue UK VAT Purchase Orders, split multi-asset costs, and reconcile invoices in Estates CAFM.',
  },
  'contractor-portal': {
    title: 'Zero-Login Contractor Magic Portal | Estates CAFM',
    description:
      'Send secure magic links so UK contractors upload RAMS, quotes, compliance certificates, and invoices straight into Estates CAFM.',
  },
  'reactive-qr': {
    title: 'QR Fault Portal & Reactive Kanban | Estates CAFM',
    description:
      'Capture occupant breakdowns via QR codes, dispatch engineers on a visual Kanban board, and track live SLAs in Estates CAFM.',
  },
  'contractors-callouts': {
    title: 'Contractor Directory & Call-Outs | Estates CAFM',
    description:
      'Manage UK contractor contracts, renewal expiry alerts, trade accreditations, and unified asset call-out histories in Estates CAFM.',
  },
  'audit-trail': {
    title: 'Immutable CAFM Audit Trail | Estates CAFM',
    description:
      'Maintain a tamper-evident maintenance log and export SHA-256 compliance audit bundles for UK inspectors in Estates CAFM.',
  },
  'risk-compliance': {
    title: 'BSRIA Risk & Board Compliance Pack | Estates CAFM',
    description:
      'Score plant criticality using BSRIA methodology and generate 1-click monthly governor and board compliance packs in Estates CAFM.',
  },
};

export function getMarketingSeoMetadata(route: MarketingRoute): MarketingSeoMetadata {
  const path = routeToPath(route);
  const canonicalUrl = `${SITE_ORIGIN}${path}`;

  switch (route.kind) {
    case 'home':
      return {
        title: 'Estates CAFM | Lightweight UK CAFM & SFG20 Software',
        description:
          'Lightweight UK CAFM software for estates teams. SFG20 PPM scheduling, reactive maintenance tracking, asset register & statutory compliance.',
        canonicalUrl,
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: DEFAULT_OG_IMAGE_ALT,
        ogType: 'website',
        jsonLd: [buildSoftwareApplicationSchema(), buildFaqPageSchema(HOMEPAGE_FAQS)],
      };

    case 'seo-ppm-scheduling':
      return {
        title: 'SFG20 PPM Scheduling Software UK | Estates CAFM',
        description:
          'Automate SFG20 planned preventative maintenance with 52-week compliance matrices, digital checklists, and frequency roll-overs in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/ppm-schedule.png`,
        ogImageAlt:
          'Estates CAFM 52-week SFG20 PPM scheduling board showing statutory regimes, compliance badges, and checklist sign-off',
        ogType: 'website',
        jsonLd: [
          buildSoftwareApplicationSchema(),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'SFG20 PPM Scheduling', path: '/features/ppm-scheduling' },
          ]),
        ],
      };

    case 'seo-reactive-maintenance':
      return {
        title: 'Reactive Maintenance Tracking UK | Estates CAFM',
        description:
          'Track breakdowns from QR fault report to engineer sign-off with live Kanban dispatch, mobile 6-digit PIN access, and SLA alerts in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/reactive-dispatch.png`,
        ogImageAlt:
          'Estates CAFM reactive maintenance tracking Kanban board showing reported, in-progress, and completed jobs with SLA badges',
        ogType: 'website',
        jsonLd: [
          buildSoftwareApplicationSchema(),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Reactive Maintenance Tracking', path: '/features/reactive-maintenance' },
          ]),
        ],
      };

    case 'seo-compliance-asset-register':
      return {
        title: 'UK Asset Register & Statutory Compliance | Estates CAFM',
        description:
          'Manage UK plant assets, SFG20 tiers, HSE L8, BS 5839, CP15, LOLER & EICR certificates with expiry alerts and audit packs in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/certificate-vault.png`,
        ogImageAlt:
          'Estates CAFM statutory compliance vault and UK asset register displaying verified certificates and 30-day expiry alerts',
        ogType: 'website',
        jsonLd: [
          buildSoftwareApplicationSchema(),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            {
              name: 'Compliance & Asset Register',
              path: '/features/compliance-asset-register',
            },
          ]),
        ],
      };

    case 'seo-small-teams':
      return {
        title: 'CAFM for Small Maintenance Teams UK | Estates CAFM',
        description:
          'Lightweight CAFM software built for small UK estates, colleges, schools & charities. Go live in days without consultants or enterprise bloat.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/home-overview.png`,
        ogImageAlt:
          'Estates CAFM home dashboard tailored for small UK maintenance teams with building compliance rings and daily priorities',
        ogType: 'website',
        jsonLd: [
          buildSoftwareApplicationSchema(),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Small Maintenance Teams', path: '/solutions/small-maintenance-teams' },
          ]),
        ],
      };

    case 'seo-vs-legacy-cafm':
      return {
        title: 'Estates CAFM vs Legacy CAFM Systems | UK Alternative',
        description:
          'Compare Estates CAFM against traditional legacy CAFM software on setup time, mobile usability, SFG20 compliance, and transparent UK pricing.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/connected-hub-workstreams.png`,
        ogImageAlt:
          'Estates CAFM lightweight modern workspace compared against slow traditional legacy CAFM systems',
        ogType: 'website',
        jsonLd: [
          buildSoftwareApplicationSchema(),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Estates CAFM vs Legacy CAFM', path: '/vs/legacy-cafm' },
          ]),
        ],
      };

    case 'seo-pricing':
      return {
        title: 'Transparent UK CAFM Pricing (GBP) | Estates CAFM',
        description:
          'Clear GBP per-seat pricing for Estates CAFM. All core CAFM, SFG20 PPM, reactive tracking, asset register, and compliance tools included.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/connected-hub-paperwork-gate.png`,
        ogImageAlt:
          'Estates CAFM transparent UK GBP pricing plans with all 10 facilities management modules included',
        ogType: 'website',
        jsonLd: [
          buildSoftwareApplicationSchema(),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Pricing', path: '/pricing' },
          ]),
        ],
      };

    case 'seo-faq':
      return {
        title: 'Estates CAFM FAQ | UK CAFM, SFG20 & Pricing Questions',
        description:
          'Answers for UK facilities managers on Estates CAFM: SFG20 PPM schedules, statutory compliance, mobile engineer UX, GBP pricing & fast setup.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/home-overview.png`,
        ogImageAlt:
          'Estates CAFM FAQ covering UK SFG20 maintenance schedules, statutory compliance audits, mobile engineer usability, and GBP pricing',
        ogType: 'website',
        jsonLd: [
          buildFaqPageSchema(DEDICATED_FAQ_PAGE_ITEMS),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'FAQ', path: '/faq' },
          ]),
        ],
      };

    case 'asset-360':
      return {
        title: 'Asset 360° Lifecycle & Plant Grouping | Estates CAFM',
        description:
          'Monitor single assets or grouped plant banks with lifespan bars, SFG20 compliance, verified certificates & PO spend in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/asset-360-group-overview.png`,
        ogImageAlt:
          'Estates CAFM Asset 360° grouped plant overview showing lifecycle progress bars, SFG20 compliance, and YTD PO spend',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Asset 360°', path: '/asset-360' },
          ]),
        ],
      };

    case 'visual-map':
      return {
        title: 'Visual Map & Multi-Asset PO Costing | Estates CAFM',
        description:
          'Trace assets, PPMs, reactive jobs, contractors, quotes, PO splits & compliance certificates in one interactive graph with Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/connection-map-po-hub.png`,
        ogImageAlt:
          'Estates CAFM Visual Map linking Purchase Orders, multi-asset cost splits, contractors, quotes, and certificates',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Visual Map', path: '/visual-map' },
          ]),
        ],
      };

    case 'document-vault':
      return {
        title: 'SFG20 Compliance Certificate & Document Vault | Estates CAFM',
        description:
          'Organise UK statutory certificates in SFG20 folders with automated legal upload reminders, 1-click file & ZIP downloads in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/certificate-vault.png`,
        ogImageAlt:
          'Estates CAFM SFG20 Compliance Certificate and Document Vault showing statutory folders, legal upload reminders, and ZIP downloads',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Document Vault', path: '/document-vault' },
          ]),
        ],
      };

    case 'modules-hub':
      return {
        title: '10 Connected CAFM Modules | Estates CAFM UK',
        description:
          'Explore all 10 Estates CAFM modules: Asset Register, SFG20 PPMs, Certificate Vault, Reactive QR, Job Costing, Contractor Portal & Audit Trail.',
        canonicalUrl,
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: 'Overview of all 10 connected UK facilities management modules in Estates CAFM',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Modules', path: '/modules' },
          ]),
        ],
      };

    case 'live-speed':
      return {
        title: 'Live Speed Sandbox & Command Search | Estates CAFM',
        description:
          'Experience instant Cmd+K search, live asset filtering, and zero-lag CAFM workflows built for busy UK estates teams in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/command-palette.png`,
        ogImageAlt: 'Estates CAFM instant Cmd+K command palette and speed sandbox',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Live Speed Proof', path: '/live-speed' },
          ]),
        ],
      };

    case 'field-proof':
      return {
        title: 'Mobile Engineer PWA & Field Proof | Estates CAFM',
        description:
          'Fast mobile-first CAFM for UK field engineers: 6-digit PIN sign-in, offline PWA queueing, live timers, photos & SFG20 checklists in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/engineer-mobile.png`,
        ogImageAlt: 'Estates CAFM mobile engineer PWA console for plant-room job sign-off',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Field & Mobile Proof', path: '/field-proof' },
          ]),
        ],
      };

    case 'compliance':
      return {
        title: 'UK Statutory Compliance & Security | Estates CAFM',
        description:
          'Multi-tenant isolated cloud CAFM with SFG20 tiers, BSRIA scoring, immutable audit logs, and 3 rolling company backups in Estates CAFM.',
        canonicalUrl,
        ogImage: `${SITE_ORIGIN}/screenshots/certificate-vault.png`,
        ogImageAlt: 'Estates CAFM statutory compliance vault and multi-tenant security controls',
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Compliance & Security', path: '/compliance' },
          ]),
        ],
      };

    case 'module-detail': {
      const mod = getMarketingModuleBySlug(route.slug);
      const custom = MODULE_SEO_TITLES[route.slug];
      const primaryShot = mod?.screenshots[0];
      return {
        title: custom.title,
        description: custom.description,
        canonicalUrl,
        ogImage: primaryShot ? `${SITE_ORIGIN}${primaryShot.src}` : DEFAULT_OG_IMAGE,
        ogImageAlt: primaryShot?.alt || `${mod?.shortLabel || 'Module'} in Estates CAFM`,
        ogType: 'website',
        jsonLd: [
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Modules', path: '/modules' },
            { name: mod?.shortLabel || route.slug, path },
          ]),
        ],
      };
    }
  }
}

function upsertMetaTag(
  attr: 'name' | 'property',
  key: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertDynamicJsonLd(schemas: Record<string, unknown>[]): void {
  if (typeof document === 'undefined') return;
  // Remove previous dynamic route JSON-LD tags
  document.head
    .querySelectorAll('script[data-estates-seo-jsonld="route"]')
    .forEach((node) => node.remove());

  const hasStaticSoftware = Boolean(document.getElementById('estates-cafm-jsonld-software'));
  const faqSchema = schemas.find((s) => String(s['@type'] || '') === 'FAQPage');
  const existingFaqScript = document.getElementById('estates-cafm-jsonld-faq');

  if (faqSchema) {
    if (existingFaqScript) {
      existingFaqScript.textContent = JSON.stringify(faqSchema);
    } else {
      const faqScript = document.createElement('script');
      faqScript.id = 'estates-cafm-jsonld-faq';
      faqScript.type = 'application/ld+json';
      faqScript.textContent = JSON.stringify(faqSchema);
      document.head.appendChild(faqScript);
    }
  } else if (existingFaqScript) {
    existingFaqScript.remove();
  }

  schemas.forEach((schema) => {
    const schemaType = String(schema['@type'] || '');
    if (schemaType === 'SoftwareApplication' && hasStaticSoftware) return;
    if (schemaType === 'FAQPage') return;

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-estates-seo-jsonld', 'route');
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  });
}

/**
 * Dynamically synchronises <title>, meta description, canonical URL, Open Graph,
 * Twitter Card tags, and Schema.org JSON-LD for the active marketing route.
 */
export function applyMarketingSeoMetadata(route: MarketingRoute): MarketingSeoMetadata {
  const meta = getMarketingSeoMetadata(route);
  if (typeof document === 'undefined') return meta;

  document.title = meta.title;
  upsertMetaTag('name', 'description', meta.description);
  upsertCanonicalLink(meta.canonicalUrl);

  upsertMetaTag('property', 'og:title', meta.title);
  upsertMetaTag('property', 'og:description', meta.description);
  upsertMetaTag('property', 'og:url', meta.canonicalUrl);
  upsertMetaTag('property', 'og:type', meta.ogType);
  upsertMetaTag('property', 'og:site_name', SITE_BRAND);
  upsertMetaTag('property', 'og:locale', 'en_GB');
  upsertMetaTag('property', 'og:image', meta.ogImage);
  upsertMetaTag('property', 'og:image:alt', meta.ogImageAlt);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', meta.title);
  upsertMetaTag('name', 'twitter:description', meta.description);
  upsertMetaTag('name', 'twitter:image', meta.ogImage);
  upsertMetaTag('name', 'twitter:image:alt', meta.ogImageAlt);

  upsertDynamicJsonLd(meta.jsonLd);
  return meta;
}
