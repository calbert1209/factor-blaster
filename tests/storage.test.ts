import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  LEGACY_STORAGE_KEY,
  MAX_PROFILES,
  MAX_TRICKY_FACTS,
  STORAGE_KEY,
  createDefaultState,
  decrementTrickyFact,
  deleteProfile,
  isFullCustomRows,
  loadState,
  parsePersistedState,
  recordTrickyMiss,
  sanitizeCustomRows,
  sanitizeName,
  saveState,
  updateCustomRows,
  updateHighScore,
  updateProfileTheme,
  upsertProfile,
  type StorageLike,
} from '../src/storage';
import { ALL_TABLE_ROWS } from '../src/types';

function createMemoryStorage(initial?: Record<string, string>): StorageLike {
  const map = new Map(Object.entries(initial ?? {}));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('storage', () => {
  it('falls back silently on missing, malformed, or wrong-version storage', () => {
    expect(loadState(createMemoryStorage()).profiles[0].name).toBe('Player 1');
    expect(loadState(createMemoryStorage({ [STORAGE_KEY]: '{bad json' })).schemaVersion).toBe(2);
    expect(
      loadState(
        createMemoryStorage({
          [STORAGE_KEY]: JSON.stringify({ schemaVersion: 3, profiles: [] }),
        }),
      ).profiles,
    ).toHaveLength(1);
  });

  it('degrades silently when storage throws SecurityError or QuotaExceededError', () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const loaded = loadState(throwing);
    expect(loaded.profiles).toHaveLength(1);
    expect(saveState(loaded, throwing)).toBe(false);
  });

  it('round-trips valid state and caps loaded profiles to 6', () => {
    let state = createDefaultState('2026-12-26T00:00:00.000Z');
    for (let i = 2; i <= 6; i++) {
      const next = upsertProfile(state, { name: `Kid ${i}`, avatar: 'star' });
      expect(next).not.toBeNull();
      state = next!;
    }
    expect(state.profiles).toHaveLength(MAX_PROFILES);
    expect(upsertProfile(state, { name: 'Kid 7', avatar: 'ufo' })).toBeNull();

    const store = createMemoryStorage();
    expect(saveState(state, store)).toBe(true);
    const loaded = loadState(store);
    expect(loaded.profiles).toHaveLength(6);
    expect(loaded.activeProfileId).toBe(state.activeProfileId);
  });

  it('sanitizes names and rejects empty names', () => {
    expect(sanitizeName('  Ada   Lovelace  ')).toBe('Ada Lovelace');
    expect(sanitizeName('123456789012345')).toBe('123456789012');
    const state = createDefaultState();
    expect(upsertProfile(state, { name: '   ', avatar: 'bot' })).toBeNull();
  });

  it('repairs invalid activeProfileId and filters non-composite trickyFacts', () => {
    const raw = JSON.stringify({
      schemaVersion: 2,
      activeProfileId: 'missing',
      selectedTier: 'starter',
      muted: true,
      profiles: [
        {
          id: 'p1',
          name: 'Sam',
          avatar: 'comet',
          highScores: { starter: 100, core: 20, custom: 0 },
          customRows: [8, 7, 7, 99, 1],
          trickyFacts: [
            { product: 13, count: 5, lastMissedAt: '2026-12-26T00:00:00.000Z' },
            { product: 24, count: 2, lastMissedAt: '2026-12-26T00:00:00.000Z' },
          ],
          createdAt: '2026-12-26T00:00:00.000Z',
        },
      ],
    });
    const parsed = parsePersistedState(raw);
    expect(parsed?.activeProfileId).toBe('p1');
    expect(parsed?.profiles[0].customRows).toEqual([7, 8]);
    expect(parsed?.profiles[0].trickyFacts.map((e) => e.product)).toEqual([24]);
  });

  it('migrates v1 storage to v2 without mutating the v1 key', () => {
    const v1Payload = JSON.stringify({
      schemaVersion: 1,
      activeProfileId: 'p1',
      selectedTier: 'full',
      muted: false,
      profiles: [
        {
          id: 'p1',
          name: 'Leo',
          avatar: 'rocket',
          highScores: { starter: 50, core: 120, full: 300 },
          trickyFacts: [{ product: 56, count: 2, lastMissedAt: '2026-12-26T00:00:00.000Z' }],
          createdAt: '2026-12-26T00:00:00.000Z',
        },
      ],
    });
    const store = createMemoryStorage({
      [STORAGE_KEY]: '{corrupt v2',
      [LEGACY_STORAGE_KEY]: v1Payload,
    });
    const loaded = loadState(store);
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.selectedTier).toBe('custom');
    expect(loaded.profiles[0].highScores.custom).toBe(300);
    expect(loaded.profiles[0].customRows).toEqual([...ALL_TABLE_ROWS]);
    expect(loaded.profiles[0].trickyFacts).toHaveLength(1);
    expect(store.getItem(LEGACY_STORAGE_KEY)).toBe(v1Payload);
  });

  it('edits an existing profile without losing scores, customRows, or trickyFacts', () => {
    let state = createDefaultState();
    const id = state.profiles[0].id;
    state = {
      ...state,
      profiles: [
        {
          ...state.profiles[0],
          highScores: { starter: 40, core: 90, custom: 200 },
          customRows: [7, 8],
          trickyFacts: [{ product: 56, count: 3, lastMissedAt: '2026-12-26T00:00:00.000Z' }],
        },
      ],
    };
    const updated = upsertProfile(state, { id, name: 'Nora', avatar: 'ufo' });
    expect(updated).not.toBeNull();
    expect(updated!.profiles).toHaveLength(1);
    expect(updated!.profiles[0].name).toBe('Nora');
    expect(updated!.profiles[0].avatar).toBe('ufo');
    expect(updated!.profiles[0].highScores).toEqual({ starter: 40, core: 90, custom: 200 });
    expect(updated!.profiles[0].customRows).toEqual([7, 8]);
    expect(updated!.profiles[0].trickyFacts).toHaveLength(1);
  });

  it('guards customRows against empty updates and detects full rows', () => {
    let state = createDefaultState();
    const id = state.profiles[0].id;
    expect(isFullCustomRows(state.profiles[0].customRows)).toBe(true);
    expect(sanitizeCustomRows([])).toEqual([...ALL_TABLE_ROWS]);

    state = updateCustomRows(state, id, [9, 7, 7]);
    expect(state.profiles[0].customRows).toEqual([7, 9]);
    expect(isFullCustomRows(state.profiles[0].customRows)).toBe(false);

    const unchanged = updateCustomRows(state, id, []);
    expect(unchanged.profiles[0].customRows).toEqual([7, 9]);
  });

  it('defaults missing/invalid profile theme to atomic-purple and updates per profile', () => {
    let state = createDefaultState();
    expect(state.profiles[0].theme).toBe(DEFAULT_THEME);

    state = upsertProfile(state, { name: 'Maya', avatar: 'star' })!;
    const firstId = state.profiles[0].id;
    const secondId = state.profiles[1].id;
    state = updateProfileTheme(state, secondId, 'bondi');
    expect(state.profiles[0].theme).toBe('atomic-purple');
    expect(state.profiles[1].theme).toBe('bondi');

    const store = createMemoryStorage();
    saveState(state, store);
    const reloaded = loadState(store);
    expect(reloaded.profiles[0].theme).toBe('atomic-purple');
    expect(reloaded.profiles[1].theme).toBe('bondi');

    const legacyV2WithoutTheme = JSON.stringify({
      ...state,
      profiles: [{ ...state.profiles[0], theme: 'nonexistent-theme' }],
    });
    const parsed = parsePersistedState(legacyV2WithoutTheme);
    expect(parsed?.profiles[0].id).toBe(firstId);
    expect(parsed?.profiles[0].theme).toBe(DEFAULT_THEME);
  });

  it('disallows deleting the last remaining profile', () => {
    let state = createDefaultState();
    expect(deleteProfile(state, state.profiles[0].id).profiles).toHaveLength(1);

    state = upsertProfile(state, { name: 'Maya', avatar: 'planet' })!;
    const afterDelete = deleteProfile(state, state.activeProfileId);
    expect(afterDelete.profiles).toHaveLength(1);
    expect(afterDelete.activeProfileId).toBe(afterDelete.profiles[0].id);
  });

  it('caps trickyFacts at 20 evicting lowest count then oldest timestamp', () => {
    const products = [
      4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 25, 27, 28, 30, 32, 35, 36, 40,
    ];
    let profile = createDefaultState().profiles[0];
    products.forEach((p, idx) => {
      const ts = `2026-12-26T00:00:${String(idx).padStart(2, '0')}.000Z`;
      profile = recordTrickyMiss(profile, p, ts);
    });
    expect(profile.trickyFacts).toHaveLength(MAX_TRICKY_FACTS);
    // All had count=1, so oldest (product 4) was evicted
    expect(profile.trickyFacts.some((e) => e.product === 4)).toBe(false);
    expect(profile.trickyFacts.some((e) => e.product === 40)).toBe(true);

    // Increment product 6 (which is now oldest among count=1), then add 42 => lowest count oldest (8) evicted
    profile = recordTrickyMiss(profile, 6, '2026-12-26T00:01:00.000Z');
    profile = recordTrickyMiss(profile, 42, '2026-12-26T00:02:00.000Z');
    expect(profile.trickyFacts).toHaveLength(MAX_TRICKY_FACTS);
    expect(profile.trickyFacts.some((e) => e.product === 6)).toBe(true);
    expect(profile.trickyFacts.some((e) => e.product === 8)).toBe(false);

    // Decrement removes entry at 0
    profile = decrementTrickyFact(profile, 42);
    expect(profile.trickyFacts.some((e) => e.product === 42)).toBe(false);
  });

  it('updates high score only when higher', () => {
    let profile = createDefaultState().profiles[0];
    profile = updateHighScore(profile, 'core', 120);
    expect(profile.highScores.core).toBe(120);
    profile = updateHighScore(profile, 'core', 80);
    expect(profile.highScores.core).toBe(120);
  });
});
