import { User } from 'firebase/auth';
import { ManagedTeamMember, PortalAccessRole, UserMembershipRecord } from '../types';
import {
  DEFAULT_COMPANY_ID,
  SUPER_ADMIN_EMAIL,
  getActiveCompanyId,
  parsePinSyntheticEmail,
  scopedStorageKey,
} from './companyContext';

const USER_PINS_STORAGE_KEY = 'jam_college_cafm_user_pins_v1';
const ACTIVE_USER_STORAGE_KEY = 'jam_college_cafm_active_user_v1';
const LAST_ACTIVITY_STORAGE_KEY = 'jam_college_cafm_last_activity_v1';
const TEAM_MEMBERS_STORAGE_KEY = 'jam_college_cafm_team_members_v1';
const TEAM_MEMBERS_CLEARED_KEY = 'jam_college_cafm_team_members_cleared_v1';

/**
 * Clean up legacy PIN storage entries from previous versions
 */
export const clearLegacyPinStorage = (): void => {
  try {
    localStorage.removeItem(USER_PINS_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_USER_STORAGE_KEY);
    localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
};

export interface TeamMemberOption {
  value: string;
  name: string;
  email: string;
  role: 'standard' | 'company_admin';
}

export const TEAM_MEMBERS: Record<string, TeamMemberOption> = {
  'margarita.miller': {
    value: 'margarita.miller',
    name: 'Margarita Miller',
    email: 'margarita.miller@ppm-tracker.local',
    role: 'standard',
  },
  'sarfraz.arfan': {
    value: 'sarfraz.arfan',
    name: 'Sarfraz Arfan',
    email: 'sarfraz.arfan@ppm-tracker.local',
    role: 'standard',
  },
  'chris.vasta': {
    value: 'chris.vasta',
    name: 'Chris Vasta',
    email: 'chris.vasta@ppm-tracker.local',
    role: 'standard',
  },
};

export const TEAM_EMAIL_MAP: Record<string, { name: string; role: 'standard' | 'company_admin' }> = {
  'margarita.miller@ppm-tracker.local': {
    name: 'Margarita Miller',
    role: 'standard',
  },
  'sarfraz.arfan@ppm-tracker.local': {
    name: 'Sarfraz Arfan',
    role: 'standard',
  },
  'chris.vasta@ppm-tracker.local': {
    name: 'Chris Vasta',
    role: 'standard',
  },
};

export const DEFAULT_MANAGED_TEAM_MEMBERS: ManagedTeamMember[] = [
  {
    id: 'chris-vasta',
    username: 'chris.vasta',
    name: 'Chris Vasta',
    role: 'standard',
    companyId: DEFAULT_COMPANY_ID,
    jobTitle: 'Estates Team',
    createdAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'System Default',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'margarita-miller',
    username: 'margarita.miller',
    name: 'Margarita Miller',
    role: 'standard',
    companyId: DEFAULT_COMPANY_ID,
    jobTitle: 'Estates Team',
    createdAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'System Default',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sarfraz-arfan',
    username: 'sarfraz.arfan',
    name: 'Sarfraz Arfan',
    role: 'standard',
    companyId: DEFAULT_COMPANY_ID,
    jobTitle: 'Estates Team',
    createdAt: '2026-01-01T00:00:00.000Z',
    createdBy: 'System Default',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

// Runtime lookup cache populated by Firestore/local roster so name resolution stays dynamic everywhere
let dynamicTeamByUsername: Record<string, ManagedTeamMember> = {};

export const syncDynamicTeamMembers = (members: ManagedTeamMember[]): void => {
  const next: Record<string, ManagedTeamMember> = {};
  for (const m of members) {
    if (m && m.username) {
      next[m.username.toLowerCase().trim()] = m;
    }
  }
  dynamicTeamByUsername = next;
};

export const sortTeamMembers = (members: ManagedTeamMember[]): ManagedTeamMember[] => {
  return [...members].sort((a, b) => a.name.localeCompare(b.name, 'en-GB', { sensitivity: 'base' }));
};

export const formatTeamUsernameFromName = (name: string): string => {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s._-]+/g, '')
    .replace(/\s+/g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');
  return normalized.slice(0, 64);
};

export const teamMemberDocIdFromUsername = (username: string): string => {
  const cleaned = username
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return (cleaned || `member-${Date.now()}`).slice(0, 128);
};

export const isTeamMembersRosterCleared = (companyId?: string): boolean => {
  try {
    const key = scopedStorageKey(TEAM_MEMBERS_CLEARED_KEY, companyId);
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
};

export const setTeamMembersRosterCleared = (cleared: boolean, companyId?: string): void => {
  try {
    const key = scopedStorageKey(TEAM_MEMBERS_CLEARED_KEY, companyId);
    if (cleared) {
      localStorage.setItem(key, 'true');
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
};

export const loadStoredTeamMembers = (companyId?: string): ManagedTeamMember[] => {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(TEAM_MEMBERS_STORAGE_KEY, cid);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (item): item is ManagedTeamMember =>
            Boolean(item && typeof item === 'object' && typeof item.username === 'string' && typeof item.name === 'string')
        );
        const sorted = sortTeamMembers(valid);
        syncDynamicTeamMembers(sorted);
        return sorted;
      }
    }
  } catch {
    // Fallback below
  }

  // Only the default primary company falls back to the legacy baseline roster
  if (cid === DEFAULT_COMPANY_ID) {
    const fallback = sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS);
    syncDynamicTeamMembers(fallback);
    return fallback;
  }

  syncDynamicTeamMembers([]);
  return [];
};

export const saveTeamMembersToStorage = (members: ManagedTeamMember[], companyId?: string): void => {
  const cid = companyId || getActiveCompanyId();
  const key = scopedStorageKey(TEAM_MEMBERS_STORAGE_KEY, cid);
  const sorted = sortTeamMembers(members);
  syncDynamicTeamMembers(sorted);
  try {
    localStorage.setItem(key, JSON.stringify(sorted));
  } catch (err) {
    console.warn('Could not save team members to local storage:', err);
  }
};

/**
 * Checks whether an authenticated user is a PIN-authenticated team member
 */
export const isPinUser = (user: User | null): boolean => {
  if (!user || !user.email) return false;
  return user.email.toLowerCase().endsWith('@ppm-tracker.local');
};

/**
 * Extracts the lowercase username handle for a PIN-authenticated team member
 * (works for both legacy goodenough handles and company-scoped handles).
 */
export const extractPinUsername = (user: User | null): string | null => {
  const parsed = parsePinSyntheticEmail(user?.email);
  return parsed ? parsed.username : null;
};

/**
 * Extracts the bound companyId from a PIN-authenticated user's synthetic email.
 */
export const extractPinCompanyId = (user: User | null): string | null => {
  const parsed = parsePinSyntheticEmail(user?.email);
  return parsed ? parsed.companyId : null;
};

/**
 * Checks whether the signed-in user is the Platform Super Admin.
 */
export const isSuperAdminUser = (user: User | null): boolean => {
  if (!user || isPinUser(user)) return false;
  const email = (user.email || '').toLowerCase().trim();
  return email === SUPER_ADMIN_EMAIL && user.emailVerified === true;
};

/**
 * Resolves the user's effective portal access role given their optional Firestore membership record.
 */
export const getPortalAccessRole = (
  user: User | null,
  membership?: UserMembershipRecord | null
): PortalAccessRole => {
  if (!user) return 'guest';
  if (isSuperAdminUser(user)) return 'super_admin';
  if (membership && membership.status === 'active') {
    return membership.role === 'company_admin' ? 'company_admin' : 'standard';
  }
  if (!isPinUser(user)) {
    // Legacy Google admin before membership resolution
    return 'company_admin';
  }
  const pinHandle = extractPinUsername(user);
  if (pinHandle && dynamicTeamByUsername[pinHandle]?.role === 'company_admin') {
    return 'company_admin';
  }
  return 'standard';
};

/**
 * Returns user role: 'admin' (Super Admin or Company Admin), 'standard' for standard PIN users, or 'guest'
 */
export const getUserRole = (
  user: User | null,
  membership?: UserMembershipRecord | null
): 'admin' | 'standard' | 'guest' => {
  const effective = getPortalAccessRole(user, membership);
  if (effective === 'super_admin' || effective === 'company_admin') return 'admin';
  if (effective === 'standard') return 'standard';
  return 'guest';
};

/**
 * Checks whether the current user has administrative privileges (Super Admin or Company Admin)
 */
export const isAdminUser = (
  user: User | null,
  membership?: UserMembershipRecord | null
): boolean => {
  return getUserRole(user, membership) === 'admin';
};

/**
 * Returns human-readable role badge label
 */
export const getUserRoleLabel = (
  user: User | null,
  membership?: UserMembershipRecord | null
): string => {
  const effective = getPortalAccessRole(user, membership);
  if (effective === 'super_admin') return 'Super Admin';
  if (effective === 'company_admin') return 'Company Admin';
  if (effective === 'standard') return 'Standard User';
  return 'Read-Only';
};

export const KNOWN_ADMIN_EMAIL_MAP: Record<string, string> = {
  'cjvasta@gmail.com': 'Chris Vasta',
};

const formatEmailPrefixToName = (prefix: string): string => {
  const cleaned = prefix.trim();
  if (!cleaned) return 'Estates Admin';
  if (cleaned.toLowerCase() === 'cjvasta') return 'Chris Vasta';
  return cleaned
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
};

/**
 * Resolves the canonical display name for the user
 */
export const getUserDisplayName = (user: User | null): string => {
  if (!user) return 'Estates Staff';
  const email = (user.email || '').toLowerCase().trim();
  const parsedPin = parsePinSyntheticEmail(email);
  if (parsedPin) {
    const rawUser = parsedPin.username;
    if (dynamicTeamByUsername[rawUser]) {
      return dynamicTeamByUsername[rawUser].name;
    }
    if (TEAM_EMAIL_MAP[email]) {
      return TEAM_EMAIL_MAP[email].name;
    }
    if (TEAM_MEMBERS[rawUser]) {
      return TEAM_MEMBERS[rawUser].name;
    }
    return formatEmailPrefixToName(rawUser);
  }
  if (TEAM_EMAIL_MAP[email]) {
    return TEAM_EMAIL_MAP[email].name;
  }
  if (user.displayName && user.displayName.trim()) {
    return user.displayName.trim();
  }
  if (KNOWN_ADMIN_EMAIL_MAP[email]) {
    return KNOWN_ADMIN_EMAIL_MAP[email];
  }
  if (email) {
    return formatEmailPrefixToName(email.split('@')[0]);
  }
  return 'Estates Admin';
};

/**
 * Extracts initials from a user's display name or email for avatar badges
 */
export const getUserInitials = (userOrName?: User | string | null): string => {
  if (!userOrName) return 'GC';
  let name = '';
  if (typeof userOrName === 'string') {
    name = parseUserAttribution(userOrName).name;
  } else {
    name = getUserDisplayName(userOrName);
  }
  const clean = name.split('@')[0].trim();
  const parts = clean.split(/[\s._-]+/);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.substring(0, 2).toUpperCase() || 'GC';
};

/**
 * Formats a User into a standardized audit identity
 */
export const getFormattedUserIdentity = (
  user: User | null,
  membership?: UserMembershipRecord | null
): string => {
  if (!user) return 'Estates Staff';
  const name = getUserDisplayName(user);
  const role = getUserRoleLabel(user, membership);
  return `${name} (${role})`;
};

/**
 * Parses a stored userName attribution string into clean display name and optional role label,
 * normalizing known team/admin handles or emails so the user's real name is always displayed.
 */
export const parseUserAttribution = (
  rawUserName?: string | null
): { name: string; role: string | null; fullLabel: string } => {
  const raw = (rawUserName || '').trim();
  if (!raw) {
    return { name: 'Estates Staff', role: null, fullLabel: 'Estates Staff' };
  }

  // Match pattern like "Chris Vasta (Super Admin)", "Alex (Company Admin)", or "Margarita Miller (Standard User)"
  const roleMatch = raw.match(/^(.*?)\s*\((Super Admin|Company Admin|Admin|Standard User|Read-Only|Local)\)\s*$/i);
  let namePart = roleMatch ? roleMatch[1].trim() : raw;
  let rolePart: string | null = roleMatch ? roleMatch[2].trim() : null;

  const lower = namePart.toLowerCase();
  const parsedPin = parsePinSyntheticEmail(lower);
  const strippedHandle = parsedPin ? parsedPin.username : lower;

  if (dynamicTeamByUsername[strippedHandle]) {
    namePart = dynamicTeamByUsername[strippedHandle].name;
    rolePart =
      rolePart ||
      (dynamicTeamByUsername[strippedHandle].role === 'company_admin'
        ? 'Company Admin'
        : 'Standard User');
  } else if (TEAM_EMAIL_MAP[lower]) {
    namePart = TEAM_EMAIL_MAP[lower].name;
    rolePart = rolePart || 'Standard User';
  } else if (TEAM_MEMBERS[lower]) {
    namePart = TEAM_MEMBERS[lower].name;
    rolePart = rolePart || 'Standard User';
  } else if (KNOWN_ADMIN_EMAIL_MAP[lower]) {
    namePart = KNOWN_ADMIN_EMAIL_MAP[lower];
    rolePart = rolePart || 'Super Admin';
  } else if (lower === 'cjvasta') {
    namePart = 'Chris Vasta';
    rolePart = rolePart || 'Super Admin';
  } else if (parsedPin) {
    namePart = formatEmailPrefixToName(strippedHandle);
    rolePart = rolePart || 'Standard User';
  } else if (namePart.includes('@')) {
    namePart = formatEmailPrefixToName(namePart.split('@')[0]);
  }

  return {
    name: namePart || 'Estates Staff',
    role: rolePart,
    fullLabel: rolePart ? `${namePart} (${rolePart})` : namePart,
  };
};

