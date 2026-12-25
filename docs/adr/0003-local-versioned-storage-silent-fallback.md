# ADR 0003: Zero-Account Versioned `localStorage` with Silent Fallback

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

Multiple siblings may share a single phone or tablet and benefit from separate high scores and tricky-fact tracking. Cloud accounts introduce auth complexity, hosting costs, and child-data privacy obligations.

## Decision

Persist all player data locally under a single versioned `localStorage` key (`factor-blaster:v1`) containing a `PersistedStateV1` JSON envelope (`schemaVersion: 1`), capped at **6 kid slots** and **20 `trickyFacts` entries per slot**. Validate on load with a hand-written TypeScript type guard. On `SecurityError` (private mode/blocked storage), `QuotaExceededError`, malformed JSON, or unknown `schemaVersion`, catch silently and fall back to an in-memory default `Player 1` guest profile without blocking or crashing the app.

## Alternatives Considered

- **Cloud accounts + parent dashboard:** Backend hosting cost, auth flow, and child-data privacy/compliance overhead are unwarranted for v1.
- **Single shared local leaderboard:** Older siblings can monopolize high scores and contaminate younger siblings' tricky-fact weights.
- **Flat unversioned keys per kid:** Hard to migrate, prone to orphaned keys, and unbounded storage growth.
- **Modal error prompt on corrupt storage:** Confusing interruption for kids aged 7–10.

## Consequences

- Zero network requests after load, zero cookies/telemetry, and full sibling separation on a shared device.
- Storage footprint remains a few kilobytes.
- Clearing browser data, switching devices, or hitting iOS origin eviction resets local progress; acceptable for v1.

## References

- [`docs/PRD.md`](../PRD.md) (Q10)
- [`docs/SPEC.md`](../SPEC.md) (Q3, Persistence Schema)
