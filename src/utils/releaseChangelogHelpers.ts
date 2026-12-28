import type { AppChangeLogEntry, SessionChangeLogEntry } from '../types';

export type ReleaseTypeFilter = 'all' | AppChangeLogEntry['type'];

const SUPER_ADMIN_MARKER_REGEX = /\(super\s+admin(?:\s+test)?\)|·\s*super\s+admin\s+test\b/i;
const SUPER_ADMIN_AUTH_TITLE_REGEX =
  /^(?:google\s+)?sign[- ]?(?:in|out)\s*:\s*.*(?:\(super\s+admin\)|cjvasta@gmail\.com)/i;

/**
 * Returns true if a change log entry represents Platform Super User sign-in,
 * sign-out, impersonation testing, or platform-level Super Admin activity that
 * must NEVER appear inside a company's operational Change Log.
 */
export function isSuperAdminChangeLogEntry(
  entry: Pick<SessionChangeLogEntry, 'userName' | 'title' | 'details'> | null | undefined
): boolean {
  if (!entry) return false;
  const userName = (entry.userName || '').trim();
  const title = (entry.title || '').trim();
  const details = (entry.details || '').trim();

  if (SUPER_ADMIN_MARKER_REGEX.test(userName)) return true;
  if (userName.toLowerCase() === 'cjvasta@gmail.com') return true;
  if (SUPER_ADMIN_AUTH_TITLE_REGEX.test(title)) return true;
  if (SUPER_ADMIN_MARKER_REGEX.test(title)) return true;
  if (
    /^(?:google\s+)?sign[- ]?(?:in|out)\b/i.test(title) &&
    (/super\s+admin/i.test(details) || /cjvasta@gmail\.com/i.test(details))
  ) {
    return true;
  }
  return false;
}

/**
 * Strictly filters session change log entries so:
 * 1. A company workspace can NEVER display records stamped with another company's orgId
 *    (missing orgId is only permitted for legacy entries on the primary 'goodenough' tenant).
 * 2. Platform Super User sign-ins, sign-outs, and Super Admin entries NEVER appear in
 *    any company's Change Log — only changes made by users of that company are shown.
 */
export function filterSessionChangesForCompany(
  entries: SessionChangeLogEntry[],
  companyId: string
): SessionChangeLogEntry[] {
  const normalizedCompanyId = (companyId || '').trim().toLowerCase();
  if (!normalizedCompanyId) return [];
  const allowLegacyUnstamped = normalizedCompanyId === 'goodenough';

  return entries.filter((entry) => {
    if (!entry) return false;
    if (isSuperAdminChangeLogEntry(entry)) return false;
    const entryOrg = (entry.orgId || '').trim().toLowerCase();
    if (!entryOrg) return allowLegacyUnstamped;
    return entryOrg === normalizedCompanyId;
  });
}

/**
 * Filters Super User Software Release Changelog entries by search keyword, type, and phase.
 */
export function filterPlatformReleaseEntries(
  entries: AppChangeLogEntry[],
  options: {
    searchQuery?: string;
    typeFilter?: ReleaseTypeFilter;
    phaseFilter?: string;
  } = {}
): AppChangeLogEntry[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  const typeFilter = options.typeFilter || 'all';
  const phaseFilter = options.phaseFilter || 'all';

  return entries.filter((entry) => {
    if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
    if (phaseFilter !== 'all' && (entry.phase || 'Platform Update') !== phaseFilter) return false;
    if (!q) return true;

    const haystack = [
      entry.version,
      entry.date,
      entry.title,
      entry.badge,
      entry.summary,
      entry.phase || '',
      entry.commitHash || '',
      entry.prNumber ? `PR #${entry.prNumber} #${entry.prNumber}` : '',
      ...entry.keyChanges.flatMap((group) => [group.category, ...group.items]),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * Extracts ordered unique phase labels present in the release changelog.
 */
export function extractReleasePhases(entries: AppChangeLogEntry[]): string[] {
  const seen = new Set<string>();
  const phases: string[] = [];
  for (const entry of entries) {
    const label = entry.phase || 'Platform Update';
    if (!seen.has(label)) {
      seen.add(label);
      phases.push(label);
    }
  }
  return phases;
}

/**
 * Formats the Super User Platform Release Change Log as a clean plain-text report for download.
 */
export function formatReleaseChangelogTxt(entries: AppChangeLogEntry[]): string {
  const header = [
    'ESTATES CAFM — SUPER USER PLATFORM SOFTWARE RELEASE CHANGE LOG (PHASE 1+)',
    `Generated: ${new Date().toLocaleString('en-GB')}`,
    `Total Releases Included: ${entries.length}`,
    '='.repeat(78),
    '',
  ];

  const sections = entries.map((entry) => {
    const refParts = [
      entry.version,
      entry.date,
      entry.prNumber ? `PR #${entry.prNumber}` : null,
      entry.commitHash ? `commit ${entry.commitHash}` : null,
      entry.source === 'git_auto' ? 'Auto-Captured' : 'Curated Milestone',
    ].filter(Boolean);

    const lines = [
      `[${entry.badge}] ${entry.title}`,
      `Meta: ${refParts.join(' · ')}`,
      `Summary: ${entry.summary}`,
    ];

    for (const group of entry.keyChanges) {
      lines.push(`  • ${group.category}:`);
      for (const item of group.items) {
        lines.push(`      - ${item}`);
      }
    }
    lines.push('-'.repeat(78));
    return lines.join('\n');
  });

  return [...header, ...sections].join('\n');
}

/**
 * Formats the Super User Platform Release Change Log as RFC-4180 CSV.
 */
export function formatReleaseChangelogCsv(entries: AppChangeLogEntry[]): string {
  const esc = (val: unknown): string => {
    const s = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = ['Version', 'Date', 'Phase', 'Type', 'PR', 'Commit', 'Source', 'Title', 'Summary', 'Key Changes'];
  const rows = entries.map((entry) => [
    entry.version,
    entry.date,
    entry.phase || 'Platform Update',
    entry.type,
    entry.prNumber ? `#${entry.prNumber}` : '',
    entry.commitHash || '',
    entry.source === 'git_auto' ? 'Auto-Captured' : 'Curated',
    entry.title,
    entry.summary,
    entry.keyChanges.map((g) => `${g.category}: ${g.items.join('; ')}`).join(' | '),
  ]);
  return [header.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
