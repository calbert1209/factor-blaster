# ADR 0006: Custom Tier (`2×`–`12×`), `localStorage` v2 Migration, and Safer Profile Editing

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

In v1, the third difficulty tier was a fixed `Full (2–12)` range, and the menu's Player panel offered only `+ New Player` and an immediate one-tap `Delete` button with no way to rename `Player 1` or confirm deletion. Kids studying a specific multiplication table at school (such as `7×`) had no way to focus on individual rows without playing all of `2–12`, and parents needed a safer way to edit or remove sibling slots.

## Decision

1. **Replace `full` with `custom` Tier (`2×`–`12×` Table Rows):**
   - Each `KidProfile` stores `customRows: TableRow[]` (sorted unique integers in `2..12`, length `1..11`), defaulting to all 11 rows ON so `Custom` acts as Full (`2–12`) out of the box.
   - Product pool generation in `custom` includes every composite product `a × b` (`a, b ∈ [2, 12]`) where **at least one** factor is in `customRows`. All `2–12` keys on the Factor Pad remain active.
   - High-score recording for `highScores.custom` occurs **only when all 11 rows are enabled** (`tracksHighScore === true`); smaller subsets run as unranked practice so an easy `2×`-only run cannot permanently overwrite a kid's `2–12` record.
2. **Bump persistence to `factor-blaster:v2` (`schemaVersion: 2`) with automatic `v1` migration:**
   - `loadState()` reads `factor-blaster:v2` first; if absent or invalid, it migrates `factor-blaster:v1` in memory (`selectedTier: 'full' → 'custom'`, `highScores.full → highScores.custom`, `customRows: [2..12]`) without mutating `factor-blaster:v1`.
3. **Inline Edit Player & safer Delete:**
   - Add an **Edit** action on the Player panel reusing `upsertProfile` with `id` to update name and avatar without losing scores or `trickyFacts`.
   - Move **Delete Player** inside the Edit form (hidden when `profiles.length === 1`) and guard it behind a native `<dialog>` confirmation naming the player.

## Alternatives Considered

- **Require both factors in `customRows` and disable untoggled pad keys:** Toggling a single row like `7×` would collapse the pool to `49` (`7 × 7`) instead of practicing `7 × 2` through `7 × 12`.
- **Single shared `custom` high score across all subsets:** Lets a `2×`-only run eclipse a genuine `2–12` high score.
- **Separate high score per subset:** Up to 2,047 subsets bloat `localStorage` for one-off practice combinations.
- **Overwrite `factor-blaster:v1` in place with `schemaVersion: 2`:** Any cached v1 Service Worker reading `factor-blaster:v1` would reject `schemaVersion: 2` and reset player data.
- **Keep Delete on the main menu with one tap or inline two-tap:** Leaves a destructive button next to `+ New Player` where younger kids can trigger it impulsively.

## Consequences

- Siblings can drill any single table or mix of tables (minimum 1 row = 11 distinct products, exceeding `starter`'s 10) while keeping `2–12` high scores fair and backwards-compatible with existing v1 profiles.
- Subset runs do not show a "New High Score!" badge, so post-run summaries lean on score, Best Streak, and tricky-fact feedback.
- Inline `2×`–`12×` toggle pills and the menu Tricky Facts strip increase menu height on short 640px portrait screens, requiring comfortable scrolling with `>= 44px` touch targets.

## References

- [`docs/PRD.md`](../PRD.md) (Q8, Custom Tier Rules, Routine Choices)
- [`docs/SPEC.md`](../SPEC.md) (Custom Tier, Persistence Schema `v2`, Menu UI)
- [`docs/adr/0003-local-versioned-storage-silent-fallback.md`](0003-local-versioned-storage-silent-fallback.md)
- [`docs/adr/0004-fixed-factor-pad-and-tier-gating.md`](0004-fixed-factor-pad-and-tier-gating.md)
