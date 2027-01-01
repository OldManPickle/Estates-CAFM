import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSidebarNavGroups,
  getTopBarPageMeta,
} from '../sidebarNavigation';
import { createDefaultNavigationLayout } from '../navigationLayout';
import type { RbacActorContext } from '../rbac';

const adminActor: RbacActorContext = {
  uid: 'u-admin',
  displayName: 'Estates Admin',
  baseRole: 'admin',
  rawRole: 'company_admin',
  isSuperAdmin: false,
  isDemoMode: false,
  allowEngineerSelfAssign: false,
  canApprovePOs: true,
  canManageCompliance: true,
  isReadOnlyClientApprover: false,
  tradeTags: [],
  siteIds: [],
};

const engineerActor: RbacActorContext = {
  uid: 'u-eng',
  displayName: 'Callum Davies',
  baseRole: 'engineer',
  rawRole: 'engineer',
  isSuperAdmin: false,
  isDemoMode: false,
  allowEngineerSelfAssign: false,
  canApprovePOs: false,
  canManageCompliance: false,
  isReadOnlyClientApprover: false,
  tradeTags: ['Mechanical'],
  siteIds: [],
};

test('buildSidebarNavGroups exposes all 3 groups and expandable sub-options for admins', () => {
  const groups = buildSidebarNavGroups({
    navigationLayout: createDefaultNavigationLayout(),
    isAdmin: true,
    isSuperAdmin: false,
    isDemoMode: false,
    rbacActor: adminActor,
    openReactiveCount: 6,
    activeCalloutsCount: 3,
    expiringDocsCount: 2,
  });

  assert.equal(groups.length, 3);
  assert.deepEqual(
    groups.map((g) => g.id),
    ['operations', 'compliance', 'governance']
  );

  const ops = groups[0].items;
  const reactive = ops.find((i) => i.id === 'reactive');
  assert.ok(reactive);
  assert.equal(reactive.badge?.count, 9);
  assert.equal(reactive.subItems.length, 5);

  const comp = groups[1].items;
  const costing = comp.find((i) => i.id === 'job-costing');
  assert.ok(costing);
  assert.equal(costing.subItems.length, 4);

  const vault = comp.find((i) => i.id === 'document-vault');
  assert.equal(vault?.badge?.count, 2);
  assert.equal(vault?.badge?.tone, 'amber');
});

test('buildSidebarNavGroups respects Navigation Customiser hidden sections and custom labels', () => {
  const layout = createDefaultNavigationLayout();
  layout.hidden = ['my-jobs', 'home']; // home is lockedVisible so it MUST remain visible
  layout.customLabels = { table: 'Plant Register' };

  const groups = buildSidebarNavGroups({
    navigationLayout: layout,
    isAdmin: true,
    isSuperAdmin: false,
    isDemoMode: true,
    rbacActor: adminActor,
  });

  const allItems = groups.flatMap((g) => g.items);
  assert.ok(allItems.some((i) => i.id === 'home'), 'lockedVisible home must remain visible');
  assert.ok(!allItems.some((i) => i.id === 'my-jobs'), 'hidden my-jobs should be excluded');
  assert.equal(allItems.find((i) => i.id === 'table')?.label, 'Plant Register');
});

test('buildSidebarNavGroups restricts commercial and admin modules for engineers', () => {
  const groups = buildSidebarNavGroups({
    navigationLayout: createDefaultNavigationLayout(),
    isAdmin: false,
    isSuperAdmin: false,
    isDemoMode: false,
    rbacActor: engineerActor,
  });

  const allIds = groups.flatMap((g) => g.items.map((i) => i.id));
  assert.ok(!allIds.includes('job-costing'));
  assert.ok(!allIds.includes('users'));
  assert.ok(!allIds.includes('board-presentations'));

  const reactive = groups.flatMap((g) => g.items).find((i) => i.id === 'reactive');
  assert.ok(reactive);
  assert.ok(!reactive.subItems.some((s) => s.id === 'sub-reactive-qr'));
});

test('getTopBarPageMeta formats dynamic counts cleanly', () => {
  const meta = getTopBarPageMeta('table', undefined, { totalAssetsCount: 142 });
  assert.equal(meta.title, 'Asset Register');
  assert.equal(meta.countBadge, '142 Assets');
});
