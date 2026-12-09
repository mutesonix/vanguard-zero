import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Cpu,
  Crown,
  Gem,
  Package,
  ShoppingBag,
  Sparkles,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  GEAR_META,
  TIER_STYLES,
  createGearItem,
  getGearStatSummary,
} from '../data/gameData';
import { soundEngine } from '../engine/sound';
import { translate } from '../i18n/translations';
import type { GearItem, GearKind, PlayerSaveData } from '../types/game';
import {
  GOLDEN_CHEST_GEMS,
  OBSIDIAN_CRATE_COST,
  OBSIDIAN_PITY_LIMIT,
  REQUISITION_COST,
  addLootToInventory,
  canClaimFreeDailyCrate,
  rollObsidianCrate,
  rollRequisitionCrate,
} from '../utils/storage';
import { GearTile } from './GearTile';

export interface ShopPanelProps {
  save: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
  onOpenArmory?: () => void;
}

const STARTER_PACK_ID = 'starter_vanguard';
const STARTER_PACK_GEMS = 60;
const OBSIDIAN_GEMS_COST = 240;

interface DirectGearOffer {
  id: string;
  kind: GearKind;
  priceCredits: number;
}

const DIRECT_GEAR_OFFERS: DirectGearOffer[] = [
  { id: 'stock_vibro', kind: 'vibro_blade', priceCredits: 95 },
  { id: 'stock_axe', kind: 'breach_axe', priceCredits: 115 },
  { id: 'stock_smg', kind: 'smg', priceCredits: 100 },
];

interface SupplyPackDef {
  id: string;
  kind: 'gems_sim' | 'credits' | 'parts';
  amount: number;
  label: string;
  bonusTag?: string;
  priceLabel: string;
  gemCost?: number;
  simulatedTag?: boolean;
}

const SUPPLY_PACKS: SupplyPackDef[] = [
  {
    id: 'sim_gems_120',
    kind: 'gems_sim',
    amount: 120,
    label: '120 GEMS',
    priceLabel: '$0.99',
    simulatedTag: true,
  },
  {
    id: 'sim_gems_320',
    kind: 'gems_sim',
    amount: 320,
    label: '320 GEMS',
    bonusTag: '+15%',
    priceLabel: '$2.99',
    simulatedTag: true,
  },
  {
    id: 'sim_gems_700',
    kind: 'gems_sim',
    amount: 700,
    label: '700 GEMS',
    bonusTag: '+25%',
    priceLabel: '$5.99',
    simulatedTag: true,
  },
  {
    id: 'pack_cr_500',
    kind: 'credits',
    amount: 500,
    label: '500 CR',
    priceLabel: '40 GEMS',
    gemCost: 40,
  },
  {
    id: 'pack_cr_1500',
    kind: 'credits',
    amount: 1500,
    label: '1500 CR',
    bonusTag: 'BEST',
    priceLabel: '100 GEMS',
    gemCost: 100,
  },
  {
    id: 'pack_pt_60',
    kind: 'parts',
    amount: 60,
    label: '60 PT',
    priceLabel: '45 GEMS',
    gemCost: 45,
  },
];

interface CrateRevealState {
  title: string;
  subtitle?: string;
  items: GearItem[];
  hitPity: boolean;
}

interface ShopToast {
  id: number;
  text: string;
  tone: 'lime' | 'gold' | 'gem' | 'warn';
}

export const ShopPanel: React.FC<ShopPanelProps> = ({
  save,
  onUpdateSave,
  onOpenArmory,
}) => {
  const lang = save.language ?? 'en';
  const [crateReveal, setCrateReveal] = useState<CrateRevealState | null>(null);
  const [soldDirectIds, setSoldDirectIds] = useState<string[]>([]);
  const [toast, setToast] = useState<ShopToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ShopToast['tone'] = 'lime') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const starterAvailable = !save.purchasedPacks.includes(STARTER_PACK_ID);
  const pullsRemaining = Math.max(1, OBSIDIAN_PITY_LIMIT - save.obsidianPity);
  const pityPct = Math.min(100, Math.round((save.obsidianPity / OBSIDIAN_PITY_LIMIT) * 100));

  const starterBladePreview: GearItem = {
    id: 'preview_starter_blade',
    kind: 'vibro_blade',
    tier: 3,
    level: 1,
  };
  const starterArmorPreview: GearItem = {
    id: 'preview_starter_armor',
    kind: 'exo_plate',
    tier: 3,
    level: 1,
  };

  const handleClaimStarterPack = () => {
    if (!starterAvailable) return;
    if (save.gems < STARTER_PACK_GEMS) {
      soundEngine.playUiClick();
      showToast(`NEED ${STARTER_PACK_GEMS} GEMS`, 'warn');
      return;
    }

    const blade = createGearItem('vibro_blade', 3, 1);
    const armor = createGearItem('exo_plate', 3, 1);
    const baseNext: PlayerSaveData = {
      ...save,
      gems: save.gems - STARTER_PACK_GEMS + 150,
      credits: save.credits + 300,
      parts: save.parts + 40,
      purchasedPacks: [...save.purchasedPacks, STARTER_PACK_ID],
      updatedAt: new Date().toISOString(),
    };
    const withLoot = addLootToInventory(baseNext, [blade, armor]);

    onUpdateSave(withLoot.save);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: translate(lang, 'shop_starter'),
      subtitle: '+300 CR · +150 GEMS · +40 PT',
      items: [blade, armor],
      hitPity: false,
    });
    showToast('STARTER PACK CLAIMED · +2 MK-III GEAR!', 'gold');
  };

  const freeDailyCrateReady = canClaimFreeDailyCrate(save);

  const handleClaimFreeDailyCrate = () => {
    if (!canClaimFreeDailyCrate(save)) return;
    const rolled = rollRequisitionCrate(save);
    const updated: PlayerSaveData = {
      ...save,
      lastFreeCrateAt: Date.now(),
      dailyCrates: (save.dailyCrates ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    const withLoot = addLootToInventory(updated, [rolled]);
    onUpdateSave(withLoot.save);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: 'FREE DAILY CRATE',
      items: [rolled],
      hitPity: false,
    });
    showToast(
      `FREE DAILY: +${GEAR_META[rolled.kind].code} ${TIER_STYLES[rolled.tier].mkLabel}`,
      rolled.tier >= 2 ? 'gold' : 'lime'
    );
  };

  const handleBuyGoldenCrate = (currency: 'gems' | 'credits') => {
    const cost = currency === 'gems' ? GOLDEN_CHEST_GEMS : REQUISITION_COST;
    const balance = currency === 'gems' ? save.gems : save.credits;
    if (balance < cost) {
      soundEngine.playUiClick();
      showToast(`NEED ${cost} ${currency === 'gems' ? 'GEMS' : 'CR'}`, 'warn');
      return;
    }

    const rolled = rollRequisitionCrate(save);
    const spent: PlayerSaveData = {
      ...save,
      gems: currency === 'gems' ? save.gems - cost : save.gems,
      credits: currency === 'credits' ? save.credits - cost : save.credits,
      dailyCrates: (save.dailyCrates ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    const withLoot = addLootToInventory(spent, [rolled]);

    onUpdateSave(withLoot.save);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: translate(lang, 'shop_golden'),
      items: [rolled],
      hitPity: false,
    });
    showToast(
      `+${GEAR_META[rolled.kind].code} ${TIER_STYLES[rolled.tier].mkLabel}`,
      rolled.tier >= 2 ? 'gold' : 'lime'
    );
  };

  const handleBuyObsidianCrate = (currency: 'gems' | 'credits') => {
    const cost = currency === 'gems' ? OBSIDIAN_GEMS_COST : OBSIDIAN_CRATE_COST;
    const balance = currency === 'gems' ? save.gems : save.credits;
    if (balance < cost) {
      soundEngine.playUiClick();
      showToast(`NEED ${cost} ${currency === 'gems' ? 'GEMS' : 'CR'}`, 'warn');
      return;
    }

    const result = rollObsidianCrate(save.obsidianPity, save);
    const spent: PlayerSaveData = {
      ...save,
      gems: currency === 'gems' ? save.gems - cost : save.gems,
      credits: currency === 'credits' ? save.credits - cost : save.credits,
      obsidianPity: result.nextPity,
      dailyCrates: (save.dailyCrates ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    const withLoot = addLootToInventory(spent, [result.item]);

    onUpdateSave(withLoot.save);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: translate(lang, 'shop_obsidian'),
      items: [result.item],
      hitPity: result.hitPity,
    });
    showToast(
      result.hitPity
        ? `PITY EPIC: ${GEAR_META[result.item.kind].code} ${TIER_STYLES[result.item.tier].mkLabel}!`
        : `+${GEAR_META[result.item.kind].code} ${TIER_STYLES[result.item.tier].mkLabel}`,
      'gold'
    );
  };

  const handleBuyDirectGear = (offer: DirectGearOffer) => {
    if (soldDirectIds.includes(offer.id)) return;
    if (save.credits < offer.priceCredits) {
      soundEngine.playUiClick();
      showToast(`NEED ${offer.priceCredits} CR`, 'warn');
      return;
    }

    const item = createGearItem(offer.kind, 1, 1);
    const spent: PlayerSaveData = {
      ...save,
      credits: save.credits - offer.priceCredits,
      updatedAt: new Date().toISOString(),
    };
    const withLoot = addLootToInventory(spent, [item]);

    onUpdateSave(withLoot.save);
    setSoldDirectIds((prev) => [...prev, offer.id]);
    soundEngine.playUiClick();
    showToast(`+${GEAR_META[offer.kind].code} MK-I ADDED TO GEAR`, 'lime');
  };

  const handleBuyTechParts20 = (currency: 'credits' | 'gems') => {
    const cost = currency === 'credits' ? 80 : 30;
    const balance = currency === 'credits' ? save.credits : save.gems;
    if (balance < cost) {
      soundEngine.playUiClick();
      showToast(`NEED ${cost} ${currency === 'credits' ? 'CR' : 'GEMS'}`, 'warn');
      return;
    }

    onUpdateSave({
      ...save,
      credits: currency === 'credits' ? save.credits - cost : save.credits,
      gems: currency === 'gems' ? save.gems - cost : save.gems,
      parts: save.parts + 20,
      updatedAt: new Date().toISOString(),
    });
    soundEngine.playUiClick();
    showToast('+20 TECH PARTS', 'lime');
  };

  const handleBuySupplyPack = (pack: SupplyPackDef) => {
    if (pack.kind === 'gems_sim') {
      onUpdateSave({
        ...save,
        gems: save.gems + pack.amount,
        updatedAt: new Date().toISOString(),
      });
      soundEngine.playJackpotChime();
      showToast(`SIMULATED TOP-UP: +${pack.amount} GEMS`, 'gem');
      return;
    }

    const gemCost = pack.gemCost ?? 0;
    if (save.gems < gemCost) {
      soundEngine.playUiClick();
      showToast(`NEED ${gemCost} GEMS`, 'warn');
      return;
    }

    onUpdateSave({
      ...save,
      gems: save.gems - gemCost,
      credits: pack.kind === 'credits' ? save.credits + pack.amount : save.credits,
      parts: pack.kind === 'parts' ? save.parts + pack.amount : save.parts,
      updatedAt: new Date().toISOString(),
    });
    soundEngine.playJackpotChime();
    showToast(`+${pack.amount} ${pack.kind === 'credits' ? 'CR' : 'PT'}`, 'gold');
  };

  const primaryRevealItem = crateReveal?.items[0] ?? null;
  const primaryRevealStyle = primaryRevealItem
    ? TIER_STYLES[primaryRevealItem.tier]
    : TIER_STYLES[3];

  return (
    <div className="relative flex flex-col w-full h-full bg-transparent text-[#eceee9] overflow-hidden">
      {/* Toast Bar */}
      {toast && (
        <div className="relative z-20 px-3 py-1.5 bg-[#0d1113]/90 backdrop-blur-md border-y border-white/10 shrink-0">
          <div
            key={toast.id}
            className={[
              'vz-chatter-in font-mono-tac text-[11px] font-bold tracking-wide truncate',
              toast.tone === 'lime'
                ? 'text-[#c9df42]'
                : toast.tone === 'gem'
                  ? 'text-[#5eead4]'
                  : toast.tone === 'warn'
                    ? 'text-[#eb7d6a]'
                    : 'text-[#ffd966]',
            ].join(' ')}
          >
            ▸ {toast.text}
          </div>
        </div>
      )}

      {/* Main Scrollable Shop */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden tac-scroll px-2.5 pt-2 pb-4 flex flex-col gap-3">
        {/* ==================== 1. ONCE-ONLY 800% VALUE STARTER PACK ==================== */}
        {starterAvailable && (
          <section className="vz-stagger-1 relative rounded-[3px] p-2.5 overflow-hidden border border-[#e3b330]/75 bg-gradient-to-br from-[#351b54]/85 via-[#1c1a24]/92 to-[#2a230e]/90 shadow-[0_0_24px_rgba(156,92,230,0.28),inset_0_1px_0_rgba(255,217,102,0.35)]">
            {/* Top accent line */}
            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#9c5ce6] via-[#ffd966] to-[#9c5ce6]" />

            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-1.5 py-[2px] rounded-[1px] bg-[#9c5ce6] text-white font-mono-tac text-[9px] font-extrabold tracking-wider uppercase leading-none shrink-0">
                  ONCE-ONLY
                </span>
                <span className="cod-tag-yellow px-1.5 py-[2px] rounded-[1px] text-[9.5px] leading-none uppercase shrink-0">
                  800% VALUE
                </span>
              </div>
              <Sparkles className="w-3.5 h-3.5 text-[#ffd966] shrink-0" />
            </div>

            <h2 className="font-display-tac text-[19px] font-extrabold uppercase tracking-wider text-white leading-none truncate">
              {translate(lang, 'shop_starter')}
            </h2>

            {/* Contents Preview */}
            <div className="mt-2 flex items-center gap-2">
              <div className="w-[50px] h-[50px] shrink-0">
                <GearTile item={starterBladePreview} compact />
              </div>
              <div className="w-[50px] h-[50px] shrink-0">
                <GearTile item={starterArmorPreview} compact />
              </div>

              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <p className="font-mono-tac text-[9.5px] font-bold text-[#7ec8ff] leading-tight truncate">
                  VB-4 BLADE + EXO-PLATE (MK-III)
                </p>
                <div className="flex flex-wrap items-center gap-1 font-mono-tac text-[9.5px] font-extrabold">
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] bg-black/50 border border-[#e3b330]/35 text-[#ffd966]">
                    <Coins className="w-2.5 h-2.5" />
                    +300
                  </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] bg-black/50 border border-[#5eead4]/35 text-[#5eead4]">
                    <Gem className="w-2.5 h-2.5" />
                    +150
                  </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[2px] bg-black/50 border border-[#c9df42]/35 text-[#c9df42]">
                    <Wrench className="w-2.5 h-2.5" />
                    +40
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClaimStarterPack}
              className={[
                'vz-btn-sheen vz-press mt-2.5 w-full py-2 px-3 rounded-[2px] border font-display-tac text-[15px] font-extrabold tracking-[0.14em] uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                save.gems >= STARTER_PACK_GEMS
                  ? 'bg-gradient-to-r from-[#e3b330] via-[#f5cf54] to-[#c9df42] border-[#fff0a8] text-[#0c100a] shadow-[0_0_20px_rgba(227,179,48,0.4)]'
                  : 'bg-white/[0.06] border-white/15 text-white/45',
              ].join(' ')}
            >
              <Gem className="w-3.5 h-3.5 shrink-0" />
              <span>{translate(lang, 'shop_claim')} · {STARTER_PACK_GEMS} GEMS</span>
            </button>
          </section>
        )}

        {/* ==================== 2. SIDE-BY-SIDE SUPPLY CRATES ==================== */}
        <section className="vz-stagger-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-[#c9df42] rounded-[0.5px] shrink-0" />
            <h2 className="font-display-tac text-[14px] font-bold uppercase tracking-[0.12em] text-white/90">
              {translate(lang, 'shop_crates')}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {/* GOLDEN CRATE */}
            <div className="cod-glass rounded-[3px] p-2.5 flex flex-col justify-between gap-2 border-[#e3b330]/40 bg-gradient-to-b from-[#2e2612]/65 to-[#0d1113]/90 min-w-0">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-[2px] bg-[#e3b330]/18 border border-[#e3b330]/55 text-[#ffd966] shrink-0">
                    <Package className="w-4 h-4" />
                  </span>
                  <span className="font-mono-tac text-[9.5px] font-bold px-1.5 py-0.5 rounded-[2px] bg-black/55 border border-[#e3b330]/30 text-[#ffd966]">
                    MK-I / II
                  </span>
                </div>

                <h3 className="font-display-tac text-[16px] font-extrabold uppercase tracking-wide text-[#ffebb0] leading-tight truncate">
                  {translate(lang, 'shop_golden')}
                </h3>
                <p className="font-mono-tac text-[9px] text-white/55 uppercase leading-tight">
                  COMMON – GREAT GEAR
                </p>
              </div>

              {freeDailyCrateReady && (
                <button
                  type="button"
                  onClick={handleClaimFreeDailyCrate}
                  className="vz-btn-sheen vz-press w-full py-1.5 px-2 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] border border-[#e2f568] text-[#0c100a] font-mono-tac text-[9.5px] font-extrabold uppercase tracking-wider shadow-[0_0_14px_rgba(201,223,66,0.45)] cursor-pointer truncate"
                >
                  FREE DAILY CRATE (0 CR)
                </button>
              )}

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => handleBuyGoldenCrate('gems')}
                  className={[
                    'vz-press py-1.5 px-1 rounded-[2px] border font-mono-tac text-[10px] font-extrabold flex items-center justify-center gap-0.5 transition-all cursor-pointer',
                    save.gems >= GOLDEN_CHEST_GEMS
                      ? 'bg-[#14b8a6]/22 hover:bg-[#14b8a6]/35 border-[#5eead4]/60 text-[#99f6e4]'
                      : 'bg-white/[0.04] border-white/10 text-white/35',
                  ].join(' ')}
                >
                  <Gem className="w-3 h-3 shrink-0" />
                  <span>{GOLDEN_CHEST_GEMS}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBuyGoldenCrate('credits')}
                  className={[
                    'vz-press py-1.5 px-1 rounded-[2px] border font-mono-tac text-[10px] font-extrabold flex items-center justify-center gap-0.5 transition-all cursor-pointer',
                    save.credits >= REQUISITION_COST
                      ? 'bg-[#e3b330]/22 hover:bg-[#e3b330]/35 border-[#e3b330]/65 text-[#ffd966]'
                      : 'bg-white/[0.04] border-white/10 text-white/35',
                  ].join(' ')}
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span>{REQUISITION_COST}</span>
                </button>
              </div>
            </div>

            {/* OBSIDIAN CRATE */}
            <div className="cod-glass rounded-[3px] p-2.5 flex flex-col justify-between gap-2 border-[#9c5ce6]/60 bg-gradient-to-b from-[#2c1945]/75 to-[#0d1113]/92 min-w-0 shadow-[0_0_20px_rgba(156,92,230,0.22)]">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-[2px] bg-[#9c5ce6]/25 border border-[#cfa3ff]/60 text-[#cfa3ff] shrink-0">
                    <Crown className="w-4 h-4" />
                  </span>
                  <span className="font-mono-tac text-[9.5px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#381e59] border border-[#9c5ce6]/60 text-[#cfa3ff]">
                    MK-II – IV
                  </span>
                </div>

                <h3 className="font-display-tac text-[16px] font-extrabold uppercase tracking-wide text-[#e3c7ff] leading-tight truncate">
                  {translate(lang, 'shop_obsidian')}
                </h3>

                {/* Pity Progress Bar */}
                <div>
                  <div className="flex items-center justify-between font-mono-tac text-[9px] font-bold text-[#cfa3ff]">
                    <span className="truncate">{translate(lang, 'shop_epic_pity', { n: pullsRemaining })}</span>
                  </div>
                  <div className="w-full h-1.5 mt-0.5 bg-black/65 border border-[#9c5ce6]/35 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#9c5ce6] via-[#cfa3ff] to-[#ffd966] transition-all duration-300 ease-out"
                      style={{ width: `${pityPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {freeDailyCrateReady && (
                <button
                  type="button"
                  onClick={handleClaimFreeDailyCrate}
                  className="vz-btn-sheen vz-press w-full py-1.5 px-2 rounded-[2px] bg-[#c9df42] hover:bg-[#d8ee52] border border-[#e2f568] text-[#0c100a] font-mono-tac text-[9.5px] font-extrabold uppercase tracking-wider shadow-[0_0_14px_rgba(201,223,66,0.45)] cursor-pointer truncate"
                >
                  FREE DAILY CRATE (0 CR)
                </button>
              )}

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => handleBuyObsidianCrate('gems')}
                  className={[
                    'vz-press py-1.5 px-1 rounded-[2px] border font-mono-tac text-[10px] font-extrabold flex items-center justify-center gap-0.5 transition-all cursor-pointer',
                    save.gems >= OBSIDIAN_GEMS_COST
                      ? 'bg-[#9c5ce6]/35 hover:bg-[#9c5ce6]/50 border-[#cfa3ff]/75 text-white shadow-[0_0_10px_rgba(156,92,230,0.35)]'
                      : 'bg-white/[0.04] border-white/10 text-white/35',
                  ].join(' ')}
                >
                  <Gem className="w-3 h-3 text-[#5eead4] shrink-0" />
                  <span>{OBSIDIAN_GEMS_COST}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBuyObsidianCrate('credits')}
                  className={[
                    'vz-press py-1.5 px-1 rounded-[2px] border font-mono-tac text-[10px] font-extrabold flex items-center justify-center gap-0.5 transition-all cursor-pointer',
                    save.credits >= OBSIDIAN_CRATE_COST
                      ? 'bg-[#e3b330]/22 hover:bg-[#e3b330]/35 border-[#e3b330]/65 text-[#ffd966]'
                      : 'bg-white/[0.04] border-white/10 text-white/35',
                  ].join(' ')}
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span>{OBSIDIAN_CRATE_COST}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 3. DIRECT-BUY TACTICAL STOCK (4 ITEMS) ==================== */}
        <section className="vz-stagger-2 flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
            <h2 className="font-display-tac text-[14px] font-bold uppercase tracking-[0.12em] text-white/90">
              {translate(lang, 'shop_stock')}
            </h2>
          </div>

          <div className="flex flex-col gap-1.5">
            {DIRECT_GEAR_OFFERS.map((offer) => {
              const previewItem: GearItem = {
                id: offer.id,
                kind: offer.kind,
                tier: 1,
                level: 1,
              };
              const meta = GEAR_META[offer.kind];
              const isSold = soldDirectIds.includes(offer.id);
              const canAfford = !isSold && save.credits >= offer.priceCredits;

              return (
                <div
                  key={offer.id}
                  className={[
                    'cod-glass rounded-[3px] p-2 flex items-center gap-2.5',
                    isSold ? 'opacity-55' : '',
                  ].join(' ')}
                >
                  <div className="w-[50px] h-[50px] shrink-0">
                    <GearTile item={previewItem} compact />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tac text-[9px] font-bold px-1 py-[1px] rounded-[1px] bg-black/55 border border-white/15 text-[#c8d0cc] leading-none">
                        MK-I
                      </span>
                      <span className="font-mono-tac text-[9px] font-bold text-white/50 truncate">
                        {meta.role}
                      </span>
                    </div>
                    <h3 className="font-display-tac text-[15px] font-extrabold uppercase text-white leading-tight truncate mt-0.5">
                      {meta.name}
                    </h3>
                    <p className="font-mono-tac text-[9.5px] font-semibold text-[#c9df42]/90 truncate">
                      {getGearStatSummary(previewItem)}
                    </p>
                  </div>

                  {isSold ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-white/[0.06] border border-white/12 font-mono-tac text-[10px] font-bold text-white/45 uppercase shrink-0">
                      <Check className="w-3 h-3 text-[#c9df42]" />
                      OWNED
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuyDirectGear(offer)}
                      className={[
                        'vz-press px-2.5 py-1.5 rounded-[2px] border font-display-tac text-[13px] font-extrabold tracking-[0.08em] uppercase inline-flex items-center gap-1 shrink-0 transition-all cursor-pointer',
                        canAfford
                          ? 'bg-[#e3b330]/20 hover:bg-[#e3b330]/32 border-[#e3b330]/65 text-[#ffd966]'
                          : 'bg-white/[0.04] border-white/10 text-white/35',
                      ].join(' ')}
                    >
                      <Coins className="w-3 h-3 shrink-0" />
                      <span>{offer.priceCredits}</span>
                    </button>
                  )}
                </div>
              );
            })}

            {/* 4th Item: Tech Parts ×20 (80 CR or 30 GEMS) */}
            <div className="cod-glass rounded-[3px] p-2 flex items-center gap-2.5 border-[#c9df42]/30">
              <div className="w-[50px] h-[50px] shrink-0 rounded-[2px] bg-[#c9df42]/12 border border-[#c9df42]/45 flex flex-col items-center justify-center text-[#c9df42]">
                <Cpu className="w-5 h-5" />
                <span className="font-mono-tac text-[9px] font-extrabold leading-none mt-0.5">
                  ×20
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="font-display-tac text-[15px] font-extrabold uppercase text-white leading-tight truncate">
                  TECH PARTS ×20
                </h3>
                <p className="font-mono-tac text-[9.5px] font-semibold text-white/60 truncate">
                  UPGRADE GEAR LEVELS
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleBuyTechParts20('credits')}
                  className={[
                    'vz-press px-2 py-1.5 rounded-[2px] border font-mono-tac text-[10px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer',
                    save.credits >= 80
                      ? 'bg-[#e3b330]/20 hover:bg-[#e3b330]/32 border-[#e3b330]/65 text-[#ffd966]'
                      : 'bg-white/[0.04] border-white/10 text-white/35',
                  ].join(' ')}
                >
                  <Coins className="w-3 h-3 shrink-0" />
                  <span>80</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBuyTechParts20('gems')}
                  className={[
                    'vz-press px-2 py-1.5 rounded-[2px] border font-mono-tac text-[10px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer',
                    save.gems >= 30
                      ? 'bg-[#14b8a6]/22 hover:bg-[#14b8a6]/35 border-[#5eead4]/60 text-[#99f6e4]'
                      : 'bg-white/[0.04] border-white/10 text-white/35',
                  ].join(' ')}
                >
                  <Gem className="w-3 h-3 shrink-0" />
                  <span>30</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 4. 6-CARD GEM & CREDIT SUPPLY PACKS ==================== */}
        <section className="vz-stagger-3 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Gem className="w-3.5 h-3.5 text-[#5eead4] shrink-0" />
              <h2 className="font-display-tac text-[14px] font-bold uppercase tracking-[0.12em] text-white/90">
                {translate(lang, 'shop_packs')}
              </h2>
            </div>
            <span className="font-mono-tac text-[9px] text-white/45 uppercase shrink-0">
              {translate(lang, 'shop_simulated')}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SUPPLY_PACKS.map((pack) => {
              const isSim = pack.kind === 'gems_sim';
              const affordable = isSim || save.gems >= (pack.gemCost ?? 0);
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => handleBuySupplyPack(pack)}
                  className={[
                    'vz-press relative cod-glass rounded-[3px] p-2 flex flex-col items-center justify-between gap-1.5 min-w-0 text-center cursor-pointer transition-all',
                    isSim
                      ? 'border-[#5eead4]/35 hover:border-[#5eead4]/75 bg-gradient-to-b from-[#133030]/60 to-[#0d1113]/90'
                      : pack.kind === 'credits'
                        ? 'border-[#e3b330]/35 hover:border-[#e3b330]/70 bg-gradient-to-b from-[#2b2412]/55 to-[#0d1113]/90'
                        : 'border-[#c9df42]/35 hover:border-[#c9df42]/70 bg-gradient-to-b from-[#1f2915]/55 to-[#0d1113]/90',
                  ].join(' ')}
                >
                  {pack.bonusTag && (
                    <span className="absolute -top-1.5 right-1 px-1 py-[1px] rounded-[1px] bg-[#c9df42] text-[#0c100a] font-mono-tac text-[8px] font-extrabold leading-none uppercase">
                      {pack.bonusTag}
                    </span>
                  )}

                  <div className="mt-0.5 flex items-center justify-center w-8 h-8 rounded-full bg-black/45 border border-white/10">
                    {pack.kind === 'gems_sim' ? (
                      <Gem className="w-4 h-4 text-[#5eead4]" />
                    ) : pack.kind === 'credits' ? (
                      <Coins className="w-4 h-4 text-[#ffd966]" />
                    ) : (
                      <Zap className="w-4 h-4 text-[#c9df42]" />
                    )}
                  </div>

                  <div className="leading-none">
                    <div className="font-display-tac text-[14px] font-extrabold text-white tracking-wide">
                      {pack.label}
                    </div>
                    {pack.simulatedTag && (
                      <div className="font-mono-tac text-[8px] text-[#5eead4]/70 uppercase mt-0.5">
                        SIMULATED
                      </div>
                    )}
                  </div>

                  <span
                    className={[
                      'w-full py-1 px-1 rounded-[2px] font-mono-tac text-[9.5px] font-extrabold uppercase leading-none flex items-center justify-center gap-0.5',
                      isSim
                        ? 'bg-[#14b8a6]/25 border border-[#5eead4]/55 text-[#99f6e4]'
                        : affordable
                          ? 'bg-[#c9df42]/20 border border-[#c9df42]/60 text-[#dff266]'
                          : 'bg-white/[0.05] border border-white/10 text-white/35',
                    ].join(' ')}
                  >
                    {!isSim && <Gem className="w-2.5 h-2.5 text-[#5eead4] shrink-0" />}
                    <span>{pack.priceLabel}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* ==================== DRAMATIC CRATE REVEAL MODAL (ARCHERO SCREEN 8) ==================== */}
      {crateReveal && primaryRevealItem && (
        <div
          className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#050807]/90 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Crate Reveal"
        >
          <div
            className="vz-modal-pop relative w-full max-w-[350px] flex flex-col cod-glass-dark rounded-[4px] overflow-hidden"
            style={{
              borderColor: `${primaryRevealStyle.borderColor}cc`,
              boxShadow: `0 24px 64px rgba(0,0,0,0.92), 0 0 44px ${primaryRevealStyle.borderColor}44`,
            }}
          >
            {/* Radiant radial glow behind item */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 34%, ${primaryRevealStyle.borderColor}42 0%, ${primaryRevealStyle.borderColor}10 42%, transparent 72%)`,
              }}
            />

            <div
              className="relative h-[3px] w-full shrink-0"
              style={{
                background: `linear-gradient(90deg, transparent, ${primaryRevealStyle.borderColor}, #ffffff, ${primaryRevealStyle.borderColor}, transparent)`,
              }}
            />

            <div className="relative px-4 pt-4 pb-3 flex flex-col items-center text-center">
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tac text-[10px] font-extrabold tracking-[0.18em] uppercase text-white/65">
                  {crateReveal.title}
                </span>
                {crateReveal.hitPity && (
                  <span className="px-1.5 py-[2px] rounded-[1px] bg-[#9c5ce6] text-white font-mono-tac text-[9px] font-extrabold uppercase">
                    PITY EPIC
                  </span>
                )}
              </div>

              {crateReveal.subtitle && (
                <p className="mt-1 font-mono-tac text-[10.5px] font-bold text-[#ffd966]">
                  {crateReveal.subtitle}
                </p>
              )}

              {/* Single vs Multi Reveal */}
              <div
                className={[
                  'mt-4 w-full flex items-center justify-center gap-3',
                  crateReveal.items.length > 1 ? 'flex-wrap' : 'flex-col',
                ].join(' ')}
              >
                {crateReveal.items.map((item, idx) => {
                  const meta = GEAR_META[item.kind];
                  const style = TIER_STYLES[item.tier];
                  const isSingle = crateReveal.items.length === 1;
                  return (
                    <div
                      key={item.id}
                      className="vz-drop-slam flex flex-col items-center"
                      style={{ animationDelay: `${idx * 110}ms` }}
                    >
                      <div
                        className={[
                          'rounded-[4px] p-1',
                          isSingle ? 'w-[120px] h-[120px]' : 'w-[92px] h-[92px]',
                        ].join(' ')}
                        style={{
                          boxShadow: `0 0 28px ${style.borderColor}66`,
                        }}
                      >
                        <GearTile item={item} selected />
                      </div>

                      <span
                        className="mt-2.5 px-2 py-0.5 rounded-[2px] font-mono-tac text-[10px] font-extrabold tracking-[0.14em] uppercase border"
                        style={{
                          backgroundColor: style.badgeBg,
                          borderColor: style.borderColor,
                          color: style.textColor,
                        }}
                      >
                        {style.rarityName} · {style.mkLabel}
                      </span>

                      <h3 className="mt-1.5 font-display-tac text-[22px] font-extrabold uppercase text-white leading-none tracking-wide">
                        {meta.name}
                      </h3>

                      <p className="mt-1 font-mono-tac text-[11px] font-bold text-[#c9df42]">
                        {getGearStatSummary(item)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative px-4 pb-4 pt-2 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setCrateReveal(null);
                }}
                className="vz-btn-sheen vz-press w-full py-2.5 px-4 bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[17px] font-extrabold tracking-[0.18em] uppercase rounded-[2px] shadow-[0_0_24px_rgba(201,223,66,0.38)] cursor-pointer transition-colors"
              >
                {translate(lang, 'shop_claim')}
              </button>

              {onOpenArmory && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setCrateReveal(null);
                    onOpenArmory();
                  }}
                  className="w-full py-1.5 font-mono-tac text-[10.5px] font-bold uppercase tracking-wider text-white/65 hover:text-[#c9df42] cursor-pointer transition-colors"
                >
                  OPEN IN GEAR ▸
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
