# AGENTS.md — Factor Blaster

Mobile-first arcade PWA (TypeScript + Vite + Vitest) helping kids aged 7–10 practice multiplication tables (`2–12`). **Status:** v2 implemented.

## Context Pointers

Read only the doc whose branch matches your task:

- **Product scope / gameplay intent** → [`docs/PRD.md`](docs/PRD.md): target audience, core loop, v1/v2 vs deferred features.
- **Exact behavior, schemas, edge cases, constraints** → [`docs/SPEC.md`](docs/SPEC.md): TypeScript types, `localStorage` JSON schema (`factor-blaster:v2` with `v1` migration), wave/streak math, error handling, bundle/frame budgets.
- **Build order & parallel task waves** → [`docs/PLAN.md`](docs/PLAN.md): file-by-file v2 plan and `V2-T1`–`V2-T9` parallel breakdown.
- **Architectural trade-offs ("why")** → [`docs/adr/`](docs/adr/):
  - `0001`: Hybrid Canvas playfield + DOM Factor Pad/menus, zero runtime deps.
  - `0002`: Offline-first PWA with next-launch SW activation.
  - `0003`: Single versioned `localStorage` envelope, max 6 local kid slots, silent in-memory fallback.
  - `0004`: Fixed 4×3 Factor Pad (`2–12` + `Clear`), out-of-tier keys disabled in place.
  - `0005`: `trickyFacts` recorded strictly on shield-loss impacts; Soft Miss steps streak down one tier.
  - `0006`: Custom Tier (`2×–12×` Table Rows), `factor-blaster:v2` migration, and safer profile editing/deletion.

## Hard Constraints

- Keep `dependencies: {}` in `package.json`; use only dev/build/test tooling (`typescript`, `vite`, `vitest`).
- Keep total built JS+CSS bundle `< 50 KB` gzipped and frame work `≤ 16.6ms` (`devicePixelRatio <= 2`, `<= 60` particles).
- Keep the Factor Pad as DOM `<button>` elements with `touch-action: manipulation`, `>= 44px` minimum height, and fixed `2–12` coordinates across all tiers.
- Keep `src/math.ts`, `src/scoring.ts`, `src/spawner.ts`, `src/storage.ts`, and `src/engine.ts` DOM-free so they unit-test directly under Vitest.
- Defer SW activation until next launch (keep `sw.js` free of mid-Run `skipWaiting()` / `clients.claim()` reloads).
- Wrap `localStorage`, `AudioContext`, and `navigator.vibrate?.(...)` so blocked storage, corrupt JSON, suspended audio, or missing APIs degrade silently in memory.

## Vocabulary

Use these terms consistently across code, tests, and docs:

- **Tier** (`starter` `2–5`, `core` `2–9`, `custom` `2×–12×` toggleable Table Rows)
- **Custom Tier** (the `custom` tier replacing Full `2–12`; all 11 rows ON by default for ranked high scores, subsets run as practice)
- **Table Row** (one multiplication table `2×`–`12×` in Custom Tier)
- **Product Asteroid** (incoming asteroid displaying a composite product)
- **Factor Pair** (two chosen integers `2–12`, including doubles like `6 × 6`)
- **Factor Pad** (fixed 4×3 keypad of `2–12` + `Clear`)
- **Soft Miss** (completed pair matching no active asteroid; shows `a × b = product` without losing a shield)
- **Run** (one session from Play until 0 shields or quit)

## Verification

A task is done only when its scoped check passes; before finishing any multi-file change, run:

- `npm test && npm run typecheck && npm run build`
- Verify `package.json` keeps `dependencies: {}` and `dist/assets` totals `< 50 KB` gzipped.
