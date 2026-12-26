# Factor Blaster — Product Requirements Document

Factor Blaster is a mobile-first web arcade game (PWA) designed to help kids aged 7–10 practice multiplication tables (`2–12`). Product Asteroids fall toward a laser blaster at the bottom of a portrait screen; to blast an asteroid, the player taps two factors on a fixed 4×3 Factor Pad whose product equals the asteroid's number. Runs feature selectable difficulty tiers (`Starter 2–5`, `Core 2–9`, and `Custom` with toggleable `2×`–`12×` Table Rows), auto-locking targeting, soft-miss and impact educational feedback, floating hit callouts, three shields, streak multipliers with combo visuals, synthesized retro space audio, zero-account `localStorage` kid slots with inline editing and safer deletion, a menu Tricky Facts strip, and a post-run recap. It is built with TypeScript, Vite, an HTML5 Canvas playfield, and DOM buttons for the Factor Pad and menus.

## Terms

- **Product Asteroid**: An incoming asteroid displaying a target product (such as `24`) that the player must blast by entering a matching pair of factors. *Avoid:* enemy number, question block.
- **Factor Pair**: Two integers chosen by the player (including doubles like `6 × 6`) whose product equals a Product Asteroid on screen. *Avoid:* answer button.
- **Factor Pad**: The fixed 4×3 portrait keypad of integers `2–12` (with one slot for Clear/Backspace) used to enter a Factor Pair. *Avoid:* number buttons, keyboard.
- **Custom Tier**: The third difficulty tier replacing Full (`2–12`), letting players toggle individual multiplication rows (`2×` through `12×`) on or off. *Avoid:* Practice Mode, Full Tier.
- **Table Row**: One multiplication table from `2×` to `12×` (e.g., `7×` means products involving `7` paired with `2–12`). *Avoid:* factor filter, level.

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

### Difficulty Progression and Table Selection (Q8, updated in v2)

**Decision:** Selectable tiers — `Starter (2–5)`, `Core (2–9)`, and `Custom Tier` (`2×`–`12×` toggleable Table Rows, defaulting to all 11 rows ON) — with endless waves that ramp falling speed and softly recycle missed facts.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Selectable tiers (`Starter 2–5`, `Core 2–9`, `Custom 2×–12×`) with endless waves that ramp speed and recycle missed facts** | **good** | **good** | **good** | **good** |
| Linear stage ladder (Stage 1 = `×2` only, Stage 2 = `×2–3`, unlocking up to `×12`) | mixed | good | mixed | good |
| Single endless arcade mode across `2–12` from the start | mixed | mixed | poor | good |

Best on every axis: lets siblings at different stages jump directly into the right range (or drill a single table like `7×` in Custom Tier) without grinding unlocks, while missed-fact recycling turns arcade runs into targeted practice.

- *Rejected — Linear stage ladder:* Mixed user experience and risk because older kids are forced to play through trivial early stages before reaching tables they need.
- *Rejected — Single `2–12` endless mode:* Poor risk of frustrating younger kids with hard facts immediately.

### Custom Tier Spawning and Factor Pad Keys (v2)

**Decision:** Spawn products where at least one factor is a toggled Table Row (paired with any `2–12`), and keep all `2–12` Factor Pad keys active.

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| **Spawn products where at least one factor is a toggled row (paired with any `2–12`), and keep all `2–12` Factor Pad keys active** | **good** | **good** | **good** | **good** |
| Spawn products where both factors must be toggled rows, and disable untoggled keys on the Factor Pad | poor | mixed | mixed | good |
| Same spawning as A (at least one factor in toggled rows, paired with `2–12`), and visually highlight the toggled row keys on the Factor Pad | mixed | good | good | good |

Best on every axis: if a kid turns on only `7×`, they expect to practice `7 × 2` through `7 × 12` (needing `2–12` on the pad to enter pairs like `7 × 8 = 56`), whereas requiring both factors in the toggled set would only spawn `49`. Keeping the pad clean without extra highlights avoids visual noise when many rows are toggled on.

- *Rejected — Both factors must be toggled rows:* Poor UX and mixed correctness/risk because toggling a single table like `7×` collapses the pool to a single square (`49`).
- *Rejected — Highlight toggled row keys on the Factor Pad:* Mixed UX because highlighting many keys adds visual clutter without helping once more than a few rows are selected.

### Custom Tier Defaults and High Scores (v2)

**Decision:** Default all `2–12` Table Rows ON; save toggled rows per player; only track a Full (`2–12`) high score when all 11 rows are ON (subsets are practice runs without overwriting the high score).

| Option | User experience | Technical correctness | Risk | Cost |
| --- | --- | --- | --- | --- |
| Default all `2–12` rows ON; save each player's toggled rows; keep one shared Custom high score (migrating Full high score) | good | mixed | mixed | good |
| **Default all `2–12` rows ON; save toggled rows per player; only track a Full (`2–12`) high score when all 11 rows are ON (subsets are practice runs without overwriting the high score)** | **mixed** | **good** | **good** | **good** |
| Default all `2–12` rows ON and store a separate high score for every unique combination of toggled rows | mixed | good | mixed | good |

Preserves fair high-score comparison for Full (`2–12`) runs without letting an easy `2×`-only run permanently eclipse a kid's real `2–12` record, and avoids unbounded storage keys across 2,047 possible subsets. Its weakest axis is **user experience**: kids practicing a single table like `7×` won't see a "New High Score!" badge (though they still see their score and Best Streak).

- *Rejected — One shared Custom high score:* Mixed correctness and risk because an easy subset (e.g., `2×` only) can overwrite and permanently lock out a genuine `2–12` high score.
- *Rejected — Separate high score per subset:* Mixed UX and risk because most arbitrary subsets are played once and storing up to 2,047 subset scores bloats `localStorage`.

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

- **Miss handling & shields (Q6, refined in v2):** Soft miss + 3 shields. Entering a wrong Factor Pair shakes the input slots and briefly shows the actual equation (e.g., `4 × 7 = 28`) with no shield lost; a shield is lost only when a Product Asteroid impacts the blaster, showing an example factor pair on impact (e.g., `56 = 7 × 8`).
- **Targeting rule (Q7):** Auto-lock on match. Entering a valid Factor Pair automatically blasts the lowest matching Product Asteroid currently on screen.
- **Visual vibe & audio (Q9):** Bright retro space arcade — deep indigo starfield, glowing neon lasers, crisp chunky asteroid visuals, and synthesized Web Audio pew/boom SFX.
- **Arcade polish & learning feedback (Q11, expanded in v2):**
  - Streak multiplier (`×2` / `×3` / `×4`) with combo visual escalation (laser color/glow shifting by multiplier and subtle starfield speed-up on higher waves).
  - Floating hit callouts at blasted asteroids showing the equation and points (e.g., `7 × 8 = 56  +30`).
  - Highlighted first-tap key on the Factor Pad so mid-pair state and double-taps (`6 × 6`) are unmistakable.
  - Brief `3–2–1` resume countdown after unpausing before asteroids resume falling.
  - Post-run summary showing score, best streak, and 1–3 missed/tricky facts to review, plus a compact **Tricky Facts** strip on the menu showing the active player's top 3–5 saved facts (hidden when empty).
  - Mute toggle with subtle mobile haptic feedback where supported.
  - Exclude special power-up asteroids (still deferred).
- **Profile editing & safer Delete (v2):** Inline **Edit Player** form for changing the active player's name and avatar without losing scores; **Delete** lives inside the Edit Player form (hidden when only 1 player exists) behind a confirmation step.
- **Custom Tier Table Row UI (v2):** Selecting **Custom** reveals a compact inline grid of `2×`–`12×` toggle pills below the Tier picker, with a **Select All** shortcut and a guard blocking turning off the last remaining active row.
- **Power-up asteroids (Q13):** No power-up asteroid effects yet (deferred pending playtesting).

## Functional Outline (Derived from Decisions)

- **Portrait Layout (Mobile-First):**
  - **Menu:** Player chips with **+ New Player** and **Edit** (Delete lives inside Edit with confirmation, hidden when only 1 player exists), compact **Tricky Facts** strip (top 3–5 saved facts, hidden when empty), Tier picker (`Starter 2–5`, `Core 2–9`, `Custom`) with inline `2×`–`12×` toggle pills + **Select All** revealed when Custom is active, mute toggle, and **Play**.
  - **Top HUD bar (in-run):** Active kid slot avatar/name, score, streak multiplier badge, 3 shield icons, pause/mute buttons.
  - **Playfield (HTML5 Canvas, ~55–60% height):** Starfield (accelerating subtly on higher waves), incoming Product Asteroids labeled with bold composite products, player blaster turret at the bottom edge, combo-colored laser beams + hit sparks/explosion particles, floating hit callouts (`7 × 8 = 56  +30`), floating miss/impact feedback (`4 × 7 = 28` / `56 = 7 × 8`), and `3–2–1` resume countdown.
  - **Input area (DOM, ~35–40% height, respecting `env(safe-area-inset-bottom)`):** Two compact factor display slots (`[ 4 ] × [ 6 ]`), plus the fixed 4×3 Factor Pad (`2` through `12` and a `Clear` key) highlighting the active first-tap key.
- **Gameplay Flow:**
  1. Select a local kid slot (or create/edit a name & avatar; delete from inside Edit with confirmation) and pick a tier: Starter (`2–5`), Core (`2–9`), or Custom (`2×`–`12×` toggleable Table Rows, all ON by default).
  2. Tapping a first number highlights that key on the Factor Pad and fills the first slot. Tapping a second number (or double-tapping the same number for squares) immediately evaluates the product:
     - **Match:** Auto-locks the lowest matching Product Asteroid on screen, fires a multiplier-styled laser, blasts asteroid with floating equation/points callout, increments score × streak multiplier, plays pew/boom SFX + light haptic pulse.
     - **No match:** Shakes the input slots, briefly displays `a × b = actualProduct`, resets slots, and steps down the streak without costing a shield.
  3. **Pause & Resume:** Pausing opens the Pause dialog; resuming runs a brief `3–2–1` countdown before asteroids resume falling.
  4. **Impact:** If a Product Asteroid reaches the blaster line, it breaks a shield with screen shake and displays an example factor pair (`56 = 7 × 8`). At 0 shields, the run ends.
  5. **Post-run Summary:** Displays final score, best streak, tier high score indicator (Full `2–12` high score updates in Custom only when all 11 rows are ON), and 1–3 tricky facts encountered in the run, with a one-tap **Play Again** button.
- **Adaptive Recycling & Audio Notes:**
  - Track missed products per kid slot in `localStorage` so future waves softly weight those facts back into rotation.
  - Unlock Web Audio context on the first user tap (required on mobile Safari/iOS).
  - Include a web app manifest and service worker for Add to Home Screen and offline play.

## Verified Facts

- v1 is implemented in `/Users/albert/Projects/factor-blaster` with TypeScript, Vite, Vitest, HTML5 Canvas, and DOM controls.
- `src/storage.ts` already implements `upsertProfile` with optional `id` for updating an existing player's name and avatar without losing scores or `trickyFacts`.
- Even a single toggled Table Row in Custom Tier (e.g., `7×` paired with `2–12`) produces 11 distinct composite products (`14` through `84`), which is more than `Starter` (`2–5`, 10 distinct products), so existing duplicate avoidance and max-4 concurrent asteroid pacing work without modification.

## Risks

- **Small-screen keypad ergonomics:** A fixed 4×3 Factor Pad on narrow portrait phones (e.g., 360px wide or short screens with browser chrome) could feel cramped unless the Canvas playfield shrinks gracefully and buttons keep ≥44–48px touch targets.
- **Menu height on short portrait phones:** Adding inline `2×`–`12×` toggle pills (when Custom Tier is active) and a Tricky Facts strip makes the menu taller on 640px-tall screens; the menu should scroll cleanly while keeping touch targets ≥ 44px.
- **Subset practice motivation:** Because Custom subset runs do not overwrite the `2–12` high score, post-run summary messaging should still clearly celebrate score, Best Streak, and mastered tricky facts.
- **iOS Safari audio & touch quirks:** Web Audio stays muted until unlocked by a tap, and rapid double-taps for square factors (`6 × 6`) can trigger pinch/zoom or tap delay without `touch-action: manipulation`.
- **Factor ambiguity for soft-miss feedback:** When a player enters a wrong Factor Pair (e.g., `4 × 7 = 28`) with multiple Product Asteroids on screen, the game shows what `4 × 7` equals (`28`), not necessarily guessing which asteroid they meant — acceptable for v1/v2, worth watching during playtesting with kids.
- **`localStorage` durability:** Clearing browser data or switching browsers loses local kid slots and high scores; acceptable for a zero-account family app.

## Deferred

- **Special power-up asteroids (Repair, Shockwave, Freeze/Slow-Mo):** Excluded from v1 (Q11/Q13). Reopen if playtesting shows runs feel repetitive after basic streaks and wave pacing are tuned.
- **Missing-factor / reverse prompts & division mode:** Reopen after the core Product Asteroid loop is built and playtested.
- **Cloud sync / parent dashboard / App Store wrapper (Capacitor):** Reopen only if sharing across multiple devices or public distribution becomes a goal.

## Open Threads

None — all interview questions are answered and aligned.
