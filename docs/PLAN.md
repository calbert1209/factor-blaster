# Factor Blaster — File-by-File Implementation Plan (`PLAN.md`)

Ordered implementation plan derived from [`docs/PRD.md`](PRD.md) and [`docs/SPEC.md`](SPEC.md). Zero runtime dependencies (`dependencies: {}`); dev/build/test tooling is `typescript`, `vite`, and `vitest`.

---

## Step 1 — Project Scaffold & Build Tooling

1. **Create `package.json`**
   - Scripts: `dev` (`vite`), `build` (`tsc --noEmit && vite build`), `preview` (`vite preview`), `test` (`vitest run`), `typecheck` (`tsc --noEmit`).
   - `dependencies: {}`; `devDependencies`: `typescript`, `vite`, `vitest`.
2. **Create `tsconfig.json`**
   - Strict mode (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noEmit: true`), `target: "ES2022"`, `moduleResolution: "bundler"`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`.
3. **Create `vite.config.ts`**
   - Base Vite config with a tiny `closeBundle` hook (or virtual manifest injection) that writes the exact list of built `dist/` asset paths + build timestamp into `dist/sw.js` so offline precaching covers content-hashed bundles.
4. **Create `index.html`**
   - Viewport meta (`width=device-width, initial-scale=1, viewport-fit=cover`), theme color, manifest link, `#app` mount point, and `<script type="module" src="/src/main.ts">`.
- **Verify:** `npm install && npm run typecheck`

## Step 2 — Domain Types & Pure Core Logic (Test-First)

5. **Create `src/types.ts`**
   - Exact types & constants from `SPEC.md`: `TierId`, `TierConfig`, `TIER_CONFIGS`, `AvatarId`, `ScreenState`, `Asteroid`, `LaserShot`, `Particle`, `FeedbackBanner`, `RunState`, `RunSummary`, `TrickyFactEntry`, `KidProfile`, `PersistedStateV1`.
6. **Create `src/math.ts`**
   - Precomputed tier product pools (`starter`: 10, `core`: 30, `full`: 50) with canonical `sampleFactors`.
   - `evaluatePair(a, b)` → `{ product }`, `isValidFactorForTier(n, tier)`, `findLowestMatchingAsteroid(asteroids, product)`.
7. **Create `src/scoring.ts`**
   - `streakToMultiplier(streak)` (`0–2 → 1`, `3–5 → 2`, `6–9 → 3`, `10+ → 4`).
   - `stepDownStreak(streak)` (`×4 → 6`, `×3 → 3`, `×2 → 0`, `×1 → 0`).
   - `computeScoreDelta(multiplier)` (`10 * multiplier`), `computeWave(blastedCount)` (`floor(blastedCount / 8) + 1`).
8. **Create `src/spawner.ts`**
   - `maxConcurrentForWave(wave)` (`min(4, 1 + ceil(wave / 2))`), `spawnIntervalForWave(tier, wave)`, `fallSpeedForWave(tier, wave)`.
   - `pickWeightedProduct(pool, activeProducts, trickyFacts, rng)` — forbids on-screen duplicates, applies `1 + min(count, 4) * 0.75` weight, returns `null` if pool exhausted.
   - `pickSpawnX(existingAsteroids, rng)` — 8 attempts in `[0.12, 0.88]` with `≥ 0.22` top spacing.
9. **Create `src/storage.ts`**
   - Key `factor-blaster:v1`, `MAX_PROFILES = 6`, `MAX_TRICKY_FACTS = 20`, name trim/clamp (`1–12` chars).
   - Hand-written runtime validator (`parsePersistedState`) for `schemaVersion: 1`.
   - `loadState()` / `saveState()` with `try/catch` for `SecurityError`, `QuotaExceededError`, and malformed JSON (silent in-memory fallback).
   - Helpers: `upsertProfile`, `deleteProfile` (blocks deleting last slot), `recordTrickyMiss`, `decrementTrickyFact`, `updateHighScore`.
10. **Create `tests/math.test.ts`, `tests/scoring.test.ts`, `tests/spawner.test.ts`, `tests/storage.test.ts`**
    - Cover tier pools, out-of-tier checks, square pairs, streak step-down, duplicate avoidance, adaptive weighting, corrupt/blocked `localStorage`, profile cap (6), last-profile deletion guard, and `trickyFacts` eviction (20).
- **Verify:** `npm test && npm run typecheck`

## Step 3 — Game Simulation Loop (DOM-Free)

11. **Create `src/engine.ts`**
    - Pure-logic `createRunState(tier)` and `stepRun(state, profile, dtMs, rng)`:
      - Clamps `dtMs` to `[0, 50]`.
      - Advances asteroids, lasers (`180ms`), particles (capped `≤ 60`), banner (`1100ms` for miss), and `screenShakeMs`.
      - Handles shield-loss impacts (`yNorm >= 1`): decrements shield, resets streak/multiplier, updates `runMissedCounts` & `trickyFacts`, triggers summary at `0` shields.
      - Handles spawning with empty-sky clamp (`spawnTimerMs <= 350ms`).
    - `submitFactorPair(state, profile, a, b, layout)`: auto-locks lowest match, spawns laser + particles, updates score/streak/wave, decrements `trickyFacts`, or emits Soft Miss banner + step-down streak without locking input.
    - `buildRunSummary(state, previousHighScore)` returning top 1–3 missed products with `sampleFactors`.
12. **Create `tests/engine.test.ts`**
    - Verify `dt` clamping, hit vs Soft Miss transitions, shield-loss game over, empty-sky fast spawn, and `RunSummary` ordering.
- **Verify:** `npm test && npm run typecheck`

## Step 4 — Audio, Haptics & Canvas Renderer

13. **Create `src/audio.ts`**
    - Lazy `AudioContext` created/unlocked on first user tap inside `try/catch`.
    - Synthesized Web Audio SFX with gentle gain envelopes: `playTap()`, `playHit()`, `playMiss()`, `playShieldBreak()`, `playWaveUp()`.
    - Respects `muted` flag; optional-chained `navigator.vibrate?.(...)` helpers for hit (`15ms`), miss (`[25, 40, 25]`), and impact (`60ms`).
14. **Create `src/renderer.ts`**
    - HTML5 Canvas renderer sized via `ResizeObserver` with `devicePixelRatio` capped at `2`.
    - Renders deep indigo starfield, rotating chunky Product Asteroids with crisp centered labels, blaster turret aimed at last shot, neon laser beams, explosion particles, screen shake offset, and floating banners (`a × b = product`, `Wave N`, shield hit).
- **Verify:** `npm run typecheck`

## Step 5 — UI, Styling & App Wiring

15. **Create `src/styles.css`**
    - Mobile-first `100dvh` portrait layout, `env(safe-area-inset-top/bottom)`, `touch-action: manipulation` on Factor Pad, ≥44px min button height, fixed 4×3 grid, dimmed disabled out-of-tier keys, slot shake animation (`220ms`), combo glow, retro arcade palette, and short-landscape rotate notice (`innerHeight < 420 && innerWidth > innerHeight`).
16. **Create `src/ui.ts`**
    - DOM builders/updaters for: Menu (kid slot switcher/creator/deleter up to 6, tier picker `Starter`/`Core`/`Full`, Play button, mute toggle), HUD bar (avatar/name, score, multiplier badge, 3 shields, pause/mute), Factor Display Slots + fixed 4×3 Factor Pad (`2–12` + `Clear`), Pause overlay, and Post-run Summary card (score, best streak, high-score badge, 1–3 tricky facts, Play Again / Menu).
17. **Create `src/main.ts`**
    - Connects `storage`, `engine`, `renderer`, `audio`, and `ui`.
    - Owns `requestAnimationFrame` loop (stops on pause/menu/summary), `visibilitychange` + `window.blur` auto-pause, `Escape` desktop pause toggle, and SW registration (silent on failure).
- **Verify:** `npm run typecheck && npm run build`

## Step 6 — PWA Offline Assets & Final Checks

18. **Create `public/manifest.webmanifest` and icons (`public/icon-192.png`, `public/icon-512.png`)**
    - `display: "standalone"`, `orientation: "portrait"`, indigo theme/background color, matching icons.
19. **Create `public/sw.js`**
    - Cache-first precaching of built assets using the build-injected asset list & version name.
    - Purges old caches on `activate`; **no** `skipWaiting()` / `clients.claim()` so updates activate on next launch without interrupting a Run.
20. **Final verification pass**
    - Check gzipped JS+CSS bundle size is `< 50 KB` and `dependencies` in `package.json` is empty.
- **Verify:** `npm test && npm run typecheck && npm run build && ls -lh dist/assets`

---

**Total files:** 20 (plus 4 unit test files included in Steps 2–3, so 24 files including tests).

---

## Parallel Task Breakdown

Tasks are grouped into **waves**. Every task inside the same wave owns disjoint files and can run in parallel once the previous wave finishes.

```mermaid
flowchart LR
  subgraph W1["Wave 1 (Foundations)"]
    T1["T1: Scaffold & Tooling"]
  end
  subgraph W2["Wave 2 (Contracts)"]
    T2["T2: Domain Types (src/types.ts)"]
  end
  subgraph W3["Wave 3 (Parallel Core & Assets)"]
    T3["T3: Math & Scoring + tests"]
    T4["T4: Spawner + tests"]
    T5["T5: Storage + tests"]
    T6["T6: Audio & Haptics"]
    T7["T7: Canvas Renderer"]
    T8["T8: Styles (src/styles.css)"]
    T9["T9: PWA Manifest, Icons & SW"]
  end
  subgraph W4["Wave 4 (Integration)"]
    T10["T10: Game Engine + tests"]
    T11["T11: DOM UI (src/ui.ts)"]
  end
  subgraph W5["Wave 5 (Wiring)"]
    T12["T12: App Entry (src/main.ts)"]
  end
  subgraph W6["Wave 6 (Verification)"]
    T13["T13: Full Build & Bundle Check"]
  end

  T1 --> T2
  T2 --> T3 & T4 & T5 & T6 & T7 & T8
  T1 --> T9
  T3 & T4 & T5 --> T10
  T2 & T8 --> T11
  T6 & T7 & T10 & T11 --> T12
  T9 & T12 --> T13
```

| Wave | Task | Owns | Depends On | Verify |
| --- | --- | --- | --- | --- |
| 1 | **T1: Scaffold & Tooling** | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` | — | `npm install && npm run typecheck` |
| 2 | **T2: Domain Types** | `src/types.ts` | T1 | `npm run typecheck` |
| 3 | **T3: Math & Scoring** | `src/math.ts`, `src/scoring.ts`, `tests/math.test.ts`, `tests/scoring.test.ts` | T2 | `npx vitest run tests/math.test.ts tests/scoring.test.ts` |
| 3 | **T4: Spawner** | `src/spawner.ts`, `tests/spawner.test.ts` | T2 | `npx vitest run tests/spawner.test.ts` |
| 3 | **T5: Storage** | `src/storage.ts`, `tests/storage.test.ts` | T2 | `npx vitest run tests/storage.test.ts` |
| 3 | **T6: Audio & Haptics** | `src/audio.ts` | T2 | `npm run typecheck` |
| 3 | **T7: Canvas Renderer** | `src/renderer.ts` | T2 | `npm run typecheck` |
| 3 | **T8: Styles** | `src/styles.css` | T2 (or T1) | `npm run build` |
| 3 | **T9: PWA Assets** | `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, `public/sw.js` | T1 | `npm run build` |
| 4 | **T10: Game Engine** | `src/engine.ts`, `tests/engine.test.ts` | T3, T4, T5 | `npx vitest run tests/engine.test.ts` |
| 4 | **T11: DOM UI** | `src/ui.ts` | T2, T8 | `npm run typecheck` |
| 5 | **T12: App Entry** | `src/main.ts` | T6, T7, T10, T11 | `npm run typecheck && npm run build` |
| 6 | **T13: Final Verification** | No new files (bundle & dependency audit) | T9, T12 | `npm test && npm run typecheck && npm run build && ls -lh dist/assets` |

> **Note:** **T9** (PWA assets) only depends on **T1**, so it can run alongside **T2** in Wave 2 if you want an even shorter critical path.

