# Flabby Cow v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and ship Flabby Cow v1 — a mobile-first 10-stage PWA arcade cow-clicking game with non-overlapping top-down corral physics, Milk Bottle economy, Barn Shop upgrades, Streaks, Bonus Chests, Badges, Extension Pack architecture, and Supabase guest-first cloud sync.

**Architecture:** Pure TypeScript 2D simulation (`src/engine/`) with zero React dependencies, pluggable content packs (`src/packs/`), versioned local + Supabase cloud persistence (`src/state/`, `src/cloud/`), and a responsive `100dvh` React + Canvas 2D mobile shell (`src/ui/`) with `vite-plugin-pwa`. All project code lives in `C:\Users\lucas\source\repos\flabby-cow` and pushes to `github.com/lucasshawn/flabby-cow`.

**Tech Stack:** Vite, TypeScript, React, HTML5 Canvas 2D, Vitest, `vite-plugin-pwa`, `@supabase/supabase-js`

## Global Constraints

- **Project Location:** `C:\Users\lucas\source\repos\flabby-cow` (remote: `github.com/lucasshawn/flabby-cow`).
- **Cow Scale:** Responsive sizing targeting **42–48 CSS px** diameter on a standard 390px phone screen (~pinky fingertip).
- **Non-Overlap:** Cows bounce off corral walls and each other and **never overlap**.
- **Milk Math:** **1 Pint = 1 cow clicked**; **5 Pints = 1 Full Milk Bottle**. Time bonus = `+1 pint` per full `2s` remaining. Pour-out penalty = `-1 pint` per remaining cow (floored at 0).
- **Upgrades:** 4 upgrades (`wideLasso`, `sleepyHay`, `barnClock`, `goldenUdders`), max level 5, bottle costs `[2, 4, 7, 11, 16]`.
- **Guest-First Auth:** Must work offline and without Supabase env vars configured (graceful local-only fallback).

---

### Task 1: Project Scaffolding & GitHub Repo Setup

**Files:**
- Create: `C:\Users\lucas\source\repos\flabby-cow\package.json`
- Create: `C:\Users\lucas\source\repos\flabby-cow\tsconfig.json`
- Create: `C:\Users\lucas\source\repos\flabby-cow\vite.config.ts`
- Create: `C:\Users\lucas\source\repos\flabby-cow\index.html`
- Create: `C:\Users\lucas\source\repos\flabby-cow\.gitignore`
- Create: `C:\Users\lucas\source\repos\flabby-cow\.env.example`

**Interfaces:**
- Produces: Runnable Vite + React + TypeScript + Vitest workspace at `C:\Users\lucas\source\repos\flabby-cow`.

- [ ] **Step 1: Initialize directory, copy design spec, and scaffold Vite React-TS app**

Run:
```powershell
New-Item -ItemType Directory -Force -Path C:\Users\lucas\source\repos\flabby-cow\docs\superpowers\specs
Copy-Item c:\Users\lucas\Projects\flabby-cow\docs\superpowers\specs\2026-12-19-flabby-cow-v1-design.md C:\Users\lucas\source\repos\flabby-cow\docs\superpowers\specs\
Set-Location C:\Users\lucas\source\repos\flabby-cow
npm create vite@latest . -- --template react-ts
npm install @supabase/supabase-js lucide-react
npm install -D vitest @testing-library/react vite-plugin-pwa
```
Expected: Project scaffolded with `package.json`, `vite.config.ts`, `tsconfig.json`, and `node_modules` installed.

- [ ] **Step 2: Configure `vite.config.ts` with PWA manifest & Vitest**

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Flabby Cow',
        short_name: 'Flabby Cow',
        description: 'Tap running cows in the corral before time runs out!',
        theme_color: '#2d5a27',
        background_color: '#1e3f1a',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

- [ ] **Step 3: Add `.env.example`, update `package.json` test script, and verify `vitest` runs**

Add `"test": "vitest run"` and `"test:watch": "vitest"` to `package.json`.
Create `.env.example`:
```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```
Run: `npm test`
Expected: Vitest runs cleanly (0 test files yet or exits cleanly).

- [ ] **Step 4: Initialize git and create GitHub repo `lucasshawn/flabby-cow`**

Run:
```powershell
git init
git add .
git commit -m "chore: scaffold Flabby Cow Vite + React + TypeScript + PWA project"
gh repo create lucasshawn/flabby-cow --public --source=. --remote=origin --push
```
*(If `gh` CLI is not authenticated, guide user to `gh auth login` or create the empty repo on GitHub and `git remote add origin`.)*

---

### Task 2: Pure 2D Corral Physics & Non-Overlapping Collision Solver

**Files:**
- Create: `src/engine/types.ts`
- Create: `src/engine/physics.ts`
- Test: `src/engine/physics.test.ts`

**Interfaces:**
- Produces:
  - `CowEntity`, `CorralBounds`, `Vec2`
  - `spawnNonOverlappingCows(specs: Array<{ cowTypeId: string; count: number; speed: number; radius: number }>, bounds: CorralBounds, rng?: () => number): CowEntity[]`
  - `stepCows(cows: CowEntity[], bounds: CorralBounds, dt: number, jukeRate: number, speedMultiplier: number, rng?: () => number): void`
  - `findTappedCow(cows: CowEntity[], tapPoint: Vec2, tapRadiusBonus: number): CowEntity | null`

- [ ] **Step 1: Write the failing physics tests**

```ts
// src/engine/physics.test.ts
import { describe, it, expect } from 'vitest';
import { spawnNonOverlappingCows, stepCows, findTappedCow } from './physics';
import type { CorralBounds } from './types';

const BOUNDS: CorralBounds = { xMin: 20, xMax: 370, yMin: 20, yMax: 520 };

function assertNoOverlaps(cows: ReturnType<typeof spawnNonOverlappingCows>) {
  for (let i = 0; i < cows.length; i++) {
    for (let j = i + 1; j < cows.length; j++) {
      const dx = cows[i].x - cows[j].x;
      const dy = cows[i].y - cows[j].y;
      const dist = Math.hypot(dx, dy);
      expect(dist).toBeGreaterThanOrEqual(cows[i].radius + cows[j].radius - 0.01);
    }
  }
}

describe('corral physics', () => {
  it('spawns 45 cows inside bounds without overlapping', () => {
    const cows = spawnNonOverlappingCows(
      [{ cowTypeId: 'standard', count: 45, speed: 120, radius: 22 }],
      BOUNDS
    );
    expect(cows).toHaveLength(45);
    assertNoOverlaps(cows);
    for (const c of cows) {
      expect(c.x).toBeGreaterThanOrEqual(BOUNDS.xMin + c.radius);
      expect(c.x).toBeLessThanOrEqual(BOUNDS.xMax - c.radius);
      expect(c.y).toBeGreaterThanOrEqual(BOUNDS.yMin + c.radius);
      expect(c.y).toBeLessThanOrEqual(BOUNDS.yMax - c.radius);
    }
  });

  it('keeps cows non-overlapping and inside fence after 300 simulation ticks', () => {
    const cows = spawnNonOverlappingCows(
      [{ cowTypeId: 'standard', count: 35, speed: 140, radius: 22 }],
      BOUNDS
    );
    for (let step = 0; step < 300; step++) {
      stepCows(cows, BOUNDS, 1 / 60, 0.8, 1);
    }
    assertNoOverlaps(cows);
    for (const c of cows) {
      expect(c.x).toBeGreaterThanOrEqual(BOUNDS.xMin + c.radius - 0.01);
      expect(c.x).toBeLessThanOrEqual(BOUNDS.xMax - c.radius + 0.01);
    }
  });

  it('finds tapped cow using Wide Lasso tapRadiusBonus', () => {
    const cows = spawnNonOverlappingCows(
      [{ cowTypeId: 'standard', count: 1, speed: 0, radius: 22 }],
      BOUNDS
    );
    const target = cows[0];
    // Tap 26px away: misses with 0 bonus, hits with 1.3x tapRadiusBonus (22 * 1.3 = 28.6)
    expect(findTappedCow(cows, { x: target.x + 26, y: target.y }, 1)).toBeNull();
    expect(findTappedCow(cows, { x: target.x + 26, y: target.y }, 1.3)?.id).toBe(target.id);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with cannot find module `./physics`.

- [ ] **Step 3: Implement `src/engine/types.ts` and `src/engine/physics.ts`**

```ts
// src/engine/types.ts
export interface Vec2 {
  x: number;
  y: number;
}

export interface CorralBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface CowEntity {
  id: string;
  cowTypeId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseSpeed: number;
  facing: 1 | -1;
  jukeCooldown: number;
}
```

Implement `src/engine/physics.ts` with:
- `spawnNonOverlappingCows`: rejection sampling up to 200 attempts per cow, falling back to jittered grid cell placement so 45 cows always fit cleanly.
- `stepCows`: advance positions by `dt * speedMultiplier`, random juke when `jukeCooldown <= 0`, wall reflection + clamping, and 2-pass pairwise circle-circle separation + elastic velocity reflection along the collision normal.
- `findTappedCow`: iterates backwards (top-most rendered cow first) checking `hypot(dx, dy) <= cow.radius * tapRadiusBonus`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS (3/3 tests).

- [ ] **Step 5: Commit**

```powershell
git add src/engine/types.ts src/engine/physics.ts src/engine/physics.test.ts
git commit -m "feat(engine): add non-overlapping corral physics and tap hit-testing"
```

---

### Task 3: Extension Pack Registry & Core 10-Stage Pack

**Files:**
- Create: `src/packs/types.ts`
- Create: `src/packs/registry.ts`
- Create: `src/packs/core/cows.ts`
- Create: `src/packs/core/fields.ts`
- Create: `src/packs/core/stages.ts`
- Create: `src/packs/core/index.ts`
- Test: `src/packs/registry.test.ts`

**Interfaces:**
- Produces:
  - `CowTypeDefinition`, `FieldDefinition`, `StageDefinition`, `ContentPack`
  - `PackRegistry` with `registerPack`, `getCowType`, `getField`, `getStage`, `getAllStages`
  - `corePack` containing `standard` cow, `classic_pasture` field, and Stages 1–10.

- [ ] **Step 1: Write the failing pack registry test**

```ts
// src/packs/registry.test.ts
import { describe, it, expect } from 'vitest';
import { PackRegistry } from './registry';
import { corePack } from './core';

describe('PackRegistry & corePack', () => {
  it('registers corePack and exposes 10 ordered stages', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);

    const stages = registry.getAllStages();
    expect(stages).toHaveLength(10);
    expect(stages[0].name).toBe('Sunny Meadow');
    expect(stages[0].spawns[0].count).toBe(10);
    expect(stages[9].name).toBe('The Great Roundup');
    expect(stages[9].spawns[0].count).toBe(45);
    expect(registry.getCowType('standard')?.isRequiredToClear).toBe(true);
    expect(registry.getField('classic_pasture')?.speedMultiplier).toBe(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL with missing `./registry`.

- [ ] **Step 3: Implement `src/packs/types.ts`, `src/packs/registry.ts`, and `src/packs/core/*`**

Define `CowTypeDefinition` with extension hooks (`onTap`, `onTick`, `inputModifier`, `isRequiredToClear`), `FieldDefinition`, `StageDefinition`, and `ContentPack`. Populate `src/packs/core/stages.ts` with all 10 stages from the spec table (Sunny Meadow 10 cows/55 speed → The Great Roundup 45 cows/145 speed).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/packs/
git commit -m "feat(packs): add extension pack registry and core 10-stage pack"
```

---

### Task 4: CorralEngine (Stage Loop, Timer & Pack Hook Execution)

**Files:**
- Create: `src/engine/CorralEngine.ts`
- Test: `src/engine/CorralEngine.test.ts`

**Interfaces:**
- Consumes: `physics.ts`, `PackRegistry`, `StageDefinition`
- Produces:
  - `CorralEngine` class with `startStage(stage, bounds, modifiers)`, `update(dt)`, `handleTap(point)`, `getSnapshot()`
  - `EngineSnapshot` (`status: 'idle' | 'playing' | 'cleared' | 'timeout'`, `timeRemaining`, `durationSec`, `cows`, `cowsClicked`, `cowsRemaining`, `speedMultiplier`)

- [ ] **Step 1: Write the failing CorralEngine tests**

```ts
// src/engine/CorralEngine.test.ts
import { describe, it, expect } from 'vitest';
import { CorralEngine } from './CorralEngine';
import { PackRegistry } from '../packs/registry';
import { corePack } from '../packs/core';

describe('CorralEngine', () => {
  it('clears stage when all required cows are tapped before 0s', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);
    const engine = new CorralEngine(registry);
    const stage1 = registry.getStage(1)!;

    engine.startStage(stage1, { xMin: 0, xMax: 390, yMin: 0, yMax: 500 }, {
      extraSeconds: 0,
      tapRadiusBonus: 1,
      cowSpeedMultiplier: 1,
    });

    const cows = [...engine.getSnapshot().cows];
    for (const cow of cows) {
      const result = engine.handleTap({ x: cow.x, y: cow.y });
      expect(result.hit).toBe(true);
    }

    const snap = engine.getSnapshot();
    expect(snap.status).toBe('cleared');
    expect(snap.cowsClicked).toBe(10);
    expect(snap.cowsRemaining).toBe(0);
  });

  it('transitions to timeout when timer reaches 0 with cows remaining', () => {
    const registry = new PackRegistry();
    registry.registerPack(corePack);
    const engine = new CorralEngine(registry);
    engine.startStage(registry.getStage(1)!, { xMin: 0, xMax: 390, yMin: 0, yMax: 500 }, {
      extraSeconds: 0,
      tapRadiusBonus: 1,
      cowSpeedMultiplier: 1,
    });

    engine.update(31);
    expect(engine.getSnapshot().status).toBe('timeout');
    expect(engine.getSnapshot().timeRemaining).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Implement `src/engine/CorralEngine.ts`**

Implement `CorralEngine` executing `CowTypeDefinition.inputModifier`, `onTick`, and `onTap` hooks so future variants (Green/Red/Black/Blue) work with zero engine edits.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/engine/CorralEngine.ts src/engine/CorralEngine.test.ts
git commit -m "feat(engine): add CorralEngine stage loop with pack hooks"
```

---

### Task 5: Meta-Game Economy, Upgrades, Streaks, Chests & Badges

**Files:**
- Create: `src/state/types.ts`
- Create: `src/state/economy.ts`
- Create: `src/state/streaks.ts`
- Create: `src/state/chests.ts`
- Create: `src/state/badges.ts`
- Test: `src/state/meta.test.ts`

**Interfaces:**
- Produces:
  - `SaveData`, `UpgradeId`, `BadgeId`, `StageOutcome`
  - `computeStageOutcome(params)`
  - `UPGRADE_CONFIGS`, `getUpgradeCostBottles`, `getUpgradeEffects`, `purchaseUpgrade`
  - `applyDailyStreak(save, todayIsoDate)`
  - `getChestRewardBottles(stageId, rng?)`, `claimChest(save, stageId, rewardBottles)`
  - `evaluateBadges(save, context)`

- [ ] **Step 1: Write failing meta-game tests**

Test:
1. `computeStageOutcome`:
   - Cleared with 10s left, 10 cows clicked, Golden Udders lv0 → `10 + 5 = 15` pints (3 bottles).
   - Cleared with Golden Udders lv2 (+30%) → `Math.round(15 * 1.3) = 20` pints.
   - Timed out with 7 clicked, 3 remaining → `7 - 3 = 4` pints; with 2 clicked, 8 remaining → `0` pints (floored at 0).
2. `purchaseUpgrade`: deducts `cost * 5` pints, increments level up to 5, rejects insufficient milk.
3. `applyDailyStreak`: consecutive day increments streak and awards `min(streak, 5) * 5` pints; same day is no-op; missed day resets to 1.
4. `claimChest`: Stage 3/6/9 awards 3–6 bottles, Stage 10 awards 10 bottles, cannot claim twice.
5. `evaluateBadges`: unlocks all 6 starter badges on their exact conditions.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Implement `types.ts`, `economy.ts`, `streaks.ts`, `chests.ts`, `badges.ts`**

Implement each module cleanly with pure functions and zero side effects.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/state/
git commit -m "feat(state): add milk economy, Barn Shop upgrades, streaks, chests, and badges"
```

---

### Task 6: Local Storage, Save Merging & Supabase Cloud Sync

**Files:**
- Create: `src/state/storage.ts`
- Create: `src/cloud/supabaseClient.ts`
- Create: `src/cloud/syncService.ts`
- Create: `supabase/migrations/001_player_profiles.sql`
- Test: `src/state/storage.test.ts`

**Interfaces:**
- Produces:
  - `createInitialSave(): SaveData`
  - `loadLocalSave(): SaveData`, `saveLocalSave(save: SaveData): void`
  - `mergeSaves(local: SaveData, cloud: SaveData): SaveData`
  - `isCloudEnabled(): boolean`, `supabase` client (null when env vars missing)
  - `syncCloudSave(localSave: SaveData, userId: string): Promise<SaveData>`

- [ ] **Step 1: Write failing `mergeSaves` & `storage` tests**

Test that `mergeSaves` takes `Math.max` for `unlockedStage`, `milkPints`, and each upgrade level; unions `claimedChests` and `badges`; and keeps the newer streak date/count.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL.

- [ ] **Step 3: Implement `storage.ts`, `supabaseClient.ts`, `syncService.ts`, and `001_player_profiles.sql`**

`001_player_profiles.sql`:
```sql
create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  save_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_profiles enable row level security;

create policy "Players can read own profile"
  on public.player_profiles for select
  using (auth.uid() = user_id);

create policy "Players can upsert own profile"
  on public.player_profiles for insert
  with check (auth.uid() = user_id);

create policy "Players can update own profile"
  on public.player_profiles for update
  using (auth.uid() = user_id);
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/state/storage.ts src/state/storage.test.ts src/cloud/ supabase/
git commit -m "feat(cloud): add local persistence, save merging, and Supabase RLS sync"
```

---

### Task 7: Illustrated/Pixel-Art Sprites & Canvas 2D Renderer

**Files:**
- Create: `public/sprites/` (PNG sprites: `cow-standard.png`, `pasture-bg.png`, `fence-tile.png`, `milk-bottle.png`, `barn-chest.png`, `icons/icon-192.png`, `icons/icon-512.png`)
- Create: `src/ui/canvasRenderer.ts`

**Interfaces:**
- Produces: `loadSprites()`, `renderCorral(ctx, width, height, bounds, snapshot, particles, sprites)`

- [ ] **Step 1: Generate/create crisp PNG sprites in `public/sprites/` and PWA icons in `public/icons/`**

Use `image-generator` or a deterministic Node canvas/PNG generator script in `scripts/generate-sprites.mjs` to produce clean, transparent-background pixel-art/cartoon PNG sprites for cows, pasture, wooden corral fence, milk bottles, barn chest, and PWA icons.

- [ ] **Step 2: Implement `src/ui/canvasRenderer.ts`**

Render tiled grassy pasture, top-down/slightly isometric wooden corral fence, cow shadows + PNG sprites flipped by `cow.facing`, tap pop particles, floating `+1/5` milk text, and pour-out animation on timeout.

- [ ] **Step 3: Verify TypeScript compiles cleanly**

Run: `npx tsc --noEmit`
Expected: Exit 0.

- [ ] **Step 4: Commit**

```powershell
git add public/ src/ui/canvasRenderer.ts
git commit -m "feat(art): add PNG sprites, PWA icons, and Canvas 2D corral renderer"
```

---

### Task 8: Mobile-First React UI, Audio Polish & End-to-End Verification

**Files:**
- Create: `src/ui/HudBar.tsx`
- Create: `src/ui/CorralCanvas.tsx`
- Create: `src/ui/StageSelectScreen.tsx`
- Create: `src/ui/BarnShopModal.tsx`
- Create: `src/ui/StageResultModal.tsx`
- Create: `src/ui/ChestModal.tsx`
- Create: `src/ui/BadgesModal.tsx`
- Create: `src/ui/ProfileModal.tsx`
- Modify: `src/App.tsx`
- Modify: `src/index.css`
- Modify: `index.html`

- [ ] **Step 1: Lock mobile portrait viewport in `index.html` and `src/index.css`**

Add `viewport-fit=cover, maximum-scale=1.0, user-scalable=no` in `index.html`, `100dvh` layout and `touch-action: none` on the corral canvas in `src/index.css`.

- [ ] **Step 2: Build `HudBar` and `CorralCanvas`**

`HudBar` shows countdown timer, remaining cows, and row of Milk Bottles filling in 20% (1/5) increments. `CorralCanvas` computes logical bounds (normalized to 390px width so cows render at ~44px pinky-fingertip size), handles `pointerdown` coordinates accurately with DPR scaling, and drives `CorralEngine` via `requestAnimationFrame`.

- [ ] **Step 3: Build `StageSelectScreen`, `BarnShopModal`, `StageResultModal`, `ChestModal`, `BadgesModal`, and `ProfileModal`**

Wire everything together in `src/App.tsx`:
- Daily streak check on mount with toast/banner
- Stage 1–10 cards (locked/unlocked/cleared)
- Barn Shop (4 upgrades with bottle costs & level pips)
- Stage Result (Cleared / Time Up, pour-out indicator, Chest trigger on first clear of 3/6/9/10, unlocked Badges)
- Profile Modal (Guest status, Sign in with Google, Email Magic Link, Sign Out, Cloud Sync status)

- [ ] **Step 4: Run full test suite and production build**

Run:
```powershell
npm test
npx tsc --noEmit
npm run build
```
Expected: All unit tests PASS, zero TypeScript errors, and `dist/` production PWA bundle builds cleanly.

- [ ] **Step 5: Commit and push to GitHub**

```powershell
git add .
git commit -m "feat(ui): complete Flabby Cow v1 mobile PWA UI and meta-game"
git push -u origin master
```
