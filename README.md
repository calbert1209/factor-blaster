# Factor Blaster

A mobile-first retro space arcade PWA that helps kids aged 7–10 practice multiplication tables (`2–12`).

**Status:** v2 implemented (TypeScript + Vite + Vitest PWA, zero runtime dependencies, ~16 KB gzipped).

## How It Plays

Product Asteroids drift down toward your blaster, each labeled with a composite number (like `24`). Tap two factors on the fixed 4×3 **Factor Pad** (`2–12` + `Clear`) whose product matches an asteroid to blast it—double-tap for squares like `6 × 6`.

- **Auto-lock targeting:** Matching pairs automatically blast the lowest matching asteroid on screen.
- **Difficulty tiers:** Choose **Starter (`2–5`)**, **Core (`2–9`)**, or **Custom** (toggle individual `2×`–`12×` Table Rows; all 11 rows are ON by default for Full `2–12` high scores, or pick a subset for targeted practice). Out-of-tier keys stay dimmed in place so button positions never shift.
- **Kid-friendly misses & feedback:** Wrong pairs shake the slots and briefly show the real equation (e.g. `4 × 7 = 28`) without losing a shield. Shield-loss impacts show an example factor pair (`56 = 7 × 8`), hits pop up floating equation & points callouts with combo-colored lasers (`×2`–`×4`), and unpausing runs a brief `3–2–1` countdown. (3 shields per run.)
- **Local kid slots:** Up to 6 profiles stored in `localStorage` (`factor-blaster:v2` with automatic `v1` migration) with inline editing, confirmed deletion inside Edit, per-tier high scores, saved Custom rows, and a menu Tricky Facts strip—no accounts, no backend, no tracking.
- **Offline ready:** Built as an installable PWA with synthesized Web Audio SFX and zero runtime dependencies.

## Tech Stack

- **TypeScript + Vite + Vitest** (dev/build/test only; zero runtime packages)
- **HTML5 Canvas** for the 60fps playfield
- **DOM `<button>` elements** for the Factor Pad, HUD, and menus

## Documentation

- [`docs/PRD.md`](docs/PRD.md) — Product requirements, gameplay intent, and v1/v2 scope
- [`docs/SPEC.md`](docs/SPEC.md) — Technical specification, schemas, edge cases, and constraints
- [`docs/PLAN.md`](docs/PLAN.md) — File-by-file v2 build plan and parallel task waves (`V2-T1`–`V2-T9`)
- [`docs/adr/`](docs/adr/) — Architectural decision records (`0001`–`0006`)
- [`AGENTS.md`](AGENTS.md) — Concise guidance for coding agents

## Development

```sh
npm install
npm run dev        # local dev server
npm test           # Vitest unit tests
npm run typecheck  # TypeScript check
npm run build      # production build + PWA assets
npm run preview    # preview production build locally
```
