import { describe, expect, it } from 'vitest';
import {
  evaluatePair,
  findLowestMatchingAsteroid,
  getProductPool,
  getSampleFactors,
  isCompositeInRange,
  isValidFactorForTier,
} from '../src/math';
import type { Asteroid } from '../src/types';

function makeAsteroid(id: number, product: number, yNorm: number): Asteroid {
  return {
    id,
    product,
    sampleFactors: [2, 2],
    xNorm: 0.5,
    yNorm,
    speedNormPerSec: 0.1,
    radiusPx: 28,
    rotationRad: 0,
    angularVelRadPerSec: 0,
    spawnedAtMs: 0,
  };
}

describe('math', () => {
  it('precomputes exact distinct product pools per tier', () => {
    expect(getProductPool('starter').map((p) => p.product)).toEqual([
      4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 25, 27, 28, 30, 32, 35, 36, 40, 45,
    ]);
    expect(getProductPool('core')).toHaveLength(31);
    expect(getProductPool('custom')).toHaveLength(53);
  });

  it('builds custom product pools from toggled rows including at least one factor', () => {
    const sevens = getProductPool('custom', [7]);
    expect(sevens.map((p) => p.product)).toEqual([
      14, 21, 28, 35, 42, 49, 56, 63, 70, 77, 84,
    ]);
    expect(sevens.every((p) => p.sampleFactors.includes(7))).toBe(true);

    const sevenAndEight = getProductPool('custom', [7, 8]);
    expect(sevenAndEight.length).toBeGreaterThan(sevens.length);
    expect(
      sevenAndEight.every(
        (p) => p.sampleFactors.includes(7) || p.sampleFactors.includes(8),
      ),
    ).toBe(true);

    expect(
      getProductPool('custom', [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    ).toHaveLength(53);
  });

  it('evaluates pairs including squares', () => {
    expect(evaluatePair(6, 6)).toEqual({ product: 36 });
    expect(evaluatePair(7, 8)).toEqual({ product: 56 });
    expect(evaluatePair(12, 12)).toEqual({ product: 144 });
  });

  it('validates factors strictly within each tier', () => {
    expect(isValidFactorForTier(1, 'starter')).toBe(false);
    expect(isValidFactorForTier(2, 'starter')).toBe(true);
    expect(isValidFactorForTier(5, 'starter')).toBe(true);
    expect(isValidFactorForTier(6, 'starter')).toBe(true);
    expect(isValidFactorForTier(9, 'starter')).toBe(true);
    expect(isValidFactorForTier(10, 'starter')).toBe(false);
    expect(isValidFactorForTier(9, 'core')).toBe(true);
    expect(isValidFactorForTier(10, 'core')).toBe(false);
    expect(isValidFactorForTier(12, 'custom')).toBe(true);
    expect(isValidFactorForTier(13, 'custom')).toBe(false);
    expect(isValidFactorForTier(2.5, 'custom')).toBe(false);
  });

  it('finds lowest matching asteroid and tie-breaks by lowest id', () => {
    const asteroids = [
      makeAsteroid(3, 24, 0.3),
      makeAsteroid(5, 24, 0.7),
      makeAsteroid(2, 24, 0.7),
      makeAsteroid(4, 36, 0.9),
    ];
    expect(findLowestMatchingAsteroid(asteroids, 24)?.id).toBe(2);
    expect(findLowestMatchingAsteroid(asteroids, 12)).toBeNull();
  });

  it('returns canonical sample factors within the requested tier', () => {
    expect(getSampleFactors(12, 'starter')).toEqual([2, 6]);
    expect(getSampleFactors(45, 'starter')).toEqual([5, 9]);
    expect(getSampleFactors(12, 'custom')).toEqual([2, 6]);
    expect(getSampleFactors(24, 'custom', [8])).toEqual([3, 8]);
    expect(getSampleFactors(13)).toBeNull();
  });

  it('identifies valid 2–12 composite products', () => {
    expect(isCompositeInRange(4)).toBe(true);
    expect(isCompositeInRange(56)).toBe(true);
    expect(isCompositeInRange(144)).toBe(true);
    expect(isCompositeInRange(13)).toBe(false);
    expect(isCompositeInRange(26)).toBe(false);
    expect(isCompositeInRange(1)).toBe(false);
    expect(isCompositeInRange(145)).toBe(false);
  });
});
