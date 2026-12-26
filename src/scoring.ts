export type Multiplier = 1 | 2 | 3 | 4;

export function streakToMultiplier(streak: number): Multiplier {
  if (streak >= 10) return 4;
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  return 1;
}

export function stepDownStreak(streak: number): number {
  if (streak >= 10) return 6;
  if (streak >= 6) return 3;
  return 0;
}

export function computeScoreDelta(multiplier: Multiplier): number {
  return 10 * multiplier;
}

export function computeWave(blastedCount: number): number {
  const safeCount = Math.max(0, Math.floor(blastedCount));
  return Math.floor(safeCount / 8) + 1;
}
