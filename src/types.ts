export type TierId = 'starter' | 'core' | 'full';

export interface TierConfig {
  readonly id: TierId;
  readonly label: string;
  readonly minFactor: 2;
  readonly maxFactor: 5 | 9 | 12;
  readonly baseFallSpeedPxPerSec: number;
  readonly baseSpawnIntervalMs: number;
}

export const TIER_CONFIGS: Record<TierId, TierConfig> = {
  starter: {
    id: 'starter',
    label: 'Starter (2–5)',
    minFactor: 2,
    maxFactor: 5,
    baseFallSpeedPxPerSec: 34,
    baseSpawnIntervalMs: 3600,
  },
  core: {
    id: 'core',
    label: 'Core (2–9)',
    minFactor: 2,
    maxFactor: 9,
    baseFallSpeedPxPerSec: 38,
    baseSpawnIntervalMs: 3300,
  },
  full: {
    id: 'full',
    label: 'Full (2–12)',
    minFactor: 2,
    maxFactor: 12,
    baseFallSpeedPxPerSec: 40,
    baseSpawnIntervalMs: 3100,
  },
};

export const AVATAR_IDS = ['rocket', 'comet', 'star', 'planet', 'bot', 'ufo'] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export type ScreenState = 'menu' | 'playing' | 'paused' | 'summary';

export interface ProductEntry {
  product: number;
  sampleFactors: [number, number];
}

export interface PlayfieldLayout {
  width: number;
  height: number;
}

export interface Asteroid {
  id: number;
  product: number;
  /** Canonical example pair used only if displaying a hint in post-run recap. */
  sampleFactors: [number, number];
  /** Normalized horizontal position in [0.12, 0.88] of playfield width. */
  xNorm: number;
  /** Normalized vertical progress: 0 = top spawn edge, 1 = blaster impact line. */
  yNorm: number;
  /** Normalized vertical speed per second. */
  speedNormPerSec: number;
  radiusPx: number;
  rotationRad: number;
  angularVelRadPerSec: number;
  spawnedAtMs: number;
}

export interface LaserShot {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  ttlMs: number;
  maxTtlMs: 180;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  ttlMs: number;
  maxTtlMs: number;
}

export interface FeedbackBanner {
  text: string;
  kind: 'miss' | 'hit' | 'wave' | 'shield';
  ttlMs: number;
  maxTtlMs: number;
}

export interface RunState {
  tier: TierId;
  wave: number;
  score: number;
  blastedCount: number;
  streak: number;
  bestStreak: number;
  multiplier: 1 | 2 | 3 | 4;
  shields: 0 | 1 | 2 | 3;
  elapsedMs: number;
  spawnTimerMs: number;
  asteroids: Asteroid[];
  lasers: LaserShot[];
  particles: Particle[];
  banner: FeedbackBanner | null;
  selectedFactors: [number] | [];
  /** Product -> count of shield-loss impacts during this Run only. */
  runMissedCounts: Record<number, number>;
  nextEntityId: number;
  screenShakeMs: number;
}

export interface RunSummary {
  tier: TierId;
  score: number;
  previousHighScore: number;
  isNewHighScore: boolean;
  blastedCount: number;
  bestStreak: number;
  waveReached: number;
  /** Top 1–3 missed products from this Run (or empty if flawless). */
  trickyFacts: Array<{ product: number; examplePair: [number, number]; misses: number }>;
}

export interface TrickyFactEntry {
  product: number;
  count: number;
  lastMissedAt: string;
}

export interface KidProfile {
  id: string;
  name: string;
  avatar: AvatarId;
  highScores: Record<TierId, number>;
  trickyFacts: TrickyFactEntry[];
  createdAt: string;
}

export interface PersistedStateV1 {
  schemaVersion: 1;
  activeProfileId: string;
  selectedTier: TierId;
  muted: boolean;
  profiles: KidProfile[];
}
