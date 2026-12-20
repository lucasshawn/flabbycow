# Flabby Cow — v1 Design Spec

**Date:** 2026-12-19
**Status:** Draft for Review
**Target Platform:** Mobile-first PWA (Capacitor-ready for future iOS/Android App Store builds)
**Repository:** `github.com/lucasshawn/flabby-cow`

---

## 1. Overview & Goals

Flabby Cow is a fast-paced mobile arcade clicker where players tap running cows inside a bounded corral to clear the field before a 30-second timer expires.

**v1 Release Goals:**
- Ship a complete, playable 10-stage mobile game as a **PWA** with zero App Store / Mac bottlenecks.
- Provide instant, 100%-representative local development and testing on **Windows** (Vite HMR + mobile viewport/touch emulation).
- Establish a clean, modular **Extension Pack** architecture so future cow variants (Green/Mad Cow, Red/Sudden Death, Black/Skip, Blue/Offset), new pastures, challenge modes, and multiplayer can be added without rewriting the core engine.
- Include lightweight modern retention hooks: Milk currency, Barn Shop upgrades, Daily Streaks, Bonus Chests, and Badges.
- Support **Guest-First User Profiles & Cloud Save Sync** via Supabase Auth so players never lose their progress across devices or browser clears.

**Explicit Non-Goals for v1:**
- Real-time multiplayer / global leaderboards (deferred to v2+; Supabase schema is ready to extend).
- Native App Store / Google Play packaging (Capacitor wrapper deferred to v1.1).
- Special cow variants in active stages (engine hooks are built in v1; variants ship in v1.1 pack).

---

## 2. Tech Stack

- **Build & Dev:** Vite + TypeScript
- **UI Shell:** React (HUD, menus, Barn Shop, Streaks, Badges, Bonus Chests)
- **Game Engine:** Custom lightweight HTML5 Canvas 2D engine (`src/engine/`) with zero React dependencies
- **Art Assets:** Illustrated / pixel-art PNG sprites (cows, pasture grass, corral fence, milk bottles, barn chest)
- **Backend & Auth:** Supabase (`@supabase/supabase-js`) for Auth (Google OAuth + Email Magic Link) and Postgres cloud save sync (RLS-protected `player_profiles` table)
- **Testing:** Vitest (unit tests for physics, non-overlapping collisions, milk scoring/pour-out math, upgrades, and persistence)
- **PWA:** `vite-plugin-pwa` (manifest, icons, offline service worker, `100dvh` portrait lock, `touch-action: none` on canvas)

---

## 3. Core Gameplay & Physics

### 3.1 Corral & Visual Scale
- **Perspective:** Top-down / slightly isometric fenced corral occupying the main play area below a compact top HUD bar.
- **Cow Scale:** Responsive sizing targeting **42–48 CSS px** diameter on a standard phone screen (~pinky fingertip), scaled proportionally on larger viewports.
- **Touch Controls:** Single tap/click on a cow collects it immediately. Multi-touch supported via pointer events (`pointerdown`).

### 3.2 Non-Overlapping Cow Physics
- Every cow has a circular collision body (`radius`) inside the rectangular inner corral bounds (`xMin`, `xMax`, `yMin`, `yMax`).
- **Movement:** Cows move with velocity `(vx, vy)` at stage-defined speed, smoothly steering and occasionally juking (changing direction) based on stage chaos parameters.
- **Wall Bounce:** Cows reflect cleanly off the corral fence boundaries and stay strictly inside.
- **Cow-to-Cow Collision:** Pairwise circle-circle collision detection resolves both **positional separation** (pushing overlapping circles apart along the collision normal so cows *never* overlap) and **elastic velocity bounce** so cows visibly bump off each other.
- **Spawn Guarantee:** Initial cow spawning places cows with guaranteed non-overlapping positions (grid-jittered or rejection-sampled with fallback).

### 3.3 Stage Loop, Timer & Milk Scoring
- **Internal Milk Unit:** **1 Pint = 1 cow clicked**. **5 Pints = 1 Full Milk Bottle**. Storing milk in pints prevents rounding loss.
- **HUD:** Top bar displays:
  - Countdown timer (`30s` base + Barn Clock upgrade → `0s`)
  - Remaining cows counter
  - Row of **Milk Bottles** (each cow clicked visibly fills 20% of the active bottle; every 5 cows completes a bottle)
- **Clearing the Field (Win):**
  - When all required cows are clicked before `0s`, the stage is **Cleared**.
  - **Time Bonus:** `+1 pint` per full `2 seconds` remaining on the clock (e.g., 10s left = `+5 pints` = `+1 full bottle`).
  - **Golden Udders Multiplier:** Applied to total pints earned for the stage (`Math.round(stagePints * (1 + 0.15 * level))`).
  - Unlocks the next stage (up to Stage 10).
- **Time-Out (Loss / Milk Poured Out):**
  - If the timer reaches `0s` with cows remaining, the stage ends in **Time Up**.
  - **Pour-Out Penalty:** `1 pint` is poured out for each remaining cow on the field (`netPints = Math.max(0, clickedPints - remainingCows)`), accompanied by a quick "milk poured out" animation.
  - Any remaining `netPints` are still banked into the player's Milk Bank so failed runs still feel rewarding, but the next stage does not unlock until the current stage is cleared.

### 3.4 The 10 Base Stages (`core-pack`)
| Stage | Name | Cows | Base Speed (px/s)* | Juke Frequency |
| :--- | :--- | :---: | :---: | :--- |
| 1 | Sunny Meadow | 10 | 55 | Low |
| 2 | Clover Patch | 15 | 65 | Low |
| 3 | Haystack Hollow | 20 | 75 | Low |
| 4 | Muddy Creek | 22 | 85 | Medium |
| 5 | Windmill Ridge | 26 | 95 | Medium |
| 6 | Stampede Alley | 30 | 105 | Medium |
| 7 | Thunder Pasture | 32 | 115 | High |
| 8 | Wild Mustang | 36 | 125 | High |
| 9 | Chaos Corral | 40 | 135 | High |
| 10 | The Great Roundup | 45 | 145 | Very High |

*\*Speeds are normalized to a 390px logical corral width and scale with viewport size.*

---

## 4. Meta-Game & Retention

### 4.1 Single Currency: Milk Bank
- All banked pints persist in `localStorage` under a versioned save key (`flabby_cow_save_v1`).
- UI displays the Milk Bank as `X Bottles` (with partial pint indicator or exact bottle count for shop purchases; shop prices are in full Milk Bottles = multiples of 5 pints).

### 4.2 Barn Shop (4 Core Upgrades, 5 Levels Each)
Costs scale per level: `2, 4, 7, 11, 16` Milk Bottles.
1. **Wide Lasso (Tap Radius):** `+10%` tap hit-radius per level (up to `+50%`).
2. **Sleepy Hay (Cow Speed):** `-5%` cow movement speed per level (up to `-25%`).
3. **Barn Clock (Extra Time):** `+2s` stage timer per level (up to `+10s`, i.e., `40s` total).
4. **Golden Udders (Milk Yield):** `+15%` banked milk multiplier per level (up to `+75%`).

### 4.3 Daily Streaks
- Tracks `lastPlayedDate` (local `YYYY-MM-DD`) and `streakCount`.
- Playing on consecutive days increments `streakCount` and awards a one-time daily Milk bonus on first visit of the day: `min(streakCount, 5)` full Milk Bottles.
- Missing a day resets `streakCount` to `1`.

### 4.4 Bonus Chests
- Clearing Stages **3, 6, 9, and 10** for the first time triggers an interactive **Barn Chest** modal.
- Tapping the chest opens it and awards a Milk Bottle jackpot:
  - Stage 3, 6, 9: random `3–6` full Milk Bottles.
  - Stage 10 (Grand Chest): `10` full Milk Bottles.

### 4.5 Badges (6 Starter Achievements)
1. **First Roundup** — Clear Stage 1.
2. **Speed Milker** — Clear any stage with `10s` or more remaining.
3. **No Spilled Milk** — Clear 3 stages in a row without timing out.
4. **Big Spender** — Purchase 5 total Barn Shop upgrades.
5. **Streak Keeper** — Reach a 3-day Daily Streak.
6. **Corral Champion** — Clear Stage 10.

### 4.6 User Profiles, Auth & Cloud Save Sync (Supabase)
- **Guest-First UX:** Players can launch and play immediately without signing in; progress saves locally to `localStorage` (`flabby_cow_save_v1`) after every stage, shop purchase, or chest open.
- **1-Tap Sign-In:** A Profile button in the top menu opens a lightweight modal offering **Sign in with Google** or **Email Magic Link** via Supabase Auth.
- **Cloud Sync & Merge:**
  - Signed-in players automatically sync their save JSON to a Row-Level-Security (RLS) protected `player_profiles` table in Supabase (`user_id`, `display_name`, `save_data jsonb`, `updated_at`).
  - On first sign-in from a device with local guest progress, the client merges local & cloud saves safely (taking the higher `unlockedStage`, higher `milkPints` / upgrade levels, union of unlocked `badges` and claimed `chests`, and latest `streak`).
  - Offline-first fallback: if the network is unavailable, saves continue to `localStorage` and sync automatically on next online session.
  - Local dev without Supabase env vars configured degrades gracefully to local-only guest mode so Windows testing never blocks.

---

## 5. Modular Architecture & Extension Packs

### 5.1 Directory Structure
```text
src/
  engine/          # Pure TypeScript 2D simulation, physics, collision, hit-testing
    types.ts
    physics.ts
    CorralEngine.ts
  packs/           # Plug-in content packs (cows, fields, stages, challenges)
    types.ts
    registry.ts
    core/
      cows.ts      # StandardCow definition
      fields.ts    # ClassicPasture definition
      stages.ts    # Stages 1–10
      index.ts
  state/           # Meta-game state, upgrades, streaks, badges, localStorage persistence
    types.ts
    storage.ts
    economy.ts
    badges.ts
  ui/              # React components (HUD, StageSelect, BarnShop, ChestModal, BadgesModal)
  assets/          # Sprites (cows, pasture, fence, milk bottles, chest)
```

### 5.2 Extension Pack Interfaces
To ensure future cow variants and challenge packs drop in cleanly without touching `src/engine/`:
- **`CowTypeDefinition`:**
  - `id: string`, `spriteKey: string`, `isRequiredToClear: boolean` (false for Red/Death cow)
  - `onTap(ctx, cow)`: returns tap outcome (`collect`, `suddenDeath`, `triggerEffect` — e.g. Pregnant Cow spawning `N` smaller baby cows on tap)
  - `onTick?(ctx, cow, dt)`: custom movement or aura behavior
  - `inputModifier?(ctx, tapPoint)`: transforms or skips raw tap input (enables Black/Skip and Blue/Offset cows)
- **`FieldDefinition`:**
  - `id: string`, `backgroundSprite: string`, `fenceSprite: string`, `speedMultiplier: number`
- **`StageDefinition`:**
  - `id: number`, `name: string`, `fieldId: string`, `durationSec: number`, `spawns: Array<{ cowTypeId: string; count: number }>`, `baseSpeed: number`, `jukeRate: number`

---

## 6. Verification & Testing Strategy

- **Unit Tests (Vitest):**
  - Non-overlapping spawn & pairwise circle-collision separation (assert zero overlapping cow pairs after N ticks).
  - Fence boundary clamping/bouncing.
  - Milk scoring: 5 pints = 1 bottle, time bonus calculation, pour-out penalty clamping at 0, Golden Udders multiplier.
  - Barn Shop upgrade purchase validation & effect math.
  - Daily streak rollover and badge unlock conditions.
- **Windows Manual / Mobile Emulation Testing:**
  - `npm run dev` tested in Chrome DevTools mobile viewport (390×844 iPhone 14 & 360×800 Android) to verify pinky-sized cows, 60fps smooth bumping, and zero scroll/zoom interference.
  - `npm run build && npm run preview` to verify production PWA bundle.
