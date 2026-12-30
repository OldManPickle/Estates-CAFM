import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASSET_360_PAGE_SCREENSHOTS,
  MARKETING_MODULE_PAGES,
  VISUAL_MAP_PAGE_SCREENSHOTS,
  getActiveTopSection,
  getMarketingModuleBySlug,
  parseMarketingRoute,
  routeToHash,
} from '../../components/marketing/marketingRoutes';

test('parseMarketingRoute parses hash routes, legacy anchors, and clean pathnames accurately', () => {
  assert.deepEqual(parseMarketingRoute('', '/'), { kind: 'home' });
  assert.deepEqual(parseMarketingRoute('#/', '/'), { kind: 'home' });
  assert.deepEqual(parseMarketingRoute('#/asset-360', '/'), { kind: 'asset-360' });
  assert.deepEqual(parseMarketingRoute('#asset-360', '/'), { kind: 'asset-360' });
  assert.deepEqual(parseMarketingRoute('', '/asset-360'), { kind: 'asset-360' });
  assert.deepEqual(parseMarketingRoute('#/modules/asset-360', '/'), { kind: 'asset-360' });
  assert.deepEqual(parseMarketingRoute('#/visual-map', '/'), { kind: 'visual-map' });
  assert.deepEqual(parseMarketingRoute('#visual-map', '/'), { kind: 'visual-map' });
  assert.deepEqual(parseMarketingRoute('', '/visual-map'), { kind: 'visual-map' });
  assert.deepEqual(parseMarketingRoute('#/modules/visual-map', '/'), { kind: 'visual-map' });
  assert.deepEqual(parseMarketingRoute('#/live-speed', '/'), { kind: 'live-speed' });
  assert.deepEqual(parseMarketingRoute('#live-speed', '/'), { kind: 'live-speed' });
  assert.deepEqual(parseMarketingRoute('#/modules', '/'), { kind: 'modules-hub' });
  assert.deepEqual(parseMarketingRoute('#/modules/ppm-schedule', '/'), {
    kind: 'module-detail',
    slug: 'ppm-schedule',
  });
  assert.deepEqual(parseMarketingRoute('', '/modules/certificate-vault'), {
    kind: 'module-detail',
    slug: 'certificate-vault',
  });
  assert.deepEqual(parseMarketingRoute('#/modules/job-costing', '/'), {
    kind: 'module-detail',
    slug: 'job-costing',
  });
  assert.deepEqual(parseMarketingRoute('#/modules/contractor-portal', '/'), {
    kind: 'module-detail',
    slug: 'contractor-portal',
  });
  assert.deepEqual(parseMarketingRoute('#/field-proof', '/'), { kind: 'field-proof' });
  assert.deepEqual(parseMarketingRoute('#/compliance', '/'), { kind: 'compliance' });
  // Unknown module slug falls back safely to the Modules Hub
  assert.deepEqual(parseMarketingRoute('#/modules/does-not-exist', '/'), {
    kind: 'modules-hub',
  });
});

test('routeToHash and getActiveTopSection round-trip cleanly across all routes', () => {
  assert.equal(routeToHash({ kind: 'home' }), '#/');
  assert.equal(routeToHash({ kind: 'asset-360' }), '#/asset-360');
  assert.equal(routeToHash({ kind: 'visual-map' }), '#/visual-map');
  assert.equal(routeToHash({ kind: 'live-speed' }), '#/live-speed');
  assert.equal(routeToHash({ kind: 'modules-hub' }), '#/modules');
  assert.equal(
    routeToHash({ kind: 'module-detail', slug: 'certificate-vault' }),
    '#/modules/certificate-vault'
  );
  assert.equal(
    routeToHash({ kind: 'module-detail', slug: 'job-costing' }),
    '#/modules/job-costing'
  );
  assert.equal(
    routeToHash({ kind: 'module-detail', slug: 'contractor-portal' }),
    '#/modules/contractor-portal'
  );
  assert.equal(getActiveTopSection({ kind: 'asset-360' }), 'asset-360');
  assert.equal(getActiveTopSection({ kind: 'visual-map' }), 'visual-map');
  assert.equal(getActiveTopSection({ kind: 'module-detail', slug: 'ppm-schedule' }), 'modules');
  assert.equal(getActiveTopSection({ kind: 'module-detail', slug: 'job-costing' }), 'modules');
  assert.equal(
    getActiveTopSection({ kind: 'module-detail', slug: 'contractor-portal' }),
    'modules'
  );
  assert.equal(getActiveTopSection({ kind: 'compliance' }), 'compliance');
  assert.equal(getActiveTopSection({ kind: 'field-proof' }), 'field-proof');
});

test('dedicated EstatesCAFM Asset 360 and Visual Map pages have 4 valid screenshot files each on disk', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  assert.equal(ASSET_360_PAGE_SCREENSHOTS.length, 4);
  assert.equal(VISUAL_MAP_PAGE_SCREENSHOTS.length, 4);

  for (const shot of [...ASSET_360_PAGE_SCREENSHOTS, ...VISUAL_MAP_PAGE_SCREENSHOTS]) {
    assert.ok(shot.src.startsWith('/screenshots/'), `Unexpected screenshot path: ${shot.src}`);
    assert.ok(shot.highlights.length >= 3, `Expected 3 highlights for ${shot.src}`);
    const fullPath = path.join(publicDir, shot.src.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(fullPath), `Missing screenshot asset on disk: ${fullPath}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 10_000, `Screenshot file looks too small/empty: ${fullPath}`);
  }
});

test('all 10 dedicated module pages have valid metadata and real screenshot files in public/screenshots/', () => {
  assert.equal(MARKETING_MODULE_PAGES.length, 10);
  const slugs = new Set<string>();
  const publicDir = path.resolve(process.cwd(), 'public');

  for (const mod of MARKETING_MODULE_PAGES) {
    assert.ok(!slugs.has(mod.slug), `Duplicate module slug: ${mod.slug}`);
    slugs.add(mod.slug);
    assert.ok(getMarketingModuleBySlug(mod.slug), `Lookup failed for ${mod.slug}`);
    assert.ok(mod.screenshots.length >= 2, `${mod.slug} should include at least 2 screenshots`);
    assert.ok(mod.features.length >= 6, `${mod.slug} should list at least 6 features`);
    assert.equal(mod.workflow.length, 3, `${mod.slug} should have a 3-step workflow`);

    for (const shot of mod.screenshots) {
      assert.ok(shot.src.startsWith('/screenshots/'), `Unexpected screenshot path: ${shot.src}`);
      const fullPath = path.join(publicDir, shot.src.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(fullPath), `Missing screenshot asset on disk: ${fullPath}`);
      const stat = fs.statSync(fullPath);
      assert.ok(stat.size > 10_000, `Screenshot file looks too small/empty: ${fullPath}`);
    }
  }

  const jobCostingMod = getMarketingModuleBySlug('job-costing');
  assert.ok(jobCostingMod);
  assert.equal(jobCostingMod.screenshots.length, 4);

  const contractorPortalMod = getMarketingModuleBySlug('contractor-portal');
  assert.ok(contractorPortalMod);
  assert.equal(contractorPortalMod.screenshots.length, 4);
});

test('all 7 dedicated SEO routes (including /faq) parse, serialize cleanly, and enforce UK SEO metadata constraints', async () => {
  const { routeToPath } = await import('../../components/marketing/marketingRoutes');
  const {
    DEDICATED_FAQ_PAGE_ITEMS,
    HOMEPAGE_FAQS,
    buildFaqPageSchema,
    buildSoftwareApplicationSchema,
    getMarketingSeoMetadata,
  } = await import('../../utils/marketingSeo');

  const seoRoutePairs: Array<[string, ReturnType<typeof parseMarketingRoute>]> = [
    ['/features/ppm-scheduling', { kind: 'seo-ppm-scheduling' }],
    ['/features/reactive-maintenance', { kind: 'seo-reactive-maintenance' }],
    ['/features/compliance-asset-register', { kind: 'seo-compliance-asset-register' }],
    ['/solutions/small-maintenance-teams', { kind: 'seo-small-teams' }],
    ['/vs/legacy-cafm', { kind: 'seo-vs-legacy-cafm' }],
    ['/pricing', { kind: 'seo-pricing' }],
    ['/faq', { kind: 'seo-faq' }],
  ];

  for (const [pathname, expectedRoute] of seoRoutePairs) {
    assert.deepEqual(parseMarketingRoute('', pathname), expectedRoute);
    assert.deepEqual(parseMarketingRoute(`#${pathname}`, '/'), expectedRoute);
    assert.equal(routeToPath(expectedRoute), pathname);
  }
  assert.deepEqual(parseMarketingRoute('#faq', '/'), { kind: 'seo-faq' });

  const allRoutes: Array<ReturnType<typeof parseMarketingRoute>> = [
    { kind: 'home' },
    { kind: 'asset-360' },
    { kind: 'visual-map' },
    { kind: 'live-speed' },
    { kind: 'modules-hub' },
    { kind: 'field-proof' },
    { kind: 'compliance' },
    ...seoRoutePairs.map(([, r]) => r),
    ...MARKETING_MODULE_PAGES.map((m) => ({ kind: 'module-detail' as const, slug: m.slug })),
  ];

  const seenTitles = new Set<string>();
  const publicDir = path.resolve(process.cwd(), 'public');

  for (const route of allRoutes) {
    const meta = getMarketingSeoMetadata(route);
    assert.ok(
      meta.title.length > 0 && meta.title.length < 60,
      `Title too long (${meta.title.length} chars) for ${routeToPath(route)}: "${meta.title}"`
    );
    assert.ok(
      meta.title.includes('Estates CAFM'),
      `Title must reference Estates CAFM for ${routeToPath(route)}: "${meta.title}"`
    );
    assert.ok(
      !seenTitles.has(meta.title),
      `Duplicate SEO title detected: "${meta.title}"`
    );
    seenTitles.add(meta.title);

    assert.ok(
      meta.description.length > 50 && meta.description.length < 155,
      `Meta description out of bounds (${meta.description.length} chars) for ${routeToPath(route)}: "${meta.description}"`
    );
    assert.equal(meta.canonicalUrl, `https://estatescafm.com${routeToPath(route)}`);
    assert.ok(meta.ogImage.startsWith('https://estatescafm.com/screenshots/'));

    const relImage = meta.ogImage.replace('https://estatescafm.com/', '');
    assert.ok(
      fs.existsSync(path.join(publicDir, relImage)),
      `OG image missing on disk: ${relImage}`
    );
  }

  // Verify dedicated /faq page carries exact 5 UK questions & matching FAQPage JSON-LD
  assert.equal(DEDICATED_FAQ_PAGE_ITEMS.length, 5);
  const faqMeta = getMarketingSeoMetadata({ kind: 'seo-faq' });
  const dedicatedFaqSchema = faqMeta.jsonLd.find((s) => s['@type'] === 'FAQPage') as {
    mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
  };
  assert.ok(dedicatedFaqSchema, 'Missing FAQPage JSON-LD schema on /faq');
  assert.equal(dedicatedFaqSchema.mainEntity.length, 5);
  DEDICATED_FAQ_PAGE_ITEMS.forEach((item, idx) => {
    assert.equal(dedicatedFaqSchema.mainEntity[idx].name, item.question);
    assert.equal(dedicatedFaqSchema.mainEntity[idx].acceptedAnswer.text, item.answer);
  });

  // Verify JSON-LD schemas
  const softwareSchema = buildSoftwareApplicationSchema();
  assert.equal(softwareSchema['@type'], 'SoftwareApplication');
  assert.equal(softwareSchema.name, 'Estates CAFM');
  assert.equal(softwareSchema.url, 'https://estatescafm.com/');
  assert.equal((softwareSchema.offers as { priceCurrency: string }).priceCurrency, 'GBP');

  const faqSchema = buildFaqPageSchema(HOMEPAGE_FAQS);
  assert.equal(faqSchema['@type'], 'FAQPage');
  assert.ok((faqSchema.mainEntity as unknown[]).length >= 6);
});

test('robots.txt, sitemap.xml, and index.html contain valid Estates CAFM technical SEO configuration', () => {
  const rootDir = process.cwd();
  const robotsTxt = fs.readFileSync(path.join(rootDir, 'public', 'robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('Sitemap: https://estatescafm.com/sitemap.xml'));
  assert.ok(robotsTxt.includes('Allow: /'));
  assert.ok(robotsTxt.includes('Disallow: /app/'));

  const sitemapXml = fs.readFileSync(path.join(rootDir, 'public', 'sitemap.xml'), 'utf8');
  const requiredUrls = [
    'https://estatescafm.com/',
    'https://estatescafm.com/features/ppm-scheduling',
    'https://estatescafm.com/features/reactive-maintenance',
    'https://estatescafm.com/features/compliance-asset-register',
    'https://estatescafm.com/solutions/small-maintenance-teams',
    'https://estatescafm.com/vs/legacy-cafm',
    'https://estatescafm.com/pricing',
    'https://estatescafm.com/faq',
  ];
  for (const url of requiredUrls) {
    assert.ok(sitemapXml.includes(`<loc>${url}</loc>`), `Missing URL in sitemap.xml: ${url}`);
  }

  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('lang="en-GB"'));
  assert.ok(indexHtml.includes('<link rel="canonical" href="https://estatescafm.com/" />'));
  assert.ok(indexHtml.includes('"@type": "SoftwareApplication"'));
  assert.ok(indexHtml.includes('"@type": "FAQPage"'));
  assert.ok(!/\bcfam\b/i.test(indexHtml), 'Unexpected CFAM typo found in index.html');
});

