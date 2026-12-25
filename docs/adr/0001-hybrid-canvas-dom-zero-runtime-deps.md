# ADR 0001: Hybrid Canvas + DOM Rendering with Zero Runtime Dependencies

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

Factor Blaster needs smooth 60fps arcade animation (falling Product Asteroids, laser beams, explosion particles, screen shake) alongside a responsive, thumb-friendly 4×3 Factor Pad on mobile portrait screens. The project has no backend and should load instantaneously with minimal maintenance burden.

## Decision

Render the playfield on an HTML5 `<canvas>` (capped at `devicePixelRatio <= 2`, `<= 60` particles) and render the Factor Pad, HUD bar, and menus as native DOM `<button>` elements. Build with **TypeScript + Vite + Vitest** only, maintaining **zero runtime dependencies** (`dependencies: {}` in `package.json`) and a `< 50 KB` gzipped JS+CSS bundle budget.

## Alternatives Considered

- **Full 2D game framework (Phaser / PixiJS):** Larger bundle, canvas-based button accessibility and iOS touch quirks, and unnecessary abstraction for simple geometric sprites.
- **Plain vanilla JS single file:** No build step, but harder to keep state transitions, math validation, and storage guards reliable and unit-tested.
- **Small runtime helpers (e.g., `zod`):** Adds bundle weight and dependency churn for a schema easily checked by a ~40-line hand-written TypeScript type guard.

## Consequences

- Reliable mobile touch handling (`touch-action: manipulation`), crisp typography, safe-area padding (`env(safe-area-inset-*)`), and built-in keyboard/screen-reader semantics for the Factor Pad.
- Tiny bundle size and zero runtime supply-chain upgrades.
- Canvas rendering code (`src/renderer.ts`) is written directly against the 2D context API.

## References

- [`docs/PRD.md`](../PRD.md) (Q12)
- [`docs/SPEC.md`](../SPEC.md) (Q6, Constraints & Dependencies)
