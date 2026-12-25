# Factor Blaster — Product Requirements Document (Draft)

Factor Blaster is a mobile-first web arcade game (PWA) designed to help kids aged 7–10 practice multiplication tables (`2–12`). Product Asteroids fall toward a laser blaster at the bottom of a portrait screen; to blast an asteroid, the player taps two factors on a fixed 4×3 Factor Pad whose product equals the asteroid's number. Runs feature selectable difficulty tiers (`2–5`, `2–9`, `2–12`), auto-locking targeting, soft-miss educational feedback, three shields, streak multipliers, synthesized retro space audio, zero-account `localStorage` kid slots, and a post-run recap of tricky facts. It is proposed to be built with TypeScript, Vite, an HTML5 Canvas playfield, and DOM buttons for the Factor Pad and menus.

## Terms

- **Product Asteroid**: An incoming asteroid displaying a target product (such as `24`) that the player must blast by entering a matching pair of factors. *Avoid:* enemy number, question block.
- **Factor Pair**: Two integers chosen by the player (including doubles like `6 × 6`) whose product equals a Product Asteroid on screen. *Avoid:* answer button.
- **Factor Pad**: The fixed 4×3 portrait keypad of integers `2–12` (with one slot for Clear/Backspace) used to enter a Factor Pair. *Avoid:* number buttons, keyboard.

## Why

From the project request: build a rough draft of a `PRD.md` for a new project with no code yet — a mobile-first arcade game to help the author's kids practice the multiplication tables.

## Locked Decisions

### Target Age and Multiplication Range (Q1)

**Decision:** Target ages 7–10 with full `1–12` multiplication tables organized into selectable or adaptive tiers (later narrowed in Q5 to exclude `0` and `1` from standard arcade waves).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| Ages 6–8 (starter tables: 0–5 and 10, with gentle ramp to 12) | good | good | mixed | good |
| **Ages 7–10 (full 1–12 tables, selectable or adaptive tiers)** | **good** | **good** | **good** | **good** |
| Ages 9–12+ (1–15+ tables, fast arcade speed, bonus primes/factors) | mixed | good | mixed | good |

Best on every axis: ages 7–10 matches when multiplication tables are actively taught in school, and selectable tiers cover both younger kids building confidence and older kids polishing harder facts like `7 × 8`.

- *Rejected — Ages 6–8 (starter tables):* Mixed risk because starting with a narrower ceiling risks needing a progression redesign once kids move past `×5`.
- *Rejected — Ages 9–12+ (1–15+ tables):* Mixed user experience and risk for younger players who have not learned double-digit tables beyond `12`.

### Core Arcade Loop (Q2)

**Decision:** Falling Product Asteroids display a target product (e.g., `24`). The player picks two integers from the active Factor Pad whose product exactly matches an asteroid's number to blast it. (Provided directly as a custom answer sharpening Option B.)

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| Target blaster (incoming asteroids show answers; prompt shows e.g. `6 × 7`; tap the right asteroid) | good | good | good | good |
| Missing-factor shooter (prompt shows a target product like `24`; blast pairs or `6 × ?`) | mixed | good | mixed | good |
| Lane turret + answer buttons (cannon moves between lanes; pick from 3–4 bottom buttons) | good | good | mixed | good |

**User refinement (accepted):** Instead of prompting `6 × 7` or filling a single blank `6 × ?`, every asteroid carries a product and the player enters *both* factors from the integer set. This turns a single Product Asteroid like `24` into multiple valid Factor Pairs (`3 × 8`, `4 × 6`, `2 × 12`), strengthening factor fluency alongside multiplication recall.

### Delivery Platform (Q3)

**Decision:** Mobile-first web app / PWA (HTML5 Canvas/DOM, instant link, Add to Home Screen, offline capable).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Mobile-first web app / PWA (HTML5 Canvas/DOM, instant link, add to Home Screen, works offline)** | **good** | **good** | **good** | **good** |
| Native iOS/Android app from day one (Swift/Kotlin or Unity/Godot) | good | mixed | poor | poor |
| Web game wrapped later in Capacitor/store wrapper | good | good | mixed | mixed |

Best on every axis: instant link-based play on any phone or tablet with zero App Store review overhead and near-zero static hosting cost, while leaving a future option to wrap the web build if store distribution is ever wanted.

- *Rejected — Native app from day one:* Poor risk (harder to ship and maintain for an early family prototype) and poor cost (developer accounts, build pipelines, store review).
- *Rejected — Capacitor/store wrapper planned upfront:* Mixed risk and cost because wrapper tooling adds build complexity before core gameplay is validated.

### Factor Selection UI (Q4)

**Decision:** Fixed 4×3 keypad (`Factor Pad`) of integers always in the same positions for spatial muscle memory; double-tapping a key enters squares (e.g., `6 × 6 = 36`).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Fixed 4×3 keypad of integers (always in the same positions; double-tap for squares)** | **good** | **good** | **mixed** | **good** |
| Dynamic smaller tray (6–8 candidate factors tailored to asteroids on screen, larger buttons) | mixed | mixed | good | good |
| Compact 2–9 grid first, adding 10–12 buttons only in higher tiers | good | good | good | good |

Its weakest axis is **risk**: on small portrait phones, 12 buttons can feel cramped if the playfield claims too much vertical height, so the layout must reserve generous thumb targets and respect safe-area insets.

- *Rejected — Dynamic smaller tray:* Mixed user experience and correctness because changing button positions breaks muscle memory, leaks hints by narrowing candidates, and scales poorly when several Product Asteroids appear simultaneously.
- *Rejected — Compact 2–9 grid expanding later:* Adding `10–12` in higher tiers shifts the grid layout and forces players to relearn button positions.

### Valid Factor Pairs and Exclusion of `×0` / `×1` (Q5)

**Decision:** Exclude `0` and `1` from standard arcade waves. Use `2–12` factors only; any valid Factor Pair blasts the matching Product Asteroid.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Exclude `0` and `1` from normal arcade waves (`2–12` factors only; any valid pair blasts)** | **good** | **good** | **good** | **good** |
| Keep `1–12` on the pad, accept `1 × N`, and award bonus points for non-trivial pairs | mixed | good | mixed | good |
| Accept `0–12` pairs equally whenever they match the asteroid | mixed | poor | mixed | good |

Best on every axis: dropping `0` and `1` prevents cheesing `1 × 12`, guarantees every spawned Product Asteroid is composite, and cleanly fills a 12-slot 4×3 Factor Pad (`2–12` plus one Clear/Backspace button).

- *Rejected — Bonus points for non-trivial pairs:* Mixed user experience and risk because allowing `1 × N` complicates scoring feedback and still lets players dodge recall under pressure.
- *Rejected — Accept `0–12` equally:* Poor pedagogical correctness because `0` and `1` dominate trivial matches instead of exercising multiplication tables.

### Difficulty Progression and Table Selection (Q8)

**Decision:** Selectable tiers (`2–5` Starter, `2–9` Core, `2–12` Full) with endless waves that ramp falling speed and softly recycle missed facts.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Selectable tiers (`2–5`, `2–9`, `2–12`) with endless waves that ramp speed and recycle missed facts** | **good** | **good** | **good** | **good** |
| Linear stage ladder (Stage 1 = `×2` only, Stage 2 = `×2–3`, unlocking up to `×12`) | mixed | good | mixed | good |
| Single endless arcade mode across `2–12` from the start | mixed | mixed | poor | good |

Best on every axis: lets siblings at different stages jump directly into the right range without grinding unlocks, while missed-fact recycling turns arcade runs into targeted practice.

- *Rejected — Linear stage ladder:* Mixed user experience and risk because older kids are forced to play through trivial early stages before reaching tables they need.
- *Rejected — Single `2–12` endless mode:* Poor risk of frustrating younger kids with hard facts immediately.

### Persistence and Sibling Profiles (Q10)

**Decision:** Zero-account `localStorage` with simple local kid slots (pick a name/avatar; saves per-tier high scores and tricky-fact history).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Zero-account `localStorage` with simple local kid slots** | **good** | **good** | **good** | **good** |
| Single shared local leaderboard (no kid slots) | mixed | good | good | good |
| Cloud accounts and parent dashboard from day one | mixed | mixed | poor | poor |

Best on every axis: supports siblings sharing one device with zero logins, zero backend hosting cost, and zero child-data privacy overhead.

- *Rejected — Single shared leaderboard:* Mixed user experience because one older sibling can monopolize high scores and mix up tricky-fact tracking.
- *Rejected — Cloud accounts and parent dashboard:* Poor risk (child-data privacy/compliance overhead and auth complexity) and poor cost (backend hosting and maintenance).

### Proposed v1 Technical Stack (Q12)

**Decision:** TypeScript + Vite + HTML5 Canvas for the playfield, paired with crisp DOM buttons for the Factor Pad and menus.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **TypeScript + Vite + HTML5 Canvas + DOM Factor Pad/menus** | **good** | **good** | **good** | **good** |
| Plain vanilla JS + single HTML file (no build step) | good | mixed | mixed | good |
| Full 2D game framework (Phaser or PixiJS) | good | good | mixed | mixed |

Best on every axis: Canvas gives smooth 60fps asteroid, laser, and particle rendering while real DOM `<button>` elements give reliable mobile touch response, safe-area padding, accessibility, and crisp typography with a tiny bundle.

- *Rejected — Vanilla JS single file:* Mixed correctness and risk as game state, wave scheduling, and math validation grow.
- *Rejected — Full 2D game framework:* Mixed risk and cost (larger bundle and framework lock-in for relatively simple geometric sprites and laser effects).

## Routine Choices

- **Miss handling & shields (Q6):** Soft miss + 3 shields. Entering a wrong Factor Pair shakes the input slots and briefly shows the actual equation (e.g., `4 × 7 = 28`) with no shield lost; a shield is lost only when a Product Asteroid impacts the blaster.
- **Targeting rule (Q7):** Auto-lock on match. Entering a valid Factor Pair automatically blasts the lowest matching Product Asteroid currently on screen.
- **Visual vibe & audio (Q9):** Bright retro space arcade — deep indigo starfield, glowing neon lasers, crisp chunky asteroid visuals, and synthesized Web Audio pew/boom SFX.
- **v1 arcade polish (Q11):** Include (A) streak multiplier & combo glow (`×2` / `×3` / `×4`), (C) post-run summary showing score, best streak, and 1–3 missed/tricky facts to review, and (D) mute toggle with subtle mobile haptic feedback where supported. Exclude (B) special power-up asteroids from v1.
- **Power-up asteroids (Q13):** No power-up asteroid effects in v1.

## v1 Functional Outline (Derived from Decisions)

- **Portrait Layout (Mobile-First):**
  - Top bar: Active kid slot avatar/name, score, streak multiplier badge, 3 shield icons, pause/mute buttons.
  - Playfield (HTML5 Canvas, ~55–60% height): Starfield, incoming Product Asteroids labeled with bold composite products, player blaster turret at the bottom edge, laser beam + hit sparks/explosion particles, and floating miss feedback (`4 × 7 = 28`).
  - Input area (DOM, ~35–40% height, respecting `env(safe-area-inset-bottom)`): Two compact factor display slots (`[ 4 ] × [ 6 ]`), plus the fixed 4×3 Factor Pad (`2` through `12` and a `Clear` key).
- **Gameplay Flow:**
  1. Select a local kid slot (or create/edit a name & avatar) and pick a tier: Starter (`2–5`), Core (`2–9`), or Full (`2–12`).
  2. Tapping two numbers (or double-tapping one number for squares) immediately evaluates the product:
     - **Match:** Auto-locks the lowest matching Product Asteroid on screen, fires laser, blasts asteroid, increments score × streak multiplier, plays pew/boom SFX + light haptic pulse.
     - **No match:** Shakes the input slots, briefly displays `a × b = actualProduct`, resets slots, and records the asteroid's/player's miss lightly without costing a shield.
  3. **Impact:** If a Product Asteroid reaches the blaster line, it breaks a shield with screen shake. At 0 shields, the run ends.
  4. **Post-run Summary:** Displays final score, best streak, tier high score indicator, and 1–3 tricky facts encountered in the run, with a one-tap **Play Again** button.
- **Adaptive Recycling & Audio Notes:**
  - Track missed products per kid slot in `localStorage` so future waves softly weight those facts back into rotation.
  - Unlock Web Audio context on the first user tap (required on mobile Safari/iOS).
  - Include a web app manifest and service worker for Add to Home Screen and offline play.

## Verified Facts

- Workspace `/Users/albert/Projects/factor-blaster` is currently empty with no source code, configuration, or assets.

## Risks

- **Small-screen keypad ergonomics:** A fixed 4×3 Factor Pad on narrow portrait phones (e.g., 360px wide or short screens with browser chrome) could feel cramped unless the Canvas playfield shrinks gracefully and buttons keep ≥44–48px touch targets.
- **iOS Safari audio & touch quirks:** Web Audio stays muted until unlocked by a tap, and rapid double-taps for square factors (`6 × 6`) can trigger pinch/zoom or tap delay without `touch-action: manipulation`.
- **Factor ambiguity for soft-miss feedback:** When a player enters a wrong Factor Pair (e.g., `4 × 7 = 28`) with multiple Product Asteroids on screen, the game shows what `4 × 7` equals (`28`), not necessarily guessing which asteroid they meant — acceptable for v1, worth watching during playtesting with kids.
- **`localStorage` durability:** Clearing browser data or switching browsers loses local kid slots and high scores; acceptable for a zero-account family v1.

## Deferred

- **Special power-up asteroids (Repair, Shockwave, Freeze/Slow-Mo):** Excluded from v1 (Q11/Q13). Reopen if playtesting shows runs feel repetitive after basic streaks and wave pacing are tuned.
- **Missing-factor / reverse prompts & division mode:** Reopen after the core Product Asteroid loop is built and playtested.
- **Cloud sync / parent dashboard / App Store wrapper (Capacitor):** Reopen only if sharing across multiple devices or public distribution becomes a goal.

## Open Threads

None — all interview questions are answered and aligned.
