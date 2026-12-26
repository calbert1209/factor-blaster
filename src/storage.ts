import {
  ALL_TABLE_ROWS,
  AVATAR_IDS,
  THEME_IDS,
  type AvatarId,
  type KidProfile,
  type PersistedStateV2,
  type TableRow,
  type ThemeId,
  type TierId,
  type TrickyFactEntry,
} from './types';

export const STORAGE_KEY = 'factor-blaster:v2';
export const LEGACY_STORAGE_KEY = 'factor-blaster:v1';
export const DEFAULT_THEME: ThemeId = 'atomic-purple';
export const MAX_PROFILES = 6;
export const MAX_TRICKY_FACTS = 20;
export const MAX_NAME_LENGTH = 12;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_TIERS: readonly TierId[] = ['starter', 'core', 'custom'];
const VALID_AVATAR_SET = new Set<string>(AVATAR_IDS);
const VALID_THEME_SET = new Set<string>(THEME_IDS);
const VALID_ROW_SET = new Set<number>(ALL_TABLE_ROWS);

const COMPOSITE_PRODUCTS = (() => {
  const set = new Set<number>();
  for (let a = 2; a <= 12; a++) {
    for (let b = a; b <= 12; b++) {
      set.add(a * b);
    }
  }
  return set;
})();

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTierId(value: unknown): value is TierId {
  return typeof value === 'string' && VALID_TIERS.includes(value as TierId);
}

function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === 'string' && VALID_AVATAR_SET.has(value);
}

function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && VALID_THEME_SET.has(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}

export function sanitizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
}

function normalizeCustomRows(raw: unknown): TableRow[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<TableRow>();
  for (const item of raw) {
    if (typeof item === 'number' && Number.isInteger(item) && VALID_ROW_SET.has(item)) {
      unique.add(item as TableRow);
    }
  }
  return Array.from(unique).sort((a, b) => a - b);
}

export function sanitizeCustomRows(raw: unknown): TableRow[] {
  const normalized = normalizeCustomRows(raw);
  return normalized.length > 0 ? normalized : [...ALL_TABLE_ROWS];
}

export function isFullCustomRows(rows: readonly TableRow[]): boolean {
  return normalizeCustomRows(rows).length === ALL_TABLE_ROWS.length;
}

function capTrickyFacts(entries: TrickyFactEntry[]): TrickyFactEntry[] {
  if (entries.length <= MAX_TRICKY_FACTS) return entries;
  const sorted = [...entries].sort((a, b) => {
    if (a.count !== b.count) return b.count - a.count;
    return b.lastMissedAt.localeCompare(a.lastMissedAt);
  });
  return sorted.slice(0, MAX_TRICKY_FACTS);
}

export function createDefaultProfile(
  id = 'p_default',
  name = 'Player 1',
  avatar: AvatarId = 'rocket',
  nowIso = new Date().toISOString(),
  theme: ThemeId = DEFAULT_THEME,
): KidProfile {
  return {
    id,
    name: sanitizeName(name) || 'Player 1',
    avatar,
    theme,
    highScores: { starter: 0, core: 0, custom: 0 },
    customRows: [...ALL_TABLE_ROWS],
    trickyFacts: [],
    createdAt: nowIso,
  };
}

export function createDefaultState(nowIso = new Date().toISOString()): PersistedStateV2 {
  const defaultProfile = createDefaultProfile('p_default', 'Player 1', 'rocket', nowIso);
  return {
    schemaVersion: 2,
    activeProfileId: defaultProfile.id,
    selectedTier: 'core',
    muted: false,
    profiles: [defaultProfile],
  };
}

function parseProfile(value: unknown, version: 1 | 2): KidProfile | null {
  if (!isPlainObject(value)) return null;
  if (typeof value.id !== 'string' || value.id.length === 0) return null;
  if (typeof value.name !== 'string') return null;

  const name = sanitizeName(value.name);
  if (name.length === 0) return null;
  if (!isAvatarId(value.avatar)) return null;
  if (!isPlainObject(value.highScores)) return null;

  const hs = value.highScores;
  const thirdScore = version === 1 ? hs.full : hs.custom;
  if (
    !isNonNegativeInt(hs.starter) ||
    !isNonNegativeInt(hs.core) ||
    !isNonNegativeInt(thirdScore)
  ) {
    return null;
  }

  const trickyMap = new Map<number, TrickyFactEntry>();
  if (Array.isArray(value.trickyFacts)) {
    for (const item of value.trickyFacts) {
      if (!isPlainObject(item)) continue;
      const product = item.product;
      const count = item.count;
      const lastMissedAt = item.lastMissedAt;
      if (
        typeof product === 'number' &&
        COMPOSITE_PRODUCTS.has(product) &&
        isNonNegativeInt(count) &&
        count >= 1 &&
        typeof lastMissedAt === 'string' &&
        lastMissedAt.length > 0
      ) {
        const existing = trickyMap.get(product);
        if (!existing || count > existing.count) {
          trickyMap.set(product, { product, count, lastMissedAt });
        }
      }
    }
  }

  const createdAt =
    typeof value.createdAt === 'string' && value.createdAt.length > 0
      ? value.createdAt
      : new Date().toISOString();

  const customRows = version === 2 ? sanitizeCustomRows(value.customRows) : [...ALL_TABLE_ROWS];
  const theme = isThemeId(value.theme) ? value.theme : DEFAULT_THEME;

  return {
    id: value.id,
    name,
    avatar: value.avatar,
    theme,
    highScores: { starter: hs.starter, core: hs.core, custom: thirdScore },
    customRows,
    trickyFacts: capTrickyFacts(Array.from(trickyMap.values())),
    createdAt,
  };
}

export function parsePersistedState(raw: string): PersistedStateV2 | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isPlainObject(parsed)) return null;
  const version = parsed.schemaVersion;
  if (version !== 1 && version !== 2) return null;
  if (typeof parsed.muted !== 'boolean') return null;

  const rawTier = parsed.selectedTier;
  const selectedTier: TierId | null =
    version === 1 && rawTier === 'full'
      ? 'custom'
      : isTierId(rawTier)
        ? rawTier
        : null;
  if (!selectedTier) return null;
  if (!Array.isArray(parsed.profiles)) return null;

  const profiles: KidProfile[] = [];
  const seenIds = new Set<string>();
  for (const rawProfile of parsed.profiles) {
    const profile = parseProfile(rawProfile, version);
    if (!profile || seenIds.has(profile.id)) continue;
    seenIds.add(profile.id);
    profiles.push(profile);
    if (profiles.length >= MAX_PROFILES) break;
  }

  if (profiles.length === 0) return null;

  const activeProfileId =
    typeof parsed.activeProfileId === 'string' &&
    profiles.some((p) => p.id === parsed.activeProfileId)
      ? parsed.activeProfileId
      : profiles[0].id;

  return {
    schemaVersion: 2,
    activeProfileId,
    selectedTier,
    muted: parsed.muted,
    profiles,
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadState(storage: StorageLike | null = getDefaultStorage()): PersistedStateV2 {
  if (!storage) return createDefaultState();
  try {
    const rawV2 = storage.getItem(STORAGE_KEY);
    if (rawV2 !== null) {
      const parsedV2 = parsePersistedState(rawV2);
      if (parsedV2) return parsedV2;
    }
    const rawV1 = storage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1 !== null) {
      const migrated = parsePersistedState(rawV1);
      if (migrated) return migrated;
    }
    return createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(
  state: PersistedStateV2,
  storage: StorageLike | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function getActiveProfile(state: PersistedStateV2): KidProfile {
  return state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
}

export function upsertProfile(
  state: PersistedStateV2,
  input: { id?: string; name: string; avatar: AvatarId },
  nowIso = new Date().toISOString(),
): PersistedStateV2 | null {
  const name = sanitizeName(input.name);
  if (name.length === 0) return null;

  if (input.id) {
    const idx = state.profiles.findIndex((p) => p.id === input.id);
    if (idx !== -1) {
      const profiles = state.profiles.map((p, i) =>
        i === idx ? { ...p, name, avatar: input.avatar } : p,
      );
      return { ...state, profiles };
    }
  }

  if (state.profiles.length >= MAX_PROFILES) return null;
  const suffix = Math.random().toString(36).slice(2, 6);
  const newProfile = createDefaultProfile(`p_${Date.now()}_${suffix}`, name, input.avatar, nowIso);
  return {
    ...state,
    activeProfileId: newProfile.id,
    profiles: [...state.profiles, newProfile],
  };
}

export function updateCustomRows(
  state: PersistedStateV2,
  profileId: string,
  rows: readonly TableRow[],
): PersistedStateV2 {
  const normalized = normalizeCustomRows(rows);
  if (normalized.length === 0) return state;
  const idx = state.profiles.findIndex((p) => p.id === profileId);
  if (idx === -1) return state;
  return {
    ...state,
    profiles: state.profiles.map((p, i) =>
      i === idx ? { ...p, customRows: normalized } : p,
    ),
  };
}

export function updateProfileTheme(
  state: PersistedStateV2,
  profileId: string,
  theme: ThemeId,
): PersistedStateV2 {
  if (!isThemeId(theme)) return state;
  const idx = state.profiles.findIndex((p) => p.id === profileId);
  if (idx === -1 || state.profiles[idx].theme === theme) return state;
  return {
    ...state,
    profiles: state.profiles.map((p, i) => (i === idx ? { ...p, theme } : p)),
  };
}

export function deleteProfile(state: PersistedStateV2, profileId: string): PersistedStateV2 {
  if (state.profiles.length <= 1) return state;
  const nextProfiles = state.profiles.filter((p) => p.id !== profileId);
  if (nextProfiles.length === state.profiles.length) return state;
  const nextActiveId =
    state.activeProfileId === profileId ? nextProfiles[0].id : state.activeProfileId;
  return {
    ...state,
    activeProfileId: nextActiveId,
    profiles: nextProfiles,
  };
}

export function recordTrickyMiss(
  profile: KidProfile,
  product: number,
  nowIso = new Date().toISOString(),
): KidProfile {
  if (!COMPOSITE_PRODUCTS.has(product)) return profile;
  const existing = profile.trickyFacts.find((e) => e.product === product);
  const nextFacts = existing
    ? profile.trickyFacts.map((e) =>
        e.product === product ? { ...e, count: e.count + 1, lastMissedAt: nowIso } : e,
      )
    : [...profile.trickyFacts, { product, count: 1, lastMissedAt: nowIso }];

  return {
    ...profile,
    trickyFacts: capTrickyFacts(nextFacts),
  };
}

export function decrementTrickyFact(profile: KidProfile, product: number): KidProfile {
  const existing = profile.trickyFacts.find((e) => e.product === product);
  if (!existing) return profile;
  const nextFacts = profile.trickyFacts
    .map((e) => (e.product === product ? { ...e, count: e.count - 1 } : e))
    .filter((e) => e.count > 0);
  return {
    ...profile,
    trickyFacts: nextFacts,
  };
}

export function updateHighScore(
  profile: KidProfile,
  tier: TierId,
  score: number,
): KidProfile {
  const safeScore = Math.max(0, Math.floor(score));
  if (safeScore <= profile.highScores[tier]) return profile;
  return {
    ...profile,
    highScores: { ...profile.highScores, [tier]: safeScore },
  };
}
