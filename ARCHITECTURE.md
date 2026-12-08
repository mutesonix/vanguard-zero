# VANGUARD ZERO — Technical Architecture (`ARCHITECTURE.md`)

## 1. High-Level System Overview

VANGUARD ZERO is a vertical (`9:16`) mobile-first tactical roguelike with an Archero-inspired meta-progression loop and a real-time 3D WebGL2 PBR combat engine, backed by Cloudflare Pages Functions and Cloudflare D1.

```text
[LoadingScreen + preloader.ts]
        │
        ▼
[TacticalTerminalAuth] ──(Guest / Login / Register)──► [BaseCamp (Archero 5-Tab Hub)]
                                                          ├── SHOP    (ShopPanel.tsx)
                                                          ├── GEAR    (ArmoryModal.tsx embedded)
                                                          ├── PLAY    (Sector selector + PLAY CTA)
                                                          ├── TALENTS (3×3 Archero random-roll matrix)
                                                          └── OPS     (Milestones, Leaderboard, Cloud Sync)
                                                                │
                                                           [PLAY CTA]
                                                                ▼
                                                    [CombatCanvas + CombatEngine]
                                                          ├── ThreeCombatRenderer (WebGL2 PBR + HD-2D)
                                                          ├── CombatHUD (HP, Ammo/MELEE ∞, Perks, Boss)
                                                          ├── PerkModal (In-run Level-Up)
                                                          └── WaveSummaryModal (Supply Wheel, Risk Bargain, Gems)
```

---

## 2. Meta-Progression & Economy Data Contracts

Defined in `src/types/game.ts`, `src/data/gameData.ts`, and `src/utils/storage.ts`.

### 2.1 Six Equipment Slots & 20 Gears (`GearKind` / `GearCategory`)
| Slot | Gears |
| --- | --- |
| **`weapon`** (8) | `pistol` (M9-S), `smg` (MP-9X), `rifle` (M41-V), `shotgun` (M890-B), `sniper` (M200-K), `railgun` (XM-7K), **`vibro_blade`** (VB-4 Melee 135° cleave), **`breach_axe`** (AX-9 Melee 165° slam) |
| **`armor`** (3) | `exo_plate` (+HP/+ARM), `stealth_vest` (+HP/+DODGE), `juggernaut_rig` (Heavy HP/ARM) |
| **`helmet`** (2) | `tac_helmet` (+HP/+Crit DMG), `nvg_visor` (+Crit/+Range) |
| **`support`** (3) | `drone` (Auto turret), `medkit` (Wave heal + auto-stim), `cryo_module` (Passive slow aura + heal) |
| **`chip`** (2) | `ap_chip` (+AP/+DMG), `overclock_chip` (+ROF/-Reload) |
| **`boots`** (2) | `combat_boots` (+Speed/+Dodge), `magnetic_boots` (+HP/+ARM) |

### 2.2 Archero Rarity Tiers & 3-into-1 Fuse Forge
- **Tiers:** `MK-I` Common (Gray) → `MK-II` Great (Green) → `MK-III` Rare (Blue) → `MK-IV` Epic (Purple) → `MK-V` Legend (Gold).
- **Fuse Rule:** `3× identical (kind + tier) → 1× (tier + 1)` via `canFuseThree()` and `fuseThreeItems()`.
  - Output preserves `Math.max(level)` of the 3 inputs.
  - All `CR` and `PT` invested in leveling the 2 fodder items are **100% refunded** via `getInvestedUpgradeRefund()`.
- **Smart "Almost-There" Pacing:** `pickSmartKind()` in `storage.ts` slightly dampens the exact drop weight when a player already owns 2 copies of a `tier >= 2` item, keeping high-tier merges rewarding without infinite drought.
- **Obsidian Crate Pity:** Guaranteed `MK-IV Epic` every `10` pulls (`OBSIDIAN_PITY_LIMIT = 10`, tracked in `save.obsidianPity`).

### 2.3 Currencies
- **`credits` (`CR`):** Core currency from wave clears, kills, salvage, and Supply Wheel. Used for gear leveling, Golden Crates, Direct-Buy stock, and 3×3 Talent rolls.
- **`gems` (`GEMS`):** Premium currency earned from Boss waves (`+20` + `+5`/boss tier), every 3rd wave (`+5`), Operation Milestones, or simulated Shop bundles. Used for Starter Pack (`800% VALUE`), Golden/Obsidian Crates, and Operator unlocks.
- **`parts` (`PT`):** Tech Parts earned from waves, salvage, and Shop. Used with `CR` to upgrade gear levels (`1 .. tier * 10`).

### 2.4 Playable Operators (4)
- **`vanguard` (`VANGUARD-1`):** Free starter (`+6% DMG`, balanced).
- **`ghost` (`GHOST-6`):** Recon (`+12% CRIT`, `+10% SPEED`, unlock `1200 CR` or `350 GEMS`).
- **`ironclad` (`IRONCLAD`):** Breacher (`+30% HP`, `+5 ARMOR`, unlock `2400 CR` or `680 GEMS`).
- **`valkyrie` (`VALKYRIE-X`):** Spec-Ops (`+12% DMG`, `+10% ROF`, starts every run with **1 free Field Perk**, unlock `980 GEMS`).

### 2.5 3×3 Archero Talent Matrix (9)
`strength`, `vitality`, `recover`, `iron_bulwark`, `agile`, `precision`, `armor_pierce`, `gear_mastery`, `combat_insight` — upgraded randomly via `rollRandomTalentUpgrade()` with scaling `CR` cost (`getTalentRollCost()`).

---

## 3. Combat Engine & 3D WebGL2 PBR Pipeline

### 3.1 Simulation (`src/engine/CombatEngine.ts`)
- **Fixed-cap frame loop:** Capped to `60 FPS` on mobile to prevent thermal throttling on iPhone 16 Pro.
- **Archero Move-to-Dodge / Stop-to-Attack:** Virtual joystick moves the operator; stopping auto-acquires the nearest hostile in range.
- **Melee Combat (`isMelee: true`):**
  - Zero ammo drain / no reload (`ammo = 999`, HUD displays `MELEE ∞`).
  - Sweeps a wide cone (`135°` Vibro-Blade / `165°` Breach Axe, widened by `diagonal_arrows` perk) hitting **all enemies** in reach + arc, applying strong knockback, sparks/ichor, burn/cryo/vampiric perk synergies, and emitting a `RenderMeleeSlash` arc.
  - `front_arrow` perk launches a piercing forward energy wave (`kind: 'melee'` tracer, `240px`).
- **Enemy Archetypes (6):** `swarmer`, `spitter` (acid mortar), `charger` (telegraphed dash), `stalker` (leaper), `flanker` (agile strider), `boss` (multi-phase priority target).
- **Defensive & Utility Stats:** `dodgeChance` evasion roll (`"DODGE"` text + brief invuln), `cryoModuleTier` passive slow aura, `waveHealBonus`, and `selectedSector` snow map selection (`SEC-01`, `SEC-02`, `SEC-03`).

### 3.2 Renderer (`src/engine/three/`)
- **Camera:** Dynamic low-angle 3/4 chase camera (`FOV 46`), top-left circular tactical radar overlay.
- **Visuals:** Baked 9:16 Snow-Ash sector maps, 3D burning armored tank wreck + warm firelight, realistic 3D Snow-Ash blast craters, HD-2D Bayer-dither + bloom shader (`shaders.ts`).
- **Pooling:** Pre-allocated pools for bullets/tracers (`rifle`, `shotgun`, `railgun`, `drone`, `ricochet`, `melee`), smoke trails, sparks, shells, decals, EMP pulses, and **6-mesh 3D crescent `meleeSlashPool`**.

---

## 4. Backend API & Persistence (`functions/api/` + `schema.sql`)

- **Database (`vanguard-zero-db`):**
  - `users`: `id`, `username` (unique), `password_hash` (PBKDF2-SHA256), `created_at`
  - `player_saves`: `user_id` (PK), `save_json` (JSON blob of `PlayerSaveData`), `highest_wave`, `total_kills`, `operator_level`, `updated_at`
- **Endpoints:**
  - `POST /api/auth/register` — Creates account + persists initial save, sets HTTP-only JWT cookie + returns token.
  - `POST /api/auth/login` — Verifies credentials, returns user + cloud save.
  - `GET /api/auth/me` — Validates Bearer/cookie JWT, returns user + cloud save.
  - `POST /api/auth/logout` — Clears session cookie.
  - `POST /api/save` — Upserts `player_saves` (debounced `700ms` from frontend, immediate on wave clear / run over).
  - `GET /api/load` — Returns latest cloud save.
  - `GET /api/leaderboard` — Top operators ordered by `highest_wave DESC, total_kills DESC`.
