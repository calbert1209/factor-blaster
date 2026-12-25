# Factor Blaster

A mobile-first retro space arcade PWA that helps kids aged 7–10 practice multiplication tables (`2–12`).

**Status:** Planning complete (docs only — no source code yet).

## How It Plays

Product Asteroids drift down toward your blaster, each labeled with a composite number (like `24`). Tap two factors on the fixed 4×3 **Factor Pad** (`2–12` + `Clear`) whose product matches an asteroid to blast it—double-tap for squares like `6 × 6`.

- **Auto-lock targeting:** Matching pairs automatically blast the lowest matching asteroid on screen.
- **Difficulty tiers:** Choose **Starter (`2–5`)**, **Core (`2–9`)**, or **Full (`2–12`)**. Out-of-tier keys stay dimmed in place so button positions never shift.
- **Kid-friendly misses:** Wrong pairs shake the slots and briefly show the real equation (e.g. `4 × 7 = 28`) without losing a shield. You lose a shield only when an asteroid reaches the blaster (3 shields per run).
- **Local kid slots:** Up to 6 profiles stored in `localStorage` with separate high scores and tricky-fact practice—no accounts, no backend, no tracking.
- **Offline ready:** Built as an installable PWA with synthesized Web Audio SFX and zero runtime dependencies.

## Planned Tech Stack

- **TypeScript + Vite + Vitest** (dev/build/test only; zero runtime packages)
- **HTML5 Canvas** for the 60fps playfield
- **DOM `<button>` elements** for the Factor Pad, HUD, and menus

## Documentation

- [`docs/PRD.md`](docs/PRD.md) — Product requirements, gameplay intent, and v1 scope
- [`docs/SPEC.md`](docs/SPEC.md) — Technical specification, schemas, edge cases, and constraints
- [`docs/PLAN.md`](docs/PLAN.md) — File-by-file build plan and parallel task waves (`T1`–`T13`)
- [`docs/adr/`](docs/adr/) — Architectural decision records (`0001`–`0005`)
- [`AGENTS.md`](AGENTS.md) — Concise guidance for coding agents

## Development (Once `T1` Scaffolds `package.json`)

```sh
npm install
npm run dev        # local dev server
npm test           # Vitest unit tests
npm run typecheck  # TypeScript check
npm run build      # production build + PWA assets
```
