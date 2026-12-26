import {
  evaluatePair,
  findLowestMatchingAsteroid,
  getProductPool,
  getSampleFactors,
  isValidFactorForTier,
} from './math';
import {
  computeScoreDelta,
  computeWave,
  stepDownStreak,
  streakToMultiplier,
} from './scoring';
import {
  fallSpeedForWave,
  maxConcurrentForWave,
  pickSpawnX,
  pickWeightedProduct,
  spawnIntervalForWave,
} from './spawner';
import { decrementTrickyFact, isFullCustomRows, recordTrickyMiss, sanitizeCustomRows } from './storage';
import type {
  Asteroid,
  HitCallout,
  KidProfile,
  Particle,
  PlayfieldLayout,
  RunState,
  RunSummary,
  TableRow,
  TierId,
} from './types';

const MAX_DT_MS = 50;
const MAX_PARTICLES = 60;
const MAX_HIT_CALLOUTS = 8;
const LASER_TTL_MS = 180;
const HIT_CALLOUT_TTL_MS = 850;
const HIT_CALLOUT_RISE_PX_PER_SEC = 36;
const MISS_BANNER_TTL_MS = 1100;
const WAVE_BANNER_TTL_MS = 1200;
const SHIELD_BANNER_TTL_MS = 1300;
const RESUME_COUNTDOWN_MS = 1500;
const RECENT_SOLVED_COOLDOWN = 3;
const EMPTY_SKY_CLAMP_MS = 350;
const SCREEN_SHAKE_MS = 260;
const BLASTER_MARGIN_BOTTOM = 26;
const TOP_SPAWN_OFFSET = 14;
const PARTICLE_COLORS = ['#22d3ee', '#f472b6', '#fbbf24', '#e0f2fe', '#34d399'];

export interface StepResult {
  state: RunState;
  profile: KidProfile;
  shieldImpacts: number;
  gameOver: boolean;
}

export interface SubmitResult {
  state: RunState;
  profile: KidProfile;
  outcome: 'hit' | 'miss' | 'ignored';
  product?: number;
  waveIncreased?: boolean;
}

export function createRunState(tier: TierId, customRows?: readonly TableRow[]): RunState {
  const rows = sanitizeCustomRows(customRows);
  return {
    tier,
    customRows: rows,
    tracksHighScore: tier !== 'custom' || isFullCustomRows(rows),
    wave: 1,
    score: 0,
    blastedCount: 0,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    shields: 3,
    elapsedMs: 0,
    spawnTimerMs: EMPTY_SKY_CLAMP_MS,
    resumeCountdownMs: 0,
    asteroids: [],
    lasers: [],
    hitCallouts: [],
    particles: [],
    banner: null,
    selectedFactors: [],
    recentSolvedProducts: [],
    runMissedCounts: {},
    nextEntityId: 1,
    screenShakeMs: 0,
  };
}

export function startResumeCountdown(state: RunState): RunState {
  return {
    ...state,
    resumeCountdownMs: RESUME_COUNTDOWN_MS,
    selectedFactors: [],
    screenShakeMs: 0,
  };
}

function asteroidScreenPos(
  asteroid: Asteroid,
  layout: PlayfieldLayout,
): { x: number; y: number } {
  const impactY = Math.max(80, layout.height - BLASTER_MARGIN_BOTTOM);
  return {
    x: asteroid.xNorm * layout.width,
    y: TOP_SPAWN_OFFSET + asteroid.yNorm * (impactY - TOP_SPAWN_OFFSET),
  };
}

function spawnExplosion(
  existing: Particle[],
  x: number,
  y: number,
  rng: () => number,
): Particle[] {
  const count = 12 + Math.floor(rng() * 7); // 12..18 particles
  const created: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const speed = 60 + rng() * 140;
    const ttl = 320 + rng() * 240;
    created.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 2 + rng() * 2.5,
      color: PARTICLE_COLORS[Math.floor(rng() * PARTICLE_COLORS.length)],
      ttlMs: ttl,
      maxTtlMs: ttl,
    });
  }
  const combined = [...existing, ...created];
  return combined.length > MAX_PARTICLES
    ? combined.slice(combined.length - MAX_PARTICLES)
    : combined;
}

export function stepRun(
  state: RunState,
  profile: KidProfile,
  rawDtMs: number,
  rng: () => number = Math.random,
  nowIso = new Date().toISOString(),
): StepResult {
  const dtMs = Math.min(Math.max(Number.isFinite(rawDtMs) ? rawDtMs : 0, 0), MAX_DT_MS);
  const dtSec = dtMs / 1000;

  let screenShakeMs = Math.max(0, state.screenShakeMs - dtMs);
  let banner = state.banner
    ? { ...state.banner, ttlMs: state.banner.ttlMs - dtMs }
    : null;
  if (banner && banner.ttlMs <= 0) {
    banner = null;
  }

  // Advance lasers
  const lasers = state.lasers
    .map((l) => ({ ...l, ttlMs: l.ttlMs - dtMs }))
    .filter((l) => l.ttlMs > 0);

  // Advance floating hit callouts
  const hitCallouts = state.hitCallouts
    .map((c) => ({
      ...c,
      y: c.y - HIT_CALLOUT_RISE_PX_PER_SEC * dtSec,
      ttlMs: c.ttlMs - dtMs,
    }))
    .filter((c) => c.ttlMs > 0);

  // Advance particles
  const particles = state.particles
    .map((p) => ({
      ...p,
      x: p.x + p.vx * dtSec,
      y: p.y + p.vy * dtSec,
      ttlMs: p.ttlMs - dtMs,
    }))
    .filter((p) => p.ttlMs > 0);

  // Hold simulation while resuming from pause
  if (state.resumeCountdownMs > 0) {
    return {
      state: {
        ...state,
        resumeCountdownMs: Math.max(0, state.resumeCountdownMs - dtMs),
        lasers,
        hitCallouts,
        particles,
        banner,
        screenShakeMs,
      },
      profile,
      shieldImpacts: 0,
      gameOver: false,
    };
  }

  let nextProfile = profile;
  let shields = state.shields;
  let streak = state.streak;
  let multiplier = state.multiplier;
  let runMissedCounts = state.runMissedCounts;
  let shieldImpacts = 0;
  const remainingAsteroids: Asteroid[] = [];

  for (const asteroid of state.asteroids) {
    const nextY = asteroid.yNorm + asteroid.speedNormPerSec * dtSec;
    if (nextY >= 1) {
      shieldImpacts += 1;
      shields = Math.max(0, shields - 1) as 0 | 1 | 2 | 3;
      streak = 0;
      multiplier = 1;
      screenShakeMs = SCREEN_SHAKE_MS;
      banner = {
        text: `Missed ${asteroid.product} (${asteroid.sampleFactors[0]} × ${asteroid.sampleFactors[1]})`,
        kind: 'shield',
        ttlMs: SHIELD_BANNER_TTL_MS,
        maxTtlMs: SHIELD_BANNER_TTL_MS,
      };
      if (runMissedCounts === state.runMissedCounts) {
        runMissedCounts = { ...state.runMissedCounts };
      }
      runMissedCounts[asteroid.product] = (runMissedCounts[asteroid.product] ?? 0) + 1;
      nextProfile = recordTrickyMiss(nextProfile, asteroid.product, nowIso);
    } else {
      remainingAsteroids.push({
        ...asteroid,
        yNorm: nextY,
        rotationRad: asteroid.rotationRad + asteroid.angularVelRadPerSec * dtSec,
      });
    }
  }

  const elapsedMs = state.elapsedMs + dtMs;
  let nextEntityId = state.nextEntityId;
  let spawnTimerMs = state.spawnTimerMs - dtMs;

  const gameOver = shields === 0;
  if (!gameOver) {
    const maxConcurrent = maxConcurrentForWave(state.wave);
    if (remainingAsteroids.length === 0) {
      spawnTimerMs = Math.min(spawnTimerMs, EMPTY_SKY_CLAMP_MS);
    }

    if (spawnTimerMs <= 0 && remainingAsteroids.length < maxConcurrent) {
      const pool = getProductPool(state.tier, state.customRows);
      const activeProducts = new Set(remainingAsteroids.map((a) => a.product));
      const picked = pickWeightedProduct(
        pool,
        activeProducts,
        nextProfile.trickyFacts,
        rng,
        state.recentSolvedProducts,
      );
      if (picked) {
        const xNorm = pickSpawnX(remainingAsteroids, rng);
        const speedNormPerSec = fallSpeedForWave(state.tier, state.wave);
        const radiusPx = picked.product >= 100 ? 31 : 27;
        remainingAsteroids.push({
          id: nextEntityId++,
          product: picked.product,
          sampleFactors: picked.sampleFactors,
          xNorm,
          yNorm: 0,
          speedNormPerSec,
          radiusPx,
          rotationRad: rng() * Math.PI * 2,
          angularVelRadPerSec: (rng() - 0.5) * 0.9,
          spawnedAtMs: elapsedMs,
        });
      }
      spawnTimerMs = spawnIntervalForWave(state.tier, state.wave);
    }
  }

  return {
    state: {
      ...state,
      shields,
      streak,
      multiplier,
      elapsedMs,
      spawnTimerMs,
      asteroids: remainingAsteroids,
      lasers,
      hitCallouts,
      particles,
      banner,
      runMissedCounts,
      nextEntityId,
      screenShakeMs,
    },
    profile: nextProfile,
    shieldImpacts,
    gameOver,
  };
}

export function submitFactorPair(
  state: RunState,
  profile: KidProfile,
  a: number,
  b: number,
  layout: PlayfieldLayout,
  rng: () => number = Math.random,
): SubmitResult {
  if (state.resumeCountdownMs > 0) {
    return { state, profile, outcome: 'ignored' };
  }

  if (!isValidFactorForTier(a, state.tier) || !isValidFactorForTier(b, state.tier)) {
    return { state: { ...state, selectedFactors: [] }, profile, outcome: 'ignored' };
  }

  const { product } = evaluatePair(a, b);
  const target = findLowestMatchingAsteroid(state.asteroids, product);

  if (target) {
    const remaining = state.asteroids.filter((item) => item.id !== target.id);
    const blastedCount = state.blastedCount + 1;
    const streak = state.streak + 1;
    const bestStreak = Math.max(state.bestStreak, streak);
    const multiplier = streakToMultiplier(streak);
    const points = computeScoreDelta(multiplier);
    const score = state.score + points;
    const wave = computeWave(blastedCount);
    const waveIncreased = wave > state.wave;

    const fromX = layout.width / 2;
    const fromY = Math.max(80, layout.height - BLASTER_MARGIN_BOTTOM) + 6;
    const targetPos = asteroidScreenPos(target, layout);

    const laserId = state.nextEntityId;
    const calloutId = state.nextEntityId + 1;
    const nextEntityId = state.nextEntityId + 2;
    const lasers = [
      ...state.lasers,
      {
        id: laserId,
        fromX,
        fromY,
        toX: targetPos.x,
        toY: targetPos.y,
        ttlMs: LASER_TTL_MS,
        maxTtlMs: LASER_TTL_MS as 180,
        multiplier,
      },
    ];
    const newCallout: HitCallout = {
      id: calloutId,
      text: `${a} × ${b} = ${product}`,
      pointsText: `+${points}`,
      x: targetPos.x,
      y: targetPos.y - 8,
      ttlMs: HIT_CALLOUT_TTL_MS,
      maxTtlMs: HIT_CALLOUT_TTL_MS as 850,
      multiplier,
    };
    const combinedCallouts = [...state.hitCallouts, newCallout];
    const hitCallouts =
      combinedCallouts.length > MAX_HIT_CALLOUTS
        ? combinedCallouts.slice(combinedCallouts.length - MAX_HIT_CALLOUTS)
        : combinedCallouts;

    const particles = spawnExplosion(state.particles, targetPos.x, targetPos.y, rng);
    const banner = waveIncreased
      ? {
          text: `Wave ${wave}`,
          kind: 'wave' as const,
          ttlMs: WAVE_BANNER_TTL_MS,
          maxTtlMs: WAVE_BANNER_TTL_MS,
        }
      : state.banner;

    const spawnTimerMs =
      remaining.length === 0 ? Math.min(state.spawnTimerMs, EMPTY_SKY_CLAMP_MS) : state.spawnTimerMs;

    const recentSolvedProducts = [
      ...state.recentSolvedProducts.filter((p) => p !== product),
      product,
    ].slice(-RECENT_SOLVED_COOLDOWN);

    return {
      state: {
        ...state,
        score,
        blastedCount,
        streak,
        bestStreak,
        multiplier,
        wave,
        spawnTimerMs,
        asteroids: remaining,
        lasers,
        hitCallouts,
        particles,
        banner,
        selectedFactors: [],
        recentSolvedProducts,
        nextEntityId,
      },
      profile: decrementTrickyFact(profile, product),
      outcome: 'hit',
      product,
      waveIncreased,
    };
  }

  // Soft Miss: step down streak by one tier, show correction banner, keep shields & trickyFacts intact.
  const nextStreak = stepDownStreak(state.streak);
  const nextMultiplier = streakToMultiplier(nextStreak);
  return {
    state: {
      ...state,
      streak: nextStreak,
      multiplier: nextMultiplier,
      selectedFactors: [],
      banner: {
        text: `${a} × ${b} = ${product}`,
        kind: 'miss',
        ttlMs: MISS_BANNER_TTL_MS,
        maxTtlMs: MISS_BANNER_TTL_MS,
      },
    },
    profile,
    outcome: 'miss',
    product,
  };
}

export function buildRunSummary(state: RunState, previousHighScore: number): RunSummary {
  const safePrev = Math.max(0, Math.floor(previousHighScore));
  const trickyFacts = Object.entries(state.runMissedCounts)
    .map(([prodStr, misses]) => {
      const product = Number(prodStr);
      const examplePair =
        getSampleFactors(product, state.tier, state.customRows) ?? ([2, 2] as [number, number]);
      return { product, examplePair, misses };
    })
    .filter((entry) => entry.misses > 0)
    .sort((a, b) => (b.misses !== a.misses ? b.misses - a.misses : a.product - b.product))
    .slice(0, 3);

  return {
    tier: state.tier,
    tracksHighScore: state.tracksHighScore,
    customRows: state.tier === 'custom' ? state.customRows : undefined,
    score: state.score,
    previousHighScore: safePrev,
    isNewHighScore: state.tracksHighScore && state.score > safePrev,
    blastedCount: state.blastedCount,
    bestStreak: state.bestStreak,
    waveReached: state.wave,
    trickyFacts,
  };
}
