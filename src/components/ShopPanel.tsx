import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Cpu,
  Crown,
  Package,
  PackageOpen,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  GEAR_META,
  TIER_STYLES,
  createGearItem,
  getGearStatSummary,
} from '../data/gameData';
import { soundEngine } from '../engine/sound';
import type { GearItem, GearKind, GearTier, PlayerSaveData } from '../types/game';
import {
  INVENTORY_SIZE,
  OBSIDIAN_CRATE_COST,
  OBSIDIAN_PITY_LIMIT,
  REQUISITION_COST,
  rollObsidianCrate,
  rollRequisitionCrate,
} from '../utils/storage';
import { GearTile } from './GearTile';

export interface ShopPanelProps {
  saveData: PlayerSaveData;
  onUpdateSave: (next: PlayerSaveData) => void;
}

const BUNDLE_3X_COST = 195;
const STOCK_REFRESH_COST = 30;
const FEATURED_MK2_PRICE = 240;

interface DirectStockCatalogEntry {
  kind: GearKind;
  mk1Price: number;
}

const DIRECT_STOCK_CATALOG: DirectStockCatalogEntry[] = [
  { kind: 'rifle', mk1Price: 110 },
  { kind: 'exo_plate', mk1Price: 105 },
  { kind: 'shotgun', mk1Price: 115 },
  { kind: 'drone', mk1Price: 125 },
  { kind: 'medkit', mk1Price: 100 },
  { kind: 'railgun', mk1Price: 140 },
];

interface DirectStockOffer {
  offerId: string;
  item: GearItem;
  price: number;
  featured: boolean;
  sold: boolean;
}

interface PartsPackDef {
  id: string;
  partsAmount: number;
  costCredits: number;
  bestValue?: boolean;
}

const PARTS_EXCHANGE_PACKS: PartsPackDef[] = [
  {
    id: 'alloy_salvage',
    partsAmount: 25,
    costCredits: 65,
  },
  {
    id: 'heavy_ordnance',
    partsAmount: 70,
    costCredits: 160,
    bestValue: true,
  },
];

interface CrateRevealState {
  title: string;
  items: GearItem[];
  hitPity: boolean;
}

interface ShopToast {
  id: number;
  text: string;
  tone: 'lime' | 'gold' | 'warn';
}

function appendItemsToUnlimitedStash(
  save: PlayerSaveData,
  items: GearItem[]
): PlayerSaveData {
  const nextInv = save.inventory.slice();
  const minLen = Math.max(INVENTORY_SIZE, Math.ceil(nextInv.length / 4) * 4);
  while (nextInv.length < minLen) nextInv.push(null);

  for (const item of items) {
    const emptyIdx = nextInv.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      nextInv[emptyIdx] = item;
    } else {
      nextInv.push(item, null, null, null);
    }
  }

  return {
    ...save,
    inventory: nextInv,
    updatedAt: new Date().toISOString(),
  };
}

function generateDirectStockOffers(): DirectStockOffer[] {
  const pool = [...DIRECT_STOCK_CATALOG];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const chosen = pool.slice(0, 3);
  const hasFeaturedMk2 = Math.random() < 0.22;

  return chosen.map((entry, idx) => {
    const isFeatured = idx === 0 && hasFeaturedMk2;
    const tier: GearTier = isFeatured ? 2 : 1;
    const price = isFeatured ? FEATURED_MK2_PRICE : entry.mk1Price;
    return {
      offerId: `offer_${idx}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      item: createGearItem(entry.kind, tier, 1),
      price,
      featured: isFeatured,
      sold: false,
    };
  });
}

export const ShopPanel: React.FC<ShopPanelProps> = ({ saveData, onUpdateSave }) => {
  const [directOffers, setDirectOffers] = useState<DirectStockOffer[]>(() =>
    generateDirectStockOffers()
  );
  const [crateReveal, setCrateReveal] = useState<CrateRevealState | null>(null);
  const [toast, setToast] = useState<ShopToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ShopToast['tone'] = 'lime') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const pityPct = Math.min(100, Math.round((saveData.obsidianPity / OBSIDIAN_PITY_LIMIT) * 100));

  const handleBuyFieldCrate = () => {
    if (saveData.credits < REQUISITION_COST) {
      soundEngine.playUiClick();
      showToast(`NEED ${REQUISITION_COST} CR`, 'warn');
      return;
    }

    const rolled = rollRequisitionCrate();
    const afterSpend: PlayerSaveData = {
      ...saveData,
      credits: saveData.credits - REQUISITION_COST,
      updatedAt: new Date().toISOString(),
    };
    const nextSave = appendItemsToUnlimitedStash(afterSpend, [rolled]);

    onUpdateSave(nextSave);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: 'FIELD CRATE',
      items: [rolled],
      hitPity: false,
    });
    showToast(
      `+${GEAR_META[rolled.kind].code} ${TIER_STYLES[rolled.tier].mkLabel}`,
      rolled.tier >= 2 ? 'gold' : 'lime'
    );
  };

  const handleBuyObsidianCrate = () => {
    if (saveData.credits < OBSIDIAN_CRATE_COST) {
      soundEngine.playUiClick();
      showToast(`NEED ${OBSIDIAN_CRATE_COST} CR`, 'warn');
      return;
    }

    const result = rollObsidianCrate(saveData.obsidianPity);
    const afterSpend: PlayerSaveData = {
      ...saveData,
      credits: saveData.credits - OBSIDIAN_CRATE_COST,
      obsidianPity: result.nextPity,
      updatedAt: new Date().toISOString(),
    };
    const nextSave = appendItemsToUnlimitedStash(afterSpend, [result.item]);

    onUpdateSave(nextSave);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: 'OBSIDIAN CRATE',
      items: [result.item],
      hitPity: result.hitPity,
    });
    showToast(
      result.hitPity
        ? `PITY: ${GEAR_META[result.item.kind].code} ${TIER_STYLES[result.item.tier].mkLabel}!`
        : `+${GEAR_META[result.item.kind].code} ${TIER_STYLES[result.item.tier].mkLabel}`,
      'gold'
    );
  };

  const handleBuyBundle3x = () => {
    if (saveData.credits < BUNDLE_3X_COST) {
      soundEngine.playUiClick();
      showToast(`NEED ${BUNDLE_3X_COST} CR`, 'warn');
      return;
    }

    const drops: GearItem[] = [
      rollRequisitionCrate(),
      rollRequisitionCrate(),
      rollRequisitionCrate(),
    ];
    const afterSpend: PlayerSaveData = {
      ...saveData,
      credits: saveData.credits - BUNDLE_3X_COST,
      updatedAt: new Date().toISOString(),
    };
    const nextSave = appendItemsToUnlimitedStash(afterSpend, drops);

    onUpdateSave(nextSave);
    soundEngine.playJackpotChime();
    setCrateReveal({
      title: '3× BUNDLE',
      items: drops,
      hitPity: false,
    });
    showToast('+3 ITEMS STORED IN STASH', 'lime');
  };

  const handleBuyDirectOffer = (offer: DirectStockOffer) => {
    if (offer.sold) return;
    if (saveData.credits < offer.price) {
      soundEngine.playUiClick();
      showToast(`NEED ${offer.price} CR`, 'warn');
      return;
    }

    const purchasedItem = createGearItem(offer.item.kind, offer.item.tier, 1);
    const afterSpend: PlayerSaveData = {
      ...saveData,
      credits: saveData.credits - offer.price,
      updatedAt: new Date().toISOString(),
    };
    const nextSave = appendItemsToUnlimitedStash(afterSpend, [purchasedItem]);

    onUpdateSave(nextSave);
    setDirectOffers((prev) =>
      prev.map((o) => (o.offerId === offer.offerId ? { ...o, sold: true } : o))
    );

    if (offer.featured) {
      soundEngine.playJackpotChime();
    } else {
      soundEngine.playUiClick();
    }

    const meta = GEAR_META[purchasedItem.kind];
    const tierStyle = TIER_STYLES[purchasedItem.tier];
    showToast(`+${meta.code} ${tierStyle.mkLabel}`, offer.featured ? 'gold' : 'lime');
  };

  const handleRefreshStock = () => {
    if (saveData.credits < STOCK_REFRESH_COST) {
      soundEngine.playUiClick();
      showToast(`NEED ${STOCK_REFRESH_COST} CR`, 'warn');
      return;
    }

    onUpdateSave({
      ...saveData,
      credits: saveData.credits - STOCK_REFRESH_COST,
      updatedAt: new Date().toISOString(),
    });
    setDirectOffers(generateDirectStockOffers());
    soundEngine.playUiClick();
    showToast('STOCK REFRESHED', 'lime');
  };

  const handleBuyPartsPack = (pack: PartsPackDef) => {
    if (saveData.credits < pack.costCredits) {
      soundEngine.playUiClick();
      showToast(`NEED ${pack.costCredits} CR`, 'warn');
      return;
    }

    onUpdateSave({
      ...saveData,
      credits: saveData.credits - pack.costCredits,
      parts: saveData.parts + pack.partsAmount,
      updatedAt: new Date().toISOString(),
    });
    soundEngine.playUiClick();
    showToast(`+${pack.partsAmount} PT`, 'lime');
  };

  return (
    <div className="relative flex flex-col w-full h-full bg-transparent text-[#eceee9] overflow-hidden">
      {/* Toast Notification Bar (only when active) */}
      {toast && (
        <div className="relative z-10 px-3 py-1.5 bg-black/55 backdrop-blur-md border-y border-white/10 shrink-0">
          <div
            key={toast.id}
            className={[
              'vz-chatter-in font-mono-tac text-[11px] font-bold tracking-wide truncate',
              toast.tone === 'lime'
                ? 'text-[#c9df42]'
                : toast.tone === 'warn'
                  ? 'text-[#eb7d6a]'
                  : 'text-[#e3cc2e]',
            ].join(' ')}
          >
            ▸ {toast.text}
          </div>
        </div>
      )}

      {/* Main Scrollable Shop Surface */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden tac-scroll px-2.5 pt-2 safe-pb-lg flex flex-col gap-3">
        {/* ==================== SECTION 1: CRATES ==================== */}
        <section className="vz-stagger-1 flex flex-col gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 bg-[#c9df42] rounded-[0.5px] shrink-0" />
            <h2 className="font-display-tac text-[14px] font-bold uppercase tracking-[0.12em] text-white/90">
              SUPPLY CRATES
            </h2>
          </div>

          {/* 2-Column Crates */}
          <div className="grid grid-cols-2 gap-2">
            {/* FIELD CRATE */}
            <div className="cod-glass rounded-[3px] p-2.5 flex flex-col justify-between gap-2.5 border-[#e3cc2e]/25 min-w-0">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-[2px] bg-[#e3cc2e]/15 border border-[#e3cc2e]/45 text-[#e3cc2e] shrink-0">
                    <Package className="w-4 h-4" />
                  </span>
                  <span className="font-mono-tac text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-black/50 border border-white/12 text-white/80">
                    MK-I / II
                  </span>
                </div>

                <h3 className="font-display-tac text-[17px] font-extrabold uppercase tracking-wide text-white leading-tight truncate">
                  FIELD CRATE
                </h3>
              </div>

              <button
                type="button"
                onClick={handleBuyFieldCrate}
                disabled={saveData.credits < REQUISITION_COST}
                className={[
                  'vz-press w-full py-2 px-2 rounded-[2px] border font-display-tac text-[14px] font-extrabold tracking-[0.1em] uppercase flex items-center justify-center gap-1 transition-all',
                  saveData.credits >= REQUISITION_COST
                    ? 'bg-[#e3cc2e]/20 hover:bg-[#e3cc2e]/30 border-[#e3cc2e]/65 text-[#f7e772] cursor-pointer shadow-[0_0_12px_rgba(227,204,46,0.18)]'
                    : 'bg-white/[0.04] border-white/10 text-white/35 cursor-not-allowed',
                ].join(' ')}
              >
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span>{REQUISITION_COST} CR</span>
              </button>
            </div>

            {/* OBSIDIAN CRATE */}
            <div className="cod-glass rounded-[3px] p-2.5 flex flex-col justify-between gap-2 border-[#6cb8d4]/45 bg-gradient-to-b from-[#1a333e]/65 to-[#0e1518]/85 min-w-0 shadow-[0_0_18px_rgba(74,122,140,0.18)]">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-[2px] bg-[#4a7a8c]/30 border border-[#6cb8d4]/60 text-[#e3cc2e] shrink-0">
                    <Crown className="w-4 h-4" />
                  </span>
                  <span className="font-mono-tac text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#1e3a46] border border-[#6cb8d4]/45 text-[#89c4da]">
                    MK-II / III
                  </span>
                </div>

                <h3 className="font-display-tac text-[17px] font-extrabold uppercase tracking-wide text-[#c8eefc] leading-tight truncate">
                  OBSIDIAN CRATE
                </h3>

                {/* Pity Bar */}
                <div>
                  <div className="flex items-center justify-between font-mono-tac text-[10px] font-bold text-[#e3cc2e]">
                    <span>PITY</span>
                    <span>
                      {saveData.obsidianPity}/{OBSIDIAN_PITY_LIMIT}
                    </span>
                  </div>
                  <div className="w-full h-1.5 mt-0.5 bg-black/60 border border-white/12 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#4a7a8c] via-[#89c4da] to-[#e3cc2e] shadow-[0_0_8px_rgba(227,204,46,0.7)] transition-all duration-300 ease-out"
                      style={{ width: `${pityPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBuyObsidianCrate}
                disabled={saveData.credits < OBSIDIAN_CRATE_COST}
                className={[
                  'vz-press w-full py-2 px-2 rounded-[2px] border font-display-tac text-[14px] font-extrabold tracking-[0.1em] uppercase flex items-center justify-center gap-1 transition-all',
                  saveData.credits >= OBSIDIAN_CRATE_COST
                    ? 'vz-btn-sheen bg-gradient-to-r from-[#285060] to-[#3c7388] hover:from-[#316275] hover:to-[#4888a1] border-[#89c4da]/75 text-white cursor-pointer shadow-[0_0_16px_rgba(108,184,212,0.28)]'
                    : 'bg-white/[0.04] border-white/10 text-white/35 cursor-not-allowed',
                ].join(' ')}
              >
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span>{OBSIDIAN_CRATE_COST} CR</span>
              </button>
            </div>
          </div>

          {/* 3× BUNDLE */}
          <div className="cod-glass rounded-[3px] p-2.5 border-[#c9df42]/40 bg-gradient-to-r from-[#303d19]/65 via-[#181f14]/80 to-[#111513]/85 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-[2px] bg-[#c9df42]/18 border border-[#c9df42]/50 text-[#c9df42] shrink-0">
                <PackageOpen className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-display-tac text-[18px] font-extrabold uppercase tracking-wide text-white leading-none truncate">
                    3× BUNDLE
                  </h3>
                  <span className="cod-tag-yellow px-1.5 py-[2px] text-[9.5px] leading-none rounded-[1px] shrink-0 uppercase">
                    SAVE 13%
                  </span>
                </div>
                <span className="font-mono-tac text-[10.5px] font-bold text-[#c9df42]/85 block mt-0.5">
                  3× FIELD CRATES
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleBuyBundle3x}
              disabled={saveData.credits < BUNDLE_3X_COST}
              className={[
                'vz-press shrink-0 flex flex-col items-center justify-center px-3.5 py-1.5 rounded-[2px] border font-display-tac uppercase transition-all',
                saveData.credits >= BUNDLE_3X_COST
                  ? 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] border-[#e5f870] text-[#0c100a] font-extrabold shadow-[0_0_18px_rgba(201,223,66,0.3)] cursor-pointer'
                  : 'bg-white/[0.05] border-white/12 text-white/35 font-bold cursor-not-allowed',
              ].join(' ')}
            >
              <span className="text-[15px] tracking-[0.08em] leading-none flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                {BUNDLE_3X_COST} CR
              </span>
              <span className="font-mono-tac text-[9px] line-through opacity-70 leading-none mt-0.5">
                225 CR
              </span>
            </button>
          </div>
        </section>

        {/* ==================== SECTION 2: DIRECT-BUY STOCK ==================== */}
        <section className="vz-stagger-2 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShoppingBag className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />
              <h2 className="font-display-tac text-[14px] font-bold uppercase tracking-[0.12em] text-white/90 truncate">
                DAILY STOCK
              </h2>
            </div>

            <button
              type="button"
              onClick={handleRefreshStock}
              disabled={saveData.credits < STOCK_REFRESH_COST}
              className={[
                'vz-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono-tac text-[10px] font-bold uppercase shrink-0 transition-all',
                saveData.credits >= STOCK_REFRESH_COST
                  ? 'cod-pill hover:border-[#c9df42]/60 text-[#c9df42] cursor-pointer'
                  : 'bg-white/[0.03] border-white/10 text-white/35 cursor-not-allowed',
              ].join(' ')}
            >
              <RefreshCw className="w-3 h-3 shrink-0" />
              <span>{STOCK_REFRESH_COST} CR</span>
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {directOffers.map((offer) => {
              const meta = GEAR_META[offer.item.kind];
              const style = TIER_STYLES[offer.item.tier];
              const canAfford = !offer.sold && saveData.credits >= offer.price;

              return (
                <div
                  key={offer.offerId}
                  className={[
                    'cod-glass rounded-[3px] p-2 flex items-center gap-2.5 transition-opacity',
                    offer.featured && !offer.sold
                      ? 'border-[#9bc47f]/55 bg-gradient-to-r from-[#24341b]/70 to-[#121614]/85'
                      : '',
                    offer.sold ? 'opacity-50' : '',
                  ].join(' ')}
                >
                  <div className="w-[58px] h-[58px] shrink-0">
                    <GearTile item={offer.item} compact />
                  </div>

                  <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="font-mono-tac text-[10px] font-bold px-1.5 py-[1px] rounded-[1px] bg-black/50 border border-white/12 leading-none"
                        style={{ color: style.textColor }}
                      >
                        {style.mkLabel}
                      </span>
                      {offer.featured && (
                        <span className="cod-tag-yellow px-1.5 py-[1px] text-[9px] leading-none rounded-[1px] uppercase">
                          HOT
                        </span>
                      )}
                    </div>

                    <h3 className="font-display-tac text-[16px] font-extrabold uppercase text-white leading-tight truncate">
                      {meta.name}
                    </h3>

                    <p className="font-mono-tac text-[10.5px] font-semibold text-[#c9df42]/90 truncate">
                      {getGearStatSummary(offer.item)}
                    </p>
                  </div>

                  {offer.sold ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-white/[0.06] border border-white/12 font-mono-tac text-[10px] font-bold text-white/45 uppercase shrink-0">
                      <Check className="w-3.5 h-3.5 text-[#c9df42]" />
                      SOLD
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleBuyDirectOffer(offer)}
                      disabled={!canAfford}
                      className={[
                        'vz-press px-3 py-2 rounded-[2px] border font-display-tac text-[13.5px] tracking-[0.08em] uppercase shrink-0 transition-all',
                        canAfford
                          ? offer.featured
                            ? 'vz-btn-sheen bg-[#c9df42] hover:bg-[#d8ee52] border-[#e2f56e] text-[#0c100a] font-extrabold cursor-pointer shadow-[0_0_12px_rgba(201,223,66,0.28)]'
                            : 'bg-[#e3cc2e]/18 hover:bg-[#e3cc2e]/28 border-[#e3cc2e]/60 text-[#f5e36c] font-extrabold cursor-pointer'
                          : 'bg-white/[0.04] border-white/10 text-white/35 font-bold cursor-not-allowed',
                      ].join(' ')}
                    >
                      BUY · {offer.price} CR
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ==================== SECTION 3: TECH PARTS EXCHANGE ==================== */}
        <section className="vz-stagger-3 flex flex-col gap-2 pb-1">
          <div className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[#c9df42] shrink-0" />
            <h2 className="font-display-tac text-[14px] font-bold uppercase tracking-[0.12em] text-white/90">
              TECH PARTS
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {PARTS_EXCHANGE_PACKS.map((pack) => {
              const affordable = saveData.credits >= pack.costCredits;
              return (
                <div
                  key={pack.id}
                  className={[
                    'vz-stagger-4 cod-glass rounded-[3px] p-2.5 flex flex-col justify-between gap-2 min-w-0',
                    pack.bestValue ? 'border-[#c9df42]/40' : '',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="inline-flex items-center gap-1.5 font-display-tac text-[20px] font-extrabold text-[#c9df42] leading-none">
                      <Cpu className="w-4 h-4 shrink-0" />
                      <span>+{pack.partsAmount} PT</span>
                    </div>
                    {pack.bestValue && (
                      <span className="cod-tag-yellow px-1 py-[1px] text-[8.5px] leading-none rounded-[1px] uppercase shrink-0">
                        VALUE
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleBuyPartsPack(pack)}
                    disabled={!affordable}
                    className={[
                      'vz-press w-full py-1.5 px-2 rounded-[2px] border font-display-tac text-[14px] font-extrabold tracking-[0.1em] uppercase flex items-center justify-center gap-1 transition-all',
                      affordable
                        ? 'bg-[#c9df42]/18 hover:bg-[#c9df42]/28 border-[#c9df42]/65 text-[#dff266] cursor-pointer'
                        : 'bg-white/[0.04] border-white/10 text-white/35 cursor-not-allowed',
                    ].join(' ')}
                  >
                    <Coins className="w-3.5 h-3.5 shrink-0" />
                    <span>{pack.costCredits} CR</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ==================== CRATE UNBOXING REVEAL MODAL ==================== */}
      {crateReveal && (
        <div
          className="vz-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-[#050807]/88 backdrop-blur-md p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Supply Crate Unboxing Reveal"
        >
          <div className="vz-modal-pop w-full max-w-[390px] max-h-[calc(100dvh-28px)] flex flex-col cod-glass-dark rounded-[3px] border border-[#c9df42]/40 overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.9),0_0_32px_rgba(201,223,66,0.16)]">
            <div className="h-[2.5px] w-full bg-gradient-to-r from-[#c9df42] via-[#e3cc2e] to-transparent shrink-0" />

            <header className="px-3.5 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display-tac text-[23px] font-extrabold uppercase leading-none text-white tracking-wide truncate">
                  {crateReveal.title}
                </h2>
                {crateReveal.hitPity && (
                  <span className="cod-tag-yellow px-1.5 py-[2px] text-[10px] leading-none rounded-[1px] shrink-0">
                    PITY MK-III
                  </span>
                )}
              </div>

              <span className="inline-flex items-center justify-center w-8 h-8 rounded-[2px] bg-[#c9df42]/15 border border-[#c9df42]/50 text-[#c9df42] shrink-0">
                <PackageOpen className="w-4 h-4" />
              </span>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto tac-scroll p-3 flex flex-col gap-2.5">
              {crateReveal.items.map((item, idx) => {
                const meta = GEAR_META[item.kind];
                const style = TIER_STYLES[item.tier];
                return (
                  <div
                    key={item.id}
                    className="vz-drop-slam cod-glass rounded-[3px] p-2.5 flex items-center gap-3"
                    style={{
                      animationDelay: `${idx * 120}ms`,
                      borderColor: `${style.borderColor}aa`,
                    }}
                  >
                    <div className="w-[70px] h-[70px] shrink-0">
                      <GearTile item={item} selected={item.tier >= 2} />
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="font-mono-tac text-[10px] font-extrabold px-1.5 py-[2px] rounded-[1px] bg-black/55 border border-white/15 leading-none uppercase"
                          style={{ color: style.textColor }}
                        >
                          {style.mkLabel}
                        </span>
                        {item.tier >= 3 && (
                          <Sparkles className="w-3.5 h-3.5 text-[#e3cc2e] shrink-0" />
                        )}
                      </div>

                      <h3 className="font-display-tac text-[19px] font-extrabold uppercase leading-none text-white tracking-wide truncate">
                        {meta.name}
                      </h3>

                      <p className="font-mono-tac text-[11px] font-bold text-[#c9df42] truncate">
                        {getGearStatSummary(item)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-3 pb-3 pt-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  setCrateReveal(null);
                }}
                className="vz-btn-sheen vz-press w-full py-2.5 px-3 bg-[#c9df42] hover:bg-[#d8ee52] text-[#0c100a] font-display-tac text-[16px] font-extrabold tracking-[0.16em] uppercase rounded-[2px] shadow-[0_0_22px_rgba(201,223,66,0.34)] cursor-pointer transition-colors"
              >
                COLLECT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
