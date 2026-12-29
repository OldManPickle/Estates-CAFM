import type { AssetItem } from '../types';

export type ExportScope = 'all' | 'filtered' | 'selected';
export type CompliancePackType = 'statutory' | 'overdue-30d';

function getFutureIso(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getStatutoryAssets(assets: AssetItem[]): AssetItem[] {
  return assets.filter((a) => a.sfg20Tier === 'Statutory');
}

export function getOverdueAndDueSoonAssets(assets: AssetItem[], windowDays = 30): AssetItem[] {
  const cutoffIso = getFutureIso(windowDays);
  return assets
    .filter(
      (a) =>
        !a.isVirtualParent &&
        a.ppmFrequency !== 'None' &&
        Boolean(a.nextDueDate) &&
        (a.nextDueDate as string) <= cutoffIso
    )
    .sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));
}

export function resolveAssetsByScope(params: {
  scope: ExportScope;
  allAssets: AssetItem[];
  filteredAssets: AssetItem[];
  selectedIds: string[];
}): AssetItem[] {
  const { scope, allAssets, filteredAssets, selectedIds } = params;
  if (scope === 'selected' && selectedIds.length > 0) {
    const idSet = new Set(selectedIds);
    return allAssets.filter((a) => idSet.has(a.id));
  }
  if (scope === 'filtered') {
    return filteredAssets;
  }
  return allAssets;
}
