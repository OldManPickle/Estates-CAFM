import { User } from 'firebase/auth';
import { ManagedTeamMember } from '../types';

const USER_PINS_STORAGE_KEY = 'goodenough_cafm_user_pins_v1';
const ACTIVE_USER_STORAGE_KEY = 'goodenough_cafm_active_user_v1';
const LAST_ACTIVITY_STORAGE_KEY = 'goodenough_cafm_last_activity_v1';
const TEAM_MEMBERS_STORAGE_KEY = 'goodenough_cafm_team_members_v1';
const TEAM_MEMBERS_CLEARED_KEY = 'goodenough_cafm_team_members_cleared_v1';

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
  role: 'standard';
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

export const TEAM_EMAIL_MAP: Record<string, { name: string; role: 'standard' }> = {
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

export const isTeamMembersRosterCleared = (): boolean => {
  try {
    return localStorage.getItem(TEAM_MEMBERS_CLEARED_KEY) === 'true';
  } catch {
    return false;
  }
};

export const setTeamMembersRosterCleared = (cleared: boolean): void => {
  try {
    if (cleared) {
      localStorage.setItem(TEAM_MEMBERS_CLEARED_KEY, 'true');
    } else {
      localStorage.removeItem(TEAM_MEMBERS_CLEARED_KEY);
    }
  } catch {
    // Ignore storage errors
  }
};

export const loadStoredTeamMembers = (): ManagedTeamMember[] => {
  try {
    const raw = localStorage.getItem(TEAM_MEMBERS_STORAGE_KEY);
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
    // Fallback to default baseline members
  }
  const fallback = sortTeamMembers(DEFAULT_MANAGED_TEAM_MEMBERS);
  syncDynamicTeamMembers(fallback);
  return fallback;
};

export const saveTeamMembersToStorage = (members: ManagedTeamMember[]): void => {
  const sorted = sortTeamMembers(members);
  syncDynamicTeamMembers(sorted);
  try {
    localStorage.setItem(TEAM_MEMBERS_STORAGE_KEY, JSON.stringify(sorted));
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
 */
export const extractPinUsername = (user: User | null): string | null => {
  if (!isPinUser(user) || !user?.email) return null;
  return user.email.toLowerCase().trim().replace('@ppm-tracker.local', '');
};

/**
 * Returns user role: 'admin' for Google users, 'standard' for PIN users, or 'guest'
 */
export const getUserRole = (user: User | null): 'admin' | 'standard' | 'guest' => {
  if (!user) return 'guest';
  return isPinUser(user) ? 'standard' : 'admin';
};

/**
 * Checks whether the current user is an authenticated administrator
 */
export const isAdminUser = (user: User | null): boolean => {
  return getUserRole(user) === 'admin';
};

/**
 * Returns human-readable role badge label
 */
export const getUserRoleLabel = (user: User | null): string => {
  const role = getUserRole(user);
  if (role === 'admin') return 'Admin';
  if (role === 'standard') return 'Standard User';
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
  if (email.endsWith('@ppm-tracker.local')) {
    const rawUser = email.replace('@ppm-tracker.local', '');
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
export const getFormattedUserIdentity = (user: User | null): string => {
  if (!user) return 'Estates Staff';
  const name = getUserDisplayName(user);
  const role = getUserRoleLabel(user);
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

  // Match pattern like "Chris Vasta (Admin)" or "Margarita Miller (Standard User)"
  const roleMatch = raw.match(/^(.*?)\s*\((Admin|Standard User|Read-Only|Local)\)\s*$/i);
  let namePart = roleMatch ? roleMatch[1].trim() : raw;
  let rolePart: string | null = roleMatch ? roleMatch[2].trim() : null;

  const lower = namePart.toLowerCase();
  const strippedHandle = lower.endsWith('@ppm-tracker.local')
    ? lower.replace('@ppm-tracker.local', '')
    : lower;

  if (dynamicTeamByUsername[strippedHandle]) {
    namePart = dynamicTeamByUsername[strippedHandle].name;
    rolePart = rolePart || 'Standard User';
  } else if (TEAM_EMAIL_MAP[lower]) {
    namePart = TEAM_EMAIL_MAP[lower].name;
    rolePart = rolePart || 'Standard User';
  } else if (TEAM_MEMBERS[lower]) {
    namePart = TEAM_MEMBERS[lower].name;
    rolePart = rolePart || 'Standard User';
  } else if (KNOWN_ADMIN_EMAIL_MAP[lower]) {
    namePart = KNOWN_ADMIN_EMAIL_MAP[lower];
    rolePart = rolePart || 'Admin';
  } else if (lower === 'cjvasta') {
    namePart = 'Chris Vasta';
    rolePart = rolePart || 'Admin';
  } else if (lower.endsWith('@ppm-tracker.local')) {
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

