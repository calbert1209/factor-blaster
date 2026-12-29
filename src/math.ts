import {
  ALL_TABLE_ROWS,
  TIER_CONFIGS,
  type Asteroid,
  type ProductEntry,
  type TableRow,
  type TierId,
} from './types';

function buildProductPool(maxRow: number, maxFactor: number): readonly ProductEntry[] {
  const byProduct = new Map<number, [number, number]>();
  for (let a = 2; a <= maxRow; a++) {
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

function buildCustomProductPool(customRows: readonly TableRow[]): readonly ProductEntry[] {
  const rowSet = new Set<number>(customRows);
  if (rowSet.size === 0 || rowSet.size === ALL_TABLE_ROWS.length) {
    return PRODUCT_POOLS.custom;
  }
  const byProduct = new Map<number, [number, number]>();
  for (let a = 2; a <= 12; a++) {
    for (let b = a; b <= 12; b++) {
      if (!rowSet.has(a) && !rowSet.has(b)) continue;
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
  starter: buildProductPool(TIER_CONFIGS.starter.maxTableRow, TIER_CONFIGS.starter.maxFactor),
  core: buildProductPool(TIER_CONFIGS.core.maxTableRow, TIER_CONFIGS.core.maxFactor),
  custom: buildProductPool(TIER_CONFIGS.custom.maxTableRow, TIER_CONFIGS.custom.maxFactor),
};

const FULL_SAMPLE_MAP = new Map<number, [number, number]>(
  PRODUCT_POOLS.custom.map((entry) => [entry.product, entry.sampleFactors]),
);

export function getProductPool(
  tier: TierId,
  customRows?: readonly TableRow[],
): readonly ProductEntry[] {
  if (tier === 'custom' && customRows && customRows.length > 0 && customRows.length < ALL_TABLE_ROWS.length) {
    return buildCustomProductPool(customRows);
  }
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

export function getSampleFactors(
  product: number,
  tier?: TierId,
  customRows?: readonly TableRow[],
): [number, number] | null {
  if (tier) {
    const found = getProductPool(tier, customRows).find((e) => e.product === product);
    if (found) return found.sampleFactors;
  }
  return FULL_SAMPLE_MAP.get(product) ?? null;
}

export function isCompositeInRange(n: number): boolean {
  return Number.isInteger(n) && n >= 4 && n <= 144 && FULL_SAMPLE_MAP.has(n);
}
