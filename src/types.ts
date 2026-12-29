export type TierId = 'starter' | 'core' | 'custom';

export const ALL_TABLE_ROWS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export type TableRow = (typeof ALL_TABLE_ROWS)[number];

export interface TierConfig {
  readonly id: TierId;
  readonly label: string;
  readonly minFactor: 2;
  readonly maxFactor: 9 | 12;
  readonly maxTableRow: 5 | 9 | 12;
  readonly baseFallSpeedPxPerSec: number;
  readonly baseSpawnIntervalMs: number;
}

export const TIER_CONFIGS: Record<TierId, TierConfig> = {
  starter: {
    id: 'starter',
    label: 'Starter (2–5)',
    minFactor: 2,
    maxFactor: 9,
    maxTableRow: 5,
    baseFallSpeedPxPerSec: 34,
    baseSpawnIntervalMs: 3600,
  },
  core: {
    id: 'core',
    label: 'Core (2–9)',
    minFactor: 2,
    maxFactor: 9,
    maxTableRow: 9,
    baseFallSpeedPxPerSec: 38,
    baseSpawnIntervalMs: 3300,
  },
  custom: {
    id: 'custom',
    label: 'Custom (2–12)',
    minFactor: 2,
    maxFactor: 12,
    maxTableRow: 12,
    baseFallSpeedPxPerSec: 40,
    baseSpawnIntervalMs: 3100,
  },
};

export const AVATAR_IDS = ['rocket', 'comet', 'star', 'planet', 'bot', 'ufo'] as const;

export type AvatarId = (typeof AVATAR_IDS)[number];

export const THEME_IDS = [
  'atomic-purple',
  'bondi',
  'hotline',
  'clear',
  'strawberry',
  'sixteen-bit',
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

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
  multiplier: 1 | 2 | 3 | 4;
}

export interface HitCallout {
  id: number;
  text: string;
  pointsText: string;
  x: number;
  y: number;
  ttlMs: number;
  maxTtlMs: 850;
  multiplier: 1 | 2 | 3 | 4;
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
  customRows: TableRow[];
  tracksHighScore: boolean;
  wave: number;
  score: number;
  blastedCount: number;
  streak: number;
  bestStreak: number;
  multiplier: 1 | 2 | 3 | 4;
  shields: 0 | 1 | 2 | 3;
  elapsedMs: number;
  spawnTimerMs: number;
  resumeCountdownMs: number;
  asteroids: Asteroid[];
  lasers: LaserShot[];
  hitCallouts: HitCallout[];
  particles: Particle[];
  banner: FeedbackBanner | null;
  selectedFactors: [number] | [];
  /** FIFO list of the most recently solved products (cooldown against immediate respawn). */
  recentSolvedProducts: number[];
  /** Product -> count of shield-loss impacts during this Run only. */
  runMissedCounts: Record<number, number>;
  nextEntityId: number;
  screenShakeMs: number;
}

export interface RunSummary {
  tier: TierId;
  tracksHighScore: boolean;
  customRows?: TableRow[];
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
  theme: ThemeId;
  highScores: Record<TierId, number>;
  customRows: TableRow[];
  trickyFacts: TrickyFactEntry[];
  createdAt: string;
}

export interface PersistedStateV2 {
  schemaVersion: 2;
  activeProfileId: string;
  selectedTier: TierId;
  muted: boolean;
  profiles: KidProfile[];
}
