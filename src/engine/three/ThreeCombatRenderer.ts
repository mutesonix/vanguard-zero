import * as THREE from 'three';
import { PRELOADED_IMAGES } from '../../utils/preloader';
import {
  createDroneMesh,
  createEnemyRig,
  createObstacleRig,
  createOperatorRig,
  createPickupMesh,
  type EnemyRig,
  type ObstacleRig,
  type OperatorRig,
} from './models';
import {
  createAcidPoolMaterial,
  createCryoZoneMaterial,
  createEmpPulseMaterial,
  createFireballExplosionMaterial,
  createFlashlightConeMaterial,
  createLightningBoltMaterial,
  createReloadArcMaterial,
  createTelegraphRingMaterial,
  createTracerMaterial,
} from './shaders';
import {
  createConcreteTextures,
  createGroundTextures,
  createIchorDecalTexture,
  createSandbagTextures,
  createScorchDecalTexture,
  createSoftParticleTexture,
} from './textures';
import type {
  CombatRenderState,
  RenderDecalState,
  RenderDroneState,
  RenderEmpPulse,
  RenderEnemyState,
  RenderHazardState,
  RenderLightningBolt,
  RenderMeleeSlash,
  RenderMeteorStrike,
  RenderMortarState,
  RenderObstacleState,
  RenderOrbitalBlade,
  RenderPickupState,
  RenderPlayerState,
  RenderShellState,
  RenderSmokeTrail,
  RenderSparkState,
  RenderTracerStreak,
  RenderWeaponKind,
} from './types';

const SCALE = 0.1; // 1 world unit = 10 logical px
const DEFAULT_ARENA_W = 390;
const DEFAULT_ARENA_H = 690;

const MAX_DYNAMIC_LIGHTS = 4;
const MAX_SHELLS = 140;
const MAX_SPARKS = 220;
const MAX_ICHOR_DROPLETS = 180;
const MAX_SMOKE_PUFFS = 120;
const MAX_SMOKE_TRAILS = 36;
const MAX_EMP_PULSES = 8;
const MAX_MELEE_SLASHES = 6;
const MAX_LIGHTNING_BOLTS = 16;
const MAX_ORBITAL_BLADES = 5;
const MAX_METEORS = 8;
const MAX_ACID_POOLS = 16;
const MAX_CRYO_ZONES = 12;
const DUST_COUNT = 260;

const SECTOR_MAP_URLS = [
  '/assets/maps/sector_01_snow_perimeter.jpg',
  '/assets/maps/sector_02_snow_airfield.jpg',
  '/assets/maps/sector_03_snow_bunker.jpg',
] as const;

const WRECK_POS_X = -14.5;
const WRECK_POS_Z = -22.0;
const WRECK_EMBER_COUNT = 38;
const WRECK_SMOKE_COUNT = 12;

interface WreckFlameSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseW: number;
  baseH: number;
  phase: number;
  speed: number;
}

interface WreckSmokeSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  phase: number;
  speed: number;
  driftX: number;
  driftZ: number;
}

type TracerKind = RenderTracerStreak['kind'];

interface TracerPoolSlot {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

interface SmokeTrailSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface EmpPulseSlot {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  wallMesh: THREE.Mesh;
  wallMat: THREE.MeshBasicMaterial;
}

interface MeleeSlashSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface LightningBoltSlot {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

interface MeteorPoolSlot {
  fallGroup: THREE.Group;
  trailMesh: THREE.Mesh;
  trailMat: THREE.MeshBasicMaterial;
  domeMesh: THREE.Mesh;
  domeMat: THREE.ShaderMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
}

interface DroneVisual {
  kind: RenderDroneState['kind'];
  rig: {
    group: THREE.Group;
    update(dt: number, muzzleFlash: number): void;
  };
}

interface MortarVisual {
  kind: RenderMortarState['kind'];
  ringMesh: THREE.Mesh;
  ringMaterial: THREE.ShaderMaterial;
  projMesh: THREE.Mesh;
  projMaterial: THREE.MeshStandardMaterial;
}

interface HazardPoolSlot {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

interface DecalVisual {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (const m of mesh.material) {
          m.dispose();
        }
      } else if (typeof mesh.material.dispose === 'function') {
        mesh.material.dispose();
      }
    }
  });
}

/**
 * Dual-crossed ribbon geometry aligned along +Z from z = 0..1, centered in X/Y (-0.5..+0.5).
 * Ensures tracers remain bright and volumetric from both top-down and angled 3D perspective.
 */
function createCrossedTracerGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    // Horizontal quad (XZ plane)
    -0.5, 0, 0,
     0.5, 0, 0,
     0.5, 0, 1,
    -0.5, 0, 1,
    // Vertical quad (YZ plane)
    0, -0.5, 0,
    0,  0.5, 0,
    0,  0.5, 1,
    0, -0.5, 1,
  ]);

  const uvs = new Float32Array([
    // Horizontal quad: vUv.x = 0 (tail at z=0) -> 1 (leading tip at z=1), vUv.y = 0..1 across width
    0, 0,
    0, 1,
    1, 1,
    1, 0,
    // Vertical quad: vUv.x = 0 (tail at z=0) -> 1 (leading tip at z=1), vUv.y = 0..1 across width
    0, 0,
    0, 1,
    1, 1,
    1, 0,
  ]);

  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Glowing 3D crescent slash arc in XZ plane centered at origin, pointing along +X.
 * Radius = 1.0, smoothly tapering to sharp tips at both ends.
 */
function createMeleeCrescentGeometry(segments = 24): THREE.BufferGeometry {
  const halfArc = Math.PI * 0.44;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments; // 0..1
    const theta = -halfArc + t * halfArc * 2;
    const taper = Math.sin(t * Math.PI); // 0 at ends, 1 at center
    const outerR = 1.0;
    const innerR = 1.0 - 0.44 * Math.pow(taper, 0.72);

    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    // Outer vertex
    positions.push(cos * outerR, 0, sin * outerR);
    uvs.push(t, 1);

    // Inner vertex
    positions.push(cos * innerR, 0, sin * innerR);
    uvs.push(t, 0);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export class ThreeCombatRenderer {
  private webglCanvas: HTMLCanvasElement;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private fog: THREE.FogExp2;

  // Mobile & Graphics Quality performance profile
  private readonly isMobile: boolean;
  private readonly activeDustCount: number;
  private readonly maxDynamicLights: number;
  private lowGraphics = false;
  private renderStyle: 'pixel' | 'hd3d' = 'pixel';

  // Viewport sizing
  private cssWidth = DEFAULT_ARENA_W;
  private cssHeight = DEFAULT_ARENA_H;
  private dpr = 1;
  private overlayDpr = 1;
  private lastArenaW = DEFAULT_ARENA_W;
  private lastArenaH = DEFAULT_ARENA_H;

  // Dynamic low-angle 3/4 action chase camera / Archero overhead camera state
  private baseCamY = 28;
  private camInitialized = false;
  private camBlend = 0; // 0 = tactical, 1 = archero
  private currentFov = 46;
  private camPosX = 0;
  private camPosY = 28;
  private camPosZ = 23.5;
  private camLookX = 0;
  private camLookZ = -8.5;
  private camRecoilZ = 0;

  // Shared procedural textures
  private groundTextures: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  private concreteTextures: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
  };
  private sandbagTextures: {
    map: THREE.CanvasTexture;
    bumpMap: THREE.CanvasTexture;
  };
  private softParticleTex: THREE.CanvasTexture;
  private ichorDecalTex: THREE.CanvasTexture;
  private scorchDecalTex: THREE.CanvasTexture;

  // Environment reflections & Lights
  private envRT: THREE.WebGLRenderTarget | null = null;
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private flashlightCone: THREE.Mesh;
  private flashlightConeMat: THREE.ShaderMaterial;
  private muzzleLight: THREE.PointLight;
  private muzzleFlashMesh: THREE.Mesh;
  private muzzleFlashMat: THREE.MeshBasicMaterial;
  private dynamicLights: THREE.PointLight[] = [];

  // IR Laser sight
  private laserBeam: THREE.Mesh;
  private laserBeamMat: THREE.MeshBasicMaterial;
  private laserDot: THREE.Mesh;
  private laserDotMat: THREE.MeshBasicMaterial;

  // Perimeter beacons (animated dim amber pulse)
  private beaconMaterials: THREE.MeshStandardMaterial[] = [];

  // Drifting battlefield snow/ash & windblown embers
  private dustPoints: THREE.Points;
  private dustPositions: Float32Array;
  private dustVelocities: Float32Array;

  // Baked sector map floor (Waves 1-5 / 6-10 / 11+)
  private sectorTextureLoader = new THREE.TextureLoader();
  private sectorTextures: (THREE.Texture | null)[] = [null, null, null];
  private sectorLoading: boolean[] = [false, false, false];
  private sectorFailed: boolean[] = [false, false, false];
  private activeSectorIndex = -1;
  private bakedFloorMesh!: THREE.Mesh;
  private bakedFloorMat!: THREE.MeshStandardMaterial;

  // Burning armored tank wreck + mid-field fire braziers + warm firelight contrast
  private fireLight!: THREE.PointLight;
  private perimeterAccentLight!: THREE.PointLight;
  private wreckCoreMat!: THREE.MeshStandardMaterial;
  private wreckFlames: WreckFlameSlot[] = [];
  private wreckEmberPoints!: THREE.Points;
  private wreckEmberPositions!: Float32Array;
  private wreckEmberVelocities!: Float32Array;
  private wreckSmokeSlots: WreckSmokeSlot[] = [];
  private brazierLights: Array<{
    light: THREE.PointLight | null;
    baseX: number;
    baseZ: number;
    phase: number;
    emberPoints: THREE.Points;
    emberPositions: Float32Array;
    emberVelocities: Float32Array;
  }> = [];

  // Custom 60fps WebGL Post-Processing Pipeline (HD-2D Pixel-Dither + Edge + Bloom + Filmic Grading)
  private postRT: THREE.WebGLRenderTarget | null = null;
  private postScene!: THREE.Scene;
  private postCamera!: THREE.OrthographicCamera;
  private postQuad!: THREE.Mesh;
  private postMaterial!: THREE.ShaderMaterial;
  private postEnabled = true;

  // Player & Diegetic Rings
  private operatorRig: OperatorRig;
  private currentWeaponKind: RenderWeaponKind | null = null;
  private reloadRingMesh: THREE.Mesh;
  private reloadRingMat: THREE.ShaderMaterial;
  private medkitRingMesh: THREE.Mesh;
  private medkitRingMat: THREE.MeshBasicMaterial;

  // Pooled / Synced entity maps
  private obstacleMap = new Map<number, ObstacleRig>();
  private enemyMap = new Map<
    number,
    {
      kind: RenderEnemyState['kind'];
      bossVariant?: 0 | 1 | 2;
      rig: EnemyRig;
      flameGroup: THREE.Group;
      flameOuter: THREE.Mesh;
      flameInner: THREE.Mesh;
    }
  >();
  private droneMap = new Map<number, DroneVisual>();
  private pickupMap = new Map<number, { kind: RenderPickupState['kind']; group: THREE.Group }>();
  private decalMap = new Map<number, DecalVisual>();
  private mortarMap = new Map<number, MortarVisual>();

  // Reusable active-id sets to avoid per-frame allocations
  private activeIds = new Set<number>();

  // Shared geometries for pooled visuals
  private unitPlaneXZ: THREE.PlaneGeometry;
  private unitCircleXZ: THREE.CircleGeometry;
  private unitRingXZ: THREE.RingGeometry;
  private empWallGeom: THREE.CylinderGeometry;
  private meleeCrescentGeom: THREE.BufferGeometry;
  private mortarProjGeom: THREE.SphereGeometry;
  private tracerGeom: THREE.BufferGeometry;
  private smokeTrailGeom: THREE.PlaneGeometry;

  // Pre-allocated shader VFX & tracer pools (zero per-frame allocations)
  private tracerPools: Record<TracerKind, TracerPoolSlot[]>;
  private smokeTrailPool: SmokeTrailSlot[] = [];
  private acidPoolPool: HazardPoolSlot[] = [];
  private cryoZonePool: HazardPoolSlot[] = [];
  private empPulsePool: EmpPulseSlot[] = [];
  private meleeSlashPool: MeleeSlashSlot[] = [];
  private lightningBoltPool: LightningBoltSlot[] = [];
  private orbitalBladePool: THREE.Group[] = [];
  private meteorPool: MeteorPoolSlot[] = [];
  private sharedBladeGeoms: THREE.BufferGeometry[] = [];
  private sharedBladeMats: THREE.Material[] = [];
  private sharedMeteorGeoms: THREE.BufferGeometry[] = [];
  private sharedMeteorMats: THREE.Material[] = [];
  private sharedFlameGeom: THREE.ConeGeometry;
  private sharedFlameOuterMat: THREE.MeshBasicMaterial;
  private sharedFlameInnerMat: THREE.MeshBasicMaterial;

  // Instanced VFX meshes
  private shellInstanced: THREE.InstancedMesh;
  private sparkInstanced: THREE.InstancedMesh;
  private ichorInstanced: THREE.InstancedMesh;
  private smokeInstanced: THREE.InstancedMesh;

  // Scratch math objects (zero GC per frame)
  private _dummy = new THREE.Object3D();
  private _color = new THREE.Color();
  private _vec3A = new THREE.Vector3();
  private _vec3B = new THREE.Vector3();
  private _projVec = new THREE.Vector3();
  private _raycaster = new THREE.Raycaster();
  private _ndc = new THREE.Vector2();
  private _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private _rayHit = new THREE.Vector3();
  private _camQuat = new THREE.Quaternion();

  private destroyed = false;

  constructor(webglCanvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement) {
    this.webglCanvas = webglCanvas;
    this.overlayCanvas = overlayCanvas;

    const octx = overlayCanvas.getContext('2d');
    if (!octx) {
      throw new Error('Could not acquire 2D overlay context for ThreeCombatRenderer');
    }
    this.overlayCtx = octx;

    this.isMobile =
      (typeof navigator !== 'undefined' &&
        /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) ||
      (typeof window !== 'undefined' && window.innerWidth <= 520);
    this.activeDustCount = this.isMobile ? 64 : DUST_COUNT;
    this.maxDynamicLights = this.isMobile ? 1 : MAX_DYNAMIC_LIGHTS;

    // 1. WebGL2 PBR Renderer (optimized for cool, rock-steady 60fps on mobile)
    this.renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      antialias: !this.isMobile,
      powerPreference: this.isMobile ? 'default' : 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(
      this.isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isMobile
      ? THREE.PCFShadowMap
      : THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // 2. Scene & Cinematic Moonlit Indigo Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1016);
    this.fog = new THREE.FogExp2(0x101620, 0.0082);
    this.scene.fog = this.fog;

    // 3. Perspective Dynamic 3/4 Action Chase Camera (Concept C / Helldivers 2)
    this.camera = new THREE.PerspectiveCamera(46, DEFAULT_ARENA_W / DEFAULT_ARENA_H, 0.8, 280);
    this.camera.position.set(0, this.baseCamY, 23.5);
    this.camera.lookAt(0, 0.4, -8.5);

    // 4. Procedural PBR Textures
    this.groundTextures = createGroundTextures();
    this.configureRepeat(this.groundTextures.map, 6, 9);
    this.configureRepeat(this.groundTextures.bumpMap, 6, 9);
    this.configureRepeat(this.groundTextures.roughnessMap, 6, 9);

    this.concreteTextures = createConcreteTextures();
    this.sandbagTextures = createSandbagTextures();
    this.softParticleTex = createSoftParticleTexture();
    this.ichorDecalTex = createIchorDecalTexture();
    this.scorchDecalTex = createScorchDecalTexture();

    // 5. Shared Geometries
    this.unitPlaneXZ = new THREE.PlaneGeometry(1, 1);
    this.unitPlaneXZ.rotateX(-Math.PI * 0.5);

    this.unitCircleXZ = new THREE.CircleGeometry(1, 24);
    this.unitCircleXZ.rotateX(-Math.PI * 0.5);

    this.unitRingXZ = new THREE.RingGeometry(0.92, 1.0, 28);
    this.unitRingXZ.rotateX(-Math.PI * 0.5);

    this.empWallGeom = new THREE.CylinderGeometry(0.95, 1.0, 0.72, 32, 1, true);

    this.meleeCrescentGeom = createMeleeCrescentGeometry(24);

    this.mortarProjGeom = new THREE.SphereGeometry(0.44, 10, 10);
    this.tracerGeom = createCrossedTracerGeometry();

    this.smokeTrailGeom = new THREE.PlaneGeometry(1, 1);
    this.smokeTrailGeom.rotateX(-Math.PI * 0.5);
    this.smokeTrailGeom.translate(0, 0, 0.5);

    // 6. Tactical PBR Environment Reflections + Deep Moonlit Night Ambient & High-Impact Local Lights
    if (!this.isMobile) {
      this.envRT = this.createCombatEnvMap();
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.38;
    }

    this.hemiLight = new THREE.HemisphereLight(0x3a5278, 0x141216, 0.34);
    this.scene.add(this.hemiLight);

    // Crisp cool moonlight directional key (subdued so local fire, flashlight & muzzle flashes dominate)
    this.dirLight = new THREE.DirectionalLight(0x7ca2d6, 0.58);
    this.dirLight.position.set(this.isMobile ? -22 : -28, this.isMobile ? 24 : 30, -24);
    this.dirLight.castShadow = true;
    const dirShadowSize = this.isMobile ? 512 : 2048;
    this.dirLight.shadow.mapSize.set(dirShadowSize, dirShadowSize);
    this.dirLight.shadow.camera.left = -30;
    this.dirLight.shadow.camera.right = 30;
    this.dirLight.shadow.camera.top = 44;
    this.dirLight.shadow.camera.bottom = -44;
    this.dirLight.shadow.camera.near = 6;
    this.dirLight.shadow.camera.far = 130;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.03;
    this.scene.add(this.dirLight);

    // Subtle cool rim/fill so chitin silhouettes remain readable in deep night shadows
    this.rimLight = new THREE.DirectionalLight(0x7b98b8, 0.34);
    this.rimLight.position.set(26, 24, 24);
    this.scene.add(this.rimLight);

    // High-Impact Weapon-mounted tactical flashlight (Shadow-casting SpotLight + Volumetric GLSL Cone)
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlightTarget);

    this.flashlight = new THREE.SpotLight(0xfff4df, 78, 42, 0.46, 0.48, 1.35);
    // Single shadow pass on mobile (directional key only) while keeping full spotlight + volumetric cone
    this.flashlight.castShadow = !this.isMobile;
    if (!this.isMobile) {
      this.flashlight.shadow.mapSize.set(512, 512);
      this.flashlight.shadow.camera.near = 1.0;
      this.flashlight.shadow.camera.far = 44;
      this.flashlight.shadow.bias = -0.0006;
    }
    this.flashlight.target = this.flashlightTarget;
    this.scene.add(this.flashlight);

    const coneLength = 22;
    const coneRadius = Math.tan(0.36) * coneLength;
    const coneGeom = new THREE.ConeGeometry(coneRadius, coneLength, 24, 1, true);
    // Align cone so apex sits at (0,0,0) and opens outward along +Z
    coneGeom.rotateX(-Math.PI * 0.5);
    coneGeom.translate(0, 0, coneLength * 0.5);

    this.flashlightConeMat = createFlashlightConeMaterial();
    this.flashlightCone = new THREE.Mesh(coneGeom, this.flashlightConeMat);
    this.flashlightCone.renderOrder = 3;
    this.flashlightCone.frustumCulled = false;
    this.scene.add(this.flashlightCone);

    // High-Impact Dynamic Muzzle Flash PointLight (95..135 burst) + 3D spiky flash star
    this.muzzleLight = new THREE.PointLight(0xffbe52, 0, 30, 1.45);
    this.scene.add(this.muzzleLight);

    const flashGeom = createCrossedTracerGeometry();
    this.muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffdf8a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.muzzleFlashMesh = new THREE.Mesh(flashGeom, this.muzzleFlashMat);
    this.muzzleFlashMesh.visible = false;
    this.muzzleFlashMesh.renderOrder = 5;
    this.scene.add(this.muzzleFlashMesh);

    // Pooled dynamic event PointLights (capped to 1 on mobile to reduce per-fragment lighting cost)
    for (let i = 0; i < this.maxDynamicLights; i++) {
      const pl = new THREE.PointLight(0xffaa44, 0, 14, 1.6);
      this.scene.add(pl);
      this.dynamicLights.push(pl);
    }

    // IR Laser Sight Beam + Glowing Contact Dot
    const laserGeom = new THREE.BoxGeometry(0.045, 0.045, 1);
    laserGeom.translate(0, 0, 0.5);
    this.laserBeamMat = new THREE.MeshBasicMaterial({
      color: 0xff3b26,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.laserBeam = new THREE.Mesh(laserGeom, this.laserBeamMat);
    this.laserBeam.renderOrder = 4;
    this.scene.add(this.laserBeam);

    const dotGeom = new THREE.SphereGeometry(0.16, 8, 8);
    this.laserDotMat = new THREE.MeshBasicMaterial({
      color: 0xff4832,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.laserDot = new THREE.Mesh(dotGeom, this.laserDotMat);
    this.laserDot.visible = false;
    this.laserDot.renderOrder = 4;
    this.scene.add(this.laserDot);

    // 7. 3D Battlefield Environment, Baked Sector Map & Burning Wreck Prop
    this.buildEnvironment();
    this.buildBurningWreck();
    this.syncSectorMap(1);

    // 7b. Custom 60fps WebGL Post-Processing Pipeline (HD-2D Pixel-Dither + Edge + Warm Bloom)
    this.initPostProcessing();

    // 8. Ambient Drifting Battlefield Dust Motes
    const { points, positions, velocities } = this.createDustField();
    this.dustPoints = points;
    this.dustPositions = positions;
    this.dustVelocities = velocities;
    this.scene.add(this.dustPoints);

    // 9. Operator Rig (Hero-Scale 1.42x for close-up 3/4 impact) & Diegetic Reload / Medkit Rings
    this.operatorRig = createOperatorRig();
    this.operatorRig.group.scale.setScalar(1.42);
    this.scene.add(this.operatorRig.group);

    this.reloadRingMat = createReloadArcMaterial();
    const reloadGeom = new THREE.PlaneGeometry(3.8, 3.8);
    reloadGeom.rotateX(-Math.PI * 0.5);
    this.reloadRingMesh = new THREE.Mesh(reloadGeom, this.reloadRingMat);
    this.reloadRingMesh.position.y = 0.055;
    this.reloadRingMesh.visible = false;
    this.reloadRingMesh.renderOrder = 2;
    this.scene.add(this.reloadRingMesh);

    this.medkitRingMat = new THREE.MeshBasicMaterial({
      color: 0x62d474,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.medkitRingMesh = new THREE.Mesh(this.unitRingXZ, this.medkitRingMat);
    this.medkitRingMesh.position.y = 0.07;
    this.medkitRingMesh.visible = false;
    this.medkitRingMesh.renderOrder = 2;
    this.scene.add(this.medkitRingMesh);

    // 10. Pre-allocated Tracer & Smoke Trail Pools
    this.tracerPools = {
      rifle: this.createTracerSubPool(24, 0xfff6d4, 0xffb638),
      shotgun: this.createTracerSubPool(20, 0xffe4a8, 0xff6e1f),
      railgun: this.createTracerSubPool(8, 0xffffff, 0x3de8ff),
      drone: this.createTracerSubPool(12, 0xe8ffba, 0x7ce846),
      ricochet: this.createTracerSubPool(10, 0xfff0c2, 0xff8c29),
      melee: this.createTracerSubPool(8, 0xf6ff9e, 0xc9df42),
    };

    for (let i = 0; i < MAX_SMOKE_TRAILS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.softParticleTex,
        color: 0xbcc4c9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.smokeTrailGeom, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.smokeTrailPool.push({ mesh, material: mat });
    }

    // Pre-allocated Acid Pool & Cryo Zone custom GLSL shader pools (zero per-frame allocations)
    for (let i = 0; i < MAX_ACID_POOLS; i++) {
      const material = createAcidPoolMaterial();
      const mesh = new THREE.Mesh(this.unitPlaneXZ, material);
      mesh.position.y = 0.046 + (i % 4) * 0.0015;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.acidPoolPool.push({ mesh, material });
    }

    for (let i = 0; i < MAX_CRYO_ZONES; i++) {
      const material = createCryoZoneMaterial();
      const mesh = new THREE.Mesh(this.unitPlaneXZ, material);
      mesh.position.y = 0.05 + (i % 4) * 0.0015;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.cryoZonePool.push({ mesh, material });
    }

    // Pre-allocated 360° Tactical EMP Shockwave custom GLSL lightning + 3D ionized ring pool
    for (let i = 0; i < MAX_EMP_PULSES; i++) {
      const material = createEmpPulseMaterial();
      const mesh = new THREE.Mesh(this.unitPlaneXZ, material);
      mesh.position.y = 0.22;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      this.scene.add(mesh);

      const wallMat = new THREE.MeshBasicMaterial({
        color: 0x7aefff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const wallMesh = new THREE.Mesh(this.empWallGeom, wallMat);
      wallMesh.position.y = 0.36;
      wallMesh.visible = false;
      wallMesh.frustumCulled = false;
      wallMesh.renderOrder = 4;
      this.scene.add(wallMesh);

      this.empPulsePool.push({ mesh, material, wallMesh, wallMat });
    }

    // Pre-allocated 3D Melee Crescent Slash pool (6 meshes, zero per-frame allocations)
    for (let i = 0; i < MAX_MELEE_SLASHES; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xc9df42,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.meleeCrescentGeom, material);
      mesh.position.y = 1.15;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.meleeSlashPool.push({ mesh, material });
    }

    // Pre-allocated Tesla Lightning Bolt pool (16 meshes, zero per-frame allocations)
    for (let i = 0; i < MAX_LIGHTNING_BOLTS; i++) {
      const material = createLightningBoltMaterial();
      const mesh = new THREE.Mesh(this.unitPlaneXZ, material);
      mesh.position.y = 0.85;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.scene.add(mesh);
      this.lightningBoltPool.push({ mesh, material });
    }

    // Pre-allocated 3D APS Micro-Interceptor Pod pool (5 meshes)
    const podChassisGeom = new THREE.BoxGeometry(0.46, 0.16, 0.54);
    const podCowlGeom = new THREE.BoxGeometry(0.28, 0.10, 0.34);
    const podOpticGeom = new THREE.BoxGeometry(0.24, 0.07, 0.08);
    const podFinGeom = new THREE.BoxGeometry(0.14, 0.05, 0.28);
    this.sharedBladeGeoms.push(podChassisGeom, podCowlGeom, podOpticGeom, podFinGeom);

    const podHullMat = new THREE.MeshStandardMaterial({
      color: 0x363e45,
      metalness: 0.85,
      roughness: 0.28,
    });
    const podOpticMat = new THREE.MeshStandardMaterial({
      color: 0xc9df42,
      emissive: 0xc9df42,
      emissiveIntensity: 1.75,
      metalness: 0.3,
      roughness: 0.2,
    });
    this.sharedBladeMats.push(podHullMat, podOpticMat);

    for (let i = 0; i < MAX_ORBITAL_BLADES; i++) {
      const group = new THREE.Group();
      const chassis = new THREE.Mesh(podChassisGeom, podHullMat);
      const cowl = new THREE.Mesh(podCowlGeom, podHullMat);
      cowl.position.set(0, 0.11, -0.02);
      const optic = new THREE.Mesh(podOpticGeom, podOpticMat);
      optic.position.set(0, 0.02, 0.26);
      const finL = new THREE.Mesh(podFinGeom, podHullMat);
      finL.position.set(-0.28, 0.02, -0.08);
      finL.rotation.z = 0.25;
      const finR = new THREE.Mesh(podFinGeom, podHullMat);
      finR.position.set(0.28, 0.02, -0.08);
      finR.rotation.z = -0.25;
      group.add(chassis, cowl, optic, finL, finR);
      group.position.y = 1.02;
      group.visible = false;
      this.scene.add(group);
      this.orbitalBladePool.push(group);
    }

    // Pre-allocated JDAM Airstrike Missile & Volumetric Fireball Dome pool (8 slots)
    const missileBodyGeom = new THREE.CylinderGeometry(0.16, 0.18, 1.35, 10);
    const missileConeGeom = new THREE.ConeGeometry(0.16, 0.52, 10);
    const missileFinGeom = new THREE.BoxGeometry(0.50, 0.32, 0.04);
    const meteorTrailGeom = new THREE.ConeGeometry(0.24, 3.4, 10);
    const meteorDomeGeom = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.sharedMeteorGeoms.push(
      missileBodyGeom,
      missileConeGeom,
      missileFinGeom,
      meteorTrailGeom,
      meteorDomeGeom
    );

    const missileBodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b444b,
      metalness: 0.85,
      roughness: 0.28,
    });
    const missileTipMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff4510,
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.3,
    });
    this.sharedMeteorMats.push(missileBodyMat, missileTipMat);

    // Shared 3D Flame geometries & materials for burning enemies
    this.sharedFlameGeom = new THREE.ConeGeometry(0.32, 0.95, 7);
    this.sharedFlameGeom.translate(0, 0.45, 0);
    this.sharedFlameOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff5a14,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.sharedFlameInnerMat = new THREE.MeshBasicMaterial({
      color: 0xffd95e,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    for (let i = 0; i < MAX_METEORS; i++) {
      const fallGroup = new THREE.Group();
      const body = new THREE.Mesh(missileBodyGeom, missileBodyMat);
      const tip = new THREE.Mesh(missileConeGeom, missileTipMat);
      tip.position.y = -0.92;
      tip.rotation.x = Math.PI;
      const finA = new THREE.Mesh(missileFinGeom, missileBodyMat);
      finA.position.y = 0.48;
      const finB = new THREE.Mesh(missileFinGeom, missileBodyMat);
      finB.position.y = 0.48;
      finB.rotation.y = Math.PI * 0.5;
      fallGroup.add(body, tip, finA, finB);
      fallGroup.visible = false;
      this.scene.add(fallGroup);

      const trailMat = new THREE.MeshBasicMaterial({
        color: 0xff8c30,
        transparent: true,
        opacity: 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const trailMesh = new THREE.Mesh(meteorTrailGeom, trailMat);
      trailMesh.visible = false;
      trailMesh.frustumCulled = false;
      this.scene.add(trailMesh);

      const domeMat = createFireballExplosionMaterial();
      const domeMesh = new THREE.Mesh(meteorDomeGeom, domeMat);
      domeMesh.visible = false;
      domeMesh.frustumCulled = false;
      domeMesh.renderOrder = 6;
      this.scene.add(domeMesh);

      const ringMat = createTelegraphRingMaterial(0xff6b24);
      const ringMesh = new THREE.Mesh(this.unitPlaneXZ, ringMat);
      ringMesh.position.y = 0.08;
      ringMesh.visible = false;
      ringMesh.frustumCulled = false;
      ringMesh.renderOrder = 3;
      this.scene.add(ringMesh);

      this.meteorPool.push({
        fallGroup,
        trailMesh,
        trailMat,
        domeMesh,
        domeMat,
        ringMesh,
        ringMat,
      });
    }

    // 11. Instanced VFX Meshes (Shells, Sparks, Wet Ichor, Smoke Puffs)
    const shellGeom = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 6);
    shellGeom.rotateZ(Math.PI * 0.5);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xd9a841,
      metalness: 0.85,
      roughness: 0.25,
    });
    this.shellInstanced = new THREE.InstancedMesh(shellGeom, shellMat, MAX_SHELLS);
    this.shellInstanced.count = 0;
    this.shellInstanced.frustumCulled = false;
    this.scene.add(this.shellInstanced);

    const sparkGeom = new THREE.BoxGeometry(0.075, 0.075, 0.52);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.sparkInstanced = new THREE.InstancedMesh(sparkGeom, sparkMat, MAX_SPARKS);
    this.sparkInstanced.count = 0;
    this.sparkInstanced.frustumCulled = false;
    this.sparkInstanced.renderOrder = 4;
    this.scene.add(this.sparkInstanced);

    const ichorGeom = new THREE.SphereGeometry(0.14, 6, 5);
    const ichorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.1,
    });
    this.ichorInstanced = new THREE.InstancedMesh(ichorGeom, ichorMat, MAX_ICHOR_DROPLETS);
    this.ichorInstanced.count = 0;
    this.ichorInstanced.frustumCulled = false;
    this.scene.add(this.ichorInstanced);

    const smokeGeom = new THREE.PlaneGeometry(0.95, 0.95);
    const smokeMat = new THREE.MeshBasicMaterial({
      map: this.softParticleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.smokeInstanced = new THREE.InstancedMesh(smokeGeom, smokeMat, MAX_SMOKE_PUFFS);
    this.smokeInstanced.count = 0;
    this.smokeInstanced.frustumCulled = false;
    this.smokeInstanced.renderOrder = 3;
    this.scene.add(this.smokeInstanced);

    // Initial sizing
    const rect = webglCanvas.getBoundingClientRect();
    this.resize(rect.width || DEFAULT_ARENA_W, rect.height || DEFAULT_ARENA_H);

    // Pre-compile WebGL2 shaders up front to eliminate first-frame / first-shot shader stutter
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // Non-fatal on restricted WebGL contexts
    }
  }

  private createCombatEnvMap(): THREE.WebGLRenderTarget {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0d1213);

    const geos: THREE.BufferGeometry[] = [];
    const mats: THREE.Material[] = [];

    const addPanel = (
      color: number,
      w: number,
      h: number,
      pos: [number, number, number]
    ) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
      geos.push(geo);
      mats.push(mat);
    };

    // Cool overcast sky zenith panel
    addPanel(0x9ab2be, 12, 6, [-3.0, 6.0, -3.5]);
    // Signature tactical olive-chartreuse rim bounce
    addPanel(0xa2bf42, 7, 5, [5.0, 2.8, 3.0]);
    // Warm amber distant firelight horizon bounce
    addPanel(0xc88a36, 7, 3.5, [-5.2, 1.2, 3.2]);
    // Soft slate fill card
    addPanel(0x36444a, 10, 4.5, [2.5, 3.5, -4.5]);

    const envRT = pmrem.fromScene(envScene, 0.04);
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    pmrem.dispose();
    return envRT;
  }

  private configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number): void {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
  }

  private createTracerSubPool(
    count: number,
    colorCore: number,
    colorGlow: number
  ): TracerPoolSlot[] {
    const slots: TracerPoolSlot[] = [];
    for (let i = 0; i < count; i++) {
      const material = createTracerMaterial(colorCore, colorGlow);
      const mesh = new THREE.Mesh(this.tracerGeom, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      slots.push({ mesh, material });
    }
    return slots;
  }

  private buildEnvironment(): void {
    const arenaWorldW = DEFAULT_ARENA_W * SCALE; // 39
    const arenaWorldH = DEFAULT_ARENA_H * SCALE; // 69
    const halfW = arenaWorldW * 0.5; // 19.5
    const halfH = arenaWorldH * 0.5; // 34.5

    // 1. Expansive PBR Ground Plane (64 x 96+ extends cleanly past perimeter walls — seamless fallback)
    const groundGeom = new THREE.PlaneGeometry(76, 108);
    groundGeom.rotateX(-Math.PI * 0.5);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTextures.map,
      bumpMap: this.groundTextures.bumpMap,
      bumpScale: 0.24,
      roughnessMap: this.groundTextures.roughnessMap,
      roughness: 0.92,
      metalness: 0.06,
    });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 1b. Dedicated Baked Sector Map Arena Floor (39.6 x 69.6 at Y = 0.01)
    const bakedFloorGeom = new THREE.PlaneGeometry(39.6, 69.6);
    bakedFloorGeom.rotateX(-Math.PI * 0.5);
    this.bakedFloorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      bumpMap: this.groundTextures.bumpMap,
      bumpScale: 0.12,
      roughnessMap: this.groundTextures.roughnessMap,
      roughness: 0.78,
      metalness: 0.08,
    });
    this.bakedFloorMesh = new THREE.Mesh(bakedFloorGeom, this.bakedFloorMat);
    this.bakedFloorMesh.position.y = 0.01;
    this.bakedFloorMesh.receiveShadow = true;
    this.bakedFloorMesh.visible = false; // Revealed seamlessly once baked sector texture loads
    this.scene.add(this.bakedFloorMesh);

    // 2. Subtle Tactical Sector Boundary Strips & Grid Markings
    const stripMat = new THREE.MeshBasicMaterial({
      color: 0xa6813a,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const stripThickness = 0.22;
    const northStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(arenaWorldW, stripThickness).rotateX(-Math.PI * 0.5),
      stripMat
    );
    northStrip.position.set(0, 0.018, -halfH + 0.15);
    this.scene.add(northStrip);

    const southStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(arenaWorldW, stripThickness).rotateX(-Math.PI * 0.5),
      stripMat
    );
    southStrip.position.set(0, 0.018, halfH - 0.15);
    this.scene.add(southStrip);

    const westStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(stripThickness, arenaWorldH).rotateX(-Math.PI * 0.5),
      stripMat
    );
    westStrip.position.set(-halfW + 0.15, 0.018, 0);
    this.scene.add(westStrip);

    const eastStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(stripThickness, arenaWorldH).rotateX(-Math.PI * 0.5),
      stripMat
    );
    eastStrip.position.set(halfW - 0.15, 0.018, 0);
    this.scene.add(eastStrip);

    // Faint tactical grid lines inside sector
    const gridMat = new THREE.LineBasicMaterial({
      color: 0x3b4749,
      transparent: true,
      opacity: 0.22,
    });
    const gridPts: number[] = [];
    for (let x = -13; x <= 13; x += 6.5) {
      gridPts.push(x, 0.014, -halfH, x, 0.014, halfH);
    }
    for (let z = -27; z <= 27; z += 9) {
      gridPts.push(-halfW, 0.014, z, halfW, 0.014, z);
    }
    const gridGeom = new THREE.BufferGeometry();
    gridGeom.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    this.scene.add(new THREE.LineSegments(gridGeom, gridMat));

    // 3. Low Concrete Perimeter Retaining Walls
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.concreteTextures.map,
      bumpMap: this.concreteTextures.bumpMap,
      bumpScale: 0.16,
      color: 0x7e8380,
      roughness: 0.88,
      metalness: 0.08,
    });
    const wallHeight = 1.15;
    const wallThick = 1.2;

    const createWall = (w: number, h: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      m.position.set(x, h * 0.5, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    };

    // North & South retaining curbs
    createWall(arenaWorldW + wallThick * 2, wallHeight, wallThick, 0, -halfH - wallThick * 0.5);
    createWall(arenaWorldW + wallThick * 2, wallHeight * 0.72, wallThick, 0, halfH + wallThick * 0.5);
    // West & East retaining curbs
    createWall(wallThick, wallHeight, arenaWorldH, -halfW - wallThick * 0.5, 0);
    createWall(wallThick, wallHeight, arenaWorldH, halfW + wallThick * 0.5, 0);

    // 4. Corner Tactical Stanchion Beacons (dim amber warning lenses)
    const postGeom = new THREE.BoxGeometry(0.65, 2.2, 0.65);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x393f40,
      roughness: 0.72,
      metalness: 0.42,
    });
    const lensGeom = new THREE.SphereGeometry(0.24, 10, 8);
    const corners: [number, number][] = [
      [-halfW - 0.55, -halfH - 0.55],
      [ halfW + 0.55, -halfH - 0.55],
      [-halfW - 0.55,  halfH + 0.55],
      [ halfW + 0.55,  halfH + 0.55],
    ];

    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeom, postMat);
      post.position.set(cx, 1.1, cz);
      post.castShadow = true;
      post.receiveShadow = true;
      this.scene.add(post);

      const lensMat = new THREE.MeshStandardMaterial({
        color: 0xd98e2b,
        emissive: 0xff9b26,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      this.beaconMaterials.push(lensMat);
      const lens = new THREE.Mesh(lensGeom, lensMat);
      lens.position.set(cx, 2.35, cz);
      this.scene.add(lens);
    }

    // 5. Subtle Warm Hangar / Perimeter Accent PointLight (Upper-Right Rim Contrast)
    this.perimeterAccentLight = new THREE.PointLight(0xffa438, 10, 24, 1.5);
    this.perimeterAccentLight.position.set(17.5, 3.8, -22.0);
    this.scene.add(this.perimeterAccentLight);

    // 6. North Perimeter Horizon Silhouettes (Z = -35.2): Concrete Bunker Watchtower & Stadium Floodlights
    const bunkerMat = new THREE.MeshStandardMaterial({
      map: this.concreteTextures.map,
      bumpMap: this.concreteTextures.bumpMap,
      bumpScale: 0.2,
      color: 0x5c646d,
      roughness: 0.9,
      metalness: 0.08,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x262c33,
      roughness: 0.62,
      metalness: 0.55,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xcbd8e6,
      roughness: 0.85,
      metalness: 0.04,
    });

    // Concrete Bunker Watchtower at (X = 9.5, Z = -35.2)
    const towerGroup = new THREE.Group();
    towerGroup.position.set(9.5, 0, -35.2);

    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 4.4), bunkerMat);
    towerBase.position.set(0, 1.2, 0);
    towerBase.castShadow = true;
    towerBase.receiveShadow = true;
    towerGroup.add(towerBase);

    const towerShaft = new THREE.Mesh(new THREE.BoxGeometry(3.8, 5.2, 3.4), bunkerMat);
    towerShaft.position.set(0, 5.0, 0);
    towerShaft.castShadow = true;
    towerShaft.receiveShadow = true;
    towerGroup.add(towerShaft);

    // Corner concrete buttress ribs
    for (const sx of [-1.85, 1.85]) {
      for (const sz of [-1.6, 1.6]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.4, 0.45), bunkerMat);
        rib.position.set(sx, 3.7, sz);
        rib.castShadow = true;
        rib.receiveShadow = true;
        towerGroup.add(rib);
      }
    }

    // Overhanging armored observation deck
    const deckLower = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.9, 4.6), bunkerMat);
    deckLower.position.set(0, 7.95, 0);
    deckLower.castShadow = true;
    deckLower.receiveShadow = true;
    towerGroup.add(deckLower);

    // Dark recessed observation slit + subtle warm amber interior glow
    const slitCore = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.72, 3.9), darkSteelMat);
    slitCore.position.set(0, 8.75, 0);
    slitCore.castShadow = true;
    towerGroup.add(slitCore);

    const slitGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffa642,
      emissive: 0xff8b24,
      emissiveIntensity: 1.55,
      roughness: 0.3,
    });
    const slitGlow = new THREE.Mesh(new THREE.BoxGeometry(4.82, 0.22, 0.14), slitGlowMat);
    slitGlow.position.set(0, 8.72, 1.98);
    towerGroup.add(slitGlow);

    // Blast roof + snow drift cap + comms antenna with blinking amber warning beacon
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.75, 5.0), bunkerMat);
    roofSlab.position.set(0, 9.48, 0);
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;
    towerGroup.add(roofSlab);

    const roofSnow = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.18, 4.8), snowCapMat);
    roofSnow.position.set(0, 9.94, 0);
    roofSnow.receiveShadow = true;
    towerGroup.add(roofSnow);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 3.6, 6), darkSteelMat);
    antenna.position.set(1.6, 11.6, -0.6);
    towerGroup.add(antenna);

    const towerBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff5a2b,
      emissive: 0xff461a,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    this.beaconMaterials.push(towerBeaconMat);
    const towerBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), towerBeaconMat);
    towerBeacon.position.set(1.6, 13.45, -0.6);
    towerGroup.add(towerBeacon);

    this.scene.add(towerGroup);

    // 2 Tall Military Stadium Floodlight Poles at (X = -8, Z = -35.2) and (X = 15, Z = -35.2)
    const ledHeadMat = new THREE.MeshStandardMaterial({
      color: 0xf0f8ff,
      emissive: 0xd8eeff,
      emissiveIntensity: 3.2,
      roughness: 0.15,
    });
    const ledHaloMat = new THREE.MeshBasicMaterial({
      map: this.softParticleTex,
      color: 0xcce8ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const floodlightXs = [-8, 15];
    for (const fx of floodlightXs) {
      const poleGroup = new THREE.Group();
      poleGroup.position.set(fx, 0, -35.2);

      const footing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.3, 1.4), bunkerMat);
      footing.position.set(0, 0.65, 0);
      footing.castShadow = true;
      footing.receiveShadow = true;
      poleGroup.add(footing);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 12.2, 8), darkSteelMat);
      mast.position.set(0, 6.8, 0);
      mast.castShadow = true;
      mast.receiveShadow = true;
      poleGroup.add(mast);

      // Upper steel crossbar rack tilted slightly toward the courtyard
      const rack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 0.42), darkSteelMat);
      rack.position.set(0, 12.6, 0.35);
      rack.rotation.x = 0.28;
      rack.castShadow = true;
      poleGroup.add(rack);

      // Bank of 3 cold-white LED floodlight heads
      for (const lx of [-1.1, 0, 1.1]) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.45), darkSteelMat);
        housing.position.set(lx, 12.72, 0.48);
        housing.rotation.x = 0.36;
        poleGroup.add(housing);

        const face = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 0.08), ledHeadMat);
        face.position.set(lx, 12.66, 0.72);
        face.rotation.x = 0.36;
        poleGroup.add(face);
      }

      // Soft atmospheric halo around LED bank
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), ledHaloMat);
      halo.position.set(0, 12.6, 0.95);
      halo.renderOrder = 4;
      poleGroup.add(halo);

      // Cold-white atmospheric rim pool illuminating the north snow perimeter
      const rimPool = new THREE.PointLight(0xcbe6ff, 14, 28, 1.5);
      rimPool.position.set(0, 11.2, 2.8);
      poleGroup.add(rimPool);

      this.scene.add(poleGroup);
    }
  }

  /**
   * Lazily loads and activates the unified Snow-Ash baked sector map for the current wave band:
   * - Sector 0 (Waves 1-10, 31-40...): Snow Perimeter
   * - Sector 1 (Waves 11-20, 41-50...): Snow Airfield
   * - Sector 2 (Waves 21-30, 51-60...): Snow Bunker
   */
  private syncSectorMap(wave: number): void {
    const sectorIndex = Math.floor((Math.max(1, wave) - 1) / 10) % 3;
    if (sectorIndex === this.activeSectorIndex) return;
    this.activeSectorIndex = sectorIndex;

    const cached = this.sectorTextures[sectorIndex];
    if (cached) {
      this.bakedFloorMat.map = cached;
      this.bakedFloorMat.needsUpdate = true;
      this.bakedFloorMesh.visible = true;
      return;
    }

    // Keep procedural ground visible cleanly while loading or if previously failed
    if (this.sectorFailed[sectorIndex]) {
      this.bakedFloorMesh.visible = false;
      return;
    }

    const url = SECTOR_MAP_URLS[sectorIndex];
    const maxAniso = Math.min(
      this.isMobile ? 2 : 4,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    // Zero first-frame texture stutter: synchronously build texture if already decoded in preloader
    const preloadedImg = PRELOADED_IMAGES.get(url);
    if (preloadedImg && preloadedImg.naturalWidth > 0) {
      const tex = new THREE.Texture(preloadedImg);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      this.sectorTextures[sectorIndex] = tex;
      this.bakedFloorMat.map = tex;
      this.bakedFloorMat.needsUpdate = true;
      this.bakedFloorMesh.visible = true;
      return;
    }

    if (this.sectorLoading[sectorIndex]) return;
    this.sectorLoading[sectorIndex] = true;

    this.sectorTextureLoader.load(
      url,
      (tex) => {
        this.sectorLoading[sectorIndex] = false;
        if (this.destroyed) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.needsUpdate = true;
        this.sectorTextures[sectorIndex] = tex;

        if (this.activeSectorIndex === sectorIndex) {
          this.bakedFloorMat.map = tex;
          this.bakedFloorMat.needsUpdate = true;
          this.bakedFloorMesh.visible = true;
        }
      },
      undefined,
      () => {
        this.sectorLoading[sectorIndex] = false;
        this.sectorFailed[sectorIndex] = true;
        if (this.activeSectorIndex === sectorIndex) {
          this.bakedFloorMesh.visible = false;
        }
      }
    );
  }

  /**
   * Builds a grounded, recognizable 3D Burning Armored Tank Wreck at (-14.5, 0, -22.0)
   * with sloped armored hull, dual track sponsons + roadwheels, angled turret (~25 deg right)
   * with long gun barrel pointing across the snowy courtyard, charred scorch base,
   * roaring multi-layered additive flames, rising glowing embers, dark billowing smoke puffs,
   * and a flickering warm amber-orange PointLight (intensity 24..36, distance 38).
   */
  private buildBurningWreck(): void {
    const wreckGroup = new THREE.Group();
    wreckGroup.position.set(WRECK_POS_X, 0, WRECK_POS_Z);

    const hullArmorMat = new THREE.MeshStandardMaterial({
      color: 0x303638,
      roughness: 0.74,
      metalness: 0.48,
    });
    const charredArmorMat = new THREE.MeshStandardMaterial({
      color: 0x202225,
      roughness: 0.84,
      metalness: 0.36,
    });
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x17181a,
      roughness: 0.92,
      metalness: 0.25,
    });
    const barrelSteelMat = new THREE.MeshStandardMaterial({
      color: 0x282d31,
      roughness: 0.56,
      metalness: 0.64,
    });
    this.wreckCoreMat = new THREE.MeshStandardMaterial({
      color: 0xff701a,
      emissive: 0xff5a12,
      emissiveIntensity: 2.8,
      roughness: 0.32,
      metalness: 0.1,
    });

    // Ground charred scorch base underneath the tank wreck
    const scorchMat = new THREE.MeshStandardMaterial({
      map: this.scorchDecalTex,
      transparent: true,
      opacity: 0.9,
      roughness: 0.95,
      metalness: 0.0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const scorchPlane = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6).rotateX(-Math.PI * 0.5), scorchMat);
    scorchPlane.position.y = 0.024;
    scorchPlane.receiveShadow = true;
    wreckGroup.add(scorchPlane);

    // Tank root angled slightly toward the snowy courtyard
    const tankRoot = new THREE.Group();
    tankRoot.rotation.y = 0.32;
    wreckGroup.add(tankRoot);

    // Heavy armored lower chassis hull
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 6.2), hullArmorMat);
    lowerHull.position.set(0, 0.82, 0);
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    tankRoot.add(lowerHull);

    // Sloped upper glacis armor plate (front)
    const glacis = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.32, 1.95), charredArmorMat);
    glacis.position.set(0, 1.24, 2.35);
    glacis.rotation.x = 0.38;
    glacis.castShadow = true;
    glacis.receiveShadow = true;
    tankRoot.add(glacis);

    // Rear engine deck & charred exhaust louvers
    const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.36, 2.2), charredArmorMat);
    engineDeck.position.set(0, 1.42, -1.85);
    engineDeck.castShadow = true;
    engineDeck.receiveShadow = true;
    tankRoot.add(engineDeck);

    // Dual armored track sponsons + 5 cylindrical roadwheels per side
    const wheelGeom = new THREE.CylinderGeometry(0.42, 0.42, 0.52, 10);
    wheelGeom.rotateZ(Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const sponsonX = side * 2.02;

      const trackBand = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 6.5), trackMat);
      trackBand.position.set(sponsonX, 0.48, 0);
      trackBand.castShadow = true;
      trackBand.receiveShadow = true;
      tankRoot.add(trackBand);

      // Armored side skirt over tracks
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 6.35), hullArmorMat);
      skirt.position.set(side * 2.48, 0.86, 0);
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      tankRoot.add(skirt);

      for (let w = 0; w < 5; w++) {
        const wz = -2.35 + w * 1.175;
        const wheel = new THREE.Mesh(wheelGeom, charredArmorMat);
        wheel.position.set(sponsonX + side * 0.22, 0.42, wz);
        wheel.castShadow = true;
        wheel.receiveShadow = true;
        tankRoot.add(wheel);
      }
    }

    // Angled Turret rotated ~25° right relative to hull, pointing gun barrel across the snowy courtyard
    const turretGroup = new THREE.Group();
    turretGroup.position.set(0, 1.48, 0.22);
    turretGroup.rotation.y = 0.44; // ~25° right into the courtyard sightline
    tankRoot.add(turretGroup);

    const turretBody = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.96, 3.15), hullArmorMat);
    turretBody.position.set(0, 0.46, -0.1);
    turretBody.castShadow = true;
    turretBody.receiveShadow = true;
    turretGroup.add(turretBody);

    // Sloped turret cheek armor blocks
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.82, 1.45), charredArmorMat);
      cheek.position.set(side * 1.32, 0.44, 0.72);
      cheek.rotation.y = side * -0.26;
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      turretGroup.add(cheek);
    }

    // Commander cupola + blown-open hatch
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.28, 10), charredArmorMat);
    cupola.position.set(-0.52, 1.06, -0.35);
    cupola.castShadow = true;
    cupola.receiveShadow = true;
    turretGroup.add(cupola);

    const hatchLid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), hullArmorMat);
    hatchLid.position.set(-0.88, 1.34, -0.52);
    hatchLid.rotation.z = 1.18;
    hatchLid.castShadow = true;
    hatchLid.receiveShadow = true;
    turretGroup.add(hatchLid);

    // Gun mantlet + long armored main cannon barrel + fume extractor + muzzle brake
    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.85), charredArmorMat);
    mantlet.position.set(0, 0.48, 1.58);
    mantlet.castShadow = true;
    mantlet.receiveShadow = true;
    turretGroup.add(mantlet);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 4.9, 10), barrelSteelMat);
    barrel.rotation.x = Math.PI * 0.5 - 0.06;
    barrel.position.set(0, 0.62, 4.05);
    barrel.castShadow = true;
    barrel.receiveShadow = true;
    turretGroup.add(barrel);

    const fumeExtractor = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.95, 10), charredArmorMat);
    fumeExtractor.rotation.x = Math.PI * 0.5 - 0.06;
    fumeExtractor.position.set(0, 0.61, 3.85);
    fumeExtractor.castShadow = true;
    turretGroup.add(fumeExtractor);

    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.58), charredArmorMat);
    muzzleBrake.position.set(0, 0.76, 6.45);
    muzzleBrake.castShadow = true;
    turretGroup.add(muzzleBrake);

    // Glowing molten breach core peeking from the ruptured engine deck & turret ring
    const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), this.wreckCoreMat);
    core.position.set(-0.25, 1.52, -1.25);
    core.scale.set(1.35, 0.68, 1.2);
    tankRoot.add(core);

    this.scene.add(wreckGroup);

    // Roaring multi-layered additive flickering flame billboards
    const flameGeom = new THREE.PlaneGeometry(1, 1);
    const flameConfigs: Array<{
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      color: number;
      phase: number;
      speed: number;
    }> = [
      { x: -0.45, y: 2.15, z: -1.15, w: 2.4, h: 3.3, color: 0xff6a14, phase: 0.0, speed: 12.2 },
      { x: -0.25, y: 1.95, z: -0.95, w: 1.65, h: 2.4, color: 0xffd564, phase: 1.5, speed: 16.4 },
      { x: -1.05, y: 1.85, z: -1.45, w: 1.9, h: 2.65, color: 0xff520e, phase: 3.1, speed: 13.6 },
      { x: 0.42, y: 2.35, z: -0.25, w: 1.85, h: 2.75, color: 0xff8d28, phase: 4.4, speed: 14.8 },
      { x: 0.15, y: 2.55, z: -0.85, w: 1.6, h: 2.95, color: 0xffae3a, phase: 2.3, speed: 11.4 },
      { x: -0.62, y: 2.68, z: -0.42, w: 1.35, h: 2.1, color: 0xffe48a, phase: 5.2, speed: 17.8 },
      { x: 0.85, y: 1.65, z: 0.55, w: 1.4, h: 1.95, color: 0xff6e18, phase: 0.9, speed: 14.1 },
    ];

    for (const cfg of flameConfigs) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.softParticleTex,
        color: cfg.color,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(flameGeom, mat);
      mesh.position.set(WRECK_POS_X + cfg.x, cfg.y, WRECK_POS_Z + cfg.z);
      mesh.renderOrder = 4;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.wreckFlames.push({
        mesh,
        material: mat,
        baseX: WRECK_POS_X + cfg.x,
        baseY: cfg.y,
        baseZ: WRECK_POS_Z + cfg.z,
        baseW: cfg.w,
        baseH: cfg.h,
        phase: cfg.phase,
        speed: cfg.speed,
      });
    }

    // Rising glowing orange ember particles
    this.wreckEmberPositions = new Float32Array(WRECK_EMBER_COUNT * 3);
    this.wreckEmberVelocities = new Float32Array(WRECK_EMBER_COUNT * 3);
    for (let i = 0; i < WRECK_EMBER_COUNT; i++) {
      this.wreckEmberPositions[i * 3] = WRECK_POS_X + (Math.random() - 0.5) * 3.4;
      this.wreckEmberPositions[i * 3 + 1] = 1.1 + Math.random() * 7.8;
      this.wreckEmberPositions[i * 3 + 2] = WRECK_POS_Z + (Math.random() - 0.5) * 3.4;

      this.wreckEmberVelocities[i * 3] = 0.55 + Math.random() * 0.95;
      this.wreckEmberVelocities[i * 3 + 1] = 1.65 + Math.random() * 1.95;
      this.wreckEmberVelocities[i * 3 + 2] = 0.3 + Math.random() * 0.65;
    }
    const emberGeom = new THREE.BufferGeometry();
    emberGeom.setAttribute('position', new THREE.BufferAttribute(this.wreckEmberPositions, 3));
    const emberMat = new THREE.PointsMaterial({
      map: this.softParticleTex,
      color: 0xffa038,
      size: 0.46,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
    });
    this.wreckEmberPoints = new THREE.Points(emberGeom, emberMat);
    this.wreckEmberPoints.renderOrder = 5;
    this.wreckEmberPoints.frustumCulled = false;
    this.scene.add(this.wreckEmberPoints);

    // Dark billowing soot smoke puffs
    const smokeGeom = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < WRECK_SMOKE_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.softParticleTex,
        color: 0x161515,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeom, mat);
      mesh.renderOrder = 3;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.wreckSmokeSlots.push({
        mesh,
        material: mat,
        phase: i / WRECK_SMOKE_COUNT,
        speed: 0.2 + (i % 4) * 0.035,
        driftX: 2.2 + (i % 4) * 0.45,
        driftZ: 1.0 + (i % 3) * 0.35,
      });
    }

    // Shadow-Casting Blazing Tank Fire PointLight (casts long radial shadows across arena!)
    this.fireLight = new THREE.PointLight(0xff8224, 78, 46, 1.5);
    this.fireLight.position.set(WRECK_POS_X + 1.2, 3.4, WRECK_POS_Z + 1.2);
    // PointLight cubemap shadows cost 6 extra scene passes/frame — enable on desktop only for silky 60fps on iPhone
    this.fireLight.castShadow = !this.isMobile;
    if (!this.isMobile) {
      this.fireLight.shadow.mapSize.set(512, 512);
      this.fireLight.shadow.bias = -0.0015;
      this.fireLight.shadow.camera.near = 0.8;
      this.fireLight.shadow.camera.far = 48;
    }
    this.scene.add(this.fireLight);

    // 2 Mid-Field Tactical Burning Road Flares / Fire Braziers at cover flanks
    const brazierPositions: Array<[number, number, number]> = [
      [14.5, 0, -4.0],
      [-14.5, 0, 12.0],
    ];
    const drumGeom = new THREE.CylinderGeometry(0.54, 0.58, 1.08, 10);
    const rimGeom = new THREE.TorusGeometry(0.54, 0.06, 6, 12);
    rimGeom.rotateX(Math.PI * 0.5);
    const coalGeom = new THREE.DodecahedronGeometry(0.42, 0);

    for (let b = 0; b < brazierPositions.length; b++) {
      const [bx, , bz] = brazierPositions[b];
      const brazierGroup = new THREE.Group();
      brazierGroup.position.set(bx, 0, bz);

      const drum = new THREE.Mesh(drumGeom, charredArmorMat);
      drum.position.y = 0.54;
      drum.castShadow = true;
      drum.receiveShadow = true;
      brazierGroup.add(drum);

      const rim = new THREE.Mesh(rimGeom, barrelSteelMat);
      rim.position.y = 1.08;
      rim.castShadow = true;
      brazierGroup.add(rim);

      const coals = new THREE.Mesh(coalGeom, this.wreckCoreMat);
      coals.position.y = 1.02;
      coals.scale.set(1.05, 0.52, 1.05);
      brazierGroup.add(coals);

      const bScorch = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI * 0.5),
        scorchMat
      );
      bScorch.position.y = 0.022;
      bScorch.receiveShadow = true;
      brazierGroup.add(bScorch);

      this.scene.add(brazierGroup);

      // Flickering layered flames on top of each brazier
      const bFlames: Array<{ w: number; h: number; y: number; color: number; speed: number; phase: number }> = [
        { w: 1.15, h: 1.75, y: 1.62, color: 0xff6b16, speed: 13.5, phase: b * 2.1 },
        { w: 0.78, h: 1.25, y: 1.48, color: 0xffd25e, speed: 17.2, phase: b * 2.1 + 1.4 },
      ];
      for (const bf of bFlames) {
        const fMat = new THREE.MeshBasicMaterial({
          map: this.softParticleTex,
          color: bf.color,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        const fMesh = new THREE.Mesh(flameGeom, fMat);
        fMesh.position.set(bx, bf.y, bz);
        fMesh.renderOrder = 4;
        fMesh.frustumCulled = false;
        this.scene.add(fMesh);
        this.wreckFlames.push({
          mesh: fMesh,
          material: fMat,
          baseX: bx,
          baseY: bf.y,
          baseZ: bz,
          baseW: bf.w,
          baseH: bf.h,
          phase: bf.phase,
          speed: bf.speed,
        });
      }

      // Warm ember sparks rising from brazier
      const bEmberCount = 14;
      const bEmberPos = new Float32Array(bEmberCount * 3);
      const bEmberVel = new Float32Array(bEmberCount * 3);
      for (let i = 0; i < bEmberCount; i++) {
        bEmberPos[i * 3] = bx + (Math.random() - 0.5) * 0.9;
        bEmberPos[i * 3 + 1] = 1.1 + Math.random() * 3.8;
        bEmberPos[i * 3 + 2] = bz + (Math.random() - 0.5) * 0.9;
        bEmberVel[i * 3] = 0.28 + Math.random() * 0.45;
        bEmberVel[i * 3 + 1] = 1.15 + Math.random() * 1.25;
        bEmberVel[i * 3 + 2] = 0.15 + Math.random() * 0.35;
      }
      const bEmberGeom = new THREE.BufferGeometry();
      bEmberGeom.setAttribute('position', new THREE.BufferAttribute(bEmberPos, 3));
      const bEmberMat = new THREE.PointsMaterial({
        map: this.softParticleTex,
        color: 0xff942e,
        size: 0.34,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false,
      });
      const bEmberPoints = new THREE.Points(bEmberGeom, bEmberMat);
      bEmberPoints.renderOrder = 5;
      bEmberPoints.frustumCulled = false;
      this.scene.add(bEmberPoints);

      // Strong local warm firelight pool (skip 2nd brazier PointLight on mobile to save GPU thermal budget)
      let bLight: THREE.PointLight | null = null;
      if (!this.isMobile || b === 0) {
        bLight = new THREE.PointLight(0xff731c, 42, 28, 1.55);
        bLight.position.set(bx, 2.25, bz);
        this.scene.add(bLight);
      }

      this.brazierLights.push({
        light: bLight,
        baseX: bx,
        baseZ: bz,
        phase: b * 2.7 + 0.8,
        emberPoints: bEmberPoints,
        emberPositions: bEmberPos,
        emberVelocities: bEmberVel,
      });
    }
  }

  private createPostRenderTarget(width: number, height: number): THREE.WebGLRenderTarget {
    const safeW = Math.max(2, width);
    const safeH = Math.max(2, height);
    const supportsHalfFloat =
      this.renderer.capabilities.isWebGL2 &&
      (this.renderer.extensions.has('EXT_color_buffer_float') ||
        this.renderer.extensions.has('EXT_color_buffer_half_float'));
    const filter = this.renderStyle === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter;

    return new THREE.WebGLRenderTarget(safeW, safeH, {
      minFilter: filter,
      magFilter: filter,
      format: THREE.RGBAFormat,
      type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
  }

  /**
   * Initializes the lightweight single-pass WebGL Post-Processing pipeline:
   * - Subtle HD-2D Hi-Bit pixel quantization (~1.65 CSS px) + 4x4 Bayer ordered shadow dither
   * - 4-tap luminance ink edge accent (~0.18 strength)
   * - 4-tap diagonal warm emissive bloom halo
   * - ACES filmic tone mapping + dual-tone moonlit-indigo / tungsten-amber grading + vignette
   */
  private initPostProcessing(): void {
    try {
      this.postScene = new THREE.Scene();
      this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      this.postMaterial = new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          uResolution: { value: new THREE.Vector2(DEFAULT_ARENA_W, DEFAULT_ARENA_H) },
          uTexelSize: { value: new THREE.Vector2(1 / DEFAULT_ARENA_W, 1 / DEFAULT_ARENA_H) },
          uPixelStep: { value: 1.65 },
          uExposure: { value: 1.15 },
          uPixelMode: { value: 1.0 },
          uLowQuality: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          precision highp float;
          uniform sampler2D tDiffuse;
          uniform vec2 uResolution;
          uniform vec2 uTexelSize;
          uniform float uPixelStep;
          uniform float uExposure;
          uniform float uPixelMode;
          uniform float uLowQuality;
          varying vec2 vUv;

          float luma(vec3 c) {
            return dot(c, vec3(0.2126, 0.7152, 0.0722));
          }

          vec3 acesFilmic(vec3 x) {
            const float a = 2.51;
            const float b = 0.03;
            const float c = 2.43;
            const float d = 0.59;
            const float e = 0.14;
            return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
          }

          float bayer4x4(vec2 cell) {
            int x = int(mod(cell.x, 4.0));
            int y = int(mod(cell.y, 4.0));
            int idx = y * 4 + x;
            if (idx == 0)  return 0.0  / 16.0;
            if (idx == 1)  return 8.0  / 16.0;
            if (idx == 2)  return 2.0  / 16.0;
            if (idx == 3)  return 10.0 / 16.0;
            if (idx == 4)  return 12.0 / 16.0;
            if (idx == 5)  return 4.0  / 16.0;
            if (idx == 6)  return 14.0 / 16.0;
            if (idx == 7)  return 6.0  / 16.0;
            if (idx == 8)  return 3.0  / 16.0;
            if (idx == 9)  return 11.0 / 16.0;
            if (idx == 10) return 1.0  / 16.0;
            if (idx == 11) return 9.0  / 16.0;
            if (idx == 12) return 15.0 / 16.0;
            if (idx == 13) return 7.0  / 16.0;
            if (idx == 14) return 13.0 / 16.0;
            return 5.0 / 16.0;
          }

          void main() {
            bool isPixel = uPixelMode > 0.5;
            vec2 stepUv = isPixel ? uTexelSize : (uPixelStep * uTexelSize);
            vec2 snappedUv = isPixel
              ? (floor(vUv * uResolution) + 0.5) * uTexelSize
              : (floor(vUv / stepUv) + 0.5) * stepUv;
            vec3 baseLin = texture2D(tDiffuse, snappedUv).rgb;

            // Warm Emissive Bloom Halo (skipped in lowQuality)
            vec3 hdr = baseLin;
            if (uLowQuality < 0.5) {
              vec2 bloomOff = stepUv * (isPixel ? 1.5 : 2.15);
              vec3 b0 = texture2D(tDiffuse, snappedUv + vec2( bloomOff.x,  bloomOff.y)).rgb;
              vec3 b1 = texture2D(tDiffuse, snappedUv + vec2(-bloomOff.x,  bloomOff.y)).rgb;
              vec3 b2 = texture2D(tDiffuse, snappedUv + vec2( bloomOff.x, -bloomOff.y)).rgb;
              vec3 b3 = texture2D(tDiffuse, snappedUv + vec2(-bloomOff.x, -bloomOff.y)).rgb;

              vec3 bloomSum =
                b0 * smoothstep(0.68, 1.38, luma(b0)) +
                b1 * smoothstep(0.68, 1.38, luma(b1)) +
                b2 * smoothstep(0.68, 1.38, luma(b2)) +
                b3 * smoothstep(0.68, 1.38, luma(b3));
              vec3 bloom = (bloomSum * 0.25);
              bloom = mix(bloom, bloom * vec3(1.12, 1.02, 0.90), 0.35);
              hdr += bloom * (isPixel ? 0.34 : 0.44);
            }

            // ACES Filmic Tone Mapping + Linear -> sRGB
            vec3 mapped = acesFilmic(hdr * uExposure);
            vec3 col = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));

            // Crisp Ink Edge Accent (4-tap neighbor gradient; stronger & 1-texel crisp in 2.5D Pixel mode)
            vec3 cL = pow(max(acesFilmic(texture2D(tDiffuse, snappedUv + vec2(-stepUv.x, 0.0)).rgb * uExposure), vec3(0.0)), vec3(1.0 / 2.2));
            vec3 cR = pow(max(acesFilmic(texture2D(tDiffuse, snappedUv + vec2( stepUv.x, 0.0)).rgb * uExposure), vec3(0.0)), vec3(1.0 / 2.2));
            vec3 cU = pow(max(acesFilmic(texture2D(tDiffuse, snappedUv + vec2(0.0,  stepUv.y)).rgb * uExposure), vec3(0.0)), vec3(1.0 / 2.2));
            vec3 cD = pow(max(acesFilmic(texture2D(tDiffuse, snappedUv + vec2(0.0, -stepUv.y)).rgb * uExposure), vec3(0.0)), vec3(1.0 / 2.2));
            float gradL = abs(luma(cL) - luma(cR)) + abs(luma(cU) - luma(cD));
            float gradC = length(cL - cR) + length(cU - cD);
            float grad = max(gradL, gradC * 0.72);
            float edge = isPixel ? smoothstep(0.11, 0.34, grad) : smoothstep(0.09, 0.30, grad);
            col = mix(col, vec3(0.045, 0.055, 0.065), edge * (isPixel ? 0.48 : 0.18));

            // 4x4 Bayer Ordered Dither + Stepped Palette Quantization in 2.5D Pixel Mode
            float lum = luma(col);
            if (isPixel) {
              vec2 pixCoord = floor(vUv * uResolution);
              float dither = (bayer4x4(pixCoord) - 0.5) * 0.065;
              col = clamp(col + dither, 0.0, 1.0);
              col = floor(col * 22.0 + 0.5) / 22.0;
            } else {
              float shadowMidMask = smoothstep(0.02, 0.18, lum) * (1.0 - smoothstep(0.28, 0.54, lum));
              float dither = (bayer4x4(floor(gl_FragCoord.xy / max(1.0, uPixelStep))) - 0.5) * 0.045;
              col = clamp(col + dither * shadowMidMask, 0.0, 1.0);
            }

            // Dual-Tone Filmic Color Grading (moonlit slate-indigo shadows + warm tungsten highlights)
            float shadowWeight = 1.0 - smoothstep(0.04, 0.46, lum);
            float highWeight = smoothstep(0.52, 0.96, lum);
            col += vec3(0.014, 0.024, 0.048) * shadowWeight;
            col += vec3(0.032, 0.017, -0.008) * highWeight;

            // Subtle Cinematic Vignette
            vec2 centered = vUv * 2.0 - 1.0;
            float dist = length(centered * vec2(0.95, 0.85));
            float vig = 1.0 - smoothstep(0.62, 1.32, dist) * 0.22;
            col *= vig;

            gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
          }
        `,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });

      const quadGeom = new THREE.PlaneGeometry(2, 2);
      this.postQuad = new THREE.Mesh(quadGeom, this.postMaterial);
      this.postQuad.frustumCulled = false;
      this.postScene.add(this.postQuad);

      this.postRT = this.createPostRenderTarget(DEFAULT_ARENA_W, DEFAULT_ARENA_H);
      this.postEnabled = true;
    } catch {
      this.postEnabled = false;
      this.postRT = null;
    }
  }

  private createDustField(): {
    points: THREE.Points;
    positions: Float32Array;
    velocities: Float32Array;
  } {
    const count = this.activeDustCount;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 52;
      positions[i * 3 + 1] = 0.5 + Math.random() * 25.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 84;

      const isEmber = i % 9 === 0 && positions[i * 3 + 1] < 11.0;
      if (isEmber) {
        // Faint glowing windblown warm ember
        velocities[i * 3] = 1.9 + Math.random() * 1.2;
        velocities[i * 3 + 1] = 0.2 + Math.random() * 0.42;
        velocities[i * 3 + 2] = 0.85 + Math.random() * 0.6;
        c.setHex(Math.random() < 0.5 ? 0xff9434 : 0xffb85e);
      } else {
        // Crisp multi-depth falling moonlit snowflake / ash flake (foreground lens to ground)
        velocities[i * 3] = 1.25 + Math.random() * 1.15;
        velocities[i * 3 + 1] = -(1.15 + Math.random() * 1.45);
        velocities[i * 3 + 2] = 0.55 + Math.random() * 0.7;
        c.setHex(Math.random() < 0.65 ? 0xe6f0fc : 0xb4c7dc);
      }

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      map: this.softParticleTex,
      color: 0xffffff,
      vertexColors: true,
      size: 0.48,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geom, mat);
    points.frustumCulled = false;
    return { points, positions, velocities };
  }

  private toWorldX(lx: number, arenaW: number): number {
    return (lx - arenaW * 0.5) * SCALE;
  }

  private toWorldZ(ly: number, arenaH: number): number {
    return (ly - arenaH * 0.5) * SCALE;
  }

  /**
   * Calibrates the dynamic low-angle 3/4 action chase camera for portrait (390x844)
   * and desktop viewports: FOV 46, baseCamY ~ 28 on portrait so ~26-32 world units
   * frame the operator with a sweeping downrange sightline toward incoming threats.
   */
  private calibrateCamera(width: number, height: number): void {
    const aspect = Math.max(0.25, width / Math.max(1, height));
    this.camera.aspect = aspect;
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();

    // Portrait 390x844 (~0.46 aspect) sits cleanly at 28; wider viewports gently lower to preserve framing
    this.baseCamY = aspect <= 0.65 ? 28 : clamp(28 - (aspect - 0.65) * 4.5, 23.5, 28);

    // Crisp dark indigo night fog tuned for low-angle 3/4 sightline depth
    this.fog.density = 0.0068;

    if (!this.camInitialized) {
      this.camPosY = this.baseCamY;
      this.camera.position.set(this.camPosX, this.camPosY, this.camPosZ);
      this.camera.lookAt(this.camLookX, 0.4, this.camLookZ);
      this.camera.updateMatrixWorld(true);
    }
  }

  public resize(width: number, height: number): void {
    if (this.destroyed) return;
    const cssW = Math.max(1, Math.round(width));
    const cssH = Math.max(1, Math.round(height));
    const dpr = this.isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const overlayDpr = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);

    this.cssWidth = cssW;
    this.cssHeight = cssH;
    this.dpr = dpr;
    this.overlayDpr = overlayDpr;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(cssW, cssH, false);

    const overlayTargetW = Math.round(cssW * overlayDpr);
    const overlayTargetH = Math.round(cssH * overlayDpr);
    if (this.overlayCanvas.width !== overlayTargetW || this.overlayCanvas.height !== overlayTargetH) {
      this.overlayCanvas.width = overlayTargetW;
      this.overlayCanvas.height = overlayTargetH;
    }

    if (this.postEnabled && this.postRT) {
      this.syncPostTargetSize();
    }

    this.calibrateCamera(cssW, cssH);
  }

  /**
   * Raycasts a screen client point onto the 3D ground plane Y = 0 and maps it
   * back into logical arena coordinates (0..arenaW, 0..arenaH).
   */
  public screenToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.webglCanvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;

    this._ndc.set((localX / w) * 2 - 1, -(localY / h) * 2 + 1);
    this._raycaster.setFromCamera(this._ndc, this.camera);

    const hit = this._raycaster.ray.intersectPlane(this._groundPlane, this._rayHit);
    if (hit) {
      return {
        x: hit.x / SCALE + this.lastArenaW * 0.5,
        y: hit.z / SCALE + this.lastArenaH * 0.5,
      };
    }

    // Fallback linear screen mapping
    const scale = Math.min(w / this.lastArenaW, h / this.lastArenaH);
    const offsetX = (w - this.lastArenaW * scale) * 0.5;
    const offsetY = (h - this.lastArenaH * scale) * 0.5;
    return {
      x: (localX - offsetX) / scale,
      y: (localY - offsetY) / scale,
    };
  }

  private syncPostTargetSize(): void {
    if (!this.postEnabled || !this.postRT || !this.postMaterial) return;
    const isPixel = this.renderStyle === 'pixel';
    const rtW = isPixel
      ? Math.max(120, Math.round(this.cssWidth * 0.46))
      : Math.max(2, Math.round(this.cssWidth * this.dpr));
    const rtH = isPixel
      ? Math.max(240, Math.round(this.cssHeight * 0.46))
      : Math.max(2, Math.round(this.cssHeight * this.dpr));

    const filter = isPixel ? THREE.NearestFilter : THREE.LinearFilter;
    if (this.postRT.texture.minFilter !== filter || this.postRT.texture.magFilter !== filter) {
      this.postRT.texture.minFilter = filter;
      this.postRT.texture.magFilter = filter;
      this.postRT.texture.needsUpdate = true;
    }

    if (this.postRT.width !== rtW || this.postRT.height !== rtH) {
      this.postRT.setSize(rtW, rtH);
    }

    const u = this.postMaterial.uniforms;
    if (u.uResolution) (u.uResolution.value as THREE.Vector2).set(rtW, rtH);
    if (u.uTexelSize) (u.uTexelSize.value as THREE.Vector2).set(1 / rtW, 1 / rtH);
    if (u.uPixelStep) u.uPixelStep.value = isPixel ? 1.0 : 1.65 * this.dpr;
    if (u.uPixelMode) u.uPixelMode.value = isPixel ? 1.0 : 0.0;
    if (u.uLowQuality) u.uLowQuality.value = this.lowGraphics ? 1.0 : 0.0;
  }

  private applyGraphicsQuality(low: boolean): void {
    this.lowGraphics = low;

    if (low) {
      this.renderer.shadowMap.enabled = false;
      this.dirLight.castShadow = false;
      this.flashlight.castShadow = false;
      if (this.fireLight) {
        this.fireLight.castShadow = false;
        this.fireLight.intensity = 0;
      }
      this.muzzleLight.intensity = 0;
      for (let i = 0; i < this.dynamicLights.length; i++) {
        this.dynamicLights[i].intensity = 0;
      }
      for (let i = 0; i < this.brazierLights.length; i++) {
        const br = this.brazierLights[i];
        if (br.light) br.light.intensity = 0;
      }
      // Slightly lift base ambient/key so battlefield stays crisp without dynamic point lights
      this.hemiLight.intensity = 0.52;
      this.dirLight.intensity = 0.74;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.needsUpdate = true;
      this.dirLight.castShadow = true;
      // Preserve iPhone 16 Pro single 512x512 directional shadow pass guardrail on mobile
      this.flashlight.castShadow = !this.isMobile;
      if (this.fireLight) {
        this.fireLight.castShadow = !this.isMobile;
      }
      this.hemiLight.intensity = 0.34;
      this.dirLight.intensity = 0.58;
    }
  }

  public render(state: CombatRenderState, dt: number): void {
    if (this.destroyed) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    const wantLow = state.graphicsQuality === 'low';
    const wantStyle = state.renderStyle ?? 'pixel';
    if (wantLow !== this.lowGraphics) {
      this.applyGraphicsQuality(wantLow);
      this.syncPostTargetSize();
    }
    if (wantStyle !== this.renderStyle) {
      this.renderStyle = wantStyle;
      this.syncPostTargetSize();
    }

    if (state.arenaW !== this.lastArenaW || state.arenaH !== this.lastArenaH) {
      this.lastArenaW = state.arenaW;
      this.lastArenaH = state.arenaH;
      this.calibrateCamera(this.cssWidth, this.cssHeight);
    }

    // 0. Sync Baked Sector Map for current wave band (Waves 1-10 / 11-20 / 21-30)
    this.syncSectorMap(state.wave);

    const px = this.toWorldX(state.player.x, state.arenaW);
    const pz = this.toWorldZ(state.player.y, state.arenaH);

    // 1. Update Camera (smoothly blends Tactical 3/4 Chase <-> Archero Overhead)
    this.updateCamera(state, px, pz, safeDt);

    // 2. Sync Operator, Flashlight, Muzzle Flash, IR Laser, Reload Ring
    this.syncPlayerAndLighting(state, px, pz, safeDt);

    // 3. Sync Dynamic Event Lights
    this.syncDynamicLights(state);

    // 4. Sync Battlefield Entities (zero-GC Map lifecycle)
    this.syncObstacles(state.obstacles, state.arenaW, state.arenaH);
    this.syncEnemies(state.enemies, state.arenaW, state.arenaH, state.runTime, safeDt);
    this.syncDrones(state.drones, state.arenaW, state.arenaH, state.runTime, safeDt);
    this.syncPickups(state.pickups, state.arenaW, state.arenaH);
    this.syncDecals(state.decals, state.arenaW, state.arenaH);
    this.syncMortars(state.mortars, state.arenaW, state.arenaH, state.runTime);
    this.syncHazards(state.hazards, state.arenaW, state.arenaH, state.runTime);

    // 5. Sync High-Speed Ballistics, EMP Shockwaves, Melee Slashes & Instanced Particle Systems
    this.syncTracers(state.tracers, state.arenaW, state.arenaH);
    this.syncSmokeTrails(state.smokeTrails, state.arenaW, state.arenaH);
    this.syncEmpPulses(state.empPulses, state.arenaW, state.arenaH, state.runTime);
    this.syncMeleeSlashes(state.meleeSlashes, state.arenaW, state.arenaH);
    this.syncLightningBolts(state.lightningBolts, state.arenaW, state.arenaH, state.runTime);
    this.syncOrbitalBlades(state.orbitalBlades, state.arenaW, state.arenaH, state.runTime);
    this.syncMeteors(state.meteors, state.arenaW, state.arenaH, state.runTime);
    this.syncShells(state.shells, state.arenaW, state.arenaH);
    this.syncSparks(state.sparks, state.arenaW, state.arenaH);

    // 6. Animate Environment Details (snow/ash drift, burning wreck firelight, corner beacons)
    this.updateEnvironment(state.runTime, safeDt);

    // 7. Render 3D WebGL PBR Scene (in Pixel mode, 0.46x RT is always used & even faster on GPU; only bypass RT in Low HD-3D)
    if (this.postEnabled && this.postRT && (!this.lowGraphics || this.renderStyle === 'pixel')) {
      try {
        this.renderer.setRenderTarget(this.postRT);
        this.renderer.render(this.scene, this.camera);
        this.renderer.setRenderTarget(null);
        this.postMaterial.uniforms.tDiffuse.value = this.postRT.texture;
        this.renderer.render(this.postScene, this.postCamera);
      } catch {
        this.postEnabled = false;
        this.renderer.setRenderTarget(null);
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // 8. Render Crisp 2D Projected Tactical Overlay & Diegetic Radar
    this.renderOverlay(state);
  }

  private updateCamera(state: CombatRenderState, px: number, pz: number, dt: number): void {
    const targetBlend = state.cameraMode === 'archero' ? 1 : 0;
    if (!this.camInitialized) {
      this.camBlend = targetBlend;
    } else {
      const modeDamp = 1 - Math.exp(-6.0 * dt);
      this.camBlend += (targetBlend - this.camBlend) * modeDamp;
      if (Math.abs(this.camBlend - targetBlend) < 0.001) {
        this.camBlend = targetBlend;
      }
    }

    // Subtle 2.0-world-unit aim-lead bias toward locked target so camera leans into line of fire
    let aimLeadX = 0;
    let aimLeadZ = 0;
    if (state.player.targetX !== null && state.player.targetY !== null) {
      const tx = this.toWorldX(state.player.targetX, state.arenaW);
      const tz = this.toWorldZ(state.player.targetY, state.arenaH);
      const dx = tx - px;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const leadMag = 2.0 * Math.min(1, dist / 6.0);
        aimLeadX = (dx / dist) * leadMag;
        aimLeadZ = (dz / dist) * leadMag;
      }
    }

    // Mode A: Tactical low-angle 3/4 cinematic chase camera
    const tacCamY = this.baseCamY;
    const tacCamZ = pz + 23.5;
    const tacCamX = clamp(px * 0.72 + aimLeadX, -11.5, 11.5);
    const tacLookX = clamp(px * 0.82 + aimLeadX * 1.4, -13.5, 13.5);
    const tacLookZ = pz - 8.5 + aimLeadZ;

    // Mode B: Wide Archero overhead camera (high Y ~44-48, FOV 56 -> ~2.4x wider horizontal arena view)
    const archCamY = clamp(this.baseCamY + 17.5, 44.0, 48.0);
    const archCamZ = pz + 11.0;
    const archCamX = clamp(px * 0.24 + aimLeadX * 0.18, -4.6, 4.6);
    const archLookX = clamp(px * 0.28 + aimLeadX * 0.22, -5.0, 5.0);
    const archLookZ = pz - 2.0 + aimLeadZ * 0.2;

    const b = this.camBlend;
    const desiredCamX = tacCamX + (archCamX - tacCamX) * b;
    const desiredCamY = tacCamY + (archCamY - tacCamY) * b;
    const desiredCamZ = tacCamZ + (archCamZ - tacCamZ) * b;
    const desiredLookX = tacLookX + (archLookX - tacLookX) * b;
    const desiredLookZ = tacLookZ + (archLookZ - tacLookZ) * b;

    const desiredFov = 46 + (56 - 46) * b;
    if (Math.abs(this.currentFov - desiredFov) > 0.02) {
      this.currentFov = desiredFov;
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    if (!this.camInitialized) {
      this.camPosX = desiredCamX;
      this.camPosY = desiredCamY;
      this.camPosZ = desiredCamZ;
      this.camLookX = desiredLookX;
      this.camLookZ = desiredLookZ;
      this.camInitialized = true;
    } else {
      const damp = 1 - Math.exp(-5.5 * dt);
      this.camPosX += (desiredCamX - this.camPosX) * damp;
      this.camPosY += (desiredCamY - this.camPosY) * damp;
      this.camPosZ += (desiredCamZ - this.camPosZ) * damp;
      this.camLookX += (desiredLookX - this.camLookX) * damp;
      this.camLookZ += (desiredLookZ - this.camLookZ) * damp;
    }

    // Subtle dynamic recoil kick (-0.25 Z nudge on muzzle flash, softened in Archero overhead mode)
    const recoilScale = 1 - b * 0.6;
    if (state.player.muzzleFlashTimer > 0) {
      const flashRatio = clamp(state.player.muzzleFlashTimer / 0.06, 0, 1);
      const targetRecoil = -0.25 * flashRatio * recoilScale;
      this.camRecoilZ = Math.min(this.camRecoilZ, targetRecoil);
    } else {
      this.camRecoilZ *= Math.exp(-16 * dt);
      if (Math.abs(this.camRecoilZ) < 0.001) this.camRecoilZ = 0;
    }

    const shakeWX = state.shakeX * SCALE * 0.65;
    const shakeWZ = state.shakeY * SCALE * 0.65;

    this.camera.position.set(
      this.camPosX + shakeWX,
      this.camPosY,
      this.camPosZ + this.camRecoilZ + shakeWZ
    );
    this.camera.lookAt(
      this.camLookX + shakeWX * 0.35,
      0.4,
      this.camLookZ + this.camRecoilZ * 0.35 + shakeWZ * 0.35
    );
    this.camera.updateMatrixWorld();
  }

  private syncPlayerAndLighting(
    state: CombatRenderState,
    px: number,
    pz: number,
    dt: number
  ): void {
    const player: RenderPlayerState = state.player;

    if (this.currentWeaponKind !== player.weaponKind) {
      this.currentWeaponKind = player.weaponKind;
      this.operatorRig.setWeapon(player.weaponKind);
    }

    this.operatorRig.update(player, dt);
    this.operatorRig.group.position.x = px;
    this.operatorRig.group.position.z = pz;

    const dirX = Math.cos(player.angle);
    const dirZ = Math.sin(player.angle);

    // Compute world muzzle position aligned with hero-scaled (1.42x) operator rifle & tracers
    const hasMuzzle = player.muzzleX !== 0 || player.muzzleY !== 0;
    const muzzleReach = player.weaponKind === 'pistol' ? 1.25 : 1.85;
    const mx = hasMuzzle ? this.toWorldX(player.muzzleX, state.arenaW) : px + dirX * muzzleReach;
    const mz = hasMuzzle ? this.toWorldZ(player.muzzleY, state.arenaH) : pz + dirZ * muzzleReach;
    const my = clamp((this.operatorRig.muzzleLocalPos?.y ?? 1.15) * 1.42, 1.15, 1.95);

    // High-Impact Weapon-mounted Tactical Flashlight (SpotLight + Volumetric Cone)
    this.flashlight.position.set(mx, my + 0.14, mz);
    this.flashlightTarget.position.set(mx + dirX * 20, 0.25, mz + dirZ * 20);
    this.flashlightTarget.updateMatrixWorld();
    this.flashlight.intensity = player.reloading ? 48 : 78;

    this.flashlightCone.position.set(mx, my, mz);
    this.flashlightCone.lookAt(mx + dirX * 22, 0.3, mz + dirZ * 22);
    const fUniforms = this.flashlightConeMat.uniforms;
    if (fUniforms.uTime) fUniforms.uTime.value = state.runTime;
    if (fUniforms.uOpacity) {
      const flashBoost = player.muzzleFlashTimer > 0 ? 0.14 : 0;
      fUniforms.uOpacity.value = (player.reloading ? 0.18 : 0.28) + flashBoost;
    }

    // High-Impact Dynamic Muzzle Flash PointLight (95..135 burst) + 3D Flash Star
    const isMelee = player.weaponKind === 'vibro_blade' || player.weaponKind === 'breach_axe';
    if (player.muzzleFlashTimer > 0 && isMelee) {
      const ratio = clamp(player.muzzleFlashTimer / 0.14, 0, 1);
      const isHeavy = player.weaponKind === 'breach_axe';
      if (this.lowGraphics) {
        this.muzzleLight.intensity = 0;
      } else {
        this.muzzleLight.color.setHex(isHeavy ? 0xff9d3b : 0xc9df42);
        this.muzzleLight.position.set(px + dirX * 1.4, 1.35, pz + dirZ * 1.4);
        this.muzzleLight.intensity = (isHeavy ? 68 : 48) * ratio;
      }
      this.muzzleFlashMesh.visible = false;
    } else if (player.muzzleFlashTimer > 0) {
      const ratio = clamp(player.muzzleFlashTimer / 0.06, 0, 1);
      const isRail = player.weaponKind === 'railgun' || player.weaponKind === 'sniper';
      if (this.lowGraphics) {
        this.muzzleLight.intensity = 0;
      } else {
        this.muzzleLight.color.setHex(player.weaponKind === 'railgun' ? 0x7ce8ff : 0xffbe52);
        this.muzzleLight.position.set(mx + dirX * 0.45, my + 0.25, mz + dirZ * 0.45);
        const burstPeak = isRail ? 135 : player.weaponKind === 'shotgun' ? 122 : 102;
        this.muzzleLight.intensity = burstPeak * ratio;
      }

      this.muzzleFlashMat.color.setHex(player.weaponKind === 'railgun' ? 0x9cf3ff : 0xffdf8a);
      this.muzzleFlashMat.opacity = 0.85 * ratio;
      this.muzzleFlashMesh.visible = true;
      this.muzzleFlashMesh.position.set(mx, my, mz);
      this.muzzleFlashMesh.lookAt(mx + dirX * 4, my, mz + dirZ * 4);
      const isCompact = player.weaponKind === 'pistol' || player.weaponKind === 'smg';
      const flashLen =
        (isRail ? 2.2 : player.weaponKind === 'shotgun' ? 1.8 : isCompact ? 0.92 : 1.35) *
        (0.65 + ratio * 0.55);
      const flashWid =
        (isRail ? 0.95 : player.weaponKind === 'shotgun' ? 1.05 : isCompact ? 0.52 : 0.72) *
        (0.65 + ratio * 0.45);
      this.muzzleFlashMesh.scale.set(flashWid, flashWid, flashLen);
    } else {
      this.muzzleLight.intensity = 0;
      this.muzzleFlashMesh.visible = false;
    }

    // IR Laser Sight Beam & Target Contact Dot (disabled for melee weapons & during reload)
    if (player.reloading || isMelee) {
      this.laserBeam.visible = false;
      this.laserDot.visible = false;
    } else if (player.targetX !== null && player.targetY !== null) {
      const tx = this.toWorldX(player.targetX, state.arenaW);
      const tz = this.toWorldZ(player.targetY, state.arenaH);
      const dist = Math.hypot(tx - mx, tz - mz);
      if (dist > 0.25) {
        this.laserBeam.visible = true;
        this.laserBeam.position.set(mx, my - 0.05, mz);
        this.laserBeam.lookAt(tx, 0.95, tz);
        this.laserBeam.scale.set(1, 1, dist);
        this.laserBeamMat.opacity = player.moving ? 0.32 : 0.62;

        this.laserDot.visible = true;
        this.laserDot.position.set(tx, 0.95, tz);
        const pulse = 0.85 + Math.sin(state.runTime * 18) * 0.2;
        this.laserDot.scale.setScalar(pulse);
        this.laserDotMat.opacity = player.moving ? 0.55 : 0.95;
      } else {
        this.laserBeam.visible = false;
        this.laserDot.visible = false;
      }
    } else if (!player.moving) {
      // Dimmed scanning beam while stationary with no lock
      const scanDist = Math.max(6, player.range * SCALE * 0.55);
      this.laserBeam.visible = true;
      this.laserBeam.position.set(mx, my - 0.05, mz);
      this.laserBeam.lookAt(mx + dirX * scanDist, 0.85, mz + dirZ * scanDist);
      this.laserBeam.scale.set(0.7, 0.7, scanDist);
      this.laserBeamMat.opacity = 0.22;
      this.laserDot.visible = false;
    } else {
      this.laserBeam.visible = false;
      this.laserDot.visible = false;
    }

    // Diegetic Reload Progress Ring under Operator
    this.reloadRingMesh.position.set(px, 0.055, pz);
    this.reloadRingMesh.visible = player.reloading;
    const rUniforms = this.reloadRingMat.uniforms;
    if (rUniforms.uProgress) rUniforms.uProgress.value = clamp(player.reloadProgress, 0, 1);
    if (rUniforms.uActive) rUniforms.uActive.value = player.reloading ? 1.0 : 0.0;

    // Medkit healing pulse ring
    if (player.medkitPulseTimer > 0) {
      const p = clamp(player.medkitPulseTimer / 0.8, 0, 1);
      const r = 1.6 + (1 - p) * 2.8;
      this.medkitRingMesh.visible = true;
      this.medkitRingMesh.position.set(px, 0.075, pz);
      this.medkitRingMesh.scale.set(r, 1, r);
      this.medkitRingMat.opacity = p * 0.75;
    } else {
      this.medkitRingMesh.visible = false;
    }
  }

  private syncDynamicLights(state: CombatRenderState): void {
    if (this.lowGraphics) {
      for (let i = 0; i < this.maxDynamicLights; i++) {
        this.dynamicLights[i].intensity = 0;
      }
      return;
    }

    const src = state.dynamicLights;
    const count = Math.min(src.length, this.maxDynamicLights);

    for (let i = 0; i < this.maxDynamicLights; i++) {
      const pl = this.dynamicLights[i];
      if (i < count) {
        const d = src[i];
        pl.position.set(
          this.toWorldX(d.x, state.arenaW),
          Math.max(0.4, d.z * SCALE),
          this.toWorldZ(d.y, state.arenaH)
        );
        pl.color.setHex(d.color);
        pl.intensity = d.intensity;
        pl.distance = Math.max(4, d.distance * SCALE);
      } else {
        pl.intensity = 0;
      }
    }
  }

  private syncObstacles(
    obstacles: RenderObstacleState[],
    arenaW: number,
    arenaH: number
  ): void {
    this.activeIds.clear();

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      this.activeIds.add(obs.id);

      let rig = this.obstacleMap.get(obs.id);
      if (!rig) {
        rig = createObstacleRig(obs, {
          concrete: this.concreteTextures,
          sandbag: this.sandbagTextures,
        });
        this.scene.add(rig.group);
        this.obstacleMap.set(obs.id, rig);
      }

      rig.update(obs);
      rig.group.position.x = this.toWorldX(obs.x, arenaW);
      rig.group.position.z = this.toWorldZ(obs.y, arenaH);
    }

    for (const [id, rig] of this.obstacleMap.entries()) {
      if (!this.activeIds.has(id)) {
        this.scene.remove(rig.group);
        disposeObject3D(rig.group);
        this.obstacleMap.delete(id);
      }
    }
  }

  private syncEnemies(
    enemies: RenderEnemyState[],
    arenaW: number,
    arenaH: number,
    runTime: number,
    dt: number
  ): void {
    this.activeIds.clear();

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      this.activeIds.add(e.id);

      let entry = this.enemyMap.get(e.id);
      if (!entry || entry.kind !== e.kind || entry.bossVariant !== e.bossVariant) {
        if (entry) {
          this.scene.remove(entry.rig.group);
          disposeObject3D(entry.rig.group);
        }
        const rig = createEnemyRig(e.kind, e.radius * SCALE, e.bossVariant);
        rig.group.scale.setScalar(1.32);

        const flameGroup = new THREE.Group();
        const flameOuter = new THREE.Mesh(this.sharedFlameGeom, this.sharedFlameOuterMat);
        const flameInner = new THREE.Mesh(this.sharedFlameGeom, this.sharedFlameInnerMat);
        flameInner.scale.set(0.62, 0.74, 0.62);
        flameGroup.add(flameOuter, flameInner);
        flameGroup.visible = false;
        rig.group.add(flameGroup);

        this.scene.add(rig.group);
        entry = {
          kind: e.kind,
          bossVariant: e.bossVariant,
          rig,
          flameGroup,
          flameOuter,
          flameInner,
        };
        this.enemyMap.set(e.id, entry);
      }

      entry.rig.update(e, dt);
      entry.rig.group.position.x = this.toWorldX(e.x, arenaW);
      entry.rig.group.position.z = this.toWorldZ(e.y, arenaH);

      if (e.burning) {
        entry.flameGroup.visible = true;
        entry.flameGroup.position.y = Math.max(0.45, e.radius * SCALE * 0.68);
        const t = runTime * 15 + e.id * 1.9;
        const baseScale = Math.max(0.85, e.radius * SCALE * 0.68);
        entry.flameOuter.scale.set(
          baseScale * (0.9 + Math.sin(t) * 0.18),
          baseScale * (0.95 + Math.cos(t * 1.37) * 0.25),
          baseScale * (0.9 + Math.cos(t * 0.9) * 0.18)
        );
        entry.flameOuter.rotation.y = t * 0.45;
        entry.flameInner.scale.set(
          baseScale * 0.6 * (0.9 + Math.cos(t * 1.2) * 0.16),
          baseScale * 0.72 * (0.95 + Math.sin(t * 1.65) * 0.22),
          baseScale * 0.6 * (0.9 + Math.sin(t * 1.1) * 0.16)
        );
        entry.flameInner.rotation.y = -t * 0.65;
      } else {
        entry.flameGroup.visible = false;
      }
    }

    for (const [id, entry] of this.enemyMap.entries()) {
      if (!this.activeIds.has(id)) {
        this.scene.remove(entry.rig.group);
        disposeObject3D(entry.rig.group);
        this.enemyMap.delete(id);
      }
    }
  }

  private syncDrones(
    drones: RenderDroneState[],
    arenaW: number,
    arenaH: number,
    runTime: number,
    dt: number
  ): void {
    this.activeIds.clear();

    for (let i = 0; i < drones.length; i++) {
      const d = drones[i];
      this.activeIds.add(d.id);

      let visual = this.droneMap.get(d.id);
      if (!visual || visual.kind !== d.kind) {
        if (visual) {
          this.scene.remove(visual.rig.group);
          disposeObject3D(visual.rig.group);
        }
        const rig = createDroneMesh(d.kind);
        this.scene.add(rig.group);
        visual = { kind: d.kind, rig };
        this.droneMap.set(d.id, visual);
      }

      visual.rig.update(dt, d.muzzleFlash);
      const bobY = 2.25 + Math.sin(runTime * 4.2 + d.id * 1.7) * 0.14;
      visual.rig.group.position.set(
        this.toWorldX(d.x, arenaW),
        bobY,
        this.toWorldZ(d.y, arenaH)
      );
      // Drone model faces +X, so -d.angle aligns +X with (cos(d.angle), sin(d.angle))
      visual.rig.group.rotation.y = -d.angle;
    }

    for (const [id, visual] of this.droneMap.entries()) {
      if (!this.activeIds.has(id)) {
        this.scene.remove(visual.rig.group);
        disposeObject3D(visual.rig.group);
        this.droneMap.delete(id);
      }
    }
  }

  private syncPickups(
    pickups: RenderPickupState[],
    arenaW: number,
    arenaH: number
  ): void {
    this.activeIds.clear();

    for (let i = 0; i < pickups.length; i++) {
      const p = pickups[i];
      this.activeIds.add(p.id);

      let entry = this.pickupMap.get(p.id);
      if (!entry || entry.kind !== p.kind) {
        if (entry) {
          this.scene.remove(entry.group);
          disposeObject3D(entry.group);
        }
        const group = createPickupMesh(p.kind);
        this.scene.add(group);
        entry = { kind: p.kind, group };
        this.pickupMap.set(p.id, entry);
      }

      entry.group.position.set(
        this.toWorldX(p.x, arenaW),
        0.45 + Math.sin(p.bobPhase) * 0.16,
        this.toWorldZ(p.y, arenaH)
      );
      entry.group.rotation.y = p.bobPhase * 0.85;
    }

    for (const [id, entry] of this.pickupMap.entries()) {
      if (!this.activeIds.has(id)) {
        this.scene.remove(entry.group);
        disposeObject3D(entry.group);
        this.pickupMap.delete(id);
      }
    }
  }

  private syncDecals(
    decals: RenderDecalState[],
    arenaW: number,
    arenaH: number
  ): void {
    this.activeIds.clear();

    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      this.activeIds.add(d.id);

      let visual = this.decalMap.get(d.id);
      if (!visual) {
        const isIchor = d.kind === 'ichor';
        const isRubble = d.kind === 'rubble';
        const material = new THREE.MeshStandardMaterial({
          map: isIchor ? this.ichorDecalTex : this.scorchDecalTex,
          color: isRubble ? 0x6f685d : 0xffffff,
          transparent: true,
          opacity: d.alpha,
          // Wet alien ichor has glossy roughness so tactical flashlight glints off wet blood
          roughness: isIchor ? 0.16 : 0.94,
          metalness: isIchor ? 0.14 : 0.0,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: isIchor ? -2 : -1,
        });
        const mesh = new THREE.Mesh(this.unitPlaneXZ, material);
        mesh.receiveShadow = true;
        mesh.renderOrder = 1;
        this.scene.add(mesh);
        visual = { mesh, material };
        this.decalMap.set(d.id, visual);
      }

      const worldRadius = Math.max(0.3, d.radius * SCALE);
      visual.mesh.position.set(
        this.toWorldX(d.x, arenaW),
        0.028 + (d.id % 6) * 0.002,
        this.toWorldZ(d.y, arenaH)
      );
      visual.mesh.scale.set(worldRadius * 2, 1, worldRadius * 2);
      visual.mesh.rotation.y = -d.rotation;
      visual.material.opacity = clamp(d.alpha, 0, 1);
    }

    for (const [id, visual] of this.decalMap.entries()) {
      if (!this.activeIds.has(id)) {
        this.scene.remove(visual.mesh);
        visual.material.dispose();
        this.decalMap.delete(id);
      }
    }
  }

  private syncMortars(
    mortars: RenderMortarState[],
    arenaW: number,
    arenaH: number,
    runTime: number
  ): void {
    this.activeIds.clear();

    for (let i = 0; i < mortars.length; i++) {
      const m = mortars[i];
      this.activeIds.add(m.id);

      let visual = this.mortarMap.get(m.id);
      if (!visual || visual.kind !== m.kind) {
        if (visual) {
          this.scene.remove(visual.ringMesh);
          this.scene.remove(visual.projMesh);
          visual.ringMaterial.dispose();
          visual.projMaterial.dispose();
        }
        const isAcid = m.kind === 'acid';
        const ringMaterial = createTelegraphRingMaterial(isAcid ? 0x86e03b : 0x52d8ff);
        const ringMesh = new THREE.Mesh(this.unitPlaneXZ, ringMaterial);
        ringMesh.position.y = 0.06;
        ringMesh.renderOrder = 2;
        this.scene.add(ringMesh);

        const projMaterial = new THREE.MeshStandardMaterial({
          color: isAcid ? 0x7be030 : 0x62e2ff,
          emissive: isAcid ? 0x66cc24 : 0x2ec4f5,
          emissiveIntensity: 1.8,
          roughness: 0.18,
          metalness: 0.1,
        });
        const projMesh = new THREE.Mesh(this.mortarProjGeom, projMaterial);
        projMesh.castShadow = true;
        this.scene.add(projMesh);

        visual = { kind: m.kind, ringMesh, ringMaterial, projMesh, projMaterial };
        this.mortarMap.set(m.id, visual);
      }

      const sx = this.toWorldX(m.startX, arenaW);
      const sz = this.toWorldZ(m.startY, arenaH);
      const tx = this.toWorldX(m.targetX, arenaW);
      const tz = this.toWorldZ(m.targetY, arenaH);
      const t = clamp(m.progress, 0, 1);

      const worldRadius = Math.max(0.6, m.radius * SCALE);
      visual.ringMesh.position.set(tx, 0.06, tz);
      visual.ringMesh.scale.set(worldRadius * 2, 1, worldRadius * 2);

      const rU = visual.ringMaterial.uniforms;
      if (rU.uProgress) rU.uProgress.value = t;
      if (rU.uTime) rU.uTime.value = runTime;

      // Parabolic 3D lob trajectory
      const arcHeight = 11.5;
      const py = 1.0 * (1 - t) + 0.35 * t + Math.sin(t * Math.PI) * arcHeight;
      visual.projMesh.position.set(
        sx + (tx - sx) * t,
        py,
        sz + (tz - sz) * t
      );
      const wobble = 0.85 + Math.sin(runTime * 22 + m.id) * 0.16;
      visual.projMesh.scale.set(wobble, 1 / wobble, wobble);
    }

    for (const [id, visual] of this.mortarMap.entries()) {
      if (!this.activeIds.has(id)) {
        this.scene.remove(visual.ringMesh);
        this.scene.remove(visual.projMesh);
        visual.ringMaterial.dispose();
        visual.projMaterial.dispose();
        this.mortarMap.delete(id);
      }
    }
  }

  private syncHazards(
    hazards: RenderHazardState[],
    arenaW: number,
    arenaH: number,
    runTime: number
  ): void {
    let acidUsed = 0;
    let cryoUsed = 0;
    const lowQ = this.lowGraphics ? 1.0 : 0.0;

    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      const life = clamp(h.lifeRatio, 0, 1);
      if (life <= 0.001) continue;

      const wx = this.toWorldX(h.x, arenaW);
      const wz = this.toWorldZ(h.y, arenaH);
      const worldR = Math.max(0.5, h.radius * SCALE);

      if (h.kind === 'acid') {
        if (acidUsed >= MAX_ACID_POOLS) continue;
        const slot = this.acidPoolPool[acidUsed++];
        const pulse = 1 + Math.sin(runTime * 4.2 + h.id) * 0.025;
        // 2.35x diameter plane gives generous margin for irregular organic splattered puddle edges
        const size = worldR * 2.35 * pulse;
        slot.mesh.visible = true;
        slot.mesh.position.set(wx, 0.046 + (acidUsed % 4) * 0.0015, wz);
        slot.mesh.scale.set(size, 1, size);

        const u = slot.material.uniforms;
        if (u.uTime) u.uTime.value = runTime;
        if (u.uLife) u.uLife.value = life;
        if (u.uSeed) u.uSeed.value = (h.id * 1.618) % 97;
        if (u.uLowQuality) u.uLowQuality.value = lowQ;
      } else {
        if (cryoUsed >= MAX_CRYO_ZONES) continue;
        const slot = this.cryoZonePool[cryoUsed++];
        const size = worldR * 2.3;
        slot.mesh.visible = true;
        slot.mesh.position.set(wx, 0.05 + (cryoUsed % 4) * 0.0015, wz);
        slot.mesh.scale.set(size, 1, size);

        const u = slot.material.uniforms;
        if (u.uTime) u.uTime.value = runTime;
        if (u.uLife) u.uLife.value = life;
        if (u.uSeed) u.uSeed.value = (h.id * 2.317) % 97;
        if (u.uLowQuality) u.uLowQuality.value = lowQ;
      }
    }

    for (let i = acidUsed; i < MAX_ACID_POOLS; i++) {
      this.acidPoolPool[i].mesh.visible = false;
    }
    for (let i = cryoUsed; i < MAX_CRYO_ZONES; i++) {
      this.cryoZonePool[i].mesh.visible = false;
    }
  }

  private syncTracers(
    tracers: RenderTracerStreak[],
    arenaW: number,
    arenaH: number
  ): void {
    const used: Record<TracerKind, number> = {
      rifle: 0,
      shotgun: 0,
      railgun: 0,
      drone: 0,
      ricochet: 0,
      melee: 0,
    };

    for (let i = 0; i < tracers.length; i++) {
      const tr = tracers[i];
      const pool = this.tracerPools[tr.kind] ?? this.tracerPools.rifle;
      const idx = used[tr.kind];
      if (idx >= pool.length) continue;

      const x0 = this.toWorldX(tr.x0, arenaW);
      const z0 = this.toWorldZ(tr.y0, arenaH);
      const x1 = this.toWorldX(tr.x1, arenaW);
      const z1 = this.toWorldZ(tr.y1, arenaH);
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.05) continue;

      used[tr.kind] = idx + 1;
      const slot = pool[idx];
      const lifeRatio = clamp(tr.life / Math.max(0.001, tr.maxLife), 0, 1);

      const widthMult =
        tr.kind === 'railgun'
          ? 2.25
          : tr.kind === 'melee'
            ? 2.1
            : tr.kind === 'shotgun'
              ? 1.35
              : 1.15;
      const worldWidth = Math.max(0.14, tr.width * SCALE * widthMult);
      const yPos = tr.kind === 'drone' ? 2.15 : 1.15;

      slot.mesh.visible = true;
      slot.mesh.position.set(x0, yPos, z0);
      slot.mesh.lookAt(x1, yPos, z1);
      slot.mesh.scale.set(worldWidth, worldWidth, len);

      const u = slot.material.uniforms;
      if (u.uOpacity) u.uOpacity.value = lifeRatio;
      if (u.uLengthFade) u.uLengthFade.value = tr.kind === 'railgun' ? 1.0 : 0.82;
    }

    // Hide unused pool slots
    (Object.keys(this.tracerPools) as TracerKind[]).forEach((kind) => {
      const pool = this.tracerPools[kind];
      for (let i = used[kind]; i < pool.length; i++) {
        pool[i].mesh.visible = false;
      }
    });
  }

  private syncSmokeTrails(
    trails: RenderSmokeTrail[],
    arenaW: number,
    arenaH: number
  ): void {
    let used = 0;
    const maxTrails = this.lowGraphics ? Math.floor(MAX_SMOKE_TRAILS * 0.4) : MAX_SMOKE_TRAILS;

    for (let i = 0; i < trails.length && used < maxTrails; i++) {
      const st = trails[i];
      const x0 = this.toWorldX(st.x0, arenaW);
      const z0 = this.toWorldZ(st.y0, arenaH);
      const x1 = this.toWorldX(st.x1, arenaW);
      const z1 = this.toWorldZ(st.y1, arenaH);
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.1) continue;

      const slot = this.smokeTrailPool[used++];
      const lifeRatio = clamp(st.life / Math.max(0.001, st.maxLife), 0, 1);
      const age = 1 - lifeRatio;
      const isRail = st.kind === 'railgun';

      const yPos = 1.12 + age * (isRail ? 0.9 : 0.55);
      const width = (isRail ? 0.55 : 0.24) * (1 + age * 1.45);

      slot.mesh.visible = true;
      slot.mesh.position.set(x0, yPos, z0);
      slot.mesh.lookAt(x1, yPos, z1);
      slot.mesh.scale.set(width, 1, len);

      slot.material.color.setHex(isRail ? 0x9ceeff : 0xb8c0c4);
      slot.material.opacity = lifeRatio * (isRail ? 0.42 : 0.24);
    }

    for (let i = used; i < MAX_SMOKE_TRAILS; i++) {
      this.smokeTrailPool[i].mesh.visible = false;
    }
  }

  private syncEmpPulses(
    pulses: RenderEmpPulse[] | undefined,
    arenaW: number,
    arenaH: number,
    runTime: number
  ): void {
    let used = 0;
    const lowQ = this.lowGraphics ? 1.0 : 0.0;

    if (pulses && pulses.length > 0) {
      const count = Math.min(pulses.length, MAX_EMP_PULSES);
      for (let i = 0; i < count; i++) {
        const pulse = pulses[i];
        const life = clamp(pulse.lifeRatio, 0, 1);
        if (life <= 0.001) continue;

        const slot = this.empPulsePool[used++];
        const wx = this.toWorldX(pulse.x, arenaW);
        const wz = this.toWorldZ(pulse.y, arenaH);
        const worldR = Math.max(0.35, pulse.radius * SCALE);

        // Ground-plane multi-layered jagged electric lightning-arc shockwave shader
        const planeSize = worldR * 2.24;
        slot.mesh.visible = true;
        slot.mesh.position.set(wx, 0.22 + used * 0.004, wz);
        slot.mesh.scale.set(planeSize, 1, planeSize);

        const u = slot.material.uniforms;
        if (u.uTime) u.uTime.value = runTime;
        if (u.uLife) u.uLife.value = life;
        if (u.uSeed) u.uSeed.value = i * 3.17;
        if (u.uLowQuality) u.uLowQuality.value = lowQ;

        // Vertical 3D ionized plasma collar so the EMP blast pops dramatically in 3D space
        const wallH = 0.32 + life * 0.95;
        slot.wallMesh.visible = true;
        slot.wallMesh.position.set(wx, wallH * 0.38, wz);
        slot.wallMesh.scale.set(worldR * 0.94, wallH, worldR * 0.94);
        slot.wallMat.opacity = clamp(Math.pow(life, 0.85) * 0.48, 0, 0.56);
      }
    }

    for (let i = used; i < MAX_EMP_PULSES; i++) {
      const slot = this.empPulsePool[i];
      slot.mesh.visible = false;
      slot.wallMesh.visible = false;
    }
  }

  private syncMeleeSlashes(
    slashes: RenderMeleeSlash[] | undefined,
    arenaW: number,
    arenaH: number
  ): void {
    let used = 0;

    if (slashes && slashes.length > 0) {
      const count = Math.min(slashes.length, MAX_MELEE_SLASHES);
      for (let i = 0; i < count; i++) {
        const sl = slashes[i];
        const life = clamp(sl.lifeRatio, 0, 1);
        if (life <= 0.001) continue;

        const slot = this.meleeSlashPool[used++];
        const wx = this.toWorldX(sl.x, arenaW);
        const wz = this.toWorldZ(sl.y, arenaH);
        const progress = 1 - life;
        const worldR = Math.max(1.2, sl.radius * SCALE) * (0.72 + progress * 0.36);
        const arcScale = clamp(sl.arcRad / (Math.PI * 0.88), 0.75, 1.45);

        slot.mesh.visible = true;
        slot.mesh.position.set(wx, sl.heavy ? 1.05 : 1.18, wz);
        // Align crescent +X axis to aim angle and whip slightly forward during cleave
        slot.mesh.rotation.set(sl.heavy ? 0.08 : -0.06, -sl.angle - 0.25 + progress * 0.5, 0);
        slot.mesh.scale.set(worldR, 1, worldR * arcScale);

        slot.material.color.set(sl.color || (sl.heavy ? '#ff9d3b' : '#c9df42'));
        slot.material.opacity = clamp(Math.pow(life, 0.65) * (sl.heavy ? 0.92 : 0.86), 0, 0.95);
      }
    }

    for (let i = used; i < MAX_MELEE_SLASHES; i++) {
      this.meleeSlashPool[i].mesh.visible = false;
    }
  }

  private syncLightningBolts(
    bolts: RenderLightningBolt[] | undefined,
    arenaW: number,
    arenaH: number,
    runTime: number
  ): void {
    let used = 0;

    if (bolts && bolts.length > 0) {
      const count = Math.min(bolts.length, MAX_LIGHTNING_BOLTS);
      for (let i = 0; i < count; i++) {
        const b = bolts[i];
        const life = clamp(b.lifeRatio, 0, 1);
        if (life <= 0.01) continue;

        const wx0 = this.toWorldX(b.x0, arenaW);
        const wz0 = this.toWorldZ(b.y0, arenaH);
        const wx1 = this.toWorldX(b.x1, arenaW);
        const wz1 = this.toWorldZ(b.y1, arenaH);
        const dx = wx1 - wx0;
        const dz = wz1 - wz0;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;

        const slot = this.lightningBoltPool[used++];
        slot.mesh.visible = true;
        slot.mesh.position.set((wx0 + wx1) * 0.5, 0.85, (wz0 + wz1) * 0.5);
        slot.mesh.rotation.set(0, -Math.atan2(dz, dx), 0);
        slot.mesh.scale.set(len, 1, 1.85);

        const u = slot.material.uniforms;
        if (u.uTime) u.uTime.value = runTime;
        if (u.uLife) u.uLife.value = life;
        if (u.uSeed) u.uSeed.value = i * 2.71;
      }
    }

    for (let i = used; i < MAX_LIGHTNING_BOLTS; i++) {
      this.lightningBoltPool[i].mesh.visible = false;
    }
  }

  private syncOrbitalBlades(
    blades: RenderOrbitalBlade[] | undefined,
    arenaW: number,
    arenaH: number,
    runTime: number
  ): void {
    let used = 0;

    if (blades && blades.length > 0) {
      const count = Math.min(blades.length, MAX_ORBITAL_BLADES);
      for (let i = 0; i < count; i++) {
        const bl = blades[i];
        const group = this.orbitalBladePool[used++];
        group.visible = true;
        group.position.set(
          this.toWorldX(bl.x, arenaW),
          0.95 + Math.sin(runTime * 6 + i * 1.4) * 0.08,
          this.toWorldZ(bl.y, arenaH)
        );
        group.rotation.set(0.14, bl.angle, 0);
      }
    }

    for (let i = used; i < MAX_ORBITAL_BLADES; i++) {
      this.orbitalBladePool[i].visible = false;
    }
  }

  private syncMeteors(
    meteors: RenderMeteorStrike[] | undefined,
    arenaW: number,
    arenaH: number,
    runTime: number
  ): void {
    let used = 0;

    if (meteors && meteors.length > 0) {
      const count = Math.min(meteors.length, MAX_METEORS);
      for (let i = 0; i < count; i++) {
        const m = meteors[i];
        const slot = this.meteorPool[used++];
        const wx = this.toWorldX(m.x, arenaW);
        const wz = this.toWorldZ(m.y, arenaH);
        const worldR = Math.max(1.2, m.radius * SCALE);

        if (m.progress < 1.0) {
          const p = clamp(m.progress, 0, 1);
          const fallY = (1 - p * p) * 22.0 + 0.95;

          slot.fallGroup.visible = true;
          slot.fallGroup.position.set(wx, fallY, wz);
          slot.fallGroup.rotation.y = runTime * 4.5 + i;

          slot.trailMesh.visible = true;
          slot.trailMesh.position.set(wx, fallY + 2.35, wz);
          const plumePulse = 0.88 + Math.sin(runTime * 34 + i) * 0.16;
          slot.trailMesh.scale.set(plumePulse, 1.0 + Math.sin(runTime * 28) * 0.15, plumePulse);

          slot.ringMesh.visible = true;
          slot.ringMesh.position.set(wx, 0.08, wz);
          slot.ringMesh.scale.set(worldR * 2.0, 1, worldR * 2.0);
          const ru = slot.ringMat.uniforms;
          if (ru.uProgress) ru.uProgress.value = p;
          if (ru.uTime) ru.uTime.value = runTime;

          slot.domeMesh.visible = false;
        } else {
          const detProg = clamp((m.progress - 1.0) / 0.5, 0, 1);
          slot.fallGroup.visible = false;
          slot.trailMesh.visible = false;
          slot.ringMesh.visible = false;

          slot.domeMesh.visible = true;
          slot.domeMesh.position.set(wx, 0.05, wz);
          const domeScale = worldR * (0.45 + detProg * 0.62);
          slot.domeMesh.scale.set(domeScale, domeScale * 0.78, domeScale);

          const du = slot.domeMat.uniforms;
          if (du.uTime) du.uTime.value = runTime;
          if (du.uProgress) du.uProgress.value = detProg;
          if (du.uSeed) du.uSeed.value = i * 4.33;
        }
      }
    }

    for (let i = used; i < MAX_METEORS; i++) {
      const slot = this.meteorPool[i];
      slot.fallGroup.visible = false;
      slot.trailMesh.visible = false;
      slot.domeMesh.visible = false;
      slot.ringMesh.visible = false;
    }
  }

  private syncShells(
    shells: RenderShellState[],
    arenaW: number,
    arenaH: number
  ): void {
    const maxShells = this.lowGraphics ? Math.floor(MAX_SHELLS * 0.4) : MAX_SHELLS;
    const count = Math.min(shells.length, maxShells);

    for (let i = 0; i < count; i++) {
      const s = shells[i];
      const scaleFade = s.lifeRatio < 0.18 ? s.lifeRatio / 0.18 : 1;
      this._dummy.position.set(
        this.toWorldX(s.x, arenaW),
        Math.max(0.06, s.z * SCALE),
        this.toWorldZ(s.y, arenaH)
      );
      this._dummy.rotation.set(0, -s.angle, s.z > 0.5 ? s.angle * 1.5 : 0);
      this._dummy.scale.setScalar(Math.max(0.01, scaleFade));
      this._dummy.updateMatrix();
      this.shellInstanced.setMatrixAt(i, this._dummy.matrix);
    }

    this.shellInstanced.count = count;
    if (count > 0) {
      this.shellInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private syncSparks(
    sparks: RenderSparkState[],
    arenaW: number,
    arenaH: number
  ): void {
    let sparkCount = 0;
    let ichorCount = 0;
    let smokeCount = 0;

    const maxSparks = this.lowGraphics ? Math.floor(MAX_SPARKS * 0.4) : MAX_SPARKS;
    const maxSmoke = this.lowGraphics ? Math.floor(MAX_SMOKE_PUFFS * 0.4) : MAX_SMOKE_PUFFS;
    const maxIchor = this.lowGraphics ? Math.floor(MAX_ICHOR_DROPLETS * 0.4) : MAX_ICHOR_DROPLETS;

    this._camQuat.copy(this.camera.quaternion);

    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i];
      const wx = this.toWorldX(p.x, arenaW);
      const wy = Math.max(0.08, p.z * SCALE);
      const wz = this.toWorldZ(p.y, arenaH);
      const sizeScale = Math.max(0.15, p.size * SCALE * 0.9);
      const life = clamp(p.lifeRatio, 0, 1);

      this._color.set(p.color || '#ffaa44');

      if (p.kind === 'spark' || p.kind === 'cryo') {
        if (sparkCount >= maxSparks) continue;
        this._dummy.position.set(wx, wy, wz);
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 1) {
          this._vec3A.set(wx + p.vx * 0.01, wy + p.vz * 0.01, wz + p.vy * 0.01);
          this._dummy.lookAt(this._vec3A);
        } else {
          this._dummy.rotation.set(0, 0, 0);
        }
        const stretch = clamp(0.6 + speed * 0.008, 0.6, 2.4);
        this._dummy.scale.set(sizeScale * life, sizeScale * life, sizeScale * stretch * (0.4 + life * 0.6));
        this._dummy.updateMatrix();
        this.sparkInstanced.setMatrixAt(sparkCount, this._dummy.matrix);
        this.sparkInstanced.setColorAt(sparkCount, this._color);
        sparkCount++;
      } else if (p.kind === 'smoke') {
        if (smokeCount >= maxSmoke) continue;
        const grow = 0.75 + (1 - life) * 1.45;
        this._dummy.position.set(wx, wy + 0.25, wz);
        this._dummy.quaternion.copy(this._camQuat);
        this._dummy.scale.setScalar(sizeScale * grow * 2.1);
        this._dummy.updateMatrix();
        this.smokeInstanced.setMatrixAt(smokeCount, this._dummy.matrix);
        // Darken smoke softly as it dissipates
        this._color.multiplyScalar(0.35 + life * 0.65);
        this.smokeInstanced.setColorAt(smokeCount, this._color);
        smokeCount++;
      } else {
        // 'ichor' | 'debris'
        if (ichorCount >= maxIchor) continue;
        this._dummy.position.set(wx, wy, wz);
        this._dummy.rotation.set(life * 4, life * 6, 0);
        this._dummy.scale.setScalar(sizeScale * (0.45 + life * 0.75));
        this._dummy.updateMatrix();
        this.ichorInstanced.setMatrixAt(ichorCount, this._dummy.matrix);
        this.ichorInstanced.setColorAt(ichorCount, this._color);
        ichorCount++;
      }
    }

    this.sparkInstanced.count = sparkCount;
    if (sparkCount > 0) {
      this.sparkInstanced.instanceMatrix.needsUpdate = true;
      if (this.sparkInstanced.instanceColor) this.sparkInstanced.instanceColor.needsUpdate = true;
    }

    this.ichorInstanced.count = ichorCount;
    if (ichorCount > 0) {
      this.ichorInstanced.instanceMatrix.needsUpdate = true;
      if (this.ichorInstanced.instanceColor) this.ichorInstanced.instanceColor.needsUpdate = true;
    }

    this.smokeInstanced.count = smokeCount;
    if (smokeCount > 0) {
      this.smokeInstanced.instanceMatrix.needsUpdate = true;
      if (this.smokeInstanced.instanceColor) this.smokeInstanced.instanceColor.needsUpdate = true;
    }
  }

  private updateEnvironment(runTime: number, dt: number): void {
    // 1. Multi-depth falling snowflakes & windblown embers (Y = 0.5 .. 26, foreground lens to ground)
    const pos = this.dustPositions;
    const vel = this.dustVelocities;
    for (let i = 0; i < this.activeDustCount; i++) {
      const idx = i * 3;
      const flutter = Math.sin(runTime * 1.9 + i * 0.7) * 0.34;
      pos[idx] += (vel[idx] + flutter) * dt;
      pos[idx + 1] += vel[idx + 1] * dt;
      pos[idx + 2] += vel[idx + 2] * dt;

      if (pos[idx] > 26) pos[idx] = -26;
      if (pos[idx] < -26) pos[idx] = 26;
      if (pos[idx + 1] > 26.5) pos[idx + 1] = 0.55;
      if (pos[idx + 1] < 0.35) pos[idx + 1] = 26.0;
      if (pos[idx + 2] > 42) pos[idx + 2] = -42;
      if (pos[idx + 2] < -42) pos[idx + 2] = 42;
    }
    const attr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;

    // 2. Burning Armored Tank Wreck: Shadow-Casting Blazing Firelight (68..88), Flames, Embers & Dark Smoke
    if (this.lowGraphics) {
      this.fireLight.intensity = 0;
    } else {
      const flicker =
        78.0 +
        Math.sin(runTime * 11.3) * 5.2 +
        Math.sin(runTime * 23.7) * 3.1 +
        Math.cos(runTime * 6.1) * 1.9;
      this.fireLight.intensity = clamp(flicker, 68, 88);
      this.fireLight.position.set(
        WRECK_POS_X + 1.2 + Math.sin(runTime * 14.2) * 0.16,
        3.4 + Math.cos(runTime * 17.5) * 0.12,
        WRECK_POS_Z + 1.2 + Math.cos(runTime * 12.1) * 0.16
      );
    }

    if (this.wreckCoreMat) {
      this.wreckCoreMat.emissiveIntensity = 2.0 + Math.sin(runTime * 13.4) * 0.55;
    }

    this._camQuat.copy(this.camera.quaternion);
    for (let i = 0; i < this.wreckFlames.length; i++) {
      const f = this.wreckFlames[i];
      const waveA = Math.sin(runTime * f.speed + f.phase);
      const waveB = Math.cos(runTime * (f.speed * 1.47) + f.phase * 1.7);
      const scaleW = f.baseW * (0.86 + waveA * 0.16);
      const scaleH = f.baseH * (0.84 + waveB * 0.22);
      f.mesh.quaternion.copy(this._camQuat);
      f.mesh.position.set(
        f.baseX + waveA * 0.08,
        f.baseY + (scaleH - f.baseH) * 0.35,
        f.baseZ + waveB * 0.06
      );
      f.mesh.scale.set(scaleW, scaleH, 1);
      f.material.opacity = clamp(0.72 + waveA * 0.18 + waveB * 0.08, 0.45, 0.95);
    }

    // Rising glowing orange embers from wreck
    const ePos = this.wreckEmberPositions;
    const eVel = this.wreckEmberVelocities;
    for (let i = 0; i < WRECK_EMBER_COUNT; i++) {
      const idx = i * 3;
      const swirl = Math.sin(runTime * 3.8 + i * 1.3) * 0.45;
      ePos[idx] += (eVel[idx] + swirl) * dt;
      ePos[idx + 1] += eVel[idx + 1] * dt;
      ePos[idx + 2] += eVel[idx + 2] * dt;

      if (ePos[idx + 1] > 6.4) {
        ePos[idx] = WRECK_POS_X + (Math.random() - 0.5) * 1.8;
        ePos[idx + 1] = 0.55 + Math.random() * 0.45;
        ePos[idx + 2] = WRECK_POS_Z + (Math.random() - 0.5) * 1.8;
      }
    }
    const emberAttr = this.wreckEmberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    emberAttr.needsUpdate = true;

    // Dark rising soot smoke puffs
    for (let i = 0; i < this.wreckSmokeSlots.length; i++) {
      const s = this.wreckSmokeSlots[i];
      const t = (runTime * s.speed + s.phase) % 1;
      const puffScale = 1.15 + t * 2.65;
      s.mesh.quaternion.copy(this._camQuat);
      s.mesh.position.set(
        WRECK_POS_X + 0.1 + t * s.driftX + Math.sin(runTime * 1.6 + i) * 0.22,
        1.15 + t * 6.4,
        WRECK_POS_Z + 0.1 + t * s.driftZ
      );
      s.mesh.scale.set(puffScale, puffScale, 1);
      const fadeIn = clamp(t * 4.5, 0, 1);
      const fadeOut = clamp((1 - t) * 1.35, 0, 1);
      s.material.opacity = 0.46 * fadeIn * fadeOut;
    }

    // 2b. Mid-Field Tactical Fire Braziers: Flickering PointLights (36..48) & Rising Embers
    for (let b = 0; b < this.brazierLights.length; b++) {
      const br = this.brazierLights[b];
      if (br.light) {
        if (this.lowGraphics) {
          br.light.intensity = 0;
        } else {
          const bFlicker =
            42.0 +
            Math.sin(runTime * 12.6 + br.phase) * 3.4 +
            Math.cos(runTime * 21.3 + br.phase * 1.7) * 2.2;
          br.light.intensity = clamp(bFlicker, 36, 48);
          br.light.position.set(
            br.baseX + Math.sin(runTime * 15.1 + br.phase) * 0.08,
            2.25 + Math.cos(runTime * 18.4 + br.phase) * 0.06,
            br.baseZ + Math.cos(runTime * 13.7 + br.phase) * 0.08
          );
        }
      }

      const bp = br.emberPositions;
      const bv = br.emberVelocities;
      const count = bp.length / 3;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        bp[idx] += (bv[idx] + Math.sin(runTime * 4.2 + i + br.phase) * 0.25) * dt;
        bp[idx + 1] += bv[idx + 1] * dt;
        bp[idx + 2] += bv[idx + 2] * dt;
        if (bp[idx + 1] > 4.9) {
          bp[idx] = br.baseX + (Math.random() - 0.5) * 0.7;
          bp[idx + 1] = 1.05 + Math.random() * 0.35;
          bp[idx + 2] = br.baseZ + (Math.random() - 0.5) * 0.7;
        }
      }
      const bAttr = br.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      bAttr.needsUpdate = true;
    }

    // 3. Subtle corner amber beacon pulse
    const pulse = 1.0 + Math.sin(runTime * 2.8) * 0.45;
    for (let i = 0; i < this.beaconMaterials.length; i++) {
      this.beaconMaterials[i].emissiveIntensity = pulse;
    }
  }

  private projectWorld(
    wx: number,
    wy: number,
    wz: number
  ): { x: number; y: number; visible: boolean } {
    this._projVec.set(wx, wy, wz).project(this.camera);
    const visible = this._projVec.z >= -1 && this._projVec.z <= 1;
    return {
      x: (this._projVec.x * 0.5 + 0.5) * this.cssWidth,
      y: (-this._projVec.y * 0.5 + 0.5) * this.cssHeight,
      visible,
    };
  }

  /**
   * Renders razor-sharp 2D tactical HUD overlays aligned to 3D world projections:
   * damage vignette, enemy micro health bars, target lock-on brackets,
   * floating damage numbers, and floating MilSim virtual joystick.
   */
  private renderOverlay(state: CombatRenderState): void {
    const ctx = this.overlayCtx;
    const w = this.cssWidth;
    const h = this.cssHeight;

    // Ensure canvas transform is exact even if CombatEngine.resize touched overlayCanvas
    const targetW = Math.round(w * this.overlayDpr);
    const targetH = Math.round(h * this.overlayDpr);
    if (this.overlayCanvas.width !== targetW || this.overlayCanvas.height !== targetH) {
      this.overlayCanvas.width = targetW;
      this.overlayCanvas.height = targetH;
    }

    ctx.setTransform(this.overlayDpr, 0, 0, this.overlayDpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Subtle Combat Damage Vignette
    if (state.damageVignette > 0.005) {
      const alpha = clamp(state.damageVignette * 0.65, 0, 0.72);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const outerR = Math.hypot(cx, cy);
      const grad = ctx.createRadialGradient(cx, cy, outerR * 0.38, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(180, 32, 24, 0)');
      grad.addColorStop(1, `rgba(190, 36, 26, ${alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Compact Enemy Health Bars (damaged non-boss hostiles)
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.kind === 'boss') continue;
      if (e.hpRatio >= 0.995 && !e.slowed && !e.burning) continue;

      const ex = this.toWorldX(e.x, state.arenaW);
      const ez = this.toWorldZ(e.y, state.arenaH);
      const barY =
        (e.kind === 'charger' || e.kind === 'shielder'
          ? 2.85
          : e.kind === 'spitter' || e.kind === 'wraith'
            ? 2.35
            : e.kind === 'bomber'
              ? 2.05
              : 1.85) * 1.25;
      const pt = this.projectWorld(ex, barY, ez);
      if (!pt.visible) continue;

      const barW = e.kind === 'charger' || e.kind === 'shielder' ? 32 : 24;
      const barH = 3.5;
      const bx = Math.round(pt.x - barW * 0.5);
      const by = Math.round(pt.y - 6);

      ctx.fillStyle = 'rgba(12, 16, 17, 0.82)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

      const fillW = Math.max(0, Math.round(barW * clamp(e.hpRatio, 0, 1)));
      ctx.fillStyle =
        e.hpRatio < 0.35 ? '#d94d3b' : e.hpRatio < 0.65 ? '#cf9c3e' : '#85ad65';
      ctx.fillRect(bx, by, fillW, barH);

      if (e.slowed || e.burning) {
        let pipX = bx + barW + 3;
        if (e.slowed) {
          ctx.fillStyle = '#5ee0ff';
          ctx.fillRect(pipX, by, 3, barH);
          pipX += 4;
        }
        if (e.burning) {
          ctx.fillStyle = '#ff8438';
          ctx.fillRect(pipX, by, 3, barH);
        }
      }
    }

    // 3. Tactical Target Lock-On Reticle Brackets
    if (state.player.targetX !== null && state.player.targetY !== null) {
      const tx = this.toWorldX(state.player.targetX, state.arenaW);
      const tz = this.toWorldZ(state.player.targetY, state.arenaH);
      const pt = this.projectWorld(tx, 1.05, tz);
      if (pt.visible) {
        const pulse = Math.sin(state.runTime * 11) * 1.8;
        const r = clamp(state.player.targetRadius * 1.05, 14, 34) + pulse;
        const arm = Math.max(5, r * 0.36);

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.strokeStyle = state.player.moving
          ? 'rgba(207, 156, 62, 0.72)'
          : 'rgba(228, 76, 54, 0.92)';
        ctx.lineWidth = 1.6;

        // 4-corner MilSim L-brackets
        ctx.beginPath();
        // Top-left
        ctx.moveTo(-r, -r + arm);
        ctx.lineTo(-r, -r);
        ctx.lineTo(-r + arm, -r);
        // Top-right
        ctx.moveTo(r - arm, -r);
        ctx.lineTo(r, -r);
        ctx.lineTo(r, -r + arm);
        // Bottom-right
        ctx.moveTo(r, r - arm);
        ctx.lineTo(r, r);
        ctx.lineTo(r - arm, r);
        // Bottom-left
        ctx.moveTo(-r + arm, r);
        ctx.lineTo(-r, r);
        ctx.lineTo(-r, r - arm);
        ctx.stroke();

        // Micro lock label
        ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = state.player.moving
          ? 'rgba(207, 156, 62, 0.85)'
          : 'rgba(238, 108, 86, 0.95)';
        ctx.fillText(state.player.moving ? 'TRK' : 'LOCK', 0, -r - 2.5);
        ctx.restore();
      }
    }

    // 4. Floating Damage Numbers & Tactical Callouts
    if (state.floatingTexts.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < state.floatingTexts.length; i++) {
        const ft = state.floatingTexts[i];
        const fx = this.toWorldX(ft.x, state.arenaW);
        const fz = this.toWorldZ(ft.y, state.arenaH);
        const rise = 2.0 + (1 - clamp(ft.lifeRatio, 0, 1)) * 1.45;
        const pt = this.projectWorld(fx, rise, fz);
        if (!pt.visible) continue;

        const alpha = clamp(ft.lifeRatio * 1.6, 0, 1);
        const critScale = ft.isCrit ? 1.22 : 1;
        const fontSize = Math.round(clamp(ft.size * 1.05 * critScale, 10, 24));
        ctx.globalAlpha = alpha;
        ctx.font = `${ft.isCrit ? 800 : 700} ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
        if (ft.isCrit) {
          ctx.shadowColor = '#ffaa00';
          ctx.shadowBlur = 8;
        } else {
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
        }
        ctx.lineWidth = ft.isCrit ? 3.5 : 3;
        ctx.strokeStyle = 'rgba(10, 13, 14, 0.9)';
        ctx.strokeText(ft.text, pt.x, pt.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, pt.x, pt.y);
      }
      ctx.restore();
    }

    // 5. Floating MilSim Virtual Joystick Ring
    if (state.joystick.active) {
      const scale = Math.min(w / state.arenaW, h / state.arenaH);
      const offsetX = (w - state.arenaW * scale) * 0.5;
      const offsetY = (h - state.arenaH * scale) * 0.5;

      const ox = offsetX + state.joystick.originX * scale;
      const oy = offsetY + state.joystick.originY * scale;
      const cx = offsetX + state.joystick.currX * scale;
      const cy = offsetY + state.joystick.currY * scale;
      const outerR = 44 * scale;
      const puckR = 15 * scale;

      ctx.save();
      // Subtle translucent base pad
      ctx.beginPath();
      ctx.arc(ox, oy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(18, 24, 25, 0.34)';
      ctx.fill();

      // Segmented tactical outer ring
      ctx.strokeStyle = 'rgba(186, 198, 190, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cardinal ticks
      ctx.strokeStyle = 'rgba(207, 156, 62, 0.55)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(ox - outerR - 4, oy);
      ctx.lineTo(ox - outerR + 4, oy);
      ctx.moveTo(ox + outerR - 4, oy);
      ctx.lineTo(ox + outerR + 4, oy);
      ctx.moveTo(ox, oy - outerR - 4);
      ctx.lineTo(ox, oy - outerR + 4);
      ctx.moveTo(ox, oy + outerR - 4);
      ctx.lineTo(ox, oy + outerR + 4);
      ctx.stroke();

      // Vector tether
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(cx, cy);
      ctx.strokeStyle = 'rgba(207, 156, 62, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Thumb puck
      ctx.beginPath();
      ctx.arc(cx, cy, puckR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(207, 156, 62, 0.28)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(229, 189, 106, 0.92)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Center dot
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#f0d592';
      ctx.fill();
      ctx.restore();
    }

    // 6. Live Diegetic Circular Tactical Radar (Top-Left below CombatHUD bar)
    this.renderTacticalRadar(ctx, state);
  }

  /**
   * Renders a crisp olive-green translucent circular tactical radar at (46, 96) CSS px
   * with rotating sweep wedge, operator directional view cone, and real-time entity blips.
   */
  private renderTacticalRadar(ctx: CanvasRenderingContext2D, state: CombatRenderState): void {
    const cx = 46;
    const cy = 132;
    const r = 32;
    // Map ~260 logical px around operator onto radar radius
    const radarScale = (r - 3.5) / 260;

    ctx.save();

    // 1. Translucent dark olive radar body
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 26, 18, 0.58)';
    ctx.fill();

    // Clip interior for sweep & grid
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    ctx.clip();

    // 2. Rotating radar sweep wedge (runTime * 1.6)
    const sweepAngle = state.runTime * 1.6;
    const trailArc = 0.72;
    const wedgeSteps = 5;
    for (let s = 0; s < wedgeSteps; s++) {
      const a0 = sweepAngle - ((s + 1) / wedgeSteps) * trailArc;
      const a1 = sweepAngle - (s / wedgeSteps) * trailArc;
      const alpha = (1 - s / wedgeSteps) * 0.16;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = `rgba(136, 198, 96, ${alpha.toFixed(3)})`;
      ctx.fill();
    }

    // Leading phosphor sweep line
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweepAngle) * r, cy + Math.sin(sweepAngle) * r);
    ctx.strokeStyle = 'rgba(166, 224, 114, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // 3. Inner range ring & subtle crosshair lines
    ctx.strokeStyle = 'rgba(136, 190, 92, 0.24)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    // 4. Operator directional view cone
    const viewAngle = state.player.angle;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 15, viewAngle - 0.4, viewAngle + 0.4);
    ctx.closePath();
    ctx.fillStyle = 'rgba(196, 232, 134, 0.22)';
    ctx.fill();

    const px = state.player.x;
    const py = state.player.y;
    const maxBlipDist = r - 3.2;

    // 5. Dropped Supply Crates (chartreuse-green blips)
    ctx.fillStyle = '#c9df42';
    for (let i = 0; i < state.pickups.length; i++) {
      const p = state.pickups[i];
      if (p.kind !== 'crate') continue;
      let bx = (p.x - px) * radarScale;
      let by = (p.y - py) * radarScale;
      const dist = Math.hypot(bx, by);
      if (dist > maxBlipDist) {
        const k = maxBlipDist / dist;
        bx *= k;
        by *= k;
      }
      ctx.beginPath();
      ctx.arc(cx + bx, cy + by, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Active Enemies (red dots) & Brood Mother Boss (pulsing large amber-red dot)
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      let bx = (e.x - px) * radarScale;
      let by = (e.y - py) * radarScale;
      const dist = Math.hypot(bx, by);
      if (dist > maxBlipDist) {
        const k = maxBlipDist / dist;
        bx *= k;
        by *= k;
      }

      if (e.kind === 'boss') {
        const pulse = 0.5 + 0.5 * Math.sin(state.runTime * 7.5);
        const bossR = 3.4 + pulse * 1.1;
        const bossRingRgb =
          e.bossVariant === 1
            ? '255, 68, 52'
            : e.bossVariant === 2
              ? '178, 102, 255'
              : '255, 170, 43';
        const bossFill =
          e.bossVariant === 1 ? '#ff4434' : e.bossVariant === 2 ? '#b266ff' : '#ffaa2b';
        ctx.beginPath();
        ctx.arc(cx + bx, cy + by, bossR + 2.2, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${bossRingRgb}, ${(0.35 + pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx + bx, cy + by, bossR, 0, Math.PI * 2);
        ctx.fillStyle = bossFill;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(cx + bx, cy + by, e.kind === 'shielder' || e.kind === 'charger' ? 2.5 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle =
          e.kind === 'bomber'
            ? '#ff8426'
            : e.kind === 'wraith'
              ? '#b266ff'
              : e.kind === 'shielder'
                ? '#55d8ff'
                : '#ff4b3e';
        ctx.fill();
      }
    }

    // 7. Center bright operator dot
    ctx.beginPath();
    ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = '#e8ffba';
    ctx.fill();

    ctx.restore();

    // 8. Crisp thin tactical green perimeter ring & cardinal ticks
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(136, 190, 92, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy - r - 2);
    ctx.lineTo(cx, cy - r + 3);
    ctx.moveTo(cx, cy + r - 3);
    ctx.lineTo(cx, cy + r + 2);
    ctx.moveTo(cx - r - 2, cy);
    ctx.lineTo(cx - r + 3, cy);
    ctx.moveTo(cx + r - 3, cy);
    ctx.lineTo(cx + r + 2, cy);
    ctx.strokeStyle = 'rgba(156, 212, 108, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.restore();
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    // Dispose synced maps
    for (const rig of this.obstacleMap.values()) {
      this.scene.remove(rig.group);
      disposeObject3D(rig.group);
    }
    this.obstacleMap.clear();

    for (const entry of this.enemyMap.values()) {
      this.scene.remove(entry.rig.group);
      disposeObject3D(entry.rig.group);
    }
    this.enemyMap.clear();

    for (const visual of this.droneMap.values()) {
      this.scene.remove(visual.rig.group);
      disposeObject3D(visual.rig.group);
    }
    this.droneMap.clear();

    for (const entry of this.pickupMap.values()) {
      this.scene.remove(entry.group);
      disposeObject3D(entry.group);
    }
    this.pickupMap.clear();

    for (const visual of this.decalMap.values()) {
      this.scene.remove(visual.mesh);
      visual.material.dispose();
    }
    this.decalMap.clear();

    for (const visual of this.mortarMap.values()) {
      this.scene.remove(visual.ringMesh);
      this.scene.remove(visual.projMesh);
      visual.ringMaterial.dispose();
      visual.projMaterial.dispose();
    }
    this.mortarMap.clear();

    for (const slot of this.acidPoolPool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    this.acidPoolPool.length = 0;

    for (const slot of this.cryoZonePool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    this.cryoZonePool.length = 0;

    // Dispose tracer & smoke trail pools
    (Object.keys(this.tracerPools) as TracerKind[]).forEach((kind) => {
      for (const slot of this.tracerPools[kind]) {
        this.scene.remove(slot.mesh);
        slot.material.dispose();
      }
    });
    for (const slot of this.smokeTrailPool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    for (const slot of this.empPulsePool) {
      this.scene.remove(slot.mesh);
      this.scene.remove(slot.wallMesh);
      slot.material.dispose();
      slot.wallMat.dispose();
    }
    this.empPulsePool.length = 0;

    for (const slot of this.meleeSlashPool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    this.meleeSlashPool.length = 0;

    for (const slot of this.lightningBoltPool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    this.lightningBoltPool.length = 0;

    for (const group of this.orbitalBladePool) {
      this.scene.remove(group);
    }
    this.orbitalBladePool.length = 0;
    for (const g of this.sharedBladeGeoms) g.dispose();
    for (const m of this.sharedBladeMats) m.dispose();
    this.sharedBladeGeoms.length = 0;
    this.sharedBladeMats.length = 0;

    for (const slot of this.meteorPool) {
      this.scene.remove(slot.fallGroup);
      this.scene.remove(slot.trailMesh);
      this.scene.remove(slot.domeMesh);
      this.scene.remove(slot.ringMesh);
      slot.trailMat.dispose();
      slot.domeMat.dispose();
      slot.ringMat.dispose();
    }
    this.meteorPool.length = 0;
    for (const g of this.sharedMeteorGeoms) g.dispose();
    for (const m of this.sharedMeteorMats) m.dispose();
    this.sharedMeteorGeoms.length = 0;
    this.sharedMeteorMats.length = 0;
    this.sharedFlameGeom.dispose();
    this.sharedFlameOuterMat.dispose();
    this.sharedFlameInnerMat.dispose();

    // Dispose remaining scene objects
    disposeObject3D(this.scene);

    // Dispose shared geometries
    this.unitPlaneXZ.dispose();
    this.unitCircleXZ.dispose();
    this.unitRingXZ.dispose();
    this.empWallGeom.dispose();
    this.meleeCrescentGeom.dispose();
    this.mortarProjGeom.dispose();
    this.tracerGeom.dispose();
    this.smokeTrailGeom.dispose();

    // Dispose procedural & baked sector textures
    this.groundTextures.map.dispose();
    this.groundTextures.bumpMap.dispose();
    this.groundTextures.roughnessMap.dispose();
    this.concreteTextures.map.dispose();
    this.concreteTextures.bumpMap.dispose();
    this.sandbagTextures.map.dispose();
    this.sandbagTextures.bumpMap.dispose();
    this.softParticleTex.dispose();
    this.ichorDecalTex.dispose();
    this.scorchDecalTex.dispose();
    this.envRT?.dispose();
    this.envRT = null;

    for (let i = 0; i < this.sectorTextures.length; i++) {
      this.sectorTextures[i]?.dispose();
      this.sectorTextures[i] = null;
    }

    // Dispose post-processing resources
    if (this.postRT) {
      this.postRT.dispose();
      this.postRT = null;
    }
    if (this.postQuad) {
      this.postQuad.geometry.dispose();
    }
    if (this.postMaterial) {
      this.postMaterial.dispose();
    }

    this.wreckFlames.length = 0;
    this.wreckSmokeSlots.length = 0;
    this.brazierLights.length = 0;

    this.renderer.dispose();
  }
}
