import { TIER_CONFIGS, type Asteroid, type ProductEntry, type TierId } from './types';

function buildProductPool(maxFactor: number): readonly ProductEntry[] {
  const byProduct = new Map<number, [number, number]>();
  for (let a = 2; a <= maxFactor; a++) {
    for (let b = a; b <= maxFactor; b++) {
      const product = a * b;
      if (!byProduct.has(product)) {
        byProduct.set(product, [a, b]);
      }
    }
  }
  return Array.from(byProduct.entries())
    .sort(([pA], [pB]) => pA - pB)
    .map(([product, sampleFactors]) => ({ product, sampleFactors }));
}

const PRODUCT_POOLS: Record<TierId, readonly ProductEntry[]> = {
  starter: buildProductPool(TIER_CONFIGS.starter.maxFactor),
  core: buildProductPool(TIER_CONFIGS.core.maxFactor),
  full: buildProductPool(TIER_CONFIGS.full.maxFactor),
};

const FULL_SAMPLE_MAP = new Map<number, [number, number]>(
  PRODUCT_POOLS.full.map((entry) => [entry.product, entry.sampleFactors]),
);

export function getProductPool(tier: TierId): readonly ProductEntry[] {
  return PRODUCT_POOLS[tier];
}

export function evaluatePair(a: number, b: number): { product: number } {
  return { product: a * b };
}

export function isValidFactorForTier(n: number, tier: TierId): boolean {
  const cfg = TIER_CONFIGS[tier];
  return Number.isInteger(n) && n >= cfg.minFactor && n <= cfg.maxFactor;
}

export function findLowestMatchingAsteroid(
  asteroids: readonly Asteroid[],
  product: number,
): Asteroid | null {
  let best: Asteroid | null = null;
  for (const asteroid of asteroids) {
    if (asteroid.product !== product) continue;
    if (
      best === null ||
      asteroid.yNorm > best.yNorm ||
      (asteroid.yNorm === best.yNorm && asteroid.id < best.id)
    ) {
      best = asteroid;
    }
  }
  return best;
}

export function getSampleFactors(product: number, tier?: TierId): [number, number] | null {
  if (tier) {
    const found = PRODUCT_POOLS[tier].find((e) => e.product === product);
    if (found) return found.sampleFactors;
  }
  return FULL_SAMPLE_MAP.get(product) ?? null;
}

export function isCompositeInRange(n: number): boolean {
  return Number.isInteger(n) && n >= 4 && n <= 144 && FULL_SAMPLE_MAP.has(n);
}
