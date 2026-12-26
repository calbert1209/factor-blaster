import { describe, expect, it } from 'vitest';
import {
  buildRunSummary,
  createRunState,
  stepRun,
  submitFactorPair,
} from '../src/engine';
import { createDefaultProfile } from '../src/storage';
import type { Asteroid } from '../src/types';

const LAYOUT = { width: 360, height: 420 };

function withAsteroid(product: number, yNorm: number, id = 1): Asteroid {
  return {
    id,
    product,
    sampleFactors: [3, 4],
    xNorm: 0.5,
    yNorm,
    speedNormPerSec: 0.1,
    radiusPx: 27,
    rotationRad: 0,
    angularVelRadPerSec: 0,
    spawnedAtMs: 0,
  };
}

describe('engine', () => {
  it('clamps dt to 50ms and speeds up empty-sky spawning', () => {
    const profile = createDefaultProfile();
    let state = createRunState('starter');
    state = { ...state, spawnTimerMs: 3000 };

    const after = stepRun(state, profile, 5000, () => 0.5);
    // Clamped dt=50ms; empty sky clamped spawnTimerMs to 350ms before check
    expect(after.state.elapsedMs).toBe(50);
    expect(after.state.spawnTimerMs).toBe(350);
  });

  it('auto-locks lowest matching asteroid, updates score/streak, and decrements trickyFacts', () => {
    let profile = {
      ...createDefaultProfile(),
      trickyFacts: [{ product: 12, count: 2, lastMissedAt: '2026-12-26T00:00:00.000Z' }],
    };
    let state = {
      ...createRunState('starter'),
      streak: 2,
      asteroids: [withAsteroid(12, 0.2, 1), withAsteroid(12, 0.7, 2)],
    };

    const res = submitFactorPair(state, profile, 3, 4, LAYOUT, () => 0.5);
    expect(res.outcome).toBe('hit');
    expect(res.state.asteroids.map((a) => a.id)).toEqual([1]);
    expect(res.state.streak).toBe(3);
    expect(res.state.multiplier).toBe(2);
    expect(res.state.score).toBe(20);
    expect(res.state.lasers).toHaveLength(1);
    expect(res.state.particles.length).toBeGreaterThanOrEqual(12);
    expect(res.state.particles.length).toBeLessThanOrEqual(60);
    expect(res.profile.trickyFacts[0].count).toBe(1);
  });

  it('handles Soft Miss with step-down streak, 1100ms banner, no shield loss, and no trickyFact record', () => {
    const profile = createDefaultProfile();
    const state = {
      ...createRunState('full'),
      streak: 10,
      multiplier: 4 as const,
      asteroids: [withAsteroid(24, 0.5, 1)],
    };

    const res = submitFactorPair(state, profile, 4, 7, LAYOUT);
    expect(res.outcome).toBe('miss');
    expect(res.state.streak).toBe(6);
    expect(res.state.multiplier).toBe(3);
    expect(res.state.shields).toBe(3);
    expect(res.state.banner?.text).toBe('4 × 7 = 28');
    expect(res.state.banner?.ttlMs).toBe(1100);
    expect(res.profile.trickyFacts).toHaveLength(0);
    expect(res.state.runMissedCounts).toEqual({});
  });

  it('ignores out-of-tier factor taps cleanly', () => {
    const profile = createDefaultProfile();
    const state = {
      ...createRunState('starter'),
      asteroids: [withAsteroid(12, 0.5, 1)],
    };
    const res = submitFactorPair(state, profile, 2, 6, LAYOUT);
    expect(res.outcome).toBe('ignored');
    expect(res.state.asteroids).toHaveLength(1);
  });

  it('decrements shields on impact, resets streak, records trickyFacts, and triggers gameOver at 0', () => {
    let profile = createDefaultProfile();
    let state = {
      ...createRunState('core'),
      shields: 1 as const,
      streak: 8,
      multiplier: 3 as const,
      asteroids: [{ ...withAsteroid(56, 0.998, 1), speedNormPerSec: 0.2 }],
    };

    const res = stepRun(state, profile, 50, () => 0.5, '2026-12-26T00:00:00.000Z');
    expect(res.shieldImpacts).toBe(1);
    expect(res.gameOver).toBe(true);
    expect(res.state.shields).toBe(0);
    expect(res.state.streak).toBe(0);
    expect(res.state.multiplier).toBe(1);
    expect(res.state.runMissedCounts).toEqual({ 56: 1 });
    expect(res.profile.trickyFacts).toEqual([
      { product: 56, count: 1, lastMissedAt: '2026-12-26T00:00:00.000Z' },
    ]);
  });

  it('builds run summary with top 3 missed facts sorted descending', () => {
    const state = {
      ...createRunState('full'),
      score: 180,
      blastedCount: 9,
      bestStreak: 6,
      wave: 2,
      runMissedCounts: { 56: 3, 24: 1, 72: 2, 48: 1 },
    };
    const summary = buildRunSummary(state, 100);
    expect(summary.isNewHighScore).toBe(true);
    expect(summary.trickyFacts).toHaveLength(3);
    expect(summary.trickyFacts.map((f) => f.product)).toEqual([56, 72, 24]);
    expect(summary.trickyFacts[0].examplePair).toEqual([7, 8]);
  });
});
