import {
  AVATAR_IDS,
  type AvatarId,
  type KidProfile,
  type PersistedStateV1,
  type TierId,
  type TrickyFactEntry,
} from './types';

export const STORAGE_KEY = 'factor-blaster:v1';
export const MAX_PROFILES = 6;
export const MAX_TRICKY_FACTS = 20;
export const MAX_NAME_LENGTH = 12;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_TIERS: readonly TierId[] = ['starter', 'core', 'full'];
const VALID_AVATAR_SET = new Set<string>(AVATAR_IDS);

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

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}

export function sanitizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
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
): KidProfile {
  return {
    id,
    name: sanitizeName(name) || 'Player 1',
    avatar,
    highScores: { starter: 0, core: 0, full: 0 },
    trickyFacts: [],
    createdAt: nowIso,
  };
}

export function createDefaultState(nowIso = new Date().toISOString()): PersistedStateV1 {
  const defaultProfile = createDefaultProfile('p_default', 'Player 1', 'rocket', nowIso);
  return {
    schemaVersion: 1,
    activeProfileId: defaultProfile.id,
    selectedTier: 'core',
    muted: false,
    profiles: [defaultProfile],
  };
}

function parseProfile(value: unknown): KidProfile | null {
  if (!isPlainObject(value)) return null;
  if (typeof value.id !== 'string' || value.id.length === 0) return null;
  if (typeof value.name !== 'string') return null;

  const name = sanitizeName(value.name);
  if (name.length === 0) return null;
  if (!isAvatarId(value.avatar)) return null;
  if (!isPlainObject(value.highScores)) return null;

  const hs = value.highScores;
  if (
    !isNonNegativeInt(hs.starter) ||
    !isNonNegativeInt(hs.core) ||
    !isNonNegativeInt(hs.full)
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

  return {
    id: value.id,
    name,
    avatar: value.avatar,
    highScores: { starter: hs.starter, core: hs.core, full: hs.full },
    trickyFacts: capTrickyFacts(Array.from(trickyMap.values())),
    createdAt,
  };
}

export function parsePersistedState(raw: string): PersistedStateV1 | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isPlainObject(parsed)) return null;
  if (parsed.schemaVersion !== 1) return null;
  if (typeof parsed.muted !== 'boolean') return null;
  if (!isTierId(parsed.selectedTier)) return null;
  if (!Array.isArray(parsed.profiles)) return null;

  const profiles: KidProfile[] = [];
  const seenIds = new Set<string>();
  for (const rawProfile of parsed.profiles) {
    const profile = parseProfile(rawProfile);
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
    schemaVersion: 1,
    activeProfileId,
    selectedTier: parsed.selectedTier,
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

export function loadState(storage: StorageLike | null = getDefaultStorage()): PersistedStateV1 {
  if (!storage) return createDefaultState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return createDefaultState();
    return parsePersistedState(raw) ?? createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(
  state: PersistedStateV1,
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

export function getActiveProfile(state: PersistedStateV1): KidProfile {
  return state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
}

export function upsertProfile(
  state: PersistedStateV1,
  input: { id?: string; name: string; avatar: AvatarId },
  nowIso = new Date().toISOString(),
): PersistedStateV1 | null {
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

export function deleteProfile(state: PersistedStateV1, profileId: string): PersistedStateV1 {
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
