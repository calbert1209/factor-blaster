# ADR 0005: Unambiguous `trickyFacts` Tracking and Step-Down Streak Policy

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

When multiple Product Asteroids are falling simultaneously, entering a wrong Factor Pair (a Soft Miss such as `4 × 7 = 28`) does not reveal which asteroid the player intended to blast. Separately, Soft Misses need a balanced score rule that encourages accuracy without punishing young kids for a single thumb slip.

## Decision

1. **`trickyFacts` tracking:** Record misses in `trickyFacts` (and `runMissedCounts` for the post-run recap) **strictly on shield-loss impacts**, where the missed product is unambiguous. Decrement a product's count by `1` on a clean blast (removing it at `<= 0`).
2. **Streak multiplier decay:** On a **Soft Miss**, step the streak down by **one multiplier tier** (`×4 → ×3` at streak `6`, `×3 → ×2` at streak `3`, `×2 → ×1` at streak `0`). Only a **shield-loss impact** resets streak to `0` (`×1`).

## Alternatives Considered

- **Attribute Soft Misses to the lowest asteroid on screen:** Frequently blames the player for the wrong product during multi-asteroid waves.
- **Count slow blasts (>75% playfield height) as tricky:** False positives occur whenever a player clears a lower asteroid first.
- **Reset streak to `0` on Soft Miss:** Overly harsh on accidental taps for ages 7–10.
- **Keep streak intact on Soft Miss:** Removes score incentive against mashing random Factor Pairs.

## Consequences

- Every product shown in a kid's post-run recap and weighted back into future waves was genuinely missed.
- Soft Misses stay low-stress and educational (`a × b = product` floating banner for `1.1s`) without locking input or erasing an entire `×4` streak at once.

## References

- [`docs/PRD.md`](../PRD.md) (Q6, Q8, Q11)
- [`docs/SPEC.md`](../SPEC.md) (Q2, Q4, Streak & Multiplier Thresholds)
