# Factor Blaster — v2 File-by-File Implementation Plan (`PLAN.md`)

Ordered implementation plan for the **v2 iteration**, derived from [`docs/PRD.md`](PRD.md), [`docs/SPEC.md`](SPEC.md), and [`docs/adr/0006-custom-tier-storage-v2-and-profile-ux.md`](adr/0006-custom-tier-storage-v2-and-profile-ux.md). *(v1 is implemented and preserved in git history.)*

Constraints remain unchanged: zero runtime dependencies (`dependencies: {}`), `< 50 KB` gzipped JS+CSS total bundle, `≤ 16.6ms` frame budget, and DOM-free pure modules (`math.ts`, `scoring.ts`, `spawner.ts`, `storage.ts`, `engine.ts`).

---

## Step 1 — Shared Contracts (`V2-T1`)

1. **Update `src/types.ts`**
   - Replace `'full'` with `'custom'` in `TierId` and `TIER_CONFIGS` (`label: 'Custom (2–12)'`).
   - Add `ALL_TABLE_ROWS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const` and `TableRow`.
   - Add `HitCallout` (`id`, `text`, `pointsText`, `x`, `y`, `ttlMs`, `maxTtlMs: 850`, `multiplier`).
   - Add `multiplier: 1 | 2 | 3 | 4` to `LaserShot`.
   - Add `customRows: TableRow[]`, `tracksHighScore: boolean`, `resumeCountdownMs: number`, and `hitCallouts: HitCallout[]` to `RunState`.
   - Add `tracksHighScore: boolean` and optional `customRows?: TableRow[]` to `RunSummary`.
   - Add `customRows: TableRow[]` to `KidProfile`; update `PersistedStateV1` → `PersistedStateV2` (`schemaVersion: 2`).
- **Verify:** `npm run typecheck` (expected downstream errors until Waves 2–4 update callers).

## Step 2 — Core Logic, Renderer & Styles (`V2-T2` through `V2-T5`, Parallel)

2. **Update `src/math.ts`, `src/spawner.ts`, `tests/math.test.ts`, `tests/spawner.test.ts` (`V2-T2`)**
   - Update `getProductPool(tier, customRows?)` so `custom` returns all distinct `a * b` (`a, b ∈ [2, 12]`, `a <= b`) where at least one factor is in `customRows` (11 products for a single row like `[7]`, 50 for all 11 rows).
   - Update `getSampleFactors(product, tier, customRows?)` so `custom` prefers a factor pair containing an element of `customRows` (ensuring impact & recap hints reinforce practiced tables).
   - Update `spawner.ts` tier references (`'full' → 'custom'`) and expand unit tests for single-row, multi-row, and full-row custom pools.
3. **Update `src/storage.ts`, `tests/storage.test.ts` (`V2-T3`)**
   - Bump `STORAGE_KEY = 'factor-blaster:v2'` and keep `LEGACY_STORAGE_KEY = 'factor-blaster:v1'`.
   - Add `sanitizeCustomRows(raw)`, `isFullCustomRows(rows)`, and `updateCustomRows(state, profileId, rows)` (enforces non-empty sorted unique `2..12`, defaulting to `[2..12]`).
   - Update `parsePersistedState` / `loadState` to read `factor-blaster:v2` first and transparently migrate valid `factor-blaster:v1` (`selectedTier: 'full' → 'custom'`, `highScores.full → highScores.custom`, `customRows: [2..12]`) without mutating `v1`.
   - Add unit tests for `v1 → v2` migration, corrupt `v2` fallback to `v1`, `customRows` sanitization/min-1 guard, and `upsertProfile` editing by `id`.
4. **Update `src/renderer.ts` (`V2-T4`)**
   - Color `LaserShot` glow/core by `multiplier` (`×1` cyan, `×2` emerald, `×3` amber, `×4` magenta).
   - Render rising, fading `HitCallout`s (`7 × 8 = 56` + `+30`) near blasted asteroids.
   - Add gentle wave-scaled downward starfield drift (disabled under `prefers-reduced-motion`).
   - Render centered `3` / `2` / `1` overlay when `state.resumeCountdownMs > 0`.
5. **Update `src/styles.css` (`V2-T5`)**
   - Style inline Custom Tier `2×`–`12×` toggle pill grid, `Select All` button, and practice-subset caption (`>= 44px` touch targets, comfortable scrolling on 640px-tall screens).
   - Style the compact menu **Tricky Facts** strip.
   - Style **Edit Player** inline controls, **Delete Player** button inside Edit, and native `<dialog>` delete confirmation modal.
   - Style highlighted first-tap key on the Factor Pad (`.pad-key.is-selected`) and practice-run caption on the Summary screen.

## Step 3 — Simulation Engine & DOM UI (`V2-T6`, `V2-T7`, Parallel)

6. **Update `src/engine.ts`, `tests/engine.test.ts` (`V2-T6`)**
   - Update `createRunState(tier, customRows?)` to snapshot sanitized `customRows`, set `tracksHighScore = tier !== 'custom' || isFullCustomRows(rows)`, and initialize `resumeCountdownMs: 0`, `hitCallouts: []`.
   - Add `startResumeCountdown(state)` setting `resumeCountdownMs = 1500` and clearing `selectedFactors`.
   - Update `stepRun`: while `resumeCountdownMs > 0`, decrement countdown and advance fading lasers/particles/callouts without moving or spawning asteroids; advance `hitCallouts` upward (`-36 px/s`) and filter expired; on shield-loss impact, emit `Missed ${product} (${a} × ${b})` banner for `1300ms`.
   - Update `submitFactorPair`: ignore taps while `resumeCountdownMs > 0`; attach `multiplier` to `LaserShot`; spawn `HitCallout` (capped at `8`).
   - Update `buildRunSummary` to set `tracksHighScore`, `customRows`, and guard `isNewHighScore` with `tracksHighScore`.
   - Add unit tests for custom-tier spawning, `tracksHighScore` gating, impact hint banner text, `HitCallout` lifecycle/capping, and `resumeCountdownMs` freeze behavior.
7. **Update `src/ui.ts` (`V2-T7`)**
   - Extend `UICallbacks` with `onUpdateProfile(id, name, avatar)`, `onToggleCustomRow(row)`, and `onSelectAllCustomRows()`.
   - Menu **Player** panel: replace main-menu Delete with **Edit**; reuse the inline name/avatar form for both Create and Edit; render **Delete Player** inside Edit only when `profiles.length > 1`, opening a native `<dialog>` confirming `"Delete <name>? High scores and tricky facts will be lost."`.
   - Menu **Tricky Facts** strip: render top 5 saved `trickyFacts` (sorted by `count` desc, `lastMissedAt` desc) with example pairs via `getSampleFactors`; hide when empty.
   - Menu **Tier** panel: update `Full` → `Custom` (showing `Best: N` when all 11 rows are ON, or `Practice (k rows)` for subsets); reveal inline `2×`–`12×` toggle pills + `Select All` + subset caption when `selectedTier === 'custom'`, disabling uncheck on the last remaining active row.
   - Play screen: toggle `.is-selected` and `aria-pressed` on the first-tapped Factor Pad key.
   - Summary screen: hide "New High Score!" badge and show a practice-run indicator when `!summary.tracksHighScore`.

## Step 4 — App Wiring (`V2-T8`)

8. **Update `src/main.ts` (`V2-T8`)**
   - Wire `onUpdateProfile`, `onToggleCustomRow`, and `onSelectAllCustomRows` to `storage.ts` helpers + `persist()` + `ui.renderMenu()`.
   - Pass `active.customRows` to `createRunState(persisted.selectedTier, active.customRows)`.
   - Guard `updateHighScore` in `finishRun()` with `if (run.tracksHighScore)`.
   - Call `startResumeCountdown(run)` in `resumeRun()` and ignore `onFactorTap` while `run.resumeCountdownMs > 0`.

## Step 5 — Docs Sync & Final Verification (`V2-T9`)

9. **Update `AGENTS.md` and run full verification (`V2-T9`)**
   - Update `AGENTS.md` status, schema key (`factor-blaster:v2`), tier vocabulary (`custom`), and ADR `0006` pointer.
   - Run `npm test && npm run typecheck && npm run build`.
   - Verify `package.json` keeps `dependencies: {}` and `dist/assets` totals `< 50 KB` gzipped.

---

## Parallel Task Breakdown

Tasks are grouped into **5 waves**. Every task within a wave owns disjoint files and can run concurrently once its prerequisite wave finishes.

```mermaid
flowchart LR
  subgraph W1["Wave 1 (Contracts)"]
    T1["V2-T1: Types (src/types.ts)"]
  end
  subgraph W2["Wave 2 (Parallel Core, Renderer & CSS)"]
    T2["V2-T2: Math & Spawner + tests"]
    T3["V2-T3: Storage v2 + tests"]
    T4["V2-T4: Canvas Renderer"]
    T5["V2-T5: Styles (src/styles.css)"]
  end
  subgraph W3["Wave 3 (Parallel Engine & UI)"]
    T6["V2-T6: Game Engine + tests"]
    T7["V2-T7: DOM UI (src/ui.ts)"]
  end
  subgraph W4["Wave 4 (Wiring)"]
    T8["V2-T8: App Entry (src/main.ts)"]
  end
  subgraph W5["Wave 5 (Verification)"]
    T9["V2-T9: AGENTS.md & Full Build Check"]
  end

  T1 --> T2 & T3 & T4 & T5
  T2 & T3 --> T6
  T2 & T3 & T5 --> T7
  T4 & T6 & T7 --> T8
  T8 --> T9
```

| Wave | Task | Owns | Depends On | Verify |
| --- | --- | --- | --- | --- |
| 1 | **V2-T1: Domain Types** | `src/types.ts` | — | `npx tsc --noEmit` (types compile) |
| 2 | **V2-T2: Math & Spawner** | `src/math.ts`, `src/spawner.ts`, `tests/math.test.ts`, `tests/spawner.test.ts` | V2-T1 | `npx vitest run tests/math.test.ts tests/spawner.test.ts` |
| 2 | **V2-T3: Storage v2** | `src/storage.ts`, `tests/storage.test.ts` | V2-T1 | `npx vitest run tests/storage.test.ts` |
| 2 | **V2-T4: Canvas Renderer** | `src/renderer.ts` | V2-T1 | `npm run typecheck` (renderer) |
| 2 | **V2-T5: Styles** | `src/styles.css` | V2-T1 | CSS review / `npm run build` |
| 3 | **V2-T6: Game Engine** | `src/engine.ts`, `tests/engine.test.ts` | V2-T2, V2-T3 | `npx vitest run tests/engine.test.ts` |
| 3 | **V2-T7: DOM UI** | `src/ui.ts` | V2-T2, V2-T3, V2-T5 | `npm run typecheck` (ui) |
| 4 | **V2-T8: App Entry** | `src/main.ts` | V2-T4, V2-T6, V2-T7 | `npm run typecheck && npm run build` |
| 5 | **V2-T9: Final Verification** | `AGENTS.md` (sync pointers) | V2-T8 | `npm test && npm run typecheck && npm run build && ls -lh dist/assets` |
