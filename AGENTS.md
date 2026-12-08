# VANGUARD ZERO — Multi-AI Agent Collaboration & Operations Guide (`AGENTS.md`)

> **Purpose:** This file is the master onboarding and coordination manual for any AI coding agent (Antigravity, Claude Code, Codex, Cursor, Gemini CLI, etc.) or multi-agent swarm working on **VANGUARD ZERO**. Read this first before editing any code.

---

## 1. Project Identity & Live Endpoints
- **Project Name:** **VANGUARD ZERO** — Vertical-screen (`9:16`) Sci-Fi MilSim Roguelike + Gear Merge + Archero-style RPG
- **Stack:** Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + Three.js WebGL2 PBR + Cloudflare Pages Functions + Cloudflare D1 (SQLite)
- **Live Production URL:** `https://vanguard-zero.pages.dev`
- **GitHub Repository:** `https://github.com/mutesonix/vanguard-zero` (branch: `main`)
- **Cloudflare Pages Project:** `vanguard-zero`
- **Cloudflare D1 Database:** `vanguard-zero-db` (`database_id: 88330876-9523-4b04-bf70-2c2a2e65bc19`, region `APAC / SIN`, binding `DB` in `wrangler.toml`)

---

## 2. Repository Organization (Multi-AI File Ownership Map)

To enable **parallel Multi-AI Agent execution without merge conflicts**, the codebase is organized into strict, non-overlapping ownership domains:

```text
d:\KLIC\
├── AGENTS.md                        # [SHARED DOCS] This Multi-AI guide
├── ARCHITECTURE.md                  # [SHARED DOCS] Full technical architecture & data contracts
├── CHANGELOG.md                     # [MANDATORY LOG] Append an entry on EVERY change!
├── wrangler.toml                    # Cloudflare Pages + D1 binding config
├── schema.sql                       # D1 SQLite schema (users, player_saves)
├── scripts/
│   └── dicut_gear.py                # Reusable chroma-green PNG dicut pipeline for gear icons
├── public/assets/
│   ├── lobby-operator-snow.jpg      # Snow-Ash Lobby key art
│   ├── auth-outpost-snow.jpg        # Snow-Ash Auth key art
│   ├── maps/                        # Baked 9:16 Snow-Ash sector maps (sector_01/02/03)
│   └── gear/                        # Transparent dicut PNGs (pistol, rifle, shotgun, railgun, exo_plate, drone, medkit)
│
├── functions/                       # === DOMAIN A: CLOUDFLARE BACKEND AGENT ===
│   ├── tsconfig.json
│   └── api/
│       ├── _lib/auth.ts             # PBKDF2 + JWT HS256 auth helpers
│       ├── auth/{login,register,logout,me}.ts
│       ├── save.ts                  # POST /api/save
│       ├── load.ts                  # GET  /api/load
│       └── leaderboard.ts           # GET  /api/leaderboard
│
├── src/
│   ├── types/                       # === DOMAIN B: SHARED CONTRACTS (EDIT FIRST / SEQUENTIAL) ===
│   │   ├── game.ts                  # GearKind (20), GearCategory (6), OperatorId (4), TalentId (9), SaveData
│   │   └── api.ts                   # Auth & leaderboard API types
│   ├── data/
│   │   └── gameData.ts              # GEAR_META, TIER_STYLES, OPERATORS, TALENT_DEFS, SECTORS, computeOperatorStats
│   ├── utils/
│   │   ├── storage.ts               # Save migration, 3->1 Fuse, Smart Drop Rolls, Random Talent Roll, Milestones
│   │   └── preloader.ts             # Boot asset preloader + image.decode()
│   │
│   ├── engine/                      # === DOMAIN C: COMBAT ENGINE & 3D WEBGL AGENT ===
│   │   ├── CombatEngine.ts          # 60fps combat sim, Melee cleave, Ballistics, 6 enemy AI, Dodge, Cryo, Gems
│   │   ├── sound.ts                 # Procedural WebAudio SFX (guns, melee slash, roulette, UI)
│   │   └── three/
│   │       ├── types.ts             # CombatRenderState, RenderMeleeSlash, RenderWeaponKind (8)
│   │       ├── ThreeCombatRenderer.ts # WebGL2 PBR renderer, pooled melee slash VFX, dynamic chase cam, radar
│   │       ├── models.ts            # 3D OperatorRig (8 weapons + melee swing), 6 aliens, tank wreck, crater
│   │       ├── shaders.ts           # HD-2D Bayer dither + bloom post-process shader
│   │       └── textures.ts          # Procedural PBR + baked Snow-Ash map loader
│   │
│   ├── components/                  # === DOMAIN D1: GEAR / FUSE / OPERATORS UI AGENT ===
│   │   ├── GearTile.tsx             # 20-gear icon renderer (PNG + tactical SVG) & Archero rarity frames
│   │   └── ArmoryModal.tsx          # 6-slot loadout, 4-Operator roster, 3->1 Fuse Forge, unlimited stash
│   │
│   ├── components/                  # === DOMAIN D2: 5-TAB HUB / SHOP / TALENTS UI AGENT ===
│   │   ├── BaseCamp.tsx             # Archero 5-tab shell (SHOP, GEAR, PLAY, TALENTS 3x3, OPS) + Top Bar
│   │   ├── ShopPanel.tsx            # 800% Starter Pack, Golden/Obsidian Crates (10/10 pity), Supply Packs
│   │   └── LobbyBackdrop3D.tsx      # Snow-Ash key art + 30fps mobile / 60fps desktop snow+ember Canvas2D
│   │
│   ├── components/                  # === DOMAIN D3: COMBAT HUD & MODALS UI AGENT ===
│   │   ├── CombatCanvas.tsx         # Engine lifecycle bridge & touch/pointer joystick
│   │   ├── CombatHud.tsx            # Top telemetry, Boss bar, HP/Ammo or MELEE ∞ strip, Perk icons
│   │   ├── PerkIcon.tsx             # Bespoke SVG icons for all 15 Field Perks
│   │   ├── PerkModal.tsx            # In-run Level-Up 3-perk selector
│   │   ├── WaveSummaryModal.tsx     # Wave Clear (Supply Wheel + Risk Bargain + Gems) & Run Over modal
│   │   ├── TacticalTerminalAuth.tsx # Login / Register / Guest screen & Bind modal
│   │   └── LoadingScreen.tsx        # Boot preloader progress screen
│   │
│   ├── services/api.ts              # Frontend HTTP client for /api/*
│   ├── App.tsx                      # Top-level screen state, cloud sync debounce, run reward banking
│   └── index.css                    # Snow-Ash MilSim theme tokens, .safe-pt, .safe-pb-lg, animations
```

### Parallel Multi-AI Execution Rules
1. **Contract-First:** If a feature changes `src/types/game.ts`, `src/data/gameData.ts`, `src/utils/storage.ts`, or `src/engine/three/types.ts`, **the coordinator agent updates those shared contract files first** before spawning parallel worker agents.
2. **Strict Domain Partitioning:** Never assign two parallel agents to the same file. Typical 3-agent parallel split:
   - Agent 1: `GearTile.tsx` + `ArmoryModal.tsx` (Domain D1)
   - Agent 2: `BaseCamp.tsx` + `ShopPanel.tsx` (Domain D2)
   - Agent 3: `CombatEngine.ts` + `sound.ts` + `models.ts` + `ThreeCombatRenderer.ts` (Domain C)
3. **Final Integration:** Coordinator reconciles `src/App.tsx`, runs full typecheck + Vite build, tests at `390x844` mobile viewport, updates `CHANGELOG.md`, and deploys.

---

## 3. Commands (Windows PowerShell 5.1)

> **Windows PATH Note:** This host's system `PATH` may contain a stray quote after `ZeroTier\One"`. Always prepend Node / Scoop shims in PowerShell commands:

```powershell
# Typecheck frontend + Cloudflare Functions + Production Build
$env:PATH = "C:\nvm4w\nodejs;" + $env:PATH
npx tsc --noEmit
npx tsc -p functions/tsconfig.json --noEmit
npm run build

# Local Dev Server with local persisted D1 (DO NOT pass --d1=DB; wrangler.toml provides it)
$env:PATH = "C:\nvm4w\nodejs;" + $env:PATH
npx wrangler pages dev dist --persist-to=.wrangler/state --port=8788 --ip=127.0.0.1

# Apply D1 schema locally (only needed after fresh reset)
npx wrangler d1 execute vanguard-zero-db --local --persist-to=.wrangler/state --file=schema.sql

# Push to GitHub
$env:PATH = "C:\Users\User\scoop\shims;" + $env:PATH
git push origin main

# Deploy to Cloudflare Pages (Production)
$env:PATH = "C:\nvm4w\nodejs;" + $env:PATH
npx wrangler pages deploy dist --project-name=vanguard-zero --branch=main
```

---

## 4. Non-Negotiable Engineering & Design Guardrails
1. **Aesthetic Identity:** Maintain the gritty **Snow-Ash Night-Ops MilSim** palette (`#0d1113` dark smoked glass, `#c9df42` tactical chartreuse, Archero rarity colors `Gray -> Green -> Blue -> Purple -> Gold`). Keep UI **icon-first and minimal-text** (readable at `390px` mobile width).
2. **iPhone 16 Pro Thermal & 60 FPS Guardrails:**
   - **Never** set `castShadow = true` on `PointLight` or `SpotLight` on mobile (single `512×512` directional shadow pass only).
   - Keep mobile WebGL `dpr = 1.0`, `powerPreference: 'default'`, `60 fps` combat cap (`CombatEngine.ts`), and `30 fps` lobby particle cap (`LobbyBackdrop3D.tsx`).
   - **Zero per-frame Three.js geometry/material allocations** — use pre-allocated object pools (see `meleeSlashPool`, tracer pools, spark pools in `ThreeCombatRenderer.ts`).
   - Preserve iOS safe-area classes (`.safe-pt`, `.safe-pb-lg`) and edge-to-edge mobile layout (`<768px`).
3. **Core Economy Rules:**
   - **No mid-run merging:** Gear fusing (`3 → 1`) and equipping happen strictly at Base Camp. All loot drops go directly into the unlimited Base Stash.
   - **Backward-compatible saves:** Every new field in `PlayerSaveData` must have a safe default in `normalizeSaveData()` (`src/utils/storage.ts`) so existing cloud D1 saves never break.
4. **Mandatory Changelog Rule:**
   - **Every AI agent MUST append a dated entry to `CHANGELOG.md` after every feature, fix, or deployment**, listing files modified, summary of changes, and verification status.
