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
