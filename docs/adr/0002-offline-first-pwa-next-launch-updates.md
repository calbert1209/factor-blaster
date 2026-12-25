# ADR 0002: Mobile-First Offline PWA with Next-Launch Updates

- **Status:** Accepted
- **Date:** 2026-12-26

## Context

The game is built for the author's kids to play on phones and tablets, including offline (e.g., travel), with fast iteration while playtesting.

## Decision

Deliver Factor Blaster as a mobile-first **Progressive Web App (PWA)** with a web app manifest (`display: "standalone"`, `orientation: "portrait"`) and a hand-written, versioned **Service Worker** using **cache-first precaching** of built static assets. Old caches are purged on `activate`, and new versions take effect on the **next launch** — never calling `skipWaiting()` / `clients.claim()` to force a reload mid-Run.

## Alternatives Considered

- **Native iOS/Android app from day one:** High distribution and tooling overhead (developer accounts, app store review, separate build pipelines) for a family prototype.
- **Capacitor/store wrapper upfront:** Adds wrapper complexity before core gameplay is validated.
- **Network-first Service Worker:** Slower launch and brittle on spotty mobile connections.
- **Manifest only (no Service Worker):** Fails offline launch requirements.

## Consequences

- Instant link-based sharing and Add to Home Screen install with zero App Store friction.
- Reliable offline play with zero mid-Run update interruptions.
- Vite build config (`vite.config.ts`) must inject the exact content-hashed asset list and version into `dist/sw.js` during `closeBundle`.
- Web Audio requires lazy unlocking on the first user gesture on iOS Safari.

## References

- [`docs/PRD.md`](../PRD.md) (Q3)
- [`docs/SPEC.md`](../SPEC.md) (Q8, Error Handling & Edge Cases)
