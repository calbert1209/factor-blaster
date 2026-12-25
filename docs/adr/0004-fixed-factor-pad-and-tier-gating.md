# ADR 0004: Fixed 4×3 Factor Pad (`2–12`) with In-Place Disabled Keys

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

Players blast Product Asteroids by entering a matching Factor Pair on a portrait phone screen. Difficulty tiers (`starter`: `2–5`, `core`: `2–9`, `full`: `2–12`) expose different subsets of multiplication tables, and players also need to enter squares like `6 × 6 = 36`.

## Decision

Always render a **fixed 4×3 Factor Pad** containing integers `2–12` in invariant positions plus one `Clear` key; double-tapping a key enters squares. Exclude `0` and `1` from standard arcade waves. In lower tiers (`starter`, `core`), **disable and dim out-of-tier keys in place** (`n > maxFactor`) rather than hiding, reordering, or keeping them active.

## Alternatives Considered

- **Dynamic smaller tray (6–8 candidate factors):** Larger buttons, but shifting positions destroy spatial muscle memory, leak hints by narrowing choices, and break down when multiple asteroids are on screen.
- **Compact `2–9` grid expanding to `2–12` later:** Adding keys shifts layout coordinates and forces kids to relearn button positions.
- **Keep all `2–12` keys active in Starter/Core:** Lets kids bypass the intended tier (e.g., entering `2 × 6` instead of `3 × 4` for `12`).
- **Include `0` and `1` pairs:** Allows trivial `1 × N` cheesing and reduces recall practice.

## Consequences

- Every Product Asteroid is guaranteed composite, and every valid Factor Pair exercises `2–12` recall.
- Identical button coordinates build lasting spatial muscle memory across all tiers.
- Layout must reserve ~35–40% viewport height with `>= 44px` minimum button height and `touch-action: manipulation` so small phones stay comfortable and double-taps never delay or zoom.

## References

- [`docs/PRD.md`](../PRD.md) (Q4, Q5)
- [`docs/SPEC.md`](../SPEC.md) (Q1, Factor Pad Layout & Input State Machine)
