import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MARKETING_MODULE_PAGES,
  getActiveTopSection,
  getMarketingModuleBySlug,
  parseMarketingRoute,
  routeToHash,
} from '../../components/marketing/marketingRoutes';

test('parseMarketingRoute parses hash routes, legacy anchors, and clean pathnames accurately', () => {
  assert.deepEqual(parseMarketingRoute('', '/'), { kind: 'home' });
  assert.deepEqual(parseMarketingRoute('#/', '/'), { kind: 'home' });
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
  assert.equal(getActiveTopSection({ kind: 'module-detail', slug: 'ppm-schedule' }), 'modules');
  assert.equal(getActiveTopSection({ kind: 'module-detail', slug: 'job-costing' }), 'modules');
  assert.equal(
    getActiveTopSection({ kind: 'module-detail', slug: 'contractor-portal' }),
    'modules'
  );
  assert.equal(getActiveTopSection({ kind: 'compliance' }), 'compliance');
  assert.equal(getActiveTopSection({ kind: 'field-proof' }), 'field-proof');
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
