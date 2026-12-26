import {
  TIER_CONFIGS,
  type Asteroid,
  type ProductEntry,
  type TierId,
  type TrickyFactEntry,
} from './types';

const REFERENCE_PLAYFIELD_HEIGHT = 460;
const MIN_X_NORM = 0.12;
const MAX_X_NORM = 0.88;
const MIN_TOP_SPACING_NORM = 0.22;
const TOP_BAND_Y_NORM = 0.25;
const SPAWN_X_ATTEMPTS = 8;

export function maxConcurrentForWave(wave: number): number {
  const safeWave = Math.max(1, wave);
  return Math.min(4, 1 + Math.ceil(safeWave / 2));
}

export function spawnIntervalForWave(tier: TierId, wave: number): number {
  const safeWave = Math.max(1, wave);
  return Math.max(1200, TIER_CONFIGS[tier].baseSpawnIntervalMs * Math.pow(0.93, safeWave - 1));
}

export function fallSpeedForWave(tier: TierId, wave: number): number {
  const safeWave = Math.max(1, wave);
  const baseSpeedNorm = TIER_CONFIGS[tier].baseFallSpeedPxPerSec / REFERENCE_PLAYFIELD_HEIGHT;
  return baseSpeedNorm * (1 + Math.min(safeWave - 1, 10) * 0.08);
}

export function pickWeightedProduct(
  pool: readonly ProductEntry[],
  activeProducts: ReadonlySet<number>,
  trickyFacts: readonly TrickyFactEntry[],
  rng: () => number = Math.random,
  excludedRecent: readonly number[] = [],
): ProductEntry | null {
  const notActive = pool.filter((entry) => !activeProducts.has(entry.product));
  if (notActive.length === 0) return null;

  let eligible = notActive;
  if (excludedRecent.length > 0) {
    const recentSet = new Set(excludedRecent);
    const preferred = notActive.filter((entry) => !recentSet.has(entry.product));
    if (preferred.length > 0) {
      eligible = preferred;
    }
  }

  const trickyCounts = new Map<number, number>();
  for (const entry of trickyFacts) {
    trickyCounts.set(entry.product, entry.count);
  }

  let totalWeight = 0;
  const weights = eligible.map((entry) => {
    const count = trickyCounts.get(entry.product) ?? 0;
    const w = count > 0 ? 1 + Math.min(count, 4) * 0.75 : 1;
    totalWeight += w;
    return w;
  });

  const roll = Math.min(Math.max(rng(), 0), 0.999999999) * totalWeight;
  let acc = 0;
  for (let i = 0; i < eligible.length; i++) {
    acc += weights[i];
    if (roll < acc) {
      return eligible[i];
    }
  }
  return eligible[eligible.length - 1];
}

export function pickSpawnX(
  existingAsteroids: readonly Asteroid[],
  rng: () => number = Math.random,
): number {
  const topAsteroids = existingAsteroids.filter((a) => a.yNorm < TOP_BAND_Y_NORM);
  let fallbackX = MIN_X_NORM;
  let bestMinDist = -1;

  for (let attempt = 0; attempt < SPAWN_X_ATTEMPTS; attempt++) {
    const candidate = MIN_X_NORM + rng() * (MAX_X_NORM - MIN_X_NORM);
    if (topAsteroids.length === 0) {
      return candidate;
    }

    let minDist = Infinity;
    for (const other of topAsteroids) {
      const dist = Math.abs(candidate - other.xNorm);
      if (dist < minDist) minDist = dist;
    }

    if (minDist >= MIN_TOP_SPACING_NORM) {
      return candidate;
    }

    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      fallbackX = candidate;
    }
  }

  return fallbackX;
}
