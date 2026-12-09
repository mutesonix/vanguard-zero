# VANGUARD ZERO — Changelog (`CHANGELOG.md`)

> **Multi-AI Rule:** Every AI agent or contributor **MUST** append a new entry at the top of this file after every code change, build verification, or deployment. Keep entries concise and list exact files modified.

---

## [2026-12-09] 2.5D Pixel-Art Render Mode, Wide Archero Top Camera & In/Out-Game Settings Modal

### Summary
- **2.5D Pixel-Art Game Style (`ThreeCombatRenderer.ts`, `CombatEngine.ts`, `types/game.ts`, `storage.ts`):**
  - Added `renderStyle: 'pixel' | 'hd3d'` (default `'pixel'`) without changing any core simulation/3D models.
  - Renders the 3D scene to a `0.46×` virtual pixel-resolution `WebGLRenderTarget` with `THREE.NearestFilter` upscaling, 1-texel dark charcoal ink edge outlines, 4×4 Bayer ordered dither, and 22-level palette quantization for a true 2.5D pixel-art look.
- **Wider `ARCHERO TOP` Camera (`ThreeCombatRenderer.ts`):**
  - Increased Archero Top FOV (`42° → 56°`), camera altitude (`~31 → ~45.5`), and centered X-tracking so players see ~2.4× more horizontal arena width for easier kiting and hazard dodging.
- **Unified Settings Modal (`SettingsModal.tsx`, `BaseCamp.tsx`, `CombatHud.tsx`, `CombatCanvas.tsx`, `App.tsx`):**
  - Added a `⚙` Settings button in both Base Camp's Top Bar (out-of-game) and Combat HUD (in-game pause + `RTB`), exposing **Audio SFX (`ON`/`OFF`)**, **Visual Style (`2.5D PIXEL`/`HD-3D`)**, **Graphics (`HIGH`/`LOW (ECO)`)**, and **Camera (`ARCHERO TOP`/`TACTICAL 3D`)**.

### Files Modified
- `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, `src/engine/three/types.ts`
- `src/engine/CombatEngine.ts`, `src/engine/three/ThreeCombatRenderer.ts`
- `src/components/SettingsModal.tsx`, `src/components/BaseCamp.tsx`, `src/components/CombatHud.tsx`, `src/components/CombatCanvas.tsx`, `src/App.tsx`, `CHANGELOG.md`

---

## [2026-12-09] Spectacular Acid/Cryo/EMP Shaders, Archero Camera, Low-GFX Battery Mode, 10-Wave Sectors, 3 New Aliens, 3 Bosses, Procedural Wave Arenas & Custom Artwork

### Summary
- **Custom GLSL VFX Shaders (`shaders.ts`, `ThreeCombatRenderer.ts`, `CombatEngine.ts`):**
  - Replaced flat circle/ring mock hazards with procedural GLSL shaders: boiling organic **Acid/Poison puddles** (`createAcidPoolMaterial` + rising bubbles/vapor), crystalline **Cryo Frost zones** (`createCryoZoneMaterial`), and jagged plasma-lightning **EMP Shockwaves** (`createEmpPulseMaterial` + 3D ionized ring + radial cyan electric spark burst).
- **Archero Camera & Low-GFX Battery Mode (`game.ts`, `storage.ts`, `BaseCamp.tsx`, `CombatHud.tsx`, `CombatCanvas.tsx`, `LobbyBackdrop3D.tsx`, `ThreeCombatRenderer.ts`):**
  - Added persisted `cameraMode: 'tactical' | 'archero'` (steep overhead Archero camera with live mid-run `TOP`/`3D` HUD toggle & `OPS` settings card).
  - Added persisted `graphicsQuality: 'high' | 'low'` (Battery Saver mode: disables shadows, bypasses HD-2D post-process pass, zeroes dynamic point lights, caps combat particles to 40%, reduces lobby particles 70% at 20fps).
- **10-Wave Sector Transitions (`CombatEngine.ts`, `ThreeCombatRenderer.ts`, `CombatHud.tsx`):**
  - Sector maps now transition every **10 waves** (Waves 1–10 → 11–20 → 21–30, matching Archero chapters) with a dynamic `SEC-01/02/03` HUD badge.
- **3 New Aliens + 3 Distinct Boss Variants (`CombatEngine.ts`, `models.ts`, `ThreeCombatRenderer.ts`):**
  - Added **`bomber`** (`Bile Volatile` explosive runner), **`shielder`** (`Carapace Bulwark` frontal 50% damage reduction), and **`wraith`** (`Phase Ravager` phase-blinker) with bespoke 3D PBR models (9 total hostile archetypes).
  - Added 3 cycling Boss variants every 5 waves: **`HIVE MATRIARCH`**, **`APEX JUGGERNAUT`** (double bull-charge + shockwave slam), and **`PHASE OVERLORD`** (phase-blink + 3-way fan mortar volley).
- **Procedural 8-Pattern Wave Arenas (`CombatEngine.ts`, `models.ts`, `ThreeCombatRenderer.ts`):**
  - Added destructible 3D anti-tank **`hedgehog`** obstacles and `generateWaveObstacles()` rotating 8 tactical arena layouts (`BUNKER CROSSFIRE`, `TWIN PILLARS`, `CHOKE CORRIDOR`, `CRATER FIELD`, `FORTRESS DIAMOND`, `ZIG-ZAG TRENCH`, `AMBUSH POCKETS`, `BOSS COLISEUM`) with deterministic wave+sector jitter and safe-corridor validation.
- **Custom Operator & Weapon Artwork (`public/assets/operators/`, `public/assets/gear/`, `GearTile.tsx`, `ArmoryModal.tsx`, `BaseCamp.tsx`, `preloader.ts`, `scripts/dicut_gear.py`):**
  - Generated 3 Snow-Ash operator portraits (`ghost.jpg`, `ironclad.jpg`, `valkyrie.jpg`) and 4 chroma-dicut transparent weapon PNGs (`smg.png`, `sniper.png`, `vibro_blade.png`, `breach_axe.png`).

### Files Modified
- `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, `src/utils/preloader.ts`
- `src/engine/three/types.ts`, `src/engine/three/shaders.ts`, `src/engine/three/models.ts`, `src/engine/three/ThreeCombatRenderer.ts`, `src/engine/CombatEngine.ts`
- `src/components/BaseCamp.tsx`, `src/components/ArmoryModal.tsx`, `src/components/LobbyBackdrop3D.tsx`, `src/components/CombatHud.tsx`, `src/components/CombatCanvas.tsx`, `src/components/GearTile.tsx`, `src/App.tsx`
- `scripts/dicut_gear.py`, `public/assets/operators/*.jpg`, `public/assets/gear/{smg,sniper,vibro_blade,breach_axe}.png`, `CHANGELOG.md`

---

## [2026-12-08] Archero 5-Tab Overhaul, 20 Gears (6 Slots), 3→1 Fuse Forge, 4 Operators, 9 Talents & Melee Combat

### Summary
- **Archero 5-Tab Hub (`BaseCamp.tsx`):** Rebuilt lobby into a full 5-tab layout (`SHOP`, `GEAR`, elevated `PLAY`, `TALENTS`, `OPS`) with a persistent Top Global Resource Bar (`LVL/XP`, `CR`, `GEMS`, `PT`), Sector Selector (`SEC-01/02/03`), and `.safe-pt` / `.safe-pb-lg` iOS safe-area support.
- **20 Gears Across 6 Equipment Slots (`game.ts`, `gameData.ts`, `GearTile.tsx`, `ArmoryModal.tsx`):** Expanded from 7 to 20 gears across `weapon` (8), `armor` (3), `helmet` (2), `support` (3), `chip` (2), and `boots` (2), styled with Archero rarity frames (`MK-I` Gray → `MK-V` Gold).
- **Melee Weapons & 3D Cleave Combat (`CombatEngine.ts`, `models.ts`, `ThreeCombatRenderer.ts`, `sound.ts`, `CombatHud.tsx`):**
  - Added **`VB-4 Vibro-Katana`** (`135°` fast cleave, zero reload) and **`AX-9 Kinetic Axe`** (`165°` heavy armor-shredding slam + strong knockback).
  - Added 3D katana/axe/SMG/sniper weapon models, alternating cleave swing animation, zero-allocation pooled 3D crescent slash VFX, melee whoosh/clang SFX, `MELEE ∞` HUD readout, and perk synergies (`front_arrow` energy slash wave, `diagonal_arrows` wider cleave arc).
- **3-into-1 Fuse Forge (`storage.ts`, `ArmoryModal.tsx`):** Upgraded merging from 2→1 to Archero-style **3→1 Fuse** with dedicated Forge altar (`[Result] ← [Base] + [Mat 1] + [Mat 2]`), `FUSE ALL`, and 100% refund of `CR`/`PT` invested in fodder items.
- **4 Playable Operators & 3×3 Talent Matrix (`gameData.ts`, `ArmoryModal.tsx`, `BaseCamp.tsx`):** Added `VANGUARD-1`, `GHOST-6`, `IRONCLAD`, and `VALKYRIE-X` (starts with 1 free Field Perk), plus 9 permanent Archero Talents rolled via a single `UPGRADE` button.
- **Shop Monetization & Retention Loop (`ShopPanel.tsx`, `WaveSummaryModal.tsx`, `App.tsx`):** Added Once-Only `800% VALUE` Starter Pack, side-by-side Golden vs Obsidian Crates (`10/10` Epic MK-IV pity) with dramatic reveal modal, 6-card simulated Gem/Credit supply bundles, Direct-Buy Tactical Stock, and in-run Gems drops on Boss/every-3rd waves.
- **Multi-AI Project Documentation:** Added `AGENTS.md`, `ARCHITECTURE.md`, and `CHANGELOG.md`.

### Files Modified
- `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, `src/engine/three/types.ts`
- `src/components/GearTile.tsx`, `src/components/ArmoryModal.tsx`, `src/components/ShopPanel.tsx`, `src/components/BaseCamp.tsx`
- `src/engine/CombatEngine.ts`, `src/engine/sound.ts`, `src/engine/three/models.ts`, `src/engine/three/ThreeCombatRenderer.ts`
- `src/App.tsx`, `src/components/CombatHud.tsx`, `src/components/WaveSummaryModal.tsx`
- `AGENTS.md`, `ARCHITECTURE.md`, `CHANGELOG.md`

---

## [2026-12-08] Preloader, iPhone 16 Pro Thermal Optimization & Unlimited Stash (`770baf9`)

### Summary
- Added boot `LoadingScreen.tsx` + `src/utils/preloader.ts` to preload & decode all maps, lobby art, and gear PNGs before entering gameplay, plus `renderer.compile()` shader pre-warm.
- Optimized mobile performance for iPhone 16 Pro: `60 FPS` combat cap, `30 FPS` lobby particle cap, single `512×512` directional shadow pass, `dpr = 1.0`, `powerPreference: 'default'`, and full iOS safe-area insets.
- Removed mid-run Armory modal (base-only merging), enabled unlimited Base Stash with smart pacing, added 2 new alien archetypes (`stalker` leaper, `flanker` strider), and rebuilt realistic 3D Snow-Ash blast craters.
- Generated & dicut all 7 original transparent gear PNGs via `scripts/dicut_gear.py`.

---

## [2026-12-07] Initial Release — Snow-Ash 3D PBR Engine & Cloudflare Pages + D1 Backend

### Summary
- Built VANGUARD ZERO vertical 9:16 tactical roguelike with Three.js WebGL2 PBR renderer, HD-2D Bayer-dither shader, dynamic chase camera, 15 Field Perks + custom `PerkIcon.tsx`, Supply Wheel roulette, and Risk Bargain offers.
- Deployed Cloudflare Pages Functions (`/api/auth/*`, `/api/save`, `/api/load`, `/api/leaderboard`) backed by Cloudflare D1 (`vanguard-zero-db`) to `https://vanguard-zero.pages.dev`.

---

### Entry Template for Future AI Agents
```markdown
## [YYYY-MM-DD] Short Title of Change

### Summary
- Bullet 1
- Bullet 2

### Files Modified
- `path/to/file.ts`

### Verification
- `tsc --noEmit` / `npm run build` / `390x844` mobile check / deploy status
```
