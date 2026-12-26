import { describe, expect, it } from 'vitest';
import {
  computeScoreDelta,
  computeWave,
  stepDownStreak,
  streakToMultiplier,
} from '../src/scoring';

describe('scoring', () => {
  it('maps streak thresholds to multipliers', () => {
    expect(streakToMultiplier(0)).toBe(1);
    expect(streakToMultiplier(2)).toBe(1);
    expect(streakToMultiplier(3)).toBe(2);
    expect(streakToMultiplier(5)).toBe(2);
    expect(streakToMultiplier(6)).toBe(3);
    expect(streakToMultiplier(9)).toBe(3);
    expect(streakToMultiplier(10)).toBe(4);
    expect(streakToMultiplier(25)).toBe(4);
  });

  it('steps streak down one multiplier tier on Soft Miss', () => {
    expect(stepDownStreak(15)).toBe(6);
    expect(stepDownStreak(10)).toBe(6);
    expect(stepDownStreak(9)).toBe(3);
    expect(stepDownStreak(6)).toBe(3);
    expect(stepDownStreak(5)).toBe(0);
    expect(stepDownStreak(3)).toBe(0);
    expect(stepDownStreak(2)).toBe(0);
    expect(stepDownStreak(0)).toBe(0);
  });

  it('computes score deltas per multiplier', () => {
    expect(computeScoreDelta(1)).toBe(10);
    expect(computeScoreDelta(2)).toBe(20);
    expect(computeScoreDelta(3)).toBe(30);
    expect(computeScoreDelta(4)).toBe(40);
  });

  it('advances wave every 8 blasted asteroids', () => {
    expect(computeWave(0)).toBe(1);
    expect(computeWave(7)).toBe(1);
    expect(computeWave(8)).toBe(2);
    expect(computeWave(15)).toBe(2);
    expect(computeWave(16)).toBe(3);
    expect(computeWave(-3)).toBe(1);
  });
});
