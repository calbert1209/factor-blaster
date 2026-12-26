# Factor Blaster — Technical Specification (`SPEC.md`)

Factor Blaster is a zero-runtime-dependency, mobile-first TypeScript/Vite Progressive Web App (PWA) implementing the product requirements in [`docs/PRD.md`](PRD.md). An HTML5 Canvas playfield renders falling Product Asteroids, laser fire, particles, and floating feedback at 60fps, while DOM buttons provide the fixed 4×3 Factor Pad and menus. This specification defines exact TypeScript data models, `localStorage` schemas, deterministic game-loop inputs/outputs, error-handling fallbacks, edge cases, and hard performance and bundle constraints.

## Terms

- **Tier**: A selectable difficulty band bounding spawned Product Asteroids: `starter` (`2–5`), `core` (`2–9`), or `custom` (`2×`–`12×` toggleable Table Rows, defaulting to all 11 rows ON). *Avoid:* level, mode.
- **Custom Tier**: The third difficulty tier replacing Full (`2–12`), letting players toggle individual multiplication rows (`2×` through `12×`) on or off. *Avoid:* Practice Mode, Full Tier.
- **Table Row**: One multiplication table from `2×` to `12×` (e.g., `7×` means products involving `7` paired with `2–12`). *Avoid:* factor filter, level.
- **Product Asteroid**: An incoming asteroid displaying a target product (such as `24`) that the player blasts by entering a matching Factor Pair. *Avoid:* enemy number, question block.
- **Factor Pair**: Two integers chosen on the Factor Pad (including doubles like `6 × 6`) whose product equals an active Product Asteroid. *Avoid:* answer button.
- **Factor Pad**: The fixed 4×3 portrait keypad of integers `2–12` (plus one `Clear` key) used to enter a Factor Pair. *Avoid:* number buttons, keyboard.
- **Soft Miss**: A completed Factor Pair whose product matches no active Product Asteroid on screen; shakes the slots and shows `a × b = product` without removing a shield. *Avoid:* wrong answer penalty, strike.
- **Run**: One continuous arcade session from pressing Play until all 3 shields are lost (or the player quits back to the menu). *Avoid:* match, game session.

## Why

From the user's request: create a Technical Specification document (`SPEC.md`) based on `docs/PRD.md` that defines exact behavior down to inputs, outputs, and edge cases — covering Data Models & Schemas, Error Handling & Edge Cases, and Constraints & Dependencies.

## Locked Decisions

### Out-of-Tier Keys on the Factor Pad (Q1)

**Decision:** Disable and dim out-of-tier keys in place on the fixed 4×3 Factor Pad (positions stay fixed for muscle memory; clicks are ignored).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Disable and dim out-of-tier keys in place (positions stay fixed; clicks ignored)** | **good** | **good** | **good** | **good** |
| Keep all `2–12` keys active and accept any valid Factor Pair (e.g., `2 × 6` blasts `12` in Starter) | good | mixed | mixed | good |
| Allow out-of-tier keys only for `×2–×5` tables with no dimming | mixed | mixed | mixed | good |

Best on every axis: keeps button coordinates identical across every tier while preventing accidental mis-taps and enforcing the chosen tier's factor range (e.g., `3 × 4 = 12` in `starter` rather than `2 × 6`).

- *Rejected — Keep all keys active:* Mixed correctness and risk because players can bypass the tier's target factors.
- *Rejected — Allow out-of-tier keys with no dimming:* Mixed across user experience, correctness, and risk due to unclear affordances.

### Streak Multiplier Reset Rule (Q2)

**Decision:** A Soft Miss drops the streak by one multiplier step (e.g., `×4 → ×3`); losing a shield (asteroid impact) resets the streak to `0` (`×1`).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| Soft Miss resets streak to 0 (`×1`); shield loss also resets streak | mixed | good | good | good |
| Soft Miss keeps current streak intact; only shield loss resets it | good | mixed | mixed | good |
| **Soft Miss drops streak by one multiplier step (e.g., `×4 → ×3`); shield loss resets to `×1`** | **good** | **good** | **good** | **good** |

Best on every axis: preserves arcade flow after a single thumb slip for kids aged 7–10 while still giving accuracy a real score consequence and keeping shield loss dramatic.

- *Rejected — Soft Miss resets to `0`:* Mixed user experience; overly punishing on accidental double-taps.
- *Rejected — Soft Miss keeps streak intact:* Mixed correctness and risk; removes score penalty for spamming random Factor Pairs.

### `localStorage` Schema, Cap, and Fallback (Q3, updated in v2)

**Decision:** Single versioned JSON envelope (`schemaVersion: 2` under `factor-blaster:v2`, with automatic one-way migration from `factor-blaster:v1`), max 6 kid slots, validated on load; on corrupt, missing, or blocked storage, fall back silently to an in-memory default guest slot and never crash.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Versioned JSON envelope (`schemaVersion: 2` with `v1` migration), max 6 kid slots, validate on load; silent in-memory fallback** | **good** | **good** | **good** | **good** |
| Same versioned envelope, but prompt the user with a modal warning before resetting corrupt data | mixed | good | mixed | good |
| Store flat individual keys per kid with no schema version or slot cap | mixed | poor | poor | good |

Best on every axis: predictable migration path (leaving `factor-blaster:v1` untouched for any cached v1 client), tiny footprint (well under browser quotas), and zero modal interruptions for kids if storage is unavailable or corrupted.

- *Rejected — Modal warning before reset:* Mixed UX and risk because kids shouldn't be blocked by storage error dialogs.
- *Rejected — Flat unversioned keys:* Poor correctness and risk due to orphaned keys, unbounded growth, and no migration guard.

### Custom Tier Spawning, Factor Pad, and High Scores (v2)

**Decision:** In `custom` tier, spawn products where at least one factor is in the player's toggled `customRows` (paired with any `2–12`), keep all `2–12` Factor Pad keys active, default all 11 rows ON (`2–12`) per profile, and update the Full (`2–12`) high score (`highScores.custom`) only when all 11 rows are ON (subsets run as unranked practice).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **At-least-one-factor spawning, all `2–12` pad keys active, Full high score only when all 11 rows ON** | **mixed** | **good** | **good** | **good** |
| Both factors must be in toggled rows, disabling untoggled pad keys | poor | mixed | mixed | good |
| One shared Custom high score regardless of toggled rows | good | mixed | mixed | good |

Preserves fair `2–12` high scores without letting an easy `2×`-only subset overwrite a kid's full-table record, and guarantees single-table practice (e.g., `7×` only) spawns all 11 multiples (`14`–`84`) with all `2–12` keys available on the Factor Pad. Its weakest axis is **user experience**: subset runs do not award a "New High Score!" badge (though they still display score and Best Streak).

- *Rejected — Both factors in toggled rows:* Poor UX because toggling a single row like `7×` collapses the pool to `49`.
- *Rejected — Shared Custom high score across subsets:* Mixed correctness and risk because easy subsets permanently eclipse real `2–12` records.

### `trickyFacts` Tracking Rule (Q4)

**Decision:** Record `trickyFacts` on shield-loss impacts only (exact, unambiguous product); decrement on a clean blast of that product; cap to 20 tracked products per kid slot.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Record on shield-loss impacts only; decrement on clean blast; cap to 20 products per kid slot** | **good** | **good** | **good** | **good** |
| Record both shield-loss impacts and Soft Misses (attributing Soft Misses to lowest asteroid) | mixed | poor | mixed | good |
| Record shield-loss impacts plus slow blasts (>75% playfield height) | good | mixed | good | good |

Best on every axis: avoids falsely blaming a player for aiming at the wrong asteroid when multiple Product Asteroids are falling.

- *Rejected — Include Soft Misses attributed to lowest asteroid:* Poor correctness because a Soft Miss does not identify the player's intended target.
- *Rejected — Include slow blasts:* Mixed correctness because a slow blast can occur simply while clearing a lower asteroid first.

### Hard Constraints on Dependencies, Bundle Size, and Performance (Q6)

**Decision:** Zero runtime third-party packages (TypeScript + Vite + Vitest for dev/build/test only), `< 50 KB` gzipped JS+CSS total bundle, and 60fps target (`≤ 16.6ms` frame budget).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Zero runtime third-party packages, `< 50 KB` gzipped JS+CSS, 60fps target (`≤ 16.6ms`/frame)** | **good** | **good** | **good** | **good** |
| Allow small runtime helpers (e.g. `zod`), `< 100 KB` gzipped JS+CSS, 60fps target | good | good | mixed | good |
| No hard bundle or dependency limit | mixed | mixed | poor | good |

Best on every axis: Factor Blaster's math validation, storage type guard, and Web Audio synthesis are compact enough that zero runtime dependencies deliver instant mobile loads and minimal maintenance overhead.

- *Rejected — Small runtime helpers:* Mixed risk due to extra bundle weight and dependency churn for trivial validation.
- *Rejected — No hard limit:* Poor risk of scope and bundle bloat.

## Routine Choices

- **Input timing & backgrounding (Q5, refined in v2):** Auto-pause on `visibilitychange` (`document.hidden === true`) and `window.blur`; clamp simulation `dt ≤ 50ms`; run a brief `1500ms` (`3–2–1`) resume countdown after unpausing before asteroids resume falling; never lock Factor Pad input on hits or Soft Misses (display `a × b = product` in a floating banner for `1.1s` while immediately accepting the next tap).
- **Duplicate asteroid rule & cap (Q7):** Forbid duplicate products simultaneously on screen; cap concurrent asteroids at `4` (`2` in wave 1, ramping to `4`); defer spawn if no unused product is available.
- **PWA offline caching (Q8):** Cache-first versioned precache of built static assets (`index.html`, JS, CSS, manifest, icons); purge old caches on `activate`; new versions activate on next launch (never force-reload mid-Run).
- **v2 Profile, Menu & Feedback polish:** Inline **Edit Player** form; **Delete Player** moved inside Edit (hidden at 1 player) behind a native `<dialog>` confirmation; compact **Tricky Facts** menu strip (top 5 saved facts, hidden when empty); inline `2×`–`12×` Custom Tier toggle pills (+ `Select All`, min 1 active row); shield-loss factor hints (`Missed 56 (7 × 8)`); floating hit callouts (`7 × 8 = 56  +30`); combo-colored lasers & subtle wave-scaled starfield drift; highlighted first-tap key on the Factor Pad.

## Data Models & Schemas

### Core Domain Types (`src/types.ts`)

```ts
export type TierId = 'starter' | 'core' | 'custom';

export const ALL_TABLE_ROWS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type TableRow = (typeof ALL_TABLE_ROWS)[number];

export interface TierConfig {
  readonly id: TierId;
  readonly label: string;
  readonly minFactor: 2;
  readonly maxFactor: 5 | 9 | 12;
  readonly baseFallSpeedPxPerSec: number; // scaled relative to playfield height
  readonly baseSpawnIntervalMs: number;
}

export const TIER_CONFIGS: Record<TierId, TierConfig> = {
  starter: { id: 'starter', label: 'Starter (2–5)', minFactor: 2, maxFactor: 5, baseFallSpeedPxPerSec: 34, baseSpawnIntervalMs: 3600 },
  core:    { id: 'core',    label: 'Core (2–9)',    minFactor: 2, maxFactor: 9, baseFallSpeedPxPerSec: 38, baseSpawnIntervalMs: 3300 },
  custom:  { id: 'custom',  label: 'Custom (2–12)', minFactor: 2, maxFactor: 12, baseFallSpeedPxPerSec: 40, baseSpawnIntervalMs: 3100 },
};

export type AvatarId = 'rocket' | 'comet' | 'star' | 'planet' | 'bot' | 'ufo';

export type ScreenState = 'menu' | 'playing' | 'paused' | 'summary';

export interface Asteroid {
  id: number;
  product: number;
  /** Canonical example pair used for impact hints and post-run recap. */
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
  ttlMs: number; // starts at 180ms
  maxTtlMs: 180;
  multiplier: 1 | 2 | 3 | 4;
}

export interface HitCallout {
  id: number;
  text: string;        // e.g. "7 × 8 = 56"
  pointsText: string;  // e.g. "+30"
  x: number;
  y: number;
  ttlMs: number;       // starts at 850ms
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
  text: string;        // e.g. "4 × 7 = 28" or "Missed 56 (7 × 8)"
  kind: 'miss' | 'hit' | 'wave' | 'shield';
  ttlMs: number;       // 1100ms for 'miss', 1300ms for 'shield'
  maxTtlMs: number;
}

export interface RunState {
  tier: TierId;
  /** Snapshot of toggled Table Rows when tier === 'custom' (sorted unique 2..12, length 1..11). */
  customRows: TableRow[];
  /** True for starter, core, and custom with all 11 rows enabled; false for custom subsets. */
  tracksHighScore: boolean;
  wave: number;
  score: number;
  blastedCount: number;
  streak: number;      // consecutive hits; drives multiplier
  bestStreak: number;
  multiplier: 1 | 2 | 3 | 4;
  shields: 0 | 1 | 2 | 3;
  elapsedMs: number;
  spawnTimerMs: number;
  /** Non-zero (starts at 1500ms) after resuming from pause; holds simulation & input until 0. */
  resumeCountdownMs: number;
  asteroids: Asteroid[];
  lasers: LaserShot[];
  hitCallouts: HitCallout[];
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
```

### Persistence Schema (`localStorage`)

- **Storage key:** `factor-blaster:v2` (with automatic one-way migration from `factor-blaster:v1` when `v2` is absent or invalid).
- **Hard cap:** Maximum `6` kid slots in `profiles`.
- **Tricky-fact cap:** Maximum `20` entries in `trickyFacts` per profile (evict lowest `count`, then oldest `lastMissedAt`).
- **Name constraint:** Trimmed string length `1–12` characters (collapse internal whitespace).
- **Custom rows constraint:** Sorted unique array of integers in `2..12`, length `1..11` (defaults to all 11 rows `[2..12]`).

```ts
export interface TrickyFactEntry {
  product: number;        // composite integer in [4, 144]
  count: number;          // integer >= 1
  lastMissedAt: string;   // ISO-8601 timestamp
}

export interface KidProfile {
  id: string;             // opaque local id, e.g. "p_1735140000_ab12"
  name: string;           // trimmed, 1..12 chars
  avatar: AvatarId;
  highScores: Record<TierId, number>; // non-negative integers; 'custom' stores Full (2–12) best
  customRows: TableRow[];             // sorted unique 2..12, length 1..11
  trickyFacts: TrickyFactEntry[];     // max 20 entries
  createdAt: string;      // ISO-8601 timestamp
}

export interface PersistedStateV2 {
  schemaVersion: 2;
  activeProfileId: string;
  selectedTier: TierId;
  muted: boolean;
  profiles: KidProfile[]; // length 1..6
}
```

**Example JSON payload:**

```json
{
  "schemaVersion": 2,
  "activeProfileId": "p_default",
  "selectedTier": "core",
  "muted": false,
  "profiles": [
    {
      "id": "p_default",
      "name": "Player 1",
      "avatar": "rocket",
      "highScores": { "starter": 420, "core": 960, "custom": 0 },
      "customRows": [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      "trickyFacts": [
        { "product": 56, "count": 2, "lastMissedAt": "2026-12-26T00:00:00.000Z" }
      ],
      "createdAt": "2026-12-26T00:00:00.000Z"
    }
  ]
}
```

**Validation & Migration Rules (hand-written type guard, zero runtime deps):**
1. On `loadState()`, read `factor-blaster:v2` first and validate `schemaVersion === 2`.
2. If `factor-blaster:v2` is absent or invalid, attempt to read `factor-blaster:v1` (`schemaVersion === 1`) and migrate in memory:
   - Map `selectedTier: 'full'` → `'custom'`.
   - Map each profile's `highScores.full` → `highScores.custom`.
   - Initialize each migrated profile's `customRows` to `[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]`.
   - Leave `factor-blaster:v1` untouched; subsequent saves write `PersistedStateV2` to `factor-blaster:v2`.
3. `muted` must be boolean; `selectedTier` must be `'starter' | 'core' | 'custom'`.
4. `profiles` must be a non-empty array; truncate to first `6` valid profiles.
5. Each profile must have string `id`, trimmed `name` (`1–12` chars), valid `AvatarId`, finite non-negative integer `highScores` for all three tiers, `customRows` deduplicated/sorted to valid integers in `[2, 12]` (defaulting to `[2..12]` if missing or empty), and `trickyFacts` filtered to composite products in `[4, 144]` with integer `count >= 1`, capped to `20`.
6. If `activeProfileId` does not match any valid profile ID, default to `profiles[0].id`.

## Exact Behavior: Inputs, Outputs & State Transitions

### Factor Pad Layout & Input State Machine

Fixed 4 rows × 3 columns (12 slots, never reordered across tiers):

| Row | Col 1 | Col 2 | Col 3 |
| --- | --- | --- | --- |
| 1 | `2` | `3` | `4` |
| 2 | `5` | `6` | `7` |
| 3 | `8` | `9` | `10` |
| 4 | `11` | `12` | `Clear` |

- **Disabled keys:** Any numeric button `n > TIER_CONFIGS[tier].maxFactor` has `disabled = true`, `aria-disabled="true"`, and dimmed styling. In `custom`, `maxFactor = 12`, so all `2–12` keys stay enabled regardless of toggled Table Rows. Pointer/click events on disabled keys are no-ops.
- **Tap 1 (`selectedFactors` is `[]`):** Set `selectedFactors = [n]`. Highlight key `n` on the Factor Pad (`is-selected` / `aria-pressed="true"`). Play subtle click SFX if unmuted.
- **Tap `Clear`:** Set `selectedFactors = []` and clear key highlight (no streak/shield effect).
- **Tap 2 (`selectedFactors` is `[a]`):** Evaluate `pair = [a, b]` (where `b` may equal `a` for squares like `6 × 6`). Reset `selectedFactors = []` and clear key highlight immediately without locking input. Ignored while `resumeCountdownMs > 0`.
  - Let `product = a * b`.
  - Find all active `asteroids` with `asteroid.product === product`.
  - **Hit (≥1 match — guaranteed ≤1 when duplicates are forbidden):**
    - Select the matching asteroid with the highest `yNorm` (lowest on screen).
    - Remove it from `asteroids`.
    - Increment `blastedCount += 1`, `streak += 1`, `bestStreak = Math.max(bestStreak, streak)`.
    - Compute `multiplier = streakToMultiplier(streak)`.
    - Compute `points = 10 * multiplier`; add `score += points`.
    - Decrement `trickyFacts` entry for `product` by `1` in active profile (delete entry if `count <= 0`).
    - Spawn `LaserShot` (`ttlMs: 180`, colored by `multiplier`: `×1` cyan, `×2` emerald, `×3` amber, `×4` magenta), `HitCallout` at target position (`"${a} × ${b} = ${product}"` and `"+${points}"`, `ttlMs: 850`, capped at `8` active callouts), `12–18` explosion `Particle`s, play laser+boom SFX, trigger `navigator.vibrate?.(15)`.
    - Advance `wave = Math.floor(blastedCount / 8) + 1` (if increased, show `'wave'` banner `Wave N` for `1.2s`).
  - **Soft Miss (0 matches):**
    - Apply step-down streak rule: `streak = stepDownStreak(streak)` (see table below); recompute `multiplier`.
    - Set `banner = { text: "${a} × ${b} = ${product}", kind: 'miss', ttlMs: 1100, maxTtlMs: 1100 }`.
    - Add brief CSS shake class to the factor display slots (`220ms`).
    - Play soft buzz SFX, trigger `navigator.vibrate?.([25, 40, 25])`.
    - Do **not** remove a shield and do **not** modify `trickyFacts`.

### Menu UI: Profile Editing, Tricky Facts Strip, and Custom Tier Toggles

- **Profile panel:** Displays player chips, **+ New Player** (disabled at 6 profiles), and **Edit** (opens inline form pre-filled with active player's `name` and `avatar`, calling `upsertProfile` with `id`). Inside the Edit form, show **Delete Player** only when `profiles.length > 1`; clicking it opens a native `<dialog>` confirming `"Delete <name>? High scores and tricky facts will be lost."` before calling `deleteProfile`.
- **Tricky Facts strip:** Compact menu panel listing up to `5` saved `trickyFacts` for the active player (sorted by `count` desc, then `lastMissedAt` desc), each shown with an example pair (e.g., `56 = 7 × 8`). Hidden when `trickyFacts.length === 0`.
- **Custom Tier toggles:** Shown inline beneath the Tier picker only when `selectedTier === 'custom'`. Renders 11 toggle buttons (`2×`–`12×`, `aria-pressed`, `>= 44px` touch target) plus a **Select All** button (disabled when all 11 rows are already ON). Disables turning off the last remaining active row so `customRows.length >= 1` is always enforced. Shows a subtle note when fewer than 11 rows are ON (`"Practice subset — select all 2–12 for High Score"`).

### Streak & Multiplier Thresholds

| `streak` Range | `multiplier` | Step-Down Target on Soft Miss (`stepDownStreak`) |
| --- | --- | --- |
| `0–2` | `×1` | `0` (`×1`) |
| `3–5` | `×2` | `0` (`×1`) |
| `6–9` | `×3` | `3` (`×2`) |
| `10+` | `×4` | `6` (`×3`) |

### Asteroid Generation & Wave Pacing

- **Product Pool per Tier:** Precompute all distinct `product = a * b` where `a, b ∈ [2, maxFactor]` and `a <= b`:
  - `starter`: 10 distinct products (`4` to `25`).
  - `core`: 30 distinct products (`4` to `81`).
  - `custom`: all distinct `a * b` where `a, b ∈ [2, 12]`, `a <= b`, and **at least one** of `a` or `b` is in `customRows` (`11` products for a single row like `[7]`; `50` products when all 11 rows `[2..12]` are ON). Choose `sampleFactors` preferring a pair that includes a factor from `customRows`.
- **Concurrency Cap:** `maxConcurrent = Math.min(4, 1 + Math.ceil(wave / 2))` (`2` in waves 1–2, `3` in waves 3–4, `4` in wave 5+).
- **No On-Screen Duplicates:** Exclude any product currently present in `run.asteroids`. If the filtered pool is empty, defer spawning until an asteroid is blasted or impacts.
- **Adaptive Recycling Weight:** For each eligible product `p`:
  - Base weight `w(p) = 1`.
  - If `p` exists in active profile's `trickyFacts` with `count`, `w(p) = 1 + Math.min(count, 4) * 0.75` (max weight `4.0`).
  - Sample proportionally using `Math.random()`.
- **Horizontal Placement:** Pick `xNorm ∈ [0.12, 0.88]` attempting up to `8` candidates to maintain at least `0.22` horizontal distance from other asteroids near the top (`yNorm < 0.25`).
- **Speed & Spawn Ramp (per Wave `w >= 1`):**
  - `speedNormPerSec = baseSpeedNorm * (1 + Math.min(w - 1, 10) * 0.08)` where `baseSpeedNorm = baseFallSpeedPxPerSec / 460` (reference playfield height `460px`).
  - `spawnIntervalMs = Math.max(1200, baseSpawnIntervalMs * Math.pow(0.93, w - 1))`.
  - Immediate spawn: When `asteroids.length === 0`, clamp `spawnTimerMs = Math.min(spawnTimerMs, 350)` so the player never stares at an empty sky.

### Shield Impact, Resume Countdown & Game Over

- **Resume Countdown:** Resuming from `'paused'` sets `resumeCountdownMs = 1500` (`3`, `2`, `1` displayed on canvas for `500ms` each). While `resumeCountdownMs > 0`, `stepRun` decrements `resumeCountdownMs` and advances fading lasers/particles/callouts, but holds asteroid movement, spawn timers, and Factor Pad submissions.

When `asteroid.yNorm >= 1.0`:
1. Remove asteroid from `asteroids`.
2. Decrement `shields = Math.max(0, shields - 1)`.
3. Reset `streak = 0`, `multiplier = 1`.
4. Increment `runMissedCounts[asteroid.product]`.
5. Upsert `asteroid.product` in active profile's `trickyFacts` (`count += 1`, update `lastMissedAt`, cap to `20` entries).
6. Show `'shield'` banner `Missed ${asteroid.product} (${asteroid.sampleFactors[0]} × ${asteroid.sampleFactors[1]})` for `1300ms`.
7. Trigger `screenShakeMs = 260`, shield-break SFX, `navigator.vibrate?.(60)`.
8. If `shields === 0`:
   - Transition `screen = 'summary'`.
   - Persist updated `trickyFacts`, and persist `highScores[tier]` only if `run.tracksHighScore && score > previousHighScore`.
   - Build `RunSummary` sorting `runMissedCounts` descending by count (take top `3`), attaching `sampleFactors` for display.

### Keyboard Accessibility (Optional Desktop Convenience)

Not required on mobile, no extra UI chrome: `Escape` toggles pause during `'playing'`/`'paused'`.

## Error Handling & Edge Cases

| Scenario | Required Behavior |
| --- | --- |
| `localStorage` throws `SecurityError` (private mode / blocked storage) | Catch silently; operate entirely in memory with default `Player 1` guest profile. App remains fully playable. |
| `localStorage.setItem` throws `QuotaExceededError` | Catch silently; continue in memory without throwing or showing a blocking modal. |
| Corrupted JSON or unknown `schemaVersion` in `factor-blaster:v2` | Fall back to migrating valid `factor-blaster:v1` if present; otherwise discard silently and initialize fresh `PersistedStateV2` with default `Player 1` slot. |
| Profile name empty, whitespace-only, or >12 chars | Reject empty submit in UI (keep Save disabled or trim-check); enforce `maxlength="12"` on input and truncate defensively on load. |
| Creating a 7th kid profile | Disable "New Player" button at `profiles.length === 6`; guard in state helper so array never exceeds `6`. |
| Deleting the last remaining kid profile | Hide Delete button inside Edit Player when `profiles.length === 1`; guard in `deleteProfile`. When `profiles.length > 1`, require native `<dialog>` confirmation before deleting. |
| Unchecking the last active Custom Tier row | Disable unchecking when `customRows.length === 1`; guard in state helper so `customRows` is always non-empty (defaults to `[2..12]` if invalid on load). |
| Rapid double-tap on same key (e.g. `6 × 6 = 36`) | Apply `touch-action: manipulation` on the Factor Pad so iOS Safari never delays clicks or triggers pinch-zoom. |
| App backgrounded / phone locked mid-Run | On `document.visibilitychange` (`hidden`) or `window.blur`, transition `'playing' → 'paused'`, cancel active shake, and pause AudioContext if desired. On resume, player taps **Resume** (never auto-resume), triggering a `1500ms` `3–2–1` countdown. |
| Large frame delta (`dt`) after lag spike or tab switch | Clamp `dtMs = Math.min(Math.max(rawDtMs, 0), 50)` before advancing positions or timers. |
| `AudioContext` suspended or unavailable | Lazily instantiate/resume `AudioContext` inside the first user gesture handler; wrap in `try/catch`; if unavailable, run silently without error. |
| `navigator.vibrate` unsupported (iOS Safari, desktop) | Optional-chain `navigator.vibrate?.(...)`; never throw. |
| Narrow or short mobile viewport (e.g. `360×640`) | Use CSS `100dvh` container, flex layout (`canvas` flexes to remaining height), `env(safe-area-inset-top/bottom)`, and Factor Pad button min height `44px`. Recompute canvas backing resolution using `window.devicePixelRatio` (capped at `2`) on `ResizeObserver`. |
| Offline launch / SW update deployed | Service Worker serves precached assets cache-first. New SW waits until next launch (no mid-Run `skipWaiting()` + `clients.claim()` reload). Failed SW registration is logged and ignored. |
| All eligible products currently on screen | Spawner skips tick without looping or throwing until an asteroid leaves `asteroids`. |

## Constraints & Dependencies

- **Runtime dependencies:** **Zero** third-party runtime packages (`dependencies: {}` in `package.json`).
- **Dev/build/test dependencies:** `typescript`, `vite`, `vitest` (and optionally `@types/node` or minimal type defs as needed for tooling).
- **Bundle size budget:** `< 50 KB` gzipped total for JS + CSS (`dist/assets/*`). Verify via `vite build` output.
- **Performance budget:** Smooth `60fps` (`≤ 16.6ms` per frame) on mid-range mobile devices; cap `devicePixelRatio` to `2` and particle count to `≤ 60` simultaneous particles.
- **Browser compatibility:** Latest 2 versions of iOS Safari, Chrome on Android, desktop Chrome/Safari/Firefox.
- **PWA requirements:**
  - `manifest.webmanifest` with `display: "standalone"`, `orientation: "portrait"`, theme color matching deep indigo background, and square icons (`192×192`, `512×512`).
  - Hand-written versioned `sw.js` with cache-first precaching and old-cache cleanup on `activate`.
- **Privacy & security:** Zero network requests after asset load, zero analytics/telemetry, zero cookies, zero external CDNs or fonts.
- **Unit test coverage target:** Pure modules (`math.ts`, `storage.ts`, `spawner.ts`, `scoring.ts`) tested with Vitest covering valid/invalid Factor Pairs, tier filtering, duplicate avoidance, streak step-down, `localStorage` corruption/cap recovery, and `trickyFacts` capping/eviction.

## Verified Facts

- v1 is implemented in `/Users/albert/Projects/factor-blaster` with TypeScript, Vite, Vitest, HTML5 Canvas, and DOM controls.
- `src/storage.ts` already supports profile editing via `upsertProfile` with an optional `id`.
- A single toggled Custom Tier Table Row (e.g., `7×` paired with `2–12`) yields 11 distinct composite products, exceeding `starter`'s 10 products.

## Risks

- **Zero-asset audio polish:** Synthesizing pleasant retro pew/boom/miss SFX in raw Web Audio requires gentle envelopes and volume limiting so rapid hits don't clip or annoy parents.
- **Playfield height on very short viewports:** With `100dvh` + `44px` minimum button height, the canvas could shrink on screens shorter than `560px` (e.g., landscape phone); consider a minimal CSS rotate-to-portrait notice if `window.innerHeight < 420 && window.innerWidth > window.innerHeight`.
- **iOS PWA `localStorage` eviction:** iOS can occasionally evict origin storage after prolonged inactivity; acceptable under zero-account local storage.
- **Hand-written SW precache list:** Vite emits content-hashed filenames; the build must inject or generate the exact asset list into `sw.js` (or keep a small Vite build hook) so offline precaching never misses a hashed chunk.

## Deferred

- **Special power-up asteroids (Repair, Shockwave, Freeze/Slow-Mo):** Excluded from v1 per `docs/PRD.md`.
- **Missing-factor / reverse prompts and division mode:** Reopen after core v1 playtesting.
- **Cloud sync, accounts, parent dashboard, Capacitor wrapper:** Reopen only if cross-device sync or app store distribution is requested.
- **Exact visual polish parameters** (hex palette, particle colors, star count): Left to implementation tuning inside the Canvas renderer.

## Open Threads

None — all specification questions are resolved and aligned with `docs/PRD.md`.
