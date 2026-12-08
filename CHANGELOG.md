# VANGUARD ZERO — Changelog (`CHANGELOG.md`)

> **Multi-AI Rule:** Every AI agent or contributor **MUST** append a new entry at the top of this file after every code change, build verification, or deployment. Keep entries concise and list exact files modified.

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
