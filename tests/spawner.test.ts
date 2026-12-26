import { describe, expect, it } from 'vitest';
import { getProductPool } from '../src/math';
import {
  fallSpeedForWave,
  maxConcurrentForWave,
  pickSpawnX,
  pickWeightedProduct,
  spawnIntervalForWave,
} from '../src/spawner';
import type { Asteroid } from '../src/types';

function makeAsteroid(xNorm: number, yNorm: number): Asteroid {
  return {
    id: 1,
    product: 12,
    sampleFactors: [3, 4],
    xNorm,
    yNorm,
    speedNormPerSec: 0.1,
    radiusPx: 28,
    rotationRad: 0,
    angularVelRadPerSec: 0,
    spawnedAtMs: 0,
  };
}

describe('spawner', () => {
  it('caps concurrent asteroids per wave at 4', () => {
    expect(maxConcurrentForWave(1)).toBe(2);
    expect(maxConcurrentForWave(2)).toBe(2);
    expect(maxConcurrentForWave(3)).toBe(3);
    expect(maxConcurrentForWave(4)).toBe(3);
    expect(maxConcurrentForWave(5)).toBe(4);
    expect(maxConcurrentForWave(20)).toBe(4);
  });

  it('ramps spawn interval down with 1200ms floor', () => {
    expect(spawnIntervalForWave('starter', 1)).toBe(3600);
    expect(spawnIntervalForWave('starter', 2)).toBeCloseTo(3600 * 0.93);
    expect(spawnIntervalForWave('custom', 50)).toBe(1200);
  });

  it('ramps fall speed up and caps ramp at wave 11', () => {
    const w1 = fallSpeedForWave('core', 1);
    const w11 = fallSpeedForWave('core', 11);
    const w20 = fallSpeedForWave('core', 20);
    expect(w1).toBeCloseTo(38 / 460);
    expect(w11).toBeCloseTo(w1 * 1.8);
    expect(w20).toBeCloseTo(w11);
  });

  it('excludes active products and returns null when pool is exhausted', () => {
    const pool = getProductPool('starter');
    const allActive = new Set(pool.map((p) => p.product));
    expect(pickWeightedProduct(pool, allActive, [])).toBeNull();

    const active = new Set([4, 6, 8]);
    const picked = pickWeightedProduct(pool, active, [], () => 0);
    expect(picked?.product).toBe(9);
  });

  it('skips recently solved products even with max tricky weight and falls back safely', () => {
    const pool = [
      { product: 12, sampleFactors: [3, 4] as [number, number] },
      { product: 25, sampleFactors: [5, 5] as [number, number] },
    ];
    const tricky = [{ product: 12, count: 9, lastMissedAt: '2026-12-26T00:00:00.000Z' }];
    // Product 12 is on recent-solved cooldown, so 25 must be picked regardless of roll
    expect(pickWeightedProduct(pool, new Set(), tricky, () => 0, [12])?.product).toBe(25);
    expect(pickWeightedProduct(pool, new Set(), tricky, () => 0.99, [12])?.product).toBe(25);

    // If all non-active products are in recent cooldown, fall back to non-active (never active)
    expect(pickWeightedProduct(pool, new Set([25]), [], () => 0, [12])?.product).toBe(12);
    expect(pickWeightedProduct(pool, new Set([12, 25]), [], () => 0, [12])).toBeNull();
  });

  it('applies adaptive weight up to 4.0 for tricky facts', () => {
    const pool = [
      { product: 12, sampleFactors: [3, 4] as [number, number] },
      { product: 25, sampleFactors: [5, 5] as [number, number] },
    ];
    // product 12 weight = 1, product 25 weight = 1 + 4 * 0.75 = 4 (capped even for count=9)
    // total = 5, so roll at 0.21 * 5 = 1.05 selects product 25
    const tricky = [{ product: 25, count: 9, lastMissedAt: '2026-12-26T00:00:00.000Z' }];
    expect(pickWeightedProduct(pool, new Set(), tricky, () => 0.19)?.product).toBe(12);
    expect(pickWeightedProduct(pool, new Set(), tricky, () => 0.21)?.product).toBe(25);
  });

  it('keeps horizontal spacing from nearby top asteroids', () => {
    const existing = [makeAsteroid(0.5, 0.1)];
    const values = [0.52, 0.45, 0.1]; // first two too close to 0.5; 0.1 => xNorm ~ 0.196
    let idx = 0;
    const x = pickSpawnX(existing, () => values[idx++] ?? 0.9);
    expect(Math.abs(x - 0.5)).toBeGreaterThanOrEqual(0.22);
    expect(x).toBeGreaterThanOrEqual(0.12);
    expect(x).toBeLessThanOrEqual(0.88);
  });
});
