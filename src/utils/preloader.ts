export const PRELOAD_ASSETS: { url: string; stage: string }[] = [
  { url: '/assets/lobby-operator-snow.jpg', stage: 'LOADING VISUALS' },
  { url: '/assets/auth-outpost-snow.jpg', stage: 'LOADING VISUALS' },
  { url: '/assets/operators/vanguard_cutout.png', stage: 'LOADING VISUALS' },
  { url: '/assets/operators/ghost.jpg', stage: 'LOADING VISUALS' },
  { url: '/assets/operators/ironclad.jpg', stage: 'LOADING VISUALS' },
  { url: '/assets/operators/valkyrie.jpg', stage: 'LOADING VISUALS' },
  { url: '/assets/maps/sector_bg_01.jpg', stage: 'LOADING SECTOR MAPS' },
  { url: '/assets/maps/sector_01_snow_perimeter.jpg', stage: 'LOADING SECTOR MAPS' },
  { url: '/assets/maps/sector_02_snow_airfield.jpg', stage: 'LOADING SECTOR MAPS' },
  { url: '/assets/maps/sector_03_snow_bunker.jpg', stage: 'LOADING SECTOR MAPS' },
  { url: '/assets/gear/pistol.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/rifle.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/shotgun.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/railgun.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/smg.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/sniper.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/vibro_blade.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/breach_axe.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/exo_plate.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/stealth_vest.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/juggernaut_rig.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/tac_helmet.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/nvg_visor.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/drone.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/medkit.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/cryo_module.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/ap_chip.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/overclock_chip.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/combat_boots.png', stage: 'LOADING ARMORY' },
  { url: '/assets/gear/magnetic_boots.png', stage: 'LOADING ARMORY' },
];

export const PRELOADED_IMAGES = new Map<string, HTMLImageElement>();

function preloadSingleImage(url: string): Promise<void> {
  if (PRELOADED_IMAGES.has(url)) return Promise.resolve();

  return new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.crossOrigin = 'anonymous';

    const finish = () => {
      if (img.naturalWidth > 0) {
        PRELOADED_IMAGES.set(url, img);
      }
      resolve();
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish).catch(finish);
      } else {
        finish();
      }
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

export async function preloadAllGameAssets(
  onProgress?: (percent: number, stage: string) => void
): Promise<void> {
  const total = PRELOAD_ASSETS.length;
  let loaded = 0;

  onProgress?.(4, 'INITIALIZING');

  // Preload in small batches of 4 to avoid saturating mobile radio/decoder
  const batchSize = 4;
  for (let i = 0; i < total; i += batchSize) {
    const batch = PRELOAD_ASSETS.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (entry) => {
        await preloadSingleImage(entry.url);
        loaded += 1;
        const pct = Math.min(96, Math.round((loaded / total) * 92) + 4);
        onProgress?.(pct, entry.stage);
      })
    );
  }

  // Wait for tactical display fonts if available (capped at 600ms so offline never hangs)
  if (typeof document !== 'undefined' && 'fonts' in document) {
    onProgress?.(98, 'FINALIZING');
    await Promise.race([
      document.fonts.ready.catch(() => undefined),
      new Promise<void>((r) => window.setTimeout(r, 600)),
    ]);
  }

  onProgress?.(100, 'READY');
}
