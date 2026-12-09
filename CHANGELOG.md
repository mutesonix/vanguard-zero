# VANGUARD ZERO — Changelog (`CHANGELOG.md`)

> **Multi-AI Rule:** Every AI agent or contributor **MUST** append a new entry at the top of this file after every code change, build verification, or deployment. Keep entries concise and list exact files modified.

---

## [2026-12-09] Retention Suite (Magnet Vacuum, Hit-Stop, Daily Ops, Login Streak, Set Bonuses, Hero Mode, Auto-Guest) & Tactical Soundtrack Revamp

### Summary
- **End-of-Wave Magnet Vacuum, Hit-Stop & Big Gold Crit Pop (`CombatEngine.ts`, `ThreeCombatRenderer.ts`, `sound.ts`):**
  - Added `0.72s` end-of-wave magnet vacuum pulling all XP & crates into the operator at `720 px/s` with ascending pitch chimes (`playPickupChime`).
  - Added `28ms` micro hit-stop on Sniper/Railgun crits & multi-target melee cleaves + larger glowing gold `CRIT` floating numbers.
- **Daily Ops, 7-Day Login Streak & Free Daily Crate (`DailyOpsModal.tsx`, `BaseCamp.tsx`, `ShopPanel.tsx`, `storage.ts`, `gameData.ts`):**
  - Added 7-day login streak (`LOGIN_STREAK_REWARDS`, Day 7 `MK-III Vibro-Blade`), 3 rotating daily quests (`ELIMINATE 40 XENOS`, `CLEAR 5 WAVES`, `OPEN 2 CRATES`), and a 24h **Free Daily Golden Crate**.
- **Gear Set & Tier Resonance Bonuses (`gameData.ts`, `ArmoryModal.tsx`):**
  - Added `SHADOW SET`, `TITAN SET`, `VANGUARD SET`, and 6-slot Tier Resonance (`GREAT/RARE/EPIC RESONANCE`) displayed as glowing pills in `ArmoryModal.tsx`.
- **Hero Mode Difficulty & Auto-Guest Entry (`CombatEngine.ts`, `BaseCamp.tsx`, `App.tsx`):**
  - Added `NORMAL | HERO (2× LOOT)` toggle (unlocks at Wave 5: `1.65×` enemy HP, `1.35×` enemy DMG, `1.9×` CR, `1.7×` PT, boosted drops).
  - Enabled seamless **Auto-Guest** boot directly into BaseCamp (players can bind Cloud Account anytime in `OPS`).
- **Procedural Tactical Soundtrack & Stereo Reverb Bus (`sound.ts`, `App.tsx`, `translations.ts`):**
  - Added dark-hall stereo convolver reverb bus + dynamic WebAudio soundtrack (`lobby` 92 BPM / `combat` 124 BPM / `boss` 134 BPM).
  - Removed `"ARCHERO"` wording from camera toggle labels (`TOP VIEW` / `มุมสูง`).

### Files Modified
- `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, `src/i18n/translations.ts`, `src/engine/three/types.ts`
- `src/engine/sound.ts`, `src/engine/CombatEngine.ts`, `src/engine/three/ThreeCombatRenderer.ts`
- `src/components/DailyOpsModal.tsx`, `src/components/BaseCamp.tsx`, `src/components/ShopPanel.tsx`, `src/components/ArmoryModal.tsx`, `src/App.tsx`, `CHANGELOG.md`

---

## [2026-12-09] 4-Language Localization (`EN / ไทย / 中文 / 日本語`)

### Summary
- **Multi-Language i18n System (`src/i18n/translations.ts`, `types/game.ts`, `gameData.ts`, `storage.ts`):**
  - Added persisted `language: 'en' | 'th' | 'zh' | 'ja'` field with full translations across **English**, **Thai (`ภาษาไทย`)**, **Chinese (`简体中文`)**, and **Japanese (`日本語`)**.
- **Language Switcher & Full UI Coverage:**
  - Added 4-language selector pills (`EN | ไทย | 中文 | 日本語`) in both `TacticalTerminalAuth.tsx` (pre-login) and `SettingsModal.tsx` (out-of-game & in-game).
  - Translated all navigation tabs, BaseCamp `PLAY`/`TALENTS`/`OPS` views, `ShopPanel`, `ArmoryModal` (Stash/Fuse/Operators), `AlienCodexModal`, `CombatHud`, `PerkModal`, and `WaveSummaryModal`.

### Files Modified
- `src/i18n/translations.ts`, `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, `src/App.tsx`
- `src/components/SettingsModal.tsx`, `src/components/TacticalTerminalAuth.tsx`, `src/components/BaseCamp.tsx`, `src/components/ArmoryModal.tsx`
- `src/components/ShopPanel.tsx`, `src/components/AlienCodexModal.tsx`, `src/components/CombatCanvas.tsx`, `src/components/CombatHud.tsx`
- `src/components/PerkModal.tsx`, `src/components/WaveSummaryModal.tsx`, `CHANGELOG.md`

---

## [2026-12-09] Xeno Index Codex, Operator Cutout + Sector Backdrop Lobby, Sector Progression Locks, Last-Breath Ultimates & Revamped Operator Showcase

### Summary
- **Xeno Index // Alien Codex (`AlienCodexModal.tsx`, `gameData.ts`, `types/game.ts`, `BaseCamp.tsx`):**
  - Added full recon codex (`8` Hostile archetypes + `3` Apex Bosses) accessible from `PLAY` (`INDEX`) and `OPS` (`XENO INDEX`), with Vanguard IR specimen silhouettes (and `/assets/codex/*.jpg` support), threat badges, behaviors, and tactical counter-tips.
- **Operator Dicut Cutout + Sector Map Backdrops & Sector Locks (`BaseCamp.tsx`, `storage.ts`, `preloader.ts`):**
  - Generated & chroma-dicut `vanguard_cutout.png` + `sector_bg_01.jpg` backdrop (with clean fallbacks for remaining slots while Nano Banana 5h quota resets).
  - Layered standing Operator cutouts directly in front of the selected Sector battlefield backdrop on the `PLAY` tab.
  - Added progression locks: `SEC-02` unlocks at **Wave 10**, `SEC-03` unlocks at **Wave 20** (`LOCKED · CLEAR W10/W20` indicator + disabled deploy CTA).
- **Last-Breath Operator Ultimate Skills (`CombatEngine.ts`, `CombatCanvas.tsx`, `CombatHud.tsx`, `gameData.ts`):**
  - Added signature Ultimates with heavy `75s–90s` clutch cooldowns & 45% initial run warm-up: `OVERDRIVE` (`VANGUARD-1`), `PHANTOM` (`GHOST-6`), `AEGIS SLAM` (`IRONCLAD`), and `APEX SALVO` (`VALKYRIE-X`), triggered via HUD button or `Space`/`E`.
- **Revamped Operator Purchase Showcase (`ArmoryModal.tsx`):**
  - Rebuilt `OPERATORS` modal into a full Hero Showcase card (portrait frame, passive trait + Ultimate skill preview cards, `DEPLOY` / `UNLOCK` CR & GEMS CTAs) + 4-operator selector strip.

### Files Modified
- `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, `src/utils/preloader.ts`
- `src/components/AlienCodexModal.tsx`, `src/components/ArmoryModal.tsx`, `src/components/BaseCamp.tsx`, `src/components/CombatCanvas.tsx`, `src/components/CombatHud.tsx`
- `src/engine/CombatEngine.ts`, `public/assets/operators/vanguard_cutout.png`, `public/assets/maps/sector_bg_01.jpg`, `CHANGELOG.md`

---

## [2026-12-09] Stash UX Redesign, Talent Progress Bars, 4 MilSim Skills + 3D VFX, Heat-Tracer Burn Flames, Boss-Only Risk Deal & All 20/20 Gear PNGs

### Summary
- **All 20/20 Gear PNGs Completed (`public/assets/gear/`, `GearTile.tsx`, `preloader.ts`, `scripts/dicut_gear.py`):**
  - Generated & chroma-dicut the remaining 9 gear icons (`stealth_vest`, `juggernaut_rig`, `tac_helmet`, `nvg_visor`, `cryo_module`, `ap_chip`, `overclock_chip`, `combat_boots`, `magnetic_boots`).
- **Stash UX Redesign (`ArmoryModal.tsx`):**
  - Unified `GEAR` tab into a single smooth full-page scroll (`overflow-y-auto`), compacted top loadout hero slots, and added a sticky Category Filter bar (`ALL | WPN | ARMOR | TECH`).
- **Talent Progress Visibility (`BaseCamp.tsx`, `gameData.ts`):**
  - Added level progress bars (`lvl / maxLevel`), active stat bonus labels (`getTalentBonusLabel`), and upgrade confirmation banners on the 3×3 `TALENTS` matrix.
- **4 New MilSim Skills + Custom 3D VFX + Weighted Rarity (`game.ts`, `gameData.ts`, `PerkIcon.tsx`, `PerkModal.tsx`, `CombatEngine.ts`, `shaders.ts`, `ThreeCombatRenderer.ts`):**
  - Added **`chain_tesla`** (`Tesla Arc Coil` — custom GLSL jagged 3D lightning arcs), **`blade_orbit`** (`APS Interceptor Pods` — armored hovering 3D laser pods), **`meteor_strike`** (`JDAM Airstrike` — 3D guided missile + laser reticle + volumetric fireball dome), and **`plasma_nova`** (`Shrapnel Nova`).
  - Added weighted perk rarity rolls (`meta` / `rare` / `common`) with `★ META` & `RARE` badges in `PerkModal.tsx`.
- **Heat Tracer Burn VFX & Boss-Only Risk Deal (`CombatEngine.ts`, `ThreeCombatRenderer.ts`):**
  - Attached flickering 3D fire meshes + rising embers directly to burning aliens (`Thermite Tracers`).
  - Restricted `riskBargain` offers to appear strictly after **Boss waves** (`wave % 5 === 0`).

### Files Modified
- `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/preloader.ts`, `src/engine/three/types.ts`
- `src/components/ArmoryModal.tsx`, `src/components/BaseCamp.tsx`, `src/components/GearTile.tsx`, `src/components/PerkIcon.tsx`, `src/components/PerkModal.tsx`
- `src/engine/CombatEngine.ts`, `src/engine/three/shaders.ts`, `src/engine/three/ThreeCombatRenderer.ts`
- `scripts/dicut_gear.py`, `public/assets/gear/*.png`, `CHANGELOG.md`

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
