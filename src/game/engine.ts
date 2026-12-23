import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { gameAudio } from './audio';
import { createOrganicRockGeo } from './cavernEnv';
import {
  createHorizonSmokePlumes,
  createOutdoorEnvMap,
  createOutdoorFoliageSet,
  createOutdoorSkyDome,
  createOutdoorTerrainGeometry,
  getOutdoorTerrainHeight,
  type SmokePlumeHandle,
} from './outdoorEnv';
import {
  ARENA_RADIUS,
  CLASSES_DB,
  createArenaObstacles,
  MAPS_DB,
  PERKS_POOL,
  PREMIUM_PERKS_POOL,
  STARTER_WEAPONS,
  WEAPONS_DB,
} from './data';
import {
  createBiomePillar,
  createBoscoModel,
  createCrystalCluster,
  createDwarfModel,
  createEnemyAssetCache,
  createEnemyModelPooled,
  createFireBrazier,
  createFlareMesh,
  createFppWeaponViewmodel,
  createLootBeamTexture,
  createOreVeinModel,
  createRunicCircleTexture,
  createSoftGlowParticleTexture,
  type BoscoRig,
  type BrazierHandle,
  type DwarfRig,
  type EnemyAssetCache,
  type EnemyRig,
  type FppViewmodelRig,
} from './models';
import {
  applyXpGain,
  calculateEnemyStatsForTime,
  computeAimAssistSteer,
  computeBulletMagnetismDir,
  computeElementalReaction,
  computeWaveSchedule,
  detectBoscoSynergy,
  getComputedWeaponStats,
  getGoldRerollCost,
  getNextShopNitraThreshold,
  getWeaponUpgradeText,
  resolveObstacleCollision,
  snapTo8Directions,
  type AimAssistCandidate,
} from './rules';
import {
  getBestScoreFromSaves,
  loadSaveSlots,
  loadStoredSettings,
  storeSaveSlots,
  storeSettings,
} from './storage';
import {
  createBiomeFloorPbr,
  createBrushedArmorMaps,
  createChitinMaps,
  createFxTexturePack,
  createRockPbr,
  type FxTexturePack,
  type PbrTextureSet,
} from './textures';
import type {
  BossHudInfo,
  ChoiceMode,
  DwarfClassId,
  ElementType,
  EnemyKind,
  GameScreenState,
  GameSettings,
  HudSnapshot,
  Obstacle,
  PerkDef,
  RunSnapshot,
  SaveSlotData,
  ShopOfferDef,
  WaveEventKind,
  WeaponDef,
  WeaponInstance,
} from './types';

interface ActiveEnemy {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  bossName?: string;
  rig: EnemyRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  damage: number;
  xp: number;
  score: number;
  burnTimer: number;
  burnDps: number;
  chillTimer: number;
  chillSlow: number;
  hitFlash: number;
  walkDist: number;
  flankSign: number;
  state: 'chase' | 'windup' | 'lunge' | 'recover' | 'ko';
  stateTimer: number;
  lungeDirX: number;
  lungeDirZ: number;
  hasToken: boolean;
  koTimer: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  dmg: number;
  element: ElementType;
  pierceLeft: number;
  statusBonus: number;
  statusDuration: number;
  areaBonus: number;
  isRocket: boolean;
  isSaw: boolean;
  hitIds: Set<number>;
}

interface ActivePickup {
  kind: 'xp' | 'nitra' | 'gold' | 'morkite';
  mesh: THREE.Group;
  gem: THREE.Mesh;
  x: number;
  z: number;
  value: number;
  age: number;
  bobPhase: number;
}

interface ActiveShockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface ActiveOreVein {
  kind: 'nitra' | 'gold' | 'morkite';
  x: number;
  z: number;
  progress: number;
  mineTime: number;
  yieldAmt: number;
  respawnTimer: number;
  depleted: boolean;
  sparkTimer: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  crystalGroup: THREE.Group;
}

interface PooledParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size0: number;
  gravity: number;
}

interface DamagePopupData {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSettingsChange: (settings: GameSettings) => void;
  onSavesChange: (slots: Array<SaveSlotData | null>) => void;
  onToast: (msg: string) => void;
}

const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _projV = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _assistCandidates: AimAssistCandidate[] = [];
const _assistPool: AimAssistCandidate[] = [];

function collectAssistCandidates(
  enemies: ReadonlyArray<{ state: string; x: number; z: number; isBoss: boolean }>,
): AimAssistCandidate[] {
  _assistCandidates.length = 0;
  let poolIdx = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.state === 'ko') continue;
    let slot = _assistPool[poolIdx];
    if (!slot) {
      slot = { x: 0, y: 0, z: 0 };
      _assistPool[poolIdx] = slot;
    }
    slot.x = e.x;
    slot.y = getOutdoorTerrainHeight(e.x, e.z, ARENA_RADIUS) + (e.isBoss ? 1.55 : 0.85);
    slot.z = e.z;
    _assistCandidates.push(slot);
    poolIdx++;
  }
  return _assistCandidates;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function elementToHex(el: ElementType): number {
  return el === 'Ogień' ? 0xff7b29 : el === 'Lód' ? 0x52caff : 0xf4c44e;
}

export class DeepRockEngine {
  private container: HTMLElement;
  private popupLayer: HTMLElement | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGPURenderer;
  private rendererReady = false;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.CubeRenderTarget | null = null;

  private floorPbr: PbrTextureSet | null = null;
  private rockPbr: PbrTextureSet | null = null;
  private armorMaps: { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; dispose: () => void };
  private chitinMaps: PbrTextureSet;
  private fxPack: FxTexturePack;
  private enemyCache: EnemyAssetCache;

  private arenaGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private veinGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private lightsGroup = new THREE.Group();
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private playerLight!: THREE.PointLight;
  private playerSpot!: THREE.SpotLight;
  private playerSpotTarget = new THREE.Object3D();

  private dwarfRig: DwarfRig;
  private fppViewmodel: FppViewmodelRig;
  private boscoRig: BoscoRig;
  private flareObj: { group: THREE.Group; light: THREE.PointLight; glowMat: THREE.MeshStandardMaterial };
  private dustPoints: THREE.Points | null = null;
  private emberPoints: THREE.Points | null = null;
  private braziers: BrazierHandle[] = [];
  private smokeHandles: SmokePlumeHandle[] = [];
  private autoSaveTimer = 0;
  private biomeRockMat: THREE.MeshStandardMaterial | null = null;
  private runicPadMesh: THREE.Mesh | null = null;
  private heroAuraMesh: THREE.Mesh | null = null;
  private runicCircleTex: THREE.CanvasTexture | null = null;
  private softParticleTex: THREE.CanvasTexture | null = null;
  private lootBeamTex: THREE.CanvasTexture | null = null;
  private lootBeamGeo: THREE.PlaneGeometry | null = null;
  private lootBeamMats: Record<string, THREE.MeshBasicMaterial> = {};
  private shockwaveGeo: THREE.RingGeometry | null = null;
  private shockwaves: ActiveShockwave[] = [];

  // Game configuration
  private settings: GameSettings;
  private saveSlots: Array<SaveSlotData | null>;
  private selectedClass: DwarfClassId = 'gunner';
  private selectedMapIdx = 0;
  private selectedStarterIdx = 0;
  private loadedSlotIdx: number | null = null;

  // Game state
  private screen: GameScreenState = 'title';
  private overlayOpen = false;
  private runId = 1;
  private obstacles: Obstacle[] = [];
  private enemies: ActiveEnemy[] = [];
  private oreVeins: ActiveOreVein[] = [];
  private projectiles: ActiveProjectile[] = [];
  private pickups: ActivePickup[] = [];
  private particles: PooledParticle[] = [];
  private popups: Array<{ data: DamagePopupData; el: HTMLDivElement }> = [];
  private particleCursor = 0;
  private nextEnemyId = 1;
  private nextPopupId = 1;

  // Player state
  private px = 0;
  private pz = 0;
  private pyaw = 0;
  private playerWalkDist = 0;
  private hp = 140;
  private maxHp = 140;
  private hpGhost = 140;
  private xp = 0;
  private xpNext = 35;
  private level = 1;
  private wave = 1;
  private waveProgress = 0;
  private waveDuration = 28;
  private waveEvent: WaveEventKind = 'normal';
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private lastBossWaveSpawned = 0;
  private lastEventKey = '';
  private runTime = 0;
  private kills = 0;
  private score = 0;
  private nitra = 0;
  private gold = 0;
  private morkite = 0;
  private damageTaken = 0;
  private invulnTimer = 0;
  private playerHitFlash = 0;
  private moveSpeed = 7.4;
  private dmgMult = 1.15;
  private rateMult = 1.0;
  private rangeMult = 1.0;
  private accMult = 1.0;
  private projSpeedMult = 1.0;
  private bonusProjectiles = 0;
  private acquiredPerks: string[] = [];
  private weapons: WeaponInstance[] = [];
  private autoFire = true;
  private muted = false;
  private prevVolMaster = 0.75;

  // Mining UI state
  private miningTargetLabel: string | null = null;
  private miningProgress = 0;

  // Nitra Supply Shop & Gold Reroll state
  private shopPurchaseCount = 0;
  private shopNotifiedThreshold = 0;
  private shopOffers: ShopOfferDef[] = [];
  private rerollCount = 0;

  // Bosco state
  private boscoX = 1.8;
  private boscoZ = 1.4;
  private boscoTimer = 0.45;
  private boscoSynergy = 'Salwa kinetyczna';

  // Flare state
  private flareActive = false;
  private flareTimer = 0;
  private flareCooldown = 0;
  private flareX = 0;
  private flareZ = 0;
  private flareVx = 0;
  private flareVz = 0;
  private flareY = 0;
  private flareVy = 0;

  // Heroic Dash state (Eternium / Diablo IV style)
  private dashCooldown = 0;
  private readonly dashMaxCooldown = 3.0;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 1;

  // Choice modal state
  private choiceMode: ChoiceMode = 'PERK';
  private choices: Array<WeaponDef | PerkDef> = [];
  private choiceIndex = 0;

  // Camera & juice
  private camPos = new THREE.Vector3(0, 16, 15);
  private camTarget = new THREE.Vector3(0, 1, 0);
  private titleAngle = 0.4;
  private trauma = 0;
  private hitstop = 0;
  private weaponRecoil = 0;
  private deathDelayTimer = 0;
  private pendingDefeat = false;

  // Spawner & AI tokens
  private spawnTimer = 0.6;
  private activeAttackTokens = 0;
  private readonly maxAttackTokens = 3;

  // FPP Camera & look state
  private cameraMode: 'fpp' | 'tpp' = 'fpp';
  private fppYaw = 0;
  private fppPitch = -0.04;
  private lookSwayX = 0;
  private lookSwayY = 0;
  private hitmarkerTimer = 0;
  private hitmarkerKill = false;
  private pointerLocked = false;
  private dragLooking = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private touchFire = false;
  private adsActive = false;

  // Input state
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private mouseDown = false;
  private gamepadConnected = false;

  // Shared geometries & materials (ZERO per-shot allocations!)
  private projGeos: Record<string, THREE.BufferGeometry> = {};
  private projMats: Record<ElementType, THREE.MeshStandardMaterial>;
  private pickupGeos: Record<string, THREE.BufferGeometry> = {};
  private pickupMats: Record<string, THREE.MeshStandardMaterial> = {};
  private beamLine: THREE.Line;
  private beamTimer = 0;

  // Post-processing HDR TSL RenderPipeline (WebGPU & WebGL2 GPU)
  private renderPipeline: THREE.RenderPipeline | null = null;
  private bloomNode: ReturnType<typeof bloom> | null = null;

  // Loop management
  private frameId = 0;
  private isTimeoutId = false;
  private disposed = false;
  private lastTickMs = 0;
  private lastFrameRenderMs = 0;
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private displayFps = 60;
  private displayFrameMs = 16.6;
  private minimapAccum = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = loadStoredSettings();
    this.autoFire = this.settings.autoFire;
    this.saveSlots = loadSaveSlots();
    this.prevVolMaster = this.settings.volMaster || 0.75;
    gameAudio.setSettings(this.settings);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = this.createRendererInstance(this.settings.renderBackend === 'webgl');

    const { w, h } = this.computeRenderSize();
    this.renderer.setPixelRatio(this.computePixelRatio());
    this.renderer.setSize(w, h, false);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.settings.fov || 74, w / h, 0.12, 340);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.copy(this.camPos);
    this.scene.add(this.camera);

    const maxAniso = this.isSoftwareGl ? 1 : 4;
    this.armorMaps = createBrushedArmorMaps(maxAniso);
    this.chitinMaps = createChitinMaps(maxAniso);
    this.fxPack = createFxTexturePack();

    const sharedMaps = {
      armorNormal: this.armorMaps.normalMap,
      armorRoughness: this.armorMaps.roughnessMap,
      chitinMap: this.chitinMaps.map,
      chitinNormal: this.chitinMaps.normalMap,
      chitinRoughness: this.chitinMaps.roughnessMap,
      contactShadow: this.fxPack.contactShadow,
    };
    this.enemyCache = createEnemyAssetCache(sharedMaps);

    this.projMats = {
      Fizyczne: new THREE.MeshStandardMaterial({
        color: 0xf4c44e,
        emissive: 0xd9a12e,
        emissiveIntensity: 1.85,
        roughness: 0.2,
      }),
      Ogień: new THREE.MeshStandardMaterial({
        color: 0xff7b29,
        emissive: 0xff5a12,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
      Lód: new THREE.MeshStandardMaterial({
        color: 0x52caff,
        emissive: 0x1aaeff,
        emissiveIntensity: 2.0,
        roughness: 0.16,
      }),
    };

    this.scene.add(this.lightsGroup);
    this.scene.add(this.arenaGroup);
    this.scene.add(this.veinGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.fxGroup);

    this.setupLights();
    this.initSharedAssets();
    this.initParticlePool();

    this.dwarfRig = createDwarfModel(CLASSES_DB[this.selectedClass], sharedMaps);
    this.entityGroup.add(this.dwarfRig.group);

    this.fppViewmodel = createFppWeaponViewmodel(sharedMaps);
    this.fppViewmodel.group.visible = false;
    this.camera.add(this.fppViewmodel.group);

    this.boscoRig = createBoscoModel(sharedMaps);
    this.entityGroup.add(this.boscoRig.group);

    this.flareObj = createFlareMesh();
    this.flareObj.group.visible = false;
    this.fxGroup.add(this.flareObj.group);

    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 1, 0),
    ]);
    const beamMat = new THREE.LineBasicMaterial({ color: 0xf4c44e, transparent: true, opacity: 0.9 });
    this.beamLine = new THREE.Line(beamGeo, beamMat);
    this.beamLine.visible = false;
    this.fxGroup.add(this.beamLine);

    this.buildArena(this.selectedMapIdx);
    this.resetRunState(false);
    this.applyGraphicsSettingsToScene();

    this.attachEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startNewRun();
    } else {
      this.setScreen('title');
      this.emitHud();
    }

    this.lastTickMs = performance.now();
    this.stepSimulation(0.016);
    void this.initRenderer();
  }

  private createRendererInstance(forceWebGL: boolean): THREE.WebGPURenderer {
    const r = new THREE.WebGPURenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      forceWebGL,
    });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.96;
    r.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.style.display = 'block';
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    r.domElement.dataset.testid = 'game-canvas';
    this.container.appendChild(r.domElement);
    return r;
  }

  private getSafeAnisotropy(): number {
    if (this.isSoftwareGl || !this.rendererReady) return 1;
    try {
      return Math.max(1, Math.min(16, this.renderer.getMaxAnisotropy()));
    } catch {
      return 4;
    }
  }

  private updateTextureAnisotropy(aniso: number) {
    const apply = (tex?: THREE.Texture | null) => {
      if (!tex) return;
      tex.anisotropy = aniso;
      tex.needsUpdate = true;
    };
    apply(this.armorMaps.normalMap);
    apply(this.armorMaps.roughnessMap);
    apply(this.chitinMaps.map);
    apply(this.chitinMaps.normalMap);
    apply(this.chitinMaps.roughnessMap);
    if (this.floorPbr) {
      apply(this.floorPbr.map);
      apply(this.floorPbr.normalMap);
      apply(this.floorPbr.roughnessMap);
    }
    if (this.rockPbr) {
      apply(this.rockPbr.map);
      apply(this.rockPbr.normalMap);
      apply(this.rockPbr.roughnessMap);
    }
  }

  private async initRenderer() {
    try {
      await this.renderer.init();
    } catch {
      if (this.disposed) return;
      // Fallback safely to WebGL2 backend if WebGPU initialization fails on device
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      try {
        await this.renderer.dispose();
      } catch {
        // ignore cleanup error on failed init
      }
      this.renderer = this.createRendererInstance(true);
      const { w, h } = this.computeRenderSize();
      this.renderer.setPixelRatio(this.computePixelRatio());
      this.renderer.setSize(w, h, false);
      await this.renderer.init();
    }

    if (this.disposed) {
      try {
        await this.renderer.dispose();
      } catch {
        // ignore
      }
      return;
    }

    this.rendererReady = true;
    this.renderer.onDeviceLost = info => {
      if (this.disposed || info.reason === 'destroyed') return;
      this.rendererReady = false;
      this.callbacks.onToast('Reset sterownika GPU — przywracanie widoku 3D...');
      window.setTimeout(() => {
        if (this.disposed) return;
        this.renderPipeline?.dispose();
        this.renderPipeline = null;
        this.bloomNode = null;
        if (this.renderer.domElement.parentNode === this.container) {
          this.container.removeChild(this.renderer.domElement);
        }
        void this.renderer.dispose().finally(() => {
          if (this.disposed) return;
          this.renderer = this.createRendererInstance(this.settings.renderBackend === 'webgl');
          const { w, h } = this.computeRenderSize();
          this.renderer.setPixelRatio(this.computePixelRatio());
          this.renderer.setSize(w, h, false);
          void this.initRenderer();
        });
      }, 150);
    };

    const aniso = this.getSafeAnisotropy();
    this.updateTextureAnisotropy(aniso);

    const biome = MAPS_DB[this.selectedMapIdx] || MAPS_DB[0];
    this.envRT?.dispose();
    this.envRT = createOutdoorEnvMap(this.renderer, biome.id);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.95;

    // Subtle filmic TSL bloom only on brightest HDR highlights (sun disc, muzzle flash)
    if (!this.isSoftwareGl) {
      const pipeline = new THREE.RenderPipeline(this.renderer);
      const scenePass = pass(this.scene, this.camera);
      const scenePassColor = scenePass.getTextureNode('output');
      this.bloomNode = bloom(scenePassColor, 0.08, 0.2, 1.25);
      pipeline.outputNode = scenePassColor.add(this.bloomNode);
      this.renderPipeline = pipeline;
      try {
        await this.renderer.compileAsync(this.scene, this.camera);
      } catch {
        // non-fatal shader warm-up skip
      }
    }

    if (this.disposed) return;
    this.applyGraphicsSettingsToScene();
    this.lastTickMs = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private computePixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const base = Math.min(window.devicePixelRatio || 1, this.settings.dpr || 1.0, 2);
    return Math.max(0.5, base * (this.settings.renderScale || 1.0));
  }

  private computeRenderSize(): { w: number; h: number } {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight));
    return { w, h };
  }

  public attachPopupLayer(el: HTMLElement | null) {
    this.popupLayer = el;
  }

  public attachMinimapCanvas(el: HTMLCanvasElement | null) {
    this.minimapCanvas = el;
  }

  private setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xcfe7ff, 0x4d4635, 1.08);
    this.lightsGroup.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff0cc, 2.95);
    this.keyLight.position.set(42, 34, -64);
    const sz = this.settings.shadowMapSize || 1024;
    if (!this.isSoftwareGl && this.settings.shadows) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(sz, sz);
      this.keyLight.shadow.camera.near = 5;
      this.keyLight.shadow.camera.far = 160;
      const d = 58;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.035;
    }
    this.lightsGroup.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x99ccff, 0.92);
    this.rimLight.position.set(-34, 24, 38);
    this.lightsGroup.add(this.rimLight);

    this.playerLight = new THREE.PointLight(0xffdfaa, 4, 14, 1.6);
    this.playerLight.position.set(0, 2.6, 0);
    this.lightsGroup.add(this.playerLight);

    this.playerSpot = new THREE.SpotLight(0xfff5db, 8, 22, Math.PI / 5.0, 0.65, 1.5);
    this.playerSpot.position.set(0, 1.9, 0);
    this.playerSpot.target = this.playerSpotTarget;
    this.lightsGroup.add(this.playerSpot);
    this.lightsGroup.add(this.playerSpotTarget);
  }

  private applyGraphicsSettingsToScene() {
    const biome = MAPS_DB[this.selectedMapIdx] || MAPS_DB[0];
    this.renderer.setPixelRatio(this.computePixelRatio());
    const { w, h } = this.computeRenderSize();
    this.renderer.setSize(w, h, false);

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = this.settings.shadows;
      this.keyLight.castShadow = this.settings.shadows;
      const targetSz = this.settings.shadowMapSize || 1024;
      if (this.keyLight.shadow.mapSize.x !== targetSz) {
        this.keyLight.shadow.mapSize.set(targetSz, targetSz);
        this.keyLight.shadow.map?.dispose();
        this.keyLight.shadow.map = null;
      }
    }

    this.playerLight.visible = this.settings.lights;
    this.playerSpot.visible = this.settings.lights;
    this.rimLight.visible = this.settings.lights;
    for (const b of this.braziers) {
      if (b.light) b.light.visible = this.settings.lights;
    }
    if (this.dustPoints) {
      this.dustPoints.visible = this.settings.dustEnabled && this.settings.fxQuality !== 'low';
    }
    if (this.emberPoints) {
      this.emberPoints.visible = this.settings.dustEnabled && this.settings.fxQuality !== 'low';
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = biome.fogDensity * (this.settings.fogMultiplier || 1.0);
    }

    document.documentElement.style.setProperty('--ui-scale', String(this.settings.uiScale));
    document.documentElement.style.setProperty('--hud-scale', String(this.settings.hudScale));
    document.documentElement.style.setProperty('--hud-panel-opacity', String(this.settings.hudOpacity));
  }

  private initSharedAssets() {
    this.projGeos = {
      pellet: new THREE.CylinderGeometry(0.022, 0.03, 0.72, 6),
      bullet: new THREE.CylinderGeometry(0.028, 0.034, 0.85, 6),
      flame: new THREE.SphereGeometry(0.24, 6, 5),
      frost: new THREE.OctahedronGeometry(0.22, 0),
      saw: new THREE.CylinderGeometry(0.45, 0.45, 0.08, 10),
      wave: new THREE.TorusGeometry(0.9, 0.14, 6, 16),
      plasma: new THREE.SphereGeometry(0.16, 7, 6),
      shard: new THREE.ConeGeometry(0.1, 0.55, 5),
      rocket: new THREE.CylinderGeometry(0.1, 0.14, 0.55, 7),
      laser: new THREE.CylinderGeometry(0.022, 0.022, 1.65, 6),
    };
    this.projGeos.pellet.rotateX(Math.PI / 2);
    this.projGeos.bullet.rotateX(Math.PI / 2);
    this.projGeos.laser.rotateX(Math.PI / 2);
    this.projGeos.shard.rotateX(Math.PI / 2);
    this.projGeos.rocket.rotateX(Math.PI / 2);
    this.projGeos.wave.rotateX(Math.PI / 2);

    this.pickupGeos = {
      xp: new THREE.OctahedronGeometry(0.28, 0),
      nitra: new THREE.DodecahedronGeometry(0.34, 0),
      gold: new THREE.DodecahedronGeometry(0.32, 0),
      morkite: new THREE.OctahedronGeometry(0.36, 0),
    };

    this.pickupMats = {
      xp: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.5,
        roughness: 0.15,
        metalness: 0.3,
      }),
      nitra: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xb91c1c,
        emissiveIntensity: 1.1,
        roughness: 0.28,
        metalness: 0.35,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.88,
      }),
      morkite: new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 1.4,
        roughness: 0.16,
        metalness: 0.45,
      }),
    };

    // Shared Diablo III/IV vertical Loot Beams & shockwave ring geometry
    this.runicCircleTex = createRunicCircleTexture('#f5b041', '#ff6d1f');
    this.lootBeamTex = createLootBeamTexture();
    this.lootBeamGeo = new THREE.PlaneGeometry(0.46, 3.6);
    this.lootBeamGeo.translate(0, 1.8, 0);
    const makeBeamMat = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({
        color,
        map: this.lootBeamTex,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    this.lootBeamMats = {
      nitra: makeBeamMat(0xff4d4d, 0.72),
      gold: makeBeamMat(0xffd24c, 0.8),
      morkite: makeBeamMat(0x38e8ff, 0.7),
      xp: makeBeamMat(0x60a5fa, 0.28),
    };
    this.shockwaveGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    this.shockwaveGeo.rotateX(-Math.PI / 2);
  }

  private initParticlePool() {
    if (!this.softParticleTex) {
      this.softParticleTex = createSoftGlowParticleTexture();
    }
    const poolSize = 84;
    for (let i = 0; i < poolSize; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.softParticleTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.fxGroup.add(sprite);
      this.particles.push({
        sprite,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        size0: 0.2,
        gravity: 0,
      });
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    size: number,
    life: number,
    gravity = 9,
  ) {
    if (this.settings.fxQuality === 'low' && Math.random() > 0.4) return;
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.size0 = size * 1.45;
    p.gravity = gravity;
    p.mat.color.setHex(colorHex);
    p.mat.opacity = 0.92;
    p.sprite.position.set(x, y, z);
    p.sprite.scale.set(p.size0, p.size0, 1);
    p.sprite.visible = true;
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed = 5.5, size = 0.22) {
    const mult = this.settings.fxQuality === 'low' ? 0.35 : this.settings.fxQuality === 'medium' ? 0.7 : 1.0;
    const n = Math.max(1, Math.round(count * mult));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.spawnParticle(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.2 + Math.random() * 4.2,
        Math.sin(a) * spd,
        colorHex,
        size * (0.7 + Math.random() * 0.65),
        0.26 + Math.random() * 0.24,
        12,
      );
    }
  }

  private clearGroup(group: THREE.Group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private buildArena(mapIdx: number) {
    const biome = MAPS_DB[mapIdx] || MAPS_DB[0];
    this.scene.background = new THREE.Color(biome.bgHex);
    this.scene.fog = new THREE.FogExp2(biome.fogHex, biome.fogDensity * (this.settings.fogMultiplier || 1.0));

    this.hemiLight.color.setHex(biome.ambientSkyHex);
    this.hemiLight.groundColor.setHex(biome.ambientGroundHex);
    this.keyLight.color.setHex(biome.keyLightHex);
    this.rimLight.color.setHex(biome.rimLightHex);

    // Dispose old arena geometries/materials/textures cleanly to prevent GPU memory leaks on biome switch
    const disposedMats = new Set<THREE.Material>();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedTex = new Set<THREE.Texture>();
    const sharedTex = new Set<THREE.Texture>([
      this.armorMaps.normalMap,
      this.armorMaps.roughnessMap,
      this.chitinMaps.map,
      this.chitinMaps.normalMap,
      this.chitinMaps.roughnessMap,
      this.fxPack.contactShadow,
    ]);
    if (this.runicCircleTex) sharedTex.add(this.runicCircleTex);
    if (this.softParticleTex) sharedTex.add(this.softParticleTex);
    if (this.lootBeamTex) sharedTex.add(this.lootBeamTex);

    this.arenaGroup.traverse(obj => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m || disposedMats.has(m)) continue;
          disposedMats.add(m);
          const rec = m as unknown as Record<string, unknown>;
          for (const key of ['map', 'normalMap', 'roughnessMap']) {
            const t = rec[key];
            if (t instanceof THREE.Texture && !sharedTex.has(t) && !disposedTex.has(t)) {
              disposedTex.add(t);
              t.dispose();
            }
          }
          m.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        const sm = obj.material;
        if (sm && !disposedMats.has(sm)) {
          disposedMats.add(sm);
          if (sm.map && !sharedTex.has(sm.map) && !disposedTex.has(sm.map)) {
            disposedTex.add(sm.map);
            sm.map.dispose();
          }
          sm.dispose();
        }
      }
    });

    this.clearGroup(this.arenaGroup);
    this.smokeHandles = [];
    this.floorPbr?.dispose();
    this.rockPbr?.dispose();

    if (this.rendererReady) {
      this.envRT?.dispose();
      this.envRT = createOutdoorEnvMap(this.renderer, biome.id);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.92;
    }

    const skyDome = createOutdoorSkyDome(biome.id);
    this.arenaGroup.add(skyDome);

    const maxAniso = this.getSafeAnisotropy();
    this.floorPbr = createBiomeFloorPbr(biome, maxAniso, this.isSoftwareGl ? 256 : 512);
    this.rockPbr = createRockPbr(biome, maxAniso, 256);

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.floorPbr.map,
      normalMap: this.floorPbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.floorPbr.roughnessMap,
      roughness: biome.id === 'glacial' ? 0.72 : 0.96,
      metalness: 0.0,
      vertexColors: true,
    });
    const floor = new THREE.Mesh(createOutdoorTerrainGeometry(ARENA_RADIUS, biome.id), floorMat);
    floor.receiveShadow = true;
    this.arenaGroup.add(floor);

    const boundaryMat = new THREE.MeshBasicMaterial({
      color: biome.id === 'glacial' ? 0x38bdf8 : 0xeab308,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(ARENA_RADIUS - 0.6, ARENA_RADIUS + 0.15, 72), boundaryMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.arenaGroup.add(ring);

    const padMat = new THREE.MeshStandardMaterial({
      color: 0x5c5b56,
      metalness: 0.25,
      roughness: 0.82,
      normalMap: this.armorMaps.normalMap,
    });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 0.12, 8), padMat);
    pad.position.y = 0.03;
    pad.receiveShadow = true;
    this.arenaGroup.add(pad);
    const padTrim = new THREE.Mesh(
      new THREE.RingGeometry(2.95, 3.25, 8),
      new THREE.MeshBasicMaterial({ color: 0xe6b440, transparent: true, opacity: 0.58, side: THREE.DoubleSide }),
    );
    padTrim.rotation.x = -Math.PI / 2;
    padTrim.position.y = 0.098;
    this.arenaGroup.add(padTrim);

    if (this.runicCircleTex) {
      const runicMat = new THREE.MeshBasicMaterial({
        map: this.runicCircleTex,
        color: biome.id === 'glacial' ? 0x7dd3fc : 0xf4c44e,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.runicPadMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), runicMat);
      this.runicPadMesh.rotation.x = -Math.PI / 2;
      this.runicPadMesh.position.y = 0.105;
      this.arenaGroup.add(this.runicPadMesh);
      this.heroAuraMesh = null;
    }

    const beaconBaseMat = new THREE.MeshStandardMaterial({ color: 0x2e3136, metalness: 0.65, roughness: 0.45 });
    const beaconGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffc857,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.22, 8), beaconBaseMat);
      post.position.set(Math.cos(a) * 4.8, 0.11, Math.sin(a) * 4.8);
      this.arenaGroup.add(post);
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 8), beaconGlowMat);
      bulb.position.set(Math.cos(a) * 4.8, 0.24, Math.sin(a) * 4.8);
      this.arenaGroup.add(bulb);
    }

    this.braziers = [];
    const flameHex = biome.id === 'glacial' ? 0x38bdf8 : biome.id === 'radioactive' ? 0xa3e635 : 0xff7b29;
    const coreHex = biome.id === 'glacial' ? 0xe0f2fe : biome.id === 'radioactive' ? 0xf7fee7 : 0xffe066;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const r = 16.5;
      const bx = Math.cos(a) * r;
      const bz = Math.sin(a) * r;
      const by = getOutdoorTerrainHeight(bx, bz, ARENA_RADIUS);
      const br = createFireBrazier(flameHex, coreHex, false, i * 1.1);
      br.group.position.set(bx, by, bz);
      this.arenaGroup.add(br.group);
      this.braziers.push(br);
    }

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.rockPbr.map,
      normalMap: this.rockPbr.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.rockPbr.roughnessMap,
      roughness: biome.id === 'glacial' ? 0.72 : 0.94,
      metalness: 0.02,
    });
    this.biomeRockMat = rockMat;

    this.obstacles = createArenaObstacles();
    this.obstacles.forEach((obs, i) => {
      const pillar = createBiomePillar(biome, rockMat, obs.r, i + 1);
      const oy = getOutdoorTerrainHeight(obs.x, obs.z, ARENA_RADIUS);
      pillar.position.set(obs.x, oy - 0.15, obs.z);
      this.arenaGroup.add(pillar);
    });

    const spireGeo = createOrganicRockGeo(3.2, 2, 5.1, 0.28, true, 0.85);
    const spireCount = 32;
    const spireInst = new THREE.InstancedMesh(spireGeo, rockMat, spireCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < spireCount; i++) {
      const a = (i / spireCount) * Math.PI * 2 + Math.sin(i * 3.2) * 0.1;
      const dist = ARENA_RADIUS + 2.5 + (i % 4) * 5.2;
      const sx = Math.cos(a) * dist;
      const sz = Math.sin(a) * dist;
      const sy = getOutdoorTerrainHeight(sx, sz, ARENA_RADIUS);
      dummy.position.set(sx, sy + 0.2, sz);
      dummy.rotation.set(i * 0.35, a, i * 0.2);
      dummy.scale.set(0.95 + (i % 3) * 0.42, 0.72 + (i % 4) * 0.34, 0.95 + ((i + 1) % 3) * 0.38);
      dummy.updateMatrix();
      spireInst.setMatrixAt(i, dummy.matrix);
      const shade = 0.78 + ((i * 19) % 10) * 0.025;
      color.setRGB(shade, shade * 0.97, shade * 0.93);
      spireInst.setColorAt(i, color);
    }
    spireInst.instanceMatrix.needsUpdate = true;
    if (spireInst.instanceColor) spireInst.instanceColor.needsUpdate = true;
    spireInst.computeBoundingSphere();
    this.arenaGroup.add(spireInst);

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.18;
      const dist = ARENA_RADIUS - 8 - (i % 3) * 7.5;
      const cx = Math.cos(a) * dist;
      const cz = Math.sin(a) * dist;
      const cy = getOutdoorTerrainHeight(cx, cz, ARENA_RADIUS);
      const cluster = createCrystalCluster(i % 2 === 0 ? biome.crystalA : biome.crystalB, 0.8 + (i % 3) * 0.22);
      cluster.position.set(cx, cy, cz);
      cluster.rotation.y = a * 2;
      this.arenaGroup.add(cluster);
    }

    const foliage = createOutdoorFoliageSet(ARENA_RADIUS, biome.id);
    this.arenaGroup.add(foliage.group);

    const smoke = createHorizonSmokePlumes(ARENA_RADIUS, biome.id);
    this.smokeHandles = smoke.handles;
    this.arenaGroup.add(smoke.group);

    if (!this.softParticleTex) {
      this.softParticleTex = createSoftGlowParticleTexture();
    }
    const moteCount = 64;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (ARENA_RADIUS + 4);
      motePos[i * 3] = Math.cos(a) * r;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 3.8;
      motePos[i * 3 + 2] = Math.sin(a) * r;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xfff5d6,
      map: this.softParticleTex,
      size: 0.16,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.dustPoints.visible = this.settings.dustEnabled && this.settings.fxQuality !== 'low';
    this.arenaGroup.add(this.dustPoints);

    // Rising Diablo/Eternium fiery embers
    const emberCount = 56;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * (ARENA_RADIUS - 4);
      emberPos[i * 3] = Math.cos(a) * r;
      emberPos[i * 3 + 1] = Math.random() * 9.5;
      emberPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: biome.id === 'glacial' ? 0x7dd3fc : biome.id === 'radioactive' ? 0xbef264 : 0xff9f43,
      map: this.softParticleTex,
      size: 0.44,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberPoints.visible = this.settings.dustEnabled && this.settings.fxQuality !== 'low';
    this.arenaGroup.add(this.emberPoints);
  }

  private spawnOreVeins() {
    this.clearGroup(this.veinGroup);
    this.oreVeins = [];

    const pattern: Array<'nitra' | 'gold' | 'morkite'> = ['nitra', 'gold', 'morkite', 'nitra', 'gold', 'nitra'];
    const totalVeins = 24;
    for (let i = 0; i < totalVeins; i++) {
      const kind = pattern[i % pattern.length];
      const a = (i / totalVeins) * Math.PI * 2 + 0.17;
      const dist = 12 + (i % 4) * 14.5;
      const rawX = Math.cos(a) * dist;
      const rawZ = Math.sin(a) * dist;
      const safe = resolveObstacleCollision(rawX, rawZ, 2.2, this.obstacles, ARENA_RADIUS - 5);
      const vy = getOutdoorTerrainHeight(safe.x, safe.z, ARENA_RADIUS);
      const model = createOreVeinModel(kind, this.biomeRockMat || undefined);
      model.group.position.set(safe.x, vy, safe.z);
      this.veinGroup.add(model.group);
      this.oreVeins.push({
        kind,
        x: safe.x,
        z: safe.z,
        progress: 0,
        mineTime: kind === 'nitra' ? 1.55 : kind === 'gold' ? 1.4 : 1.75,
        yieldAmt: kind === 'nitra' ? 14 : kind === 'gold' ? 20 : 12,
        respawnTimer: 0,
        depleted: false,
        sparkTimer: 0,
        ...model,
      });
    }
  }

  private clearCombatEntities() {
    for (const e of this.enemies) {
      e.rig.telegraphMat.dispose();
      this.entityGroup.remove(e.rig.group);
    }
    this.enemies = [];

    for (const p of this.projectiles) {
      this.fxGroup.remove(p.mesh);
    }
    this.projectiles = [];

    for (const pk of this.pickups) {
      this.entityGroup.remove(pk.mesh);
    }
    this.pickups = [];

    for (const pop of this.popups) {
      pop.el.remove();
    }
    this.popups = [];

    this.activeAttackTokens = 0;
  }

  private resetRunState(fromSnapshot: boolean, snap?: RunSnapshot) {
    this.clearCombatEntities();
    this.keys.clear();
    this.mouseDown = false;
    this.pendingDefeat = false;
    this.deathDelayTimer = 0;
    this.hitstop = 0;
    this.trauma = 0;
    this.dwarfRig.group.rotation.z = 0;
    this.lastBossWaveSpawned = 0;
    this.lastEventKey = '';
    this.waveBanner = null;
    this.waveBannerTimer = 0;
    this.miningTargetLabel = null;
    this.miningProgress = 0;

    const cls = CLASSES_DB[this.selectedClass];
    this.dwarfRig.setClassColors(cls);

    if (fromSnapshot && snap) {
      this.runId = snap.runId;
      this.runTime = snap.time;
      this.wave = snap.wave;
      this.kills = snap.kills;
      this.score = snap.score;
      this.nitra = snap.nitra;
      this.gold = snap.gold;
      this.morkite = snap.morkite;
      this.level = snap.level;
      this.xp = snap.xp;
      this.xpNext = snap.xpNext;
      this.hp = Math.max(1, snap.hp);
      this.maxHp = snap.maxHp;
      this.hpGhost = this.hp;
      this.moveSpeed = snap.moveSpeed;
      this.dmgMult = snap.dmgMult;
      this.rateMult = snap.rateMult;
      this.rangeMult = snap.rangeMult;
      this.accMult = snap.accMult;
      this.projSpeedMult = snap.projSpeedMult;
      this.bonusProjectiles = snap.bonusProjectiles;
      this.acquiredPerks = [...snap.acquiredPerks];
      this.px = snap.posX;
      this.pz = snap.posZ;
      this.weapons = snap.weapons
        .map(w => {
          const def = WEAPONS_DB.find(d => d.id === w.id);
          return def ? { def, level: w.level, timer: 0.1 } : null;
        })
        .filter((w): w is WeaponInstance => w !== null);
      if (this.weapons.length === 0) {
        this.weapons = [{ def: STARTER_WEAPONS[this.selectedStarterIdx] || WEAPONS_DB[0], level: 1, timer: 0.05 }];
      }
    } else {
      this.runId = Date.now();
      this.runTime = 0;
      this.wave = 1;
      this.waveProgress = 0;
      this.waveEvent = 'normal';
      this.kills = 0;
      this.score = 0;
      this.nitra = 0;
      this.gold = 0;
      this.morkite = 0;
      this.shopPurchaseCount = 0;
      this.shopNotifiedThreshold = 0;
      this.rerollCount = 0;
      this.shopOffers = [];
      this.damageTaken = 0;
      this.level = 1;
      this.xp = 0;
      this.xpNext = 35;
      this.maxHp = cls.hp;
      this.hp = cls.hp;
      this.hpGhost = cls.hp;
      this.dmgMult = cls.dmg;
      this.moveSpeed = 7.4 * cls.spd;
      this.rateMult = this.selectedClass === 'driller' ? 1.25 : 1.0;
      this.rangeMult = this.selectedClass === 'scout' ? 1.2 : 1.0;
      this.accMult = this.selectedClass === 'engineer' ? 1.15 : 1.0;
      this.projSpeedMult = 1.0;
      this.bonusProjectiles = this.selectedClass === 'engineer' ? 1 : 0;
      this.acquiredPerks = [];
      this.px = 0;
      this.pz = 0;
      this.pyaw = 0;
      const starter = STARTER_WEAPONS[this.selectedStarterIdx] || WEAPONS_DB[0];
      this.weapons = [{ def: starter, level: 1, timer: 0.05 }];
    }

    const firstW = this.weapons[0].def;
    this.dwarfRig.setWeaponVisual(firstW.arch, elementToHex(firstW.element));
    this.fppViewmodel.setWeaponVisual(firstW.arch, elementToHex(firstW.element), cls.color);
    this.dwarfRig.group.position.set(this.px, 0, this.pz);
    this.dwarfRig.group.rotation.y = this.pyaw;
    this.fppYaw = 0;
    this.fppPitch = -0.05;

    this.boscoX = this.px + 1.8;
    this.boscoZ = this.pz + 1.2;
    this.boscoRig.group.position.set(this.boscoX, 2.2, this.boscoZ);
    this.flareActive = false;
    this.flareTimer = 0;
    this.flareCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.flareObj.group.visible = false;
    this.spawnTimer = 0.7;

    this.updateBoscoSynergy();
    this.spawnOreVeins();
    this.seedInitialOre();
  }

  private seedInitialOre() {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      const r = 7 + (i % 2) * 4;
      const kind = i % 3 === 0 ? 'nitra' : i % 3 === 1 ? 'gold' : 'morkite';
      this.spawnPickup(kind, Math.cos(a) * r, Math.sin(a) * r, kind === 'gold' ? 10 : 5);
    }
  }

  private updateBoscoSynergy() {
    const els = new Set<ElementType>(this.weapons.map(w => w.def.element));
    const syn = detectBoscoSynergy(els);
    this.boscoSynergy = syn.label;
    this.boscoRig.eyeMat.color.setHex(syn.color);
    this.boscoRig.eyeMat.emissive.setHex(syn.color);
    this.boscoRig.ringMat.color.setHex(syn.color);
    this.boscoRig.ringMat.emissive.setHex(syn.color);
  }

  private setScreen(next: GameScreenState) {
    this.screen = next;
    const bodyState = next === 'choice' || next === 'shop' ? 'paused' : next === 'profile' ? 'title' : next;
    document.body.dataset.state = bodyState;
    if (next === 'playing') {
      this.keys.clear();
      this.mouseDown = false;
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    this.emitHud();
  }

  // ---- PUBLIC API ----
  public setSelection(opts: { dwarfClass?: DwarfClassId; mapIdx?: number; starterIdx?: number }) {
    let rebuildMap = false;
    if (opts.dwarfClass && opts.dwarfClass !== this.selectedClass) {
      this.selectedClass = opts.dwarfClass;
      this.dwarfRig.setClassColors(CLASSES_DB[this.selectedClass]);
    }
    if (typeof opts.mapIdx === 'number' && opts.mapIdx !== this.selectedMapIdx) {
      this.selectedMapIdx = Math.max(0, Math.min(MAPS_DB.length - 1, opts.mapIdx));
      rebuildMap = true;
    }
    if (typeof opts.starterIdx === 'number') {
      this.selectedStarterIdx = Math.max(0, Math.min(STARTER_WEAPONS.length - 1, opts.starterIdx));
      const starter = STARTER_WEAPONS[this.selectedStarterIdx];
      this.dwarfRig.setWeaponVisual(starter.arch, elementToHex(starter.element));
    }
    if (rebuildMap) {
      this.buildArena(this.selectedMapIdx);
      this.spawnOreVeins();
    }
    this.emitHud();
  }

  public startNewRun() {
    this.loadedSlotIdx = null;
    this.resetRunState(false);
    this.camTarget.set(this.px, 1.0, this.pz);
    gameAudio.startAmbientMusic();
    this.setScreen('playing');
    for (let i = 0; i < 4; i++) {
      this.spawnEnemy('grunt', false, 14 + i * 1.4);
    }
  }

  public resumeGame() {
    if (this.screen === 'paused' || this.screen === 'shop') {
      this.setScreen('playing');
    }
  }

  public togglePause() {
    if (this.screen === 'playing') {
      this.autoSaveProgress();
      this.setScreen('paused');
    } else if (this.screen === 'paused' || this.screen === 'shop') {
      this.setScreen('playing');
    }
  }

  public returnToTitle() {
    if (this.runTime > 1 && this.screen !== 'gameover') {
      this.autoSaveProgress();
    }
    this.resetRunState(false);
    this.setScreen('title');
  }

  public openProfile() {
    this.setScreen('profile');
  }

  public closeProfile() {
    this.setScreen('title');
  }

  public toggleAutoFire() {
    this.autoFire = !this.autoFire;
    this.updateSettings({ autoFire: this.autoFire });
    this.callbacks.onToast(this.autoFire ? 'Auto-ogień włączony' : 'Auto-ogień wyłączony');
  }

  public toggleMute() {
    if (!this.muted) {
      this.muted = true;
      this.prevVolMaster = this.settings.volMaster || 0.75;
      this.updateSettings({ volMaster: 0 });
    } else {
      this.muted = false;
      this.updateSettings({ volMaster: this.prevVolMaster || 0.75 });
    }
    this.emitHud();
  }

  public adjustZoom(delta: number) {
    const next = Math.max(0.7, Math.min(1.65, this.settings.cameraZoom + delta));
    this.updateSettings({ cameraZoom: Number(next.toFixed(2)) });
  }

  public throwFlare() {
    if (this.screen !== 'playing' || this.flareCooldown > 0) return;
    this.flareActive = true;
    this.flareTimer = 11;
    this.flareCooldown = 14;
    this.flareX = this.px;
    this.flareZ = this.pz;
    this.flareY = 1.45;
    if (this.cameraMode === 'fpp') {
      this.flareVx = -Math.sin(this.fppYaw) * 15;
      this.flareVz = -Math.cos(this.fppYaw) * 15;
    } else {
      this.flareVx = Math.sin(this.pyaw) * 14;
      this.flareVz = Math.cos(this.pyaw) * 14;
    }
    this.flareVy = 6.2;
    this.flareObj.group.visible = true;
    this.flareObj.group.position.set(this.flareX, this.flareY, this.flareZ);
    gameAudio.playPickup('gold');
    this.emitHud();
  }

  public setTouchMove(x: number, y: number) {
    this.touchMove.x = Math.max(-1, Math.min(1, x));
    this.touchMove.y = Math.max(-1, Math.min(1, y));
  }

  public addLookDelta(dx: number, dy: number, isTouchSwipe = false) {
    if (this.screen !== 'playing') return;
    // Clamp Chromium pointer-lock first-frame synthetic movement spikes
    const cdx = Math.max(-90, Math.min(90, dx));
    const cdy = Math.max(-75, Math.min(75, dy));
    const mag = Math.hypot(cdx, cdy);
    // Call of Duty: Mobile-style velocity curve: surgical micro-aim + fast swipe turn boost
    const accel = isTouchSwipe ? 1 + Math.min(1.55, mag / 26) : 1.0;
    const baseSens = isTouchSwipe ? 0.0036 : 0.0024;
    const userSens = Math.max(0.4, Math.min(2.5, this.settings.aimSensitivity || 1.0));
    const ySign = this.settings.invertY ? -1 : 1;
    const sens = baseSens * accel * userSens;
    this.fppYaw -= cdx * sens;
    this.fppPitch = Math.max(-0.54, Math.min(0.7, this.fppPitch - cdy * sens * ySign));
    this.lookSwayX = Math.max(-0.07, Math.min(0.07, this.lookSwayX - cdx * 0.00095));
    this.lookSwayY = Math.max(-0.05, Math.min(0.05, this.lookSwayY + cdy * 0.00095 * ySign));
  }

  public setTouchFire(firing: boolean) {
    this.touchFire = firing;
  }

  public setAdsActive(active: boolean) {
    this.adsActive = active;
  }

  public quickTurn180() {
    if (this.screen !== 'playing') return;
    if (this.cameraMode === 'fpp') {
      this.fppYaw += Math.PI;
    } else {
      this.pyaw += Math.PI;
    }
    this.lookSwayX = 0.06;
  }

  public toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'fpp' ? 'tpp' : 'fpp';
    this.callbacks.onToast(this.cameraMode === 'fpp' ? 'Widok FPP (Pierwsza osoba)' : 'Widok TPP (Trzecia osoba)');
    this.emitHud();
  }

  public triggerDash() {
    if (this.screen !== 'playing' || this.dashCooldown > 0 || this.pendingDefeat) return;
    let dx = 0;
    let dz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.15) {
      dx += this.touchMove.x;
      dz += this.touchMove.y;
    }
    const len = Math.hypot(dx, dz);
    if (len > 0.05) {
      if (this.cameraMode === 'fpp') {
        const fwdX = -Math.sin(this.fppYaw);
        const fwdZ = -Math.cos(this.fppYaw);
        const rightX = Math.cos(this.fppYaw);
        const rightZ = -Math.sin(this.fppYaw);
        const rx = rightX * (dx / len) + fwdX * (-dz / len);
        const rz = rightZ * (dx / len) + fwdZ * (-dz / len);
        const rl = Math.hypot(rx, rz) || 1;
        this.dashDirX = rx / rl;
        this.dashDirZ = rz / rl;
      } else {
        this.dashDirX = dx / len;
        this.dashDirZ = dz / len;
      }
    } else if (this.cameraMode === 'fpp') {
      this.dashDirX = -Math.sin(this.fppYaw);
      this.dashDirZ = -Math.cos(this.fppYaw);
    } else {
      this.dashDirX = Math.sin(this.pyaw);
      this.dashDirZ = Math.cos(this.pyaw);
    }
    this.dashTimer = 0.22;
    this.dashCooldown = this.dashMaxCooldown;
    this.invulnTimer = Math.max(this.invulnTimer, 0.36);
    this.trauma = Math.min(1, this.trauma + 0.24);
    this.spawnShockwave(this.px, this.pz, 0xffbe55, 0.8, 4.4, 0.34);
    this.spawnBurst(this.px, 0.65, this.pz, 0xffc857, 12, 6, 0.2);
    gameAudio.playHit(false);
    // Radial stagger push on nearby bugs
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz) || 0.001;
      if (d <= 4.0) {
        const push = e.isBoss ? 1.5 : 5.5;
        e.vx += ((e.x - this.px) / d) * push;
        e.vz += ((e.z - this.pz) / d) * push;
        this.damageEnemy(e, 18 * this.dmgMult, 'Fizyczne', 0, 0, 0, (e.x - this.px) / d, (e.z - this.pz) / d, false);
      }
    }
    this.emitHud();
  }

  // ---- NITRA SUPPLY SHOP ----
  private generateShopOffers(): ShopOfferDef[] {
    const threshold = getNextShopNitraThreshold(this.shopPurchaseCount);
    const weaponPick = WEAPONS_DB[Math.floor(Math.random() * WEAPONS_DB.length)];
    const shuffledPerks = [...PREMIUM_PERKS_POOL].sort(() => Math.random() - 0.5).slice(0, 2);
    return [
      {
        id: `shop-w-${weaponPick.id}-${Date.now()}`,
        kind: 'weapon',
        title: weaponPick.name,
        desc: weaponPick.desc,
        costNitra: threshold,
        weapon: weaponPick,
      },
      ...shuffledPerks.map(p => ({
        id: `shop-p-${p.id}-${Date.now()}`,
        kind: 'premium_perk' as const,
        title: p.title,
        desc: p.desc,
        costNitra: threshold,
        perkId: p.id,
      })),
    ];
  }

  public openShop() {
    if (this.screen !== 'playing' && this.screen !== 'shop') return;
    const threshold = getNextShopNitraThreshold(this.shopPurchaseCount);
    if (this.nitra < threshold) {
      this.callbacks.onToast(`Potrzebujesz ${threshold} Nitry do otwarcia kapsuły!`);
      return;
    }
    this.shopOffers = this.generateShopOffers();
    gameAudio.playPickup('levelup');
    this.setScreen('shop');
  }

  public purchaseShopOffer(idx: number) {
    if (this.screen !== 'shop') return;
    const offer = this.shopOffers[idx];
    if (!offer) return;
    if (this.nitra < offer.costNitra) {
      this.callbacks.onToast('Za mało Nitry!');
      return;
    }
    this.nitra -= offer.costNitra;
    this.shopPurchaseCount += 1;
    // Fixed 40 Nitra cost: reset notification flag if player dropped below 40
    if (this.nitra < getNextShopNitraThreshold(this.shopPurchaseCount)) {
      this.shopNotifiedThreshold = 0;
    }

    if (offer.kind === 'weapon' && offer.weapon) {
      const existing = this.weapons.find(w => w.def.id === offer.weapon!.id);
      if (existing) {
        existing.level = Math.min(5, existing.level + 1);
        this.callbacks.onToast(`Kapsuła: ulepszono ${offer.weapon.name} (Poz. ${existing.level})`);
      } else {
        this.weapons.push({ def: offer.weapon, level: 1, timer: 0.08 });
        this.dwarfRig.setWeaponVisual(offer.weapon.arch, elementToHex(offer.weapon.element));
        this.callbacks.onToast(`Kapsuła: nowa broń ${offer.weapon.name}!`);
      }
      this.updateBoscoSynergy();
    } else if (offer.perkId) {
      this.acquiredPerks.push(`★ ${offer.title}`);
      switch (offer.perkId) {
        case 'prem_dmg':
          this.dmgMult += 0.35;
          break;
        case 'prem_salvo':
          this.bonusProjectiles += 1;
          this.rateMult += 0.18;
          break;
        case 'prem_titan':
          this.maxHp += 60;
          this.hp = this.maxHp;
          break;
        case 'prem_optic':
          this.rangeMult += 0.3;
          this.accMult += 0.35;
          this.projSpeedMult += 0.2;
          break;
        case 'prem_boots':
          this.moveSpeed *= 1.22;
          this.rateMult += 0.15;
          break;
      }
      this.callbacks.onToast(`Premium: ${offer.title}!`);
    }

    gameAudio.playPickup('levelup');
    this.setScreen('playing');
  }

  public rerollOffers() {
    const cost = getGoldRerollCost(this.rerollCount);
    if (this.gold < cost) {
      this.callbacks.onToast(`Potrzebujesz ${cost} Złota do losowania!`);
      return;
    }
    this.gold -= cost;
    this.rerollCount += 1;
    if (this.screen === 'shop') {
      this.shopOffers = this.generateShopOffers();
    } else if (this.screen === 'choice') {
      if (this.choiceMode === 'WEAPON') {
        this.choices = [...WEAPONS_DB].sort(() => Math.random() - 0.5).slice(0, 3);
      } else {
        this.choices = [...PERKS_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
      }
      this.choiceIndex = 0;
    }
    gameAudio.playPickup('gold');
    this.emitHud();
  }

  public selectChoice(idx: number) {
    if (this.screen !== 'choice') return;
    const item = this.choices[idx];
    if (!item) return;

    if (this.choiceMode === 'WEAPON') {
      const def = item as WeaponDef;
      const existing = this.weapons.find(w => w.def.id === def.id);
      if (existing) {
        existing.level = Math.min(5, existing.level + 1);
        this.callbacks.onToast(`Ulepszono: ${def.name} (Poz. ${existing.level})`);
      } else {
        this.weapons.push({ def, level: 1, timer: 0.08 });
        this.dwarfRig.setWeaponVisual(def.arch, elementToHex(def.element));
        this.callbacks.onToast(`Nowa broń: ${def.name}`);
      }
      this.updateBoscoSynergy();
    } else {
      const perk = item as PerkDef;
      this.acquiredPerks.push(perk.title);
      switch (perk.id) {
        case 'dmg':
          this.dmgMult += 0.2;
          break;
        case 'rate':
          this.rateMult += 0.18;
          break;
        case 'range':
          this.rangeMult += 0.22;
          break;
        case 'acc':
          this.accMult += 0.3;
          break;
        case 'projSpd':
          this.projSpeedMult += 0.25;
          break;
        case 'multi':
          this.bonusProjectiles += 1;
          break;
        case 'speed':
          this.moveSpeed *= 1.15;
          break;
        case 'hp':
          this.maxHp += 35;
          this.hp = Math.min(this.maxHp, this.hp + 35);
          break;
      }
      this.callbacks.onToast(`Perk: ${perk.title}`);
    }

    gameAudio.playPickup('levelup');
    this.setScreen('playing');
  }

  public moveChoiceFocus(dir: number) {
    if (this.screen !== 'choice' || this.choices.length === 0) return;
    this.choiceIndex = (this.choiceIndex + dir + this.choices.length) % this.choices.length;
    this.emitHud();
  }

  public applyPerformancePreset() {
    this.updateSettings({
      performanceMode: true,
      renderScale: 0.8,
      dpr: 1.0,
      targetFps: 60,
      shadows: false,
      shadowMapSize: 512,
      fxQuality: 'low',
      lights: false,
      dustEnabled: false,
      maxEnemies: 36,
    });
    this.callbacks.onToast('Włączono tryb Ultra 60 FPS');
  }

  public updateSettings(patch: Partial<GameSettings>) {
    const prevBackend = this.settings.renderBackend;
    this.settings = { ...this.settings, ...patch };
    if (patch.autoFire !== undefined) {
      this.autoFire = Boolean(patch.autoFire);
    }
    storeSettings(this.settings);
    gameAudio.setSettings(this.settings);
    this.applyGraphicsSettingsToScene();
    this.callbacks.onSettingsChange(this.settings);
    if (patch.renderBackend && patch.renderBackend !== prevBackend) {
      this.callbacks.onToast('Zmiana silnika WebGPU / WebGL2 zastosuje się po odświeżeniu gry');
    }
    this.emitHud();
  }

  public saveToSlot(slotIdx: number) {
    if (slotIdx < 0 || slotIdx > 2) return;
    const prev = this.saveSlots[slotIdx];
    const snap: RunSnapshot = {
      runId: this.runId,
      time: this.runTime,
      wave: this.wave,
      kills: this.kills,
      score: this.score,
      nitra: this.nitra,
      gold: this.gold,
      morkite: this.morkite,
      level: this.level,
      xp: this.xp,
      xpNext: this.xpNext,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      moveSpeed: this.moveSpeed,
      dmgMult: this.dmgMult,
      rateMult: this.rateMult,
      rangeMult: this.rangeMult,
      accMult: this.accMult,
      projSpeedMult: this.projSpeedMult,
      bonusProjectiles: this.bonusProjectiles,
      acquiredPerks: [...this.acquiredPerks],
      posX: this.px,
      posZ: this.pz,
      weapons: this.weapons.map(w => ({ id: w.def.id, level: w.level })),
    };

    const alreadyCounted = prev?.lastCountedRunId === this.runId ? prev.lastCountedKills : 0;
    const deltaKills = Math.max(0, this.kills - alreadyCounted);
    const nextSlot: SaveSlotData = {
      date: new Date().toLocaleDateString('pl-PL'),
      dwarfClass: this.selectedClass,
      className: CLASSES_DB[this.selectedClass].shortName,
      mapIdx: this.selectedMapIdx,
      mapName: MAPS_DB[this.selectedMapIdx].name,
      starterIdx: this.selectedStarterIdx,
      bestScore: Math.max(prev?.bestScore || 0, this.score),
      totalKills: (prev?.totalKills || 0) + deltaKills,
      lastCountedRunId: this.runId,
      lastCountedKills: this.kills,
      runSnapshot: this.screen === 'gameover' ? null : snap,
    };

    this.saveSlots = [...this.saveSlots];
    this.saveSlots[slotIdx] = nextSlot;
    storeSaveSlots(this.saveSlots);
    this.loadedSlotIdx = slotIdx;
    this.callbacks.onSavesChange(this.saveSlots);
    this.callbacks.onToast(`Zapisano w slocie ${slotIdx + 1}`);
    this.emitHud();
  }

  /** Silent local autosave so progress survives browser reload / app restart */
  public autoSaveProgress(slotIdx = 0) {
    if (slotIdx < 0 || slotIdx > 2 || this.screen === 'title' || this.screen === 'gameover') return;
    const prev = this.saveSlots[slotIdx];
    const snap: RunSnapshot = {
      runId: this.runId,
      time: this.runTime,
      wave: this.wave,
      kills: this.kills,
      score: this.score,
      nitra: this.nitra,
      gold: this.gold,
      morkite: this.morkite,
      level: this.level,
      xp: this.xp,
      xpNext: this.xpNext,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      moveSpeed: this.moveSpeed,
      dmgMult: this.dmgMult,
      rateMult: this.rateMult,
      rangeMult: this.rangeMult,
      accMult: this.accMult,
      projSpeedMult: this.projSpeedMult,
      bonusProjectiles: this.bonusProjectiles,
      acquiredPerks: [...this.acquiredPerks],
      posX: this.px,
      posZ: this.pz,
      weapons: this.weapons.map(w => ({ id: w.def.id, level: w.level })),
    };

    const alreadyCounted = prev?.lastCountedRunId === this.runId ? prev.lastCountedKills : 0;
    const deltaKills = Math.max(0, this.kills - alreadyCounted);
    const nextSlot: SaveSlotData = {
      date: new Date().toLocaleDateString('pl-PL'),
      dwarfClass: this.selectedClass,
      className: CLASSES_DB[this.selectedClass].shortName,
      mapIdx: this.selectedMapIdx,
      mapName: MAPS_DB[this.selectedMapIdx].name,
      starterIdx: this.selectedStarterIdx,
      bestScore: Math.max(prev?.bestScore || 0, this.score),
      totalKills: (prev?.totalKills || 0) + deltaKills,
      lastCountedRunId: this.runId,
      lastCountedKills: this.kills,
      runSnapshot: snap,
    };
    this.saveSlots = [...this.saveSlots];
    this.saveSlots[slotIdx] = nextSlot;
    storeSaveSlots(this.saveSlots);
    this.loadedSlotIdx = slotIdx;
    this.callbacks.onSavesChange(this.saveSlots);
  }

  public loadFromSlot(slotIdx: number) {
    const slot = this.saveSlots[slotIdx];
    if (!slot) return;
    this.selectedClass = slot.dwarfClass;
    this.selectedMapIdx = slot.mapIdx;
    this.selectedStarterIdx = slot.starterIdx;
    this.loadedSlotIdx = slotIdx;
    this.buildArena(this.selectedMapIdx);
    this.resetRunState(Boolean(slot.runSnapshot), slot.runSnapshot || undefined);
    gameAudio.startAmbientMusic();
    this.setScreen('playing');
    this.callbacks.onToast(`Wczytano slot ${slotIdx + 1}`);
  }

  public deleteSlot(slotIdx: number) {
    this.saveSlots = [...this.saveSlots];
    this.saveSlots[slotIdx] = null;
    storeSaveSlots(this.saveSlots);
    if (this.loadedSlotIdx === slotIdx) this.loadedSlotIdx = null;
    this.callbacks.onSavesChange(this.saveSlots);
    this.emitHud();
  }

  // ---- SPAWNERS ----
  private spawnEnemy(kind?: EnemyKind, isBoss = false, minDist = 17) {
    const cap = this.settings.maxEnemies || 48;
    if (!isBoss && this.enemies.length >= cap) return;

    const chosen: EnemyKind =
      kind ||
      (this.waveEvent === 'phalanx' && Math.random() < 0.65
        ? 'guard'
        : this.wave >= 4 && Math.random() < 0.18
          ? 'praetorian'
          : this.wave >= 2 && Math.random() < 0.12
            ? 'praetorian'
            : Math.random() < (this.wave >= 2 ? 0.28 : 0.18)
              ? 'guard'
              : 'grunt');

    const a = Math.random() * Math.PI * 2;
    const dist = minDist + Math.random() * 8;
    const x = Math.max(-ARENA_RADIUS + 3, Math.min(ARENA_RADIUS - 3, this.px + Math.cos(a) * dist));
    const z = Math.max(-ARENA_RADIUS + 3, Math.min(ARENA_RADIUS - 3, this.pz + Math.sin(a) * dist));
    const safe = resolveObstacleCollision(x, z, isBoss ? 2.1 : 1.2, this.obstacles, ARENA_RADIUS);
    const stats = calculateEnemyStatsForTime(isBoss ? 'praetorian' : chosen, this.runTime);
    const rig = createEnemyModelPooled(isBoss ? 'praetorian' : chosen, isBoss, this.enemyCache);
    rig.group.position.set(safe.x, 0, safe.z);
    this.entityGroup.add(rig.group);

    this.enemies.push({
      id: this.nextEnemyId++,
      kind: isBoss ? 'praetorian' : chosen,
      isBoss,
      bossName: isBoss ? `Dreadnought Fala ${this.wave}` : undefined,
      rig,
      x: safe.x,
      z: safe.z,
      vx: 0,
      vz: 0,
      yaw: 0,
      hp: isBoss ? Math.round(stats.maxHp * 4.8) : stats.maxHp,
      maxHp: isBoss ? Math.round(stats.maxHp * 4.8) : stats.maxHp,
      speed: isBoss ? stats.speed * 1.15 : stats.speed,
      radius: isBoss ? 2.1 : stats.radius,
      damage: isBoss ? 30 : stats.damage,
      xp: isBoss ? 110 : stats.xp,
      score: isBoss ? 650 : stats.score,
      burnTimer: 0,
      burnDps: 0,
      chillTimer: 0,
      chillSlow: 0,
      hitFlash: 0,
      walkDist: 0,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      state: 'chase',
      stateTimer: 0,
      lungeDirX: 0,
      lungeDirZ: 0,
      hasToken: false,
      koTimer: 0,
    });
  }

  private spawnPickup(kind: ActivePickup['kind'], x: number, z: number, value: number) {
    if (this.pickups.length > 75) return;
    const grp = new THREE.Group();
    grp.position.set(x, 0, z);
    const gem = new THREE.Mesh(this.pickupGeos[kind], this.pickupMats[kind]);
    gem.position.y = 0.45;
    grp.add(gem);

    // Diablo III / IV vertical Loot Beams on dropped crystals & resources
    if (this.lootBeamGeo && this.lootBeamMats[kind]) {
      const beamScaleY = kind === 'xp' ? 0.52 : kind === 'gold' ? 1.35 : 1.15;
      const beam1 = new THREE.Mesh(this.lootBeamGeo, this.lootBeamMats[kind]);
      beam1.scale.set(kind === 'xp' ? 0.5 : 1.0, beamScaleY, 1);
      grp.add(beam1);
      if (kind !== 'xp') {
        const beam2 = new THREE.Mesh(this.lootBeamGeo, this.lootBeamMats[kind]);
        beam2.rotation.y = Math.PI / 2;
        beam2.scale.set(1.0, beamScaleY, 1);
        grp.add(beam2);
      }
    }

    this.entityGroup.add(grp);
    this.pickups.push({
      kind,
      mesh: grp,
      gem,
      x,
      z,
      value,
      age: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnShockwave(x: number, z: number, colorHex: number, startScale = 0.6, endScale = 4.2, maxLife = 0.38) {
    if (!this.shockwaveGeo || this.shockwaves.length > 18) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.position.set(x, 0.14, z);
    mesh.scale.setScalar(startScale);
    this.fxGroup.add(mesh);
    this.shockwaves.push({ mesh, mat, life: maxLife, maxLife, startScale, endScale });
  }

  private spawnPopup(text: string, color: string, x: number, y: number, z: number, scale = 1) {
    if (!this.popupLayer || this.popups.length > 26) return;
    const el = document.createElement('div');
    el.className = 'dmg-popup';
    el.textContent = text;
    el.style.color = color;
    el.style.fontSize = `${Math.round(18 * scale)}px`;
    this.popupLayer.appendChild(el);
    this.popups.push({
      data: {
        id: this.nextPopupId++,
        text,
        color,
        x,
        y,
        z,
        life: 0.72,
        maxLife: 0.72,
        scale,
      },
      el,
    });
  }

  private findNearestEnemy(maxRange: number): ActiveEnemy | null {
    let best: ActiveEnemy | null = null;
    let bestDist = maxRange;
    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private fireWeapon(w: WeaponInstance) {
    const stats = getComputedWeaponStats(w.def, w.level, this.selectedMapIdx, {
      dmgMult: this.dmgMult,
      rateMult: this.rateMult,
      rangeMult: this.rangeMult,
      accMult: this.accMult,
      projSpeedMult: this.projSpeedMult,
      bonusProjectiles: this.bonusProjectiles,
    });
    const manualFiring = this.mouseDown || this.touchFire;
    const isFpp = this.cameraMode === 'fpp';
    const target = this.findNearestEnemy(stats.range);

    if (!isFpp && !target) return;
    if (isFpp && !manualFiring && !target) return;

    const elColor = elementToHex(w.def.element);
    const cls = CLASSES_DB[this.selectedClass];
    this.weaponRecoil = Math.min(1, this.weaponRecoil + 0.45);
    this.dwarfRig.setWeaponVisual(w.def.arch, elColor);
    this.fppViewmodel.setWeaponVisual(w.def.arch, elColor, cls.color);

    const geo = this.projGeos[w.def.type] || this.projGeos.bullet;
    const mat = this.projMats[w.def.element];

    let dirX = 0;
    let dirY = 0;
    let dirZ = -1;
    let sx = this.px;
    let sy = 0.95;
    let sz = this.pz;

    const groundY = getOutdoorTerrainHeight(this.px, this.pz, ARENA_RADIUS);

    if (isFpp) {
      const eyeY = groundY + 1.64;
      this.camera.getWorldDirection(_aimDir);

      if (!manualFiring && target) {
        const targetGroundY = getOutdoorTerrainHeight(target.x, target.z, ARENA_RADIUS);
        const toEx = target.x - this.px;
        const toEy = targetGroundY + (target.isBoss ? 1.55 : 0.85) - eyeY;
        const toEz = target.z - this.pz;
        const len = Math.hypot(toEx, toEy, toEz) || 1;
        const dot = (toEx / len) * _aimDir.x + (toEz / len) * _aimDir.z;
        const coneThreshold = this.settings.aimAssist ? 0.58 : 0.7;
        if (dot > coneThreshold) {
          _aimDir.set(toEx / len, toEy / len, toEz / len).normalize();
        } else if (!this.pointerLocked && !this.dragLooking) {
          return;
        }
      } else if (manualFiring && this.settings.aimAssist) {
        const mag = computeBulletMagnetismDir({
          enabled: true,
          strength: this.settings.aimAssistStrength,
          eyeX: this.px,
          eyeY,
          eyeZ: this.pz,
          dirX: _aimDir.x,
          dirY: _aimDir.y,
          dirZ: _aimDir.z,
          candidates: collectAssistCandidates(this.enemies),
          maxRange: Math.max(16, stats.range + 4),
        });
        _aimDir.set(mag.x, mag.y, mag.z);
      }

      dirX = _aimDir.x;
      dirY = _aimDir.y;
      dirZ = _aimDir.z;
      const rightX = Math.cos(this.fppYaw);
      const rightZ = -Math.sin(this.fppYaw);
      sx = this.px + rightX * 0.28 + dirX * 0.75;
      sy = groundY + 1.44 + dirY * 0.6;
      sz = this.pz + rightZ * 0.28 + dirZ * 0.75;
      this.fppViewmodel.triggerMuzzleFlash(elColor);
    } else if (target) {
      const baseAngle = Math.atan2(target.x - this.px, target.z - this.pz);
      this.pyaw = baseAngle;
      dirX = Math.sin(baseAngle);
      dirY = 0;
      dirZ = Math.cos(baseAngle);
      sx = this.px + dirX * 0.9;
      sy = 0.95;
      sz = this.pz + dirZ * 0.9;
    }

    const baseAngle = Math.atan2(dirX, dirZ);
    const adsSpreadScale = this.adsActive ? 0.65 : 1;
    for (let i = 0; i < stats.count; i++) {
      const spreadOffset = (Math.random() - 0.5) * stats.spread * 2 * adsSpreadScale;
      const fan = stats.count > 1 ? ((i / (stats.count - 1)) - 0.5) * Math.min(0.42, stats.spread * 1.1 * adsSpreadScale) : 0;
      const angle = baseAngle + spreadOffset + fan;
      const pitchJitter = isFpp ? (Math.random() - 0.5) * stats.spread * 0.7 : 0;
      const horiz = Math.cos(Math.asin(Math.max(-0.8, Math.min(0.8, dirY))));
      const vx = Math.sin(angle) * horiz * stats.speed;
      const vy = (dirY + pitchJitter) * stats.speed;
      const vz = Math.cos(angle) * horiz * stats.speed;

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sx, sy, sz);
      mesh.rotation.y = angle;
      this.fxGroup.add(mesh);
      const maxLife = Math.max(0.32, (stats.range + 4) / stats.speed);
      this.projectiles.push({
        mesh,
        x: sx,
        y: sy,
        z: sz,
        vx,
        vy,
        vz,
        life: maxLife,
        maxLife,
        dmg: stats.dmg,
        element: w.def.element,
        pierceLeft: (w.def.type === 'laser' || w.def.type === 'saw' ? 2 : 0) + stats.pierceBonus,
        statusBonus: stats.statusBonus,
        statusDuration: stats.statusDuration,
        areaBonus: stats.areaBonus,
        isRocket: w.def.type === 'rocket',
        isSaw: w.def.type === 'saw',
        hitIds: new Set<number>(),
      });
    }

    w.timer = stats.cd;
    gameAudio.playWeapon(w.def.type);
    this.spawnBurst(sx + dirX * 0.25, sy, sz + dirZ * 0.25, elColor, 2, 3.2, 0.12);
  }

  private damageEnemy(
    e: ActiveEnemy,
    rawDmg: number,
    element: ElementType,
    statusBonus: number,
    statusDuration: number,
    areaBonus: number,
    hitDirX: number,
    hitDirZ: number,
    allowSplash = true,
  ) {
    if (e.state === 'ko') return;

    let dmg = rawDmg;
    if (e.kind === 'guard') {
      const fx = Math.sin(e.yaw);
      const fz = Math.cos(e.yaw);
      if (fx * -hitDirX + fz * -hitDirZ > 0.45) {
        dmg *= 0.62;
      }
    }

    const rx = computeElementalReaction({
      element,
      baseDmg: dmg,
      statusBonus,
      statusDuration,
      areaBonus,
      currentBurnTimer: e.burnTimer,
      currentBurnDps: e.burnDps,
      currentChillTimer: e.chillTimer,
      currentChillSlow: e.chillSlow,
    });

    e.burnTimer = rx.burnTimer;
    e.burnDps = rx.burnDps;
    e.chillTimer = rx.chillTimer;
    e.chillSlow = rx.chillSlow;

    const total = dmg + rx.bonusDamage;
    e.hp -= total;
    e.hitFlash = 0.085;
    e.vx += hitDirX * (e.isBoss ? 0.6 : e.kind === 'praetorian' ? 1.8 : 4.2);
    e.vz += hitDirZ * (e.isBoss ? 0.6 : e.kind === 'praetorian' ? 1.8 : 4.2);

    const color = rx.label
      ? '#fde047'
      : element === 'Ogień'
        ? '#fb923c'
        : element === 'Lód'
          ? '#67e8f9'
          : '#f8fafc';
    this.spawnPopup(
      rx.label ? `${rx.label}! ${Math.round(total)}` : `${Math.round(total)}`,
      color,
      e.x,
      e.isBoss ? 2.8 : 1.65,
      e.z,
      rx.label ? 1.15 : 0.92,
    );

    if (rx.label) {
      this.spawnShockwave(e.x, e.z, rx.label === 'Szok termiczny' ? 0xff9f43 : 0x67e8f9, 0.5, 3.2, 0.28);
    }

    if (allowSplash && rx.triggersSplash) {
      for (const other of this.enemies) {
        if (other.id === e.id || other.state === 'ko') continue;
        if (Math.hypot(other.x - e.x, other.z - e.z) <= rx.splashRadius) {
          this.damageEnemy(other, rawDmg * 0.45, 'Ogień', 0, 0, 0, hitDirX, hitDirZ, false);
        }
      }
    }

    if (e.hp <= 0) {
      this.hitmarkerTimer = 0.22;
      this.hitmarkerKill = true;
      this.killEnemy(e);
    } else {
      this.hitmarkerTimer = 0.14;
      this.hitmarkerKill = false;
      gameAudio.playHit(false);
    }
  }

  private killEnemy(e: ActiveEnemy) {
    if (e.state === 'ko') return;
    e.state = 'ko';
    e.koTimer = 0.34;
    if (e.hasToken) {
      this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
      e.hasToken = false;
    }
    e.rig.telegraphMat.opacity = 0;

    this.kills += 1;
    this.score += e.score;
    const isHeavy = e.kind === 'praetorian' || e.isBoss;
    if (isHeavy) {
      this.hitstop = e.isBoss ? 0.065 : 0.042;
      this.trauma = Math.min(1, this.trauma + (e.isBoss ? 0.72 : 0.45));
    } else {
      this.trauma = Math.min(1, this.trauma + 0.12);
    }

    gameAudio.playMonster(e.kind);
    gameAudio.playHit(isHeavy);
    this.spawnBurst(e.x, 0.75, e.z, e.isBoss ? 0xff3b30 : isHeavy ? 0x6dff4f : 0xff7b29, e.isBoss ? 28 : isHeavy ? 18 : 8, isHeavy ? 7 : 5, 0.24);

    if (e.isBoss) {
      this.spawnShockwave(e.x, e.z, 0xff4d4d, 1.0, 9.5, 0.65);
      this.spawnShockwave(e.x, e.z, 0xffbe55, 0.6, 6.2, 0.48);
      this.callbacks.onToast('Dreadnought pokonany! Bogaty łup!');
      for (let i = 0; i < 4; i++) {
        this.spawnPickup('nitra', e.x + Math.cos(i * 1.5) * 1.2, e.z + Math.sin(i * 1.5) * 1.2, 8);
        this.spawnPickup('gold', e.x + Math.cos(i * 1.5 + 0.7) * 1.5, e.z + Math.sin(i * 1.5 + 0.7) * 1.5, 15);
      }
      this.spawnPickup('xp', e.x, e.z, e.xp);
      this.checkShopThresholdNotify();
      return;
    }

    this.spawnPickup('xp', e.x, e.z, e.xp);
    const roll = Math.random();
    if (roll < (isHeavy ? 0.9 : 0.22)) {
      this.spawnPickup('nitra', e.x + (Math.random() - 0.5) * 0.9, e.z + (Math.random() - 0.5) * 0.9, isHeavy ? 10 : 5);
    } else if (roll < (isHeavy ? 1.0 : 0.38)) {
      this.spawnPickup('gold', e.x + (Math.random() - 0.5) * 0.9, e.z + (Math.random() - 0.5) * 0.9, isHeavy ? 20 : 10);
    } else if (roll < 0.45) {
      this.spawnPickup('morkite', e.x + (Math.random() - 0.5) * 0.9, e.z + (Math.random() - 0.5) * 0.9, 5);
    }
  }

  private checkShopThresholdNotify() {
    const threshold = getNextShopNitraThreshold(this.shopPurchaseCount);
    if (this.nitra >= threshold && this.shopNotifiedThreshold < threshold) {
      this.shopNotifiedThreshold = threshold;
      this.callbacks.onToast(`Kapsuła zaopatrzeniowa gotowa! [B] (${threshold} Nitry)`);
      gameAudio.playPickup('levelup');
    }
  }

  private triggerLevelUp(mode: ChoiceMode) {
    this.choiceMode = mode;
    this.choiceIndex = 0;
    if (mode === 'WEAPON') {
      this.choices = [...WEAPONS_DB].sort(() => Math.random() - 0.5).slice(0, 3);
    } else {
      this.choices = [...PERKS_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
    }
    this.spawnShockwave(this.px, this.pz, 0xffd24c, 0.7, 7.2, 0.55);
    gameAudio.playPickup('levelup');
    this.setScreen('choice');
  }

  private hurtPlayer(amount: number) {
    if (this.invulnTimer > 0 || this.pendingDefeat || this.screen !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += amount;
    this.invulnTimer = 0.55;
    this.playerHitFlash = 0.14;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstop = 0.04;
    this.spawnBurst(this.px, 1.0, this.pz, 0xef4444, 10, 6, 0.22);
    this.spawnPopup(`-${Math.round(amount)}`, '#f87171', this.px, 2.2, this.pz, 1.2);
    gameAudio.playHit(true);

    if (this.hp <= 0) {
      this.pendingDefeat = true;
      this.deathDelayTimer = 0.55;
    }
    this.emitHud();
  }

  private stepMiningVeins(dt: number) {
    let activeVein: ActiveOreVein | null = null;
    for (const v of this.oreVeins) {
      if (v.depleted) {
        v.respawnTimer -= dt;
        if (v.respawnTimer <= 0) {
          v.depleted = false;
          v.progress = 0;
          v.crystalGroup.visible = true;
          v.crystalGroup.scale.setScalar(1);
          v.ringMesh.visible = true;
        }
        continue;
      }

      const d = Math.hypot(this.px - v.x, this.pz - v.z);
      if (d <= 3.45) {
        activeVein = v;
        v.progress = Math.min(1, v.progress + dt / v.mineTime);
        v.ringMat.opacity = 0.48 + v.progress * 0.48;
        v.crystalGroup.scale.setScalar(1 - v.progress * 0.36);
        v.sparkTimer -= dt;
        if (v.sparkTimer <= 0) {
          v.sparkTimer = 0.18;
          const color = v.kind === 'nitra' ? 0xef4444 : v.kind === 'gold' ? 0xfacc15 : 0x22d3ee;
          this.spawnBurst(v.x, 0.9, v.z, color, 5, 4.6, 0.14);
          gameAudio.playHit(false);
        }
        if (v.progress >= 1) {
          v.depleted = true;
          v.respawnTimer = 24;
          v.crystalGroup.visible = false;
          v.ringMesh.visible = false;
          if (v.kind === 'nitra') {
            this.nitra += v.yieldAmt;
            this.score += 30;
            this.spawnPopup(`+${v.yieldAmt} Nitra`, '#f87171', v.x, 1.8, v.z, 1.2);
            this.checkShopThresholdNotify();
          } else if (v.kind === 'gold') {
            this.gold += v.yieldAmt;
            this.score += 45;
            this.spawnPopup(`+${v.yieldAmt} Złoto`, '#fde047', v.x, 1.8, v.z, 1.2);
          } else {
            this.morkite += v.yieldAmt;
            this.score += 55;
            this.spawnPopup(`+${v.yieldAmt} Morkit`, '#67e8f9', v.x, 1.8, v.z, 1.2);
          }
          gameAudio.playPickup(v.kind === 'nitra' ? 'nitra' : 'gold');
          this.autoSaveProgress();
          this.emitHud();
        }
      } else {
        v.progress = Math.max(0, v.progress - dt * 0.35);
        v.ringMat.opacity = 0.26;
        v.crystalGroup.scale.setScalar(1 - v.progress * 0.38);
      }
    }

    if (activeVein && !activeVein.depleted) {
      this.miningTargetLabel = activeVein.kind === 'nitra' ? 'Wydobycie Nitry' : activeVein.kind === 'gold' ? 'Wydobycie Złota' : 'Wydobycie Morkitu';
      this.miningProgress = activeVein.progress;
    } else {
      this.miningTargetLabel = null;
      this.miningProgress = 0;
    }
  }

  private stepSimulation(dt: number) {
    if (this.screen === 'title' || this.screen === 'profile') {
      this.titleAngle += dt * 0.16;
      const radius = 19.5;
      this.camPos.set(
        Math.cos(this.titleAngle) * radius,
        10.2 + Math.sin(this.titleAngle * 0.7) * 1.4,
        Math.sin(this.titleAngle) * radius,
      );
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(0, 1.35, 0);
      this.dwarfRig.group.visible = true;
      this.fppViewmodel.group.visible = false;

      const t = performance.now() * 0.002;
      this.dwarfRig.body.position.y = Math.sin(t) * 0.04;
      this.boscoRig.group.position.set(Math.cos(t * 0.9) * 2.2, 2.35 + Math.sin(t * 1.8) * 0.2, Math.sin(t * 0.9) * 2.2);
      this.boscoRig.rotor.rotation.y += dt * 14;
      this.updateAmbientSanctum(dt);
      this.updateDust(dt);
      return;
    }

    if (this.screen !== 'playing') return;

    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      this.updateCamera(dt);
      return;
    }

    if (this.pendingDefeat) {
      this.deathDelayTimer -= dt;
      this.dwarfRig.group.rotation.z = Math.min(Math.PI / 2, this.dwarfRig.group.rotation.z + dt * 3.2);
      this.updateParticles(dt);
      this.updateCamera(dt);
      if (this.deathDelayTimer <= 0) {
        this.pendingDefeat = false;
        this.setScreen('gameover');
      }
      return;
    }

    this.runTime += dt;
    const sched = computeWaveSchedule(this.runTime);
    this.wave = sched.wave;
    this.waveDuration = sched.waveDuration;
    this.waveProgress = sched.waveProgress;
    this.waveEvent = sched.eventKind;

    const eventKey = `${sched.wave}-${sched.eventKind}`;
    if (eventKey !== this.lastEventKey) {
      this.lastEventKey = eventKey;
      this.waveBanner = sched.bannerText;
      this.waveBannerTimer = 3.2;
      if (sched.eventKind === 'swarm') {
        gameAudio.playMonster('guard');
        for (let i = 0; i < 4; i++) this.spawnEnemy('grunt', false, 18);
      } else if (sched.eventKind === 'boss' && this.lastBossWaveSpawned < sched.wave) {
        this.lastBossWaveSpawned = sched.wave;
        gameAudio.playMonster('praetorian');
        this.spawnEnemy('praetorian', true, 22);
      }
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }

    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hpGhost = THREE.MathUtils.damp(this.hpGhost, this.hp, 3.8, dt);

    // 1. Player movement & FPP camera turning
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
    this.lookSwayX = THREE.MathUtils.damp(this.lookSwayX, 0, 10, dt);
    this.lookSwayY = THREE.MathUtils.damp(this.lookSwayY, 0, 10, dt);

    if (this.cameraMode === 'fpp') {
      if (this.keys.has('KeyQ')) this.fppYaw += dt * 2.2;
      if (this.keys.has('KeyC')) this.fppYaw -= dt * 2.2;
      if (this.keys.has('ArrowLeft')) this.fppYaw += dt * 2.0;
      if (this.keys.has('ArrowRight')) this.fppYaw -= dt * 2.0;

      // Smooth Aim Assist reticle magnetism toward enemies inside frontal cone
      if (this.settings.aimAssist && this.enemies.length > 0) {
        const aimActive =
          this.dragLooking ||
          this.touchFire ||
          this.mouseDown ||
          this.autoFire ||
          Math.hypot(this.touchMove.x, this.touchMove.y) > 0.1;
        if (aimActive) {
          const eyeY = getOutdoorTerrainHeight(this.px, this.pz, ARENA_RADIUS) + 1.64;
          const steer = computeAimAssistSteer({
            enabled: true,
            strength: this.settings.aimAssistStrength,
            dt,
            eyeX: this.px,
            eyeY,
            eyeZ: this.pz,
            yaw: this.fppYaw,
            pitch: this.fppPitch,
            candidates: collectAssistCandidates(this.enemies),
          });
          if (steer.hasTarget) {
            this.fppYaw += steer.yawDelta;
            this.fppPitch = Math.max(-0.54, Math.min(0.7, this.fppPitch + steer.pitchDelta));
          }
        }
      }
    }

    let rawX = 0;
    let rawZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) rawZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) rawZ += 1;
    if (this.keys.has('KeyA')) rawX -= 1;
    if (this.keys.has('KeyD')) rawX += 1;
    if (this.cameraMode !== 'fpp') {
      if (this.keys.has('ArrowLeft')) rawX -= 1;
      if (this.keys.has('ArrowRight')) rawX += 1;
    }

    if (Math.hypot(this.touchMove.x, this.touchMove.y) > 0.12) {
      rawX += this.touchMove.x;
      rawZ += this.touchMove.y;
    }

    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gps.find(g => g && g.connected);
    this.gamepadConnected = Boolean(gp);
    if (gp) {
      const snapped = snapTo8Directions(gp.axes[0] || 0, gp.axes[1] || 0);
      if (snapped.x !== 0 || snapped.y !== 0) {
        rawX = snapped.x;
        rawZ = snapped.y;
      }
      if (this.cameraMode === 'fpp' && Math.abs(gp.axes[2] || 0) > 0.18) {
        this.fppYaw -= (gp.axes[2] || 0) * dt * 2.6 * (this.settings.aimSensitivity || 1);
      }
      if (gp.buttons[2]?.pressed || gp.buttons[5]?.pressed) this.throwFlare();
    }

    // Transform input relative to camera yaw in FPP!
    let ix = rawX;
    let iz = rawZ;
    if (this.cameraMode === 'fpp') {
      const fwdX = -Math.sin(this.fppYaw);
      const fwdZ = -Math.cos(this.fppYaw);
      const rightX = Math.cos(this.fppYaw);
      const rightZ = -Math.sin(this.fppYaw);
      ix = fwdX * -rawZ + rightX * rawX;
      iz = fwdZ * -rawZ + rightZ * rawX;
    }

    const mag = Math.hypot(ix, iz);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      const dashSpd = this.moveSpeed * 3.1;
      const nextPos = resolveObstacleCollision(
        this.px + this.dashDirX * dashSpd * dt,
        this.pz + this.dashDirZ * dashSpd * dt,
        0.72,
        this.obstacles,
        ARENA_RADIUS,
      );
      this.px = nextPos.x;
      this.pz = nextPos.z;
      this.pyaw = Math.atan2(this.dashDirX, this.dashDirZ);
      this.dwarfRig.body.position.y = Math.sin((this.dashTimer / 0.22) * Math.PI) * 0.72;
      if (Math.random() < 0.75) {
        this.spawnParticle(this.px, 0.25, this.pz, (Math.random() - 0.5) * 1.5, 1.2, (Math.random() - 0.5) * 1.5, 0xffbe55, 0.24, 0.26, 2);
      }
    } else if (mag > 0.01) {
      ix /= Math.max(1, mag);
      iz /= Math.max(1, mag);
      const nextPos = resolveObstacleCollision(this.px + ix * this.moveSpeed * dt, this.pz + iz * this.moveSpeed * dt, 0.72, this.obstacles, ARENA_RADIUS);
      const moved = Math.hypot(nextPos.x - this.px, nextPos.z - this.pz);
      this.px = nextPos.x;
      this.pz = nextPos.z;
      this.playerWalkDist += moved;
      if (this.cameraMode !== 'fpp' && !this.findNearestEnemy(18)) {
        this.pyaw = Math.atan2(ix, iz);
      }
      this.dwarfRig.legL.rotation.x = Math.sin(this.playerWalkDist * 2.8) * 0.65;
      this.dwarfRig.legR.rotation.x = -Math.sin(this.playerWalkDist * 2.8) * 0.65;
      this.dwarfRig.body.position.y = Math.abs(Math.sin(this.playerWalkDist * 2.8)) * 0.09;
    } else {
      this.dwarfRig.legL.rotation.x = THREE.MathUtils.damp(this.dwarfRig.legL.rotation.x, 0, 12, dt);
      this.dwarfRig.legR.rotation.x = THREE.MathUtils.damp(this.dwarfRig.legR.rotation.x, 0, 12, dt);
      this.dwarfRig.body.position.y = THREE.MathUtils.damp(this.dwarfRig.body.position.y, 0, 10, dt);
    }

    const isFppNow = this.cameraMode === 'fpp';
    this.dwarfRig.group.visible = !isFppNow;
    this.fppViewmodel.group.visible = isFppNow;
    if (this.heroAuraMesh) {
      this.heroAuraMesh.visible = !isFppNow;
      this.heroAuraMesh.position.set(this.px, 0.055, this.pz);
    }

    this.dwarfRig.group.position.set(this.px, 0, this.pz);
    this.dwarfRig.group.rotation.y = this.pyaw;

    this.weaponRecoil = THREE.MathUtils.damp(this.weaponRecoil, 0, 14, dt);
    this.dwarfRig.armR.position.z = 0.12 - this.weaponRecoil * 0.14;
    this.fppViewmodel.updateFlash(dt, this.weaponRecoil);

    // Realistic FPP viewmodel walk bob, look sway & kickback recoil
    const walkBobAmt = this.settings.cameraBob && mag > 0.01 && this.dashTimer <= 0 ? 1 : 0;
    const bobX = Math.cos(this.playerWalkDist * 2.2) * 0.016 * walkBobAmt;
    const bobY = Math.abs(Math.sin(this.playerWalkDist * 2.2)) * 0.018 * walkBobAmt;
    this.fppViewmodel.weaponPivot.position.set(
      bobX + this.lookSwayX,
      -bobY + this.lookSwayY + this.weaponRecoil * 0.025,
      this.weaponRecoil * 0.11,
    );
    this.fppViewmodel.weaponPivot.rotation.set(
      this.weaponRecoil * 0.16,
      this.lookSwayX * 0.5,
      -bobX * 0.8,
    );

    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
      for (const m of this.dwarfRig.hitMaterials) {
        m.emissive.setHex(this.playerHitFlash > 0 ? 0xff4444 : 0x000000);
        m.emissiveIntensity = this.playerHitFlash > 0 ? 1.5 : 0;
      }
    }

    this.playerLight.position.set(this.px, 2.2, this.pz);
    this.playerSpot.position.set(this.px, 1.65, this.pz);
    if (isFppNow) {
      this.camera.getWorldDirection(_lookDir);
      this.playerSpot.intensity = this.settings.lights ? 46 : 0;
      this.playerSpot.distance = 36;
      this.playerSpotTarget.position.set(
        this.px + _lookDir.x * 14,
        1.65 + _lookDir.y * 14,
        this.pz + _lookDir.z * 14,
      );
    } else {
      this.playerSpot.intensity = this.settings.lights ? 28 : 0;
      this.playerSpot.distance = 26;
      this.playerSpotTarget.position.set(this.px + Math.sin(this.pyaw) * 8, 0.2, this.pz + Math.cos(this.pyaw) * 8);
    }

    this.stepMiningVeins(dt);

    // Periodic silent local autosave every 12s
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 12) {
      this.autoSaveTimer = 0;
      this.autoSaveProgress();
    }

    // 3. Flare update
    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    if (this.flareActive) {
      this.flareTimer -= dt;
      if (this.flareY > 0.12) {
        this.flareX += this.flareVx * dt;
        this.flareZ += this.flareVz * dt;
        this.flareVy -= 18 * dt;
        this.flareY = Math.max(0.12, this.flareY + this.flareVy * dt);
        this.flareVx *= 0.94;
        this.flareVz *= 0.94;
        const clamped = resolveObstacleCollision(this.flareX, this.flareZ, 0.35, this.obstacles, ARENA_RADIUS);
        this.flareX = clamped.x;
        this.flareZ = clamped.z;
      }
      this.flareObj.group.position.set(this.flareX, this.flareY, this.flareZ);
      this.flareObj.light.intensity = this.settings.lights ? 16 * Math.min(1, this.flareTimer / 2.2) : 0;
      if (this.flareTimer <= 0) {
        this.flareActive = false;
        this.flareObj.group.visible = false;
      }
    }

    // 4. Weapons (now includes touchFire when Auto-Fire is disabled)
    const shouldFire = this.autoFire || this.mouseDown || this.touchFire || this.keys.has('Space');
    for (const w of this.weapons) {
      w.timer -= dt;
      if (shouldFire && w.timer <= 0) this.fireWeapon(w);
    }

    // 5. Bosco drone
    const orbitAngle = this.runTime * 1.4;
    this.boscoX = THREE.MathUtils.damp(this.boscoX, this.px + Math.cos(orbitAngle) * 2.4, 4.5, dt);
    this.boscoZ = THREE.MathUtils.damp(this.boscoZ, this.pz + Math.sin(orbitAngle) * 2.4, 4.5, dt);
    this.boscoRig.group.position.set(this.boscoX, 2.25 + Math.sin(this.runTime * 4) * 0.16, this.boscoZ);
    this.boscoRig.rotor.rotation.y += dt * 16;

    this.beamTimer = Math.max(0, this.beamTimer - dt);
    this.beamLine.visible = this.beamTimer > 0;
    this.boscoTimer -= dt;
    if (this.boscoTimer <= 0) {
      const target = this.findNearestEnemy(13);
      if (target) {
        this.boscoTimer = 0.85;
        this.boscoRig.group.lookAt(target.x, 1.2, target.z);
        const posArr = this.beamLine.geometry.attributes.position as THREE.BufferAttribute;
        posArr.setXYZ(0, this.boscoX, 2.25, this.boscoZ);
        posArr.setXYZ(1, target.x, 0.85, target.z);
        posArr.needsUpdate = true;
        const els = new Set<ElementType>(this.weapons.map(w => w.def.element));
        const syn = detectBoscoSynergy(els);
        (this.beamLine.material as THREE.LineBasicMaterial).color.setHex(syn.color);
        this.beamTimer = 0.14;
        const bEl: ElementType = els.has('Lód') && !els.has('Ogień') ? 'Lód' : els.has('Ogień') ? 'Ogień' : 'Fizyczne';
        const dx = target.x - this.boscoX;
        const dz = target.z - this.boscoZ;
        const len = Math.hypot(dx, dz) || 1;
        this.damageEnemy(target, 11 * this.dmgMult, bEl, 0, 0, 0, dx / len, dz / len, false);
      } else {
        this.boscoTimer = 0.2;
      }
    }

    // 6. Wave Director spawning
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      for (let i = 0; i < sched.batchSize; i++) this.spawnEnemy();
      this.spawnTimer = sched.spawnInterval;
    }

    // 7. Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.state === 'ko') {
        e.koTimer -= dt;
        const t = Math.max(0, e.koTimer / 0.34);
        e.rig.body.scale.setScalar(t * e.rig.baseScale);
        e.rig.body.rotation.x += dt * 6;
        if (e.koTimer <= 0) {
          e.rig.telegraphMat.dispose();
          this.entityGroup.remove(e.rig.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.hp -= e.burnDps * dt;
        if (e.hp <= 0) {
          this.killEnemy(e);
          continue;
        }
      }
      if (e.chillTimer > 0) e.chillTimer -= dt;

      const slowFactor = e.chillTimer > 0 ? Math.max(0.22, 1 - e.chillSlow) : 1;
      const toPx = this.px - e.x;
      const toPz = this.pz - e.z;
      const dist = Math.hypot(toPx, toPz) || 0.001;
      const dirX = toPx / dist;
      const dirZ = toPz / dist;

      if (e.kind === 'praetorian' || e.kind === 'guard') {
        const triggerDist = e.isBoss ? 10.5 : e.kind === 'praetorian' ? 8.2 : 5.0;
        if (e.state === 'chase') {
          if (dist < triggerDist && this.activeAttackTokens < this.maxAttackTokens) {
            e.state = 'windup';
            e.stateTimer = e.isBoss ? 0.55 : e.kind === 'praetorian' ? 0.62 : 0.42;
            e.lungeDirX = dirX;
            e.lungeDirZ = dirZ;
            e.hasToken = true;
            this.activeAttackTokens += 1;
          } else {
            const perpX = -dirZ * e.flankSign * (e.kind === 'praetorian' ? 0.18 : 0.08);
            const perpZ = dirX * e.flankSign * (e.kind === 'praetorian' ? 0.18 : 0.08);
            e.vx += (dirX + perpX) * e.speed * slowFactor * 6 * dt;
            e.vz += (dirZ + perpZ) * e.speed * slowFactor * 6 * dt;
          }
          e.rig.telegraphMat.opacity = 0;
        } else if (e.state === 'windup') {
          e.stateTimer -= dt;
          e.vx *= 0.78;
          e.vz *= 0.78;
          e.rig.telegraphMat.opacity = 0.35 + Math.sin(this.runTime * 28) * 0.25;
          e.rig.body.scale.setScalar(e.rig.baseScale * (1 + (0.5 - e.stateTimer) * 0.12));
          if (e.stateTimer <= 0) {
            e.state = 'lunge';
            e.stateTimer = e.isBoss ? 0.38 : 0.32;
            const lungeSpd = e.isBoss ? 14.5 : e.kind === 'praetorian' ? 12.5 : 9.8;
            e.vx = e.lungeDirX * lungeSpd;
            e.vz = e.lungeDirZ * lungeSpd;
          }
        } else if (e.state === 'lunge') {
          e.stateTimer -= dt;
          e.rig.telegraphMat.opacity = 0.55;
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = e.isBoss ? 0.72 : 0.65;
            if (e.hasToken) {
              this.activeAttackTokens = Math.max(0, this.activeAttackTokens - 1);
              e.hasToken = false;
            }
          }
        } else if (e.state === 'recover') {
          e.stateTimer -= dt;
          e.vx *= 0.85;
          e.vz *= 0.85;
          e.rig.telegraphMat.opacity = 0;
          e.rig.body.scale.setScalar(e.rig.baseScale);
          if (e.stateTimer <= 0) e.state = 'chase';
        }
      } else {
        const weave = Math.sin(this.runTime * 3.5 + e.id) * 0.38 * e.flankSign;
        e.vx += (dirX - dirZ * weave) * e.speed * slowFactor * 7.5 * dt;
        e.vz += (dirZ + dirX * weave) * e.speed * slowFactor * 7.5 * dt;
      }

      for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
        const o = this.enemies[j];
        if (o.state === 'ko') continue;
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + o.radius + 0.12;
        if (sd < minSep && sd > 0.001) {
          const push = (minSep - sd) * 8 * dt;
          e.vx += (sx / sd) * push;
          e.vz += (sz / sd) * push;
        }
      }

      const drag = Math.exp(-5.8 * dt);
      e.vx *= drag;
      e.vz *= drag;
      const next = resolveObstacleCollision(e.x + e.vx * dt, e.z + e.vz * dt, e.radius, this.obstacles, ARENA_RADIUS);
      e.walkDist += Math.hypot(next.x - e.x, next.z - e.z);
      e.x = next.x;
      e.z = next.z;
      e.yaw = Math.atan2(dirX, dirZ);

      e.rig.group.position.set(e.x, 0, e.z);
      e.rig.group.rotation.y = e.yaw;
      for (let l = 0; l < e.rig.legs.length; l++) {
        const phase = (l % 2 === 0 ? 1 : -1) * Math.sin(e.walkDist * 4.8 + l * 1.55);
        e.rig.legs[l].rotation.x = phase * 0.36;
      }
      const jawSnap = e.state === 'windup' ? 0.38 : e.state === 'lunge' ? -0.14 : Math.sin(this.runTime * 7.5 + e.id) * 0.14 + 0.08;
      e.rig.jawL.rotation.y = -jawSnap;
      e.rig.jawR.rotation.y = jawSnap;
      if (e.rig.glowSac) {
        const pulse = 1 + Math.sin(this.runTime * 5.2 + e.id) * 0.07;
        e.rig.glowSac.scale.set(1.18 * pulse, 0.92 * pulse, 1.28 * pulse);
      }

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.rig.setTintState(
        e.hitFlash > 0 ? 'flash' : e.chillTimer > 0 ? 'chill' : e.burnTimer > 0 ? 'burn' : 'normal',
      );

      if (dist < e.radius + 0.72) this.hurtPlayer(e.damage);
    }

    // 8. Projectiles (full 3D pitch velocity for FPP)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.isSaw) p.mesh.rotation.y += dt * 18;

      let dead = p.life <= 0 || p.y < 0.04 || p.y > 22 || Math.hypot(p.x, p.z) > ARENA_RADIUS + 2;
      if (!dead) {
        for (const obs of this.obstacles) {
          if (Math.hypot(p.x - obs.x, p.z - obs.z) < obs.r + 0.18) {
            dead = true;
            this.spawnBurst(p.x, p.y, p.z, elementToHex(p.element), 3, 4, 0.14);
            break;
          }
        }
      }

      if (!dead) {
        for (const e of this.enemies) {
          if (e.state === 'ko' || p.hitIds.has(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.z - e.z) <= e.radius + 0.45) {
            p.hitIds.add(e.id);
            const spd = Math.hypot(p.vx, p.vz) || 1;
            if (p.isRocket) {
              this.spawnBurst(p.x, 0.8, p.z, 0xff7b29, 14, 8, 0.26);
              this.trauma = Math.min(1, this.trauma + 0.24);
              const blastR = 3.6 * (1 + p.areaBonus);
              for (const other of this.enemies) {
                if (other.state === 'ko') continue;
                const d = Math.hypot(other.x - p.x, other.z - p.z);
                if (d <= blastR) {
                  this.damageEnemy(other, p.dmg * (1 - d / (blastR * 2)), p.element, p.statusBonus, p.statusDuration, p.areaBonus, p.vx / spd, p.vz / spd, false);
                }
              }
              dead = true;
              break;
            } else {
              this.damageEnemy(e, p.dmg, p.element, p.statusBonus, p.statusDuration, p.areaBonus, p.vx / spd, p.vz / spd, true);
              if (p.pierceLeft > 0) p.pierceLeft -= 1;
              else {
                dead = true;
                break;
              }
            }
          }
        }
      }

      if (dead) {
        this.fxGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 9. Pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      pk.gem.rotation.y += dt * 2.4;
      pk.gem.position.y = 0.42 + Math.sin(pk.age * 3.8 + pk.bobPhase) * 0.1;

      const dx = this.px - pk.x;
      const dz = this.pz - pk.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d < 4.8) {
        const pull = (1 - d / 4.8) * 14 + 4;
        pk.x += (dx / d) * pull * dt;
        pk.z += (dz / d) * pull * dt;
        pk.mesh.position.x = pk.x;
        pk.mesh.position.z = pk.z;
      }
      if (d < 0.95) {
        if (pk.kind === 'xp') {
          const res = applyXpGain(this.level, this.xp, this.xpNext, pk.value);
          this.level = res.level;
          this.xp = res.xp;
          this.xpNext = res.xpNext;
          gameAudio.playPickup('xp');
          if (res.leveledUp) {
            this.entityGroup.remove(pk.mesh);
            this.pickups.splice(i, 1);
            this.triggerLevelUp(res.mode);
            break;
          }
        } else if (pk.kind === 'nitra') {
          this.nitra += pk.value;
          this.score += 15;
          gameAudio.playPickup('nitra');
          this.checkShopThresholdNotify();
        } else if (pk.kind === 'gold') {
          this.gold += pk.value;
          this.score += 25;
          gameAudio.playPickup('gold');
        } else {
          this.morkite += pk.value;
          this.score += 30;
          gameAudio.playPickup('xp');
        }
        this.entityGroup.remove(pk.mesh);
        this.pickups.splice(i, 1);
      }
    }

    this.updateAmbientSanctum(dt);
    this.updateShockwaves(dt);
    this.updateParticles(dt);
    this.updatePopups(dt);
    this.updateDust(dt);
    this.updateCamera(dt);
  }

  private updateAmbientSanctum(dt: number) {
    const t = performance.now() * 0.004;
    if (this.runicPadMesh) {
      this.runicPadMesh.rotation.z += dt * 0.12;
    }
    if (this.heroAuraMesh) {
      this.heroAuraMesh.rotation.z -= dt * 0.35;
    }
    for (const b of this.braziers) {
      const flick = Math.sin(t * 2.6 + b.phase) * 0.14 + Math.sin(t * 5.3 + b.phase * 1.7) * 0.08;
      b.flameOuter.scale.set(1 + flick * 0.45, 1 + flick, 1 + flick * 0.45);
      b.flameInner.scale.set(1 - flick * 0.35, 1 + flick * 0.9, 1 - flick * 0.35);
      if (b.light && this.settings.lights) {
        b.light.intensity = 22 + flick * 18;
      }
    }
    const smokeT = performance.now() * 0.001;
    for (const s of this.smokeHandles) {
      const drift = Math.sin(smokeT * s.speed + s.phase);
      s.sprite.position.x = s.baseX + drift * 2.6;
      s.sprite.position.y = s.baseY + Math.cos(smokeT * s.speed * 0.7 + s.phase) * 1.4;
      const sc = s.scaleBase * (1 + drift * 0.06);
      s.sprite.scale.set(sc * 1.25, sc, 1);
    }
  }

  private updateShockwaves(dt: number) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.fxGroup.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / sw.maxLife;
      const eased = 1 - (1 - p) * (1 - p);
      sw.mesh.scale.setScalar(sw.startScale + (sw.endScale - sw.startScale) * eased);
      sw.mat.opacity = (1 - p) * 0.88;
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y = Math.max(0.05, p.sprite.position.y + p.vy * dt);
      p.sprite.position.z += p.vz * dt;
      const t = p.life / p.maxLife;
      const s = p.size0 * (0.4 + 0.6 * t);
      p.sprite.scale.set(s, s, 1);
      p.mat.opacity = t * 0.85;
    }
  }

  private updatePopups(dt: number) {
    const w = this.renderer.domElement.clientWidth || window.innerWidth;
    const h = this.renderer.domElement.clientHeight || window.innerHeight;
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.data.life -= dt;
      pop.data.y += dt * 1.45;
      if (pop.data.life <= 0) {
        pop.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      _projV.set(pop.data.x, pop.data.y, pop.data.z).project(this.camera);
      if (_projV.z < -1 || _projV.z > 1) {
        pop.el.style.display = 'none';
        continue;
      }
      pop.el.style.display = 'block';
      pop.el.style.left = `${(_projV.x * 0.5 + 0.5) * w}px`;
      pop.el.style.top = `${(-_projV.y * 0.5 + 0.5) * h}px`;
      pop.el.style.opacity = String(Math.min(1, (pop.data.life / pop.data.maxLife) * 1.5));
    }
  }

  private updateDust(dt: number) {
    if (this.dustPoints && this.dustPoints.visible) {
      this.dustPoints.rotation.y += dt * 0.02;
    }
    if (this.emberPoints && this.emberPoints.visible) {
      this.emberPoints.rotation.y -= dt * 0.05;
      const attr = this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) + dt * (0.9 + (i % 4) * 0.25);
        if (y > 10.5) y = 0.2;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  }

  private updateCamera(dt: number) {
    const shake = this.trauma * this.trauma * 0.42;
    if (this.cameraMode === 'fpp') {
      const baseFov = Math.max(60, Math.min(110, this.settings.fov || 74));
      const targetFov = this.adsActive ? Math.max(44, baseFov * 0.72) : baseFov;
      const nextFov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      if (Math.abs(this.camera.fov - nextFov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
      const dashHop = this.dashTimer > 0 ? Math.sin((this.dashTimer / 0.22) * Math.PI) * 0.58 : 0;
      const bobScale = this.settings.cameraBob ? 1 : 0;
      const headBob = Math.sin(this.playerWalkDist * 2.2) * 0.048 * bobScale;
      const breathing = Math.sin(performance.now() * 0.0024) * 0.014 * bobScale;
      // Subtle dynamic lean/roll tilt when strafing left or right
      const strafeInput =
        (this.keys.has('KeyD') ? 1 : 0) -
        (this.keys.has('KeyA') ? 1 : 0) +
        this.touchMove.x;
      const targetRoll = -Math.max(-1, Math.min(1, strafeInput)) * 0.024 * bobScale;
      const roll = THREE.MathUtils.lerp(this.camera.rotation.z, targetRoll, Math.min(1, dt * 8));
      const groundY = getOutdoorTerrainHeight(this.px, this.pz, ARENA_RADIUS);
      this.camera.position.set(
        this.px + (Math.random() - 0.5) * shake * 0.4,
        groundY + 1.64 + dashHop + headBob + breathing + (Math.random() - 0.5) * shake * 0.3,
        this.pz + (Math.random() - 0.5) * shake * 0.4,
      );
      this.camera.rotation.set(
        this.fppPitch + this.weaponRecoil * 0.028 + (Math.random() - 0.5) * shake * 0.06,
        this.fppYaw + (Math.random() - 0.5) * shake * 0.05,
        roll,
      );
      return;
    }

    if (this.camera.fov !== 46) {
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
    }
    const zoom = this.settings.cameraZoom || 1.0;
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, this.px, 6.2, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, 14.0 * zoom, 6.2, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, this.pz + 14.8 * zoom, 6.2, dt);

    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, this.px, 8.5, dt);
    this.camTarget.y = 0.95;
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, this.pz, 8.5, dt);

    _v3.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6, (Math.random() - 0.5) * shake);
    this.camera.position.copy(this.camPos).add(_v3);
    _v3b.copy(this.camTarget);
    this.camera.lookAt(_v3b);
  }

  private drawMinimap() {
    const cv = this.minimapCanvas;
    if (!cv || this.screen !== 'playing') return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const s = cv.width;
    const half = s / 2;
    const scale = (half - 6) / ARENA_RADIUS;

    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(10, 9, 14, 0.82)';
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(217, 164, 65, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(half, half, ARENA_RADIUS * scale, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(120, 114, 138, 0.65)';
    for (const obs of this.obstacles) {
      ctx.beginPath();
      ctx.arc(half + obs.x * scale, half + obs.z * scale, Math.max(2, obs.r * scale), 0, Math.PI * 2);
      ctx.fill();
    }

    // Ore veins on radar
    for (const v of this.oreVeins) {
      if (v.depleted) continue;
      ctx.fillStyle = v.kind === 'nitra' ? '#ef4444' : v.kind === 'gold' ? '#facc15' : '#22d3ee';
      ctx.fillRect(half + v.x * scale - 2, half + v.z * scale - 2, 4, 4);
    }

    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      ctx.fillStyle = e.isBoss ? '#ff3b30' : e.kind === 'praetorian' ? '#84ff3b' : e.kind === 'guard' ? '#c084fc' : '#f87171';
      ctx.beginPath();
      ctx.arc(half + e.x * scale, half + e.z * scale, e.isBoss ? 4.2 : e.kind === 'praetorian' ? 3 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(half + this.px * scale, half + this.pz * scale, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  private emitHud() {
    const mults = {
      dmgMult: this.dmgMult,
      rateMult: this.rateMult,
      rangeMult: this.rangeMult,
      accMult: this.accMult,
      projSpeedMult: this.projSpeedMult,
      bonusProjectiles: this.bonusProjectiles,
    };
    const activeBoss = this.enemies.find(e => e.isBoss && e.state !== 'ko');
    const bossInfo: BossHudInfo | null = activeBoss
      ? { name: activeBoss.bossName || 'Dreadnought', hp: Math.max(0, Math.round(activeBoss.hp)), maxHp: activeBoss.maxHp }
      : null;

    const nextShopNitra = getNextShopNitraThreshold(this.shopPurchaseCount);

    this.callbacks.onHudUpdate({
      screen: this.screen,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      hpGhost: Math.round(this.hpGhost),
      xp: Math.round(this.xp),
      xpNext: this.xpNext,
      level: this.level,
      wave: this.wave,
      time: this.runTime,
      kills: this.kills,
      score: Math.round(this.score),
      nitra: this.nitra,
      gold: this.gold,
      morkite: this.morkite,
      mapName: MAPS_DB[this.selectedMapIdx].name,
      autoFire: this.autoFire,
      flareCooldown: this.flareCooldown,
      flareActive: this.flareActive,
      boscoSynergy: this.boscoSynergy,
      gamepadConnected: this.gamepadConnected,
      muted: this.muted,
      cameraZoom: this.settings.cameraZoom,
      fps: this.displayFps,
      frameMs: this.displayFrameMs,
      weapons: this.weapons.map(w => ({
        id: w.def.id,
        name: w.def.name,
        level: w.level,
        element: w.def.element,
        arch: w.def.arch,
      })),
      choiceMode: this.choiceMode,
      choices: this.choices,
      choiceIndex: this.choiceIndex,
      dmgMult: this.dmgMult,
      rateMult: this.rateMult,
      rangeMult: this.rangeMult,
      accMult: this.accMult,
      projSpeedMult: this.projSpeedMult,
      bonusProjectiles: this.bonusProjectiles,
      moveSpeed: this.moveSpeed,
      acquiredPerks: this.acquiredPerks,
      loadedSlotIdx: this.loadedSlotIdx,
      selectedClass: this.selectedClass,
      selectedMapIdx: this.selectedMapIdx,
      selectedStarterIdx: this.selectedStarterIdx,
      weaponDetails: this.weapons.map(w => ({
        def: w.def,
        level: w.level,
        stats: getComputedWeaponStats(w.def, w.level, this.selectedMapIdx, mults),
        modText: getWeaponUpgradeText(w.def, w.level),
      })),
      damageTaken: Math.round(this.damageTaken),
      bestScore: Math.max(getBestScoreFromSaves(), Math.round(this.score)),
      waveProgress: this.waveProgress,
      waveDuration: this.waveDuration,
      waveEvent: this.waveEvent,
      waveBanner: this.waveBanner,
      boss: bossInfo,
      miningTargetLabel: this.miningTargetLabel,
      miningProgress: this.miningProgress,
      nextShopNitra,
      shopReady: this.nitra >= nextShopNitra,
      shopOffers: this.shopOffers,
      shopPurchaseCount: this.shopPurchaseCount,
      rerollCostGold: getGoldRerollCost(this.rerollCount),
      dashCooldown: this.dashCooldown,
      dashMaxCooldown: this.dashMaxCooldown,
      cameraMode: this.cameraMode,
      headingDeg: (((-this.fppYaw * 180) / Math.PI) % 360 + 360) % 360,
      crosshairSpread: this.weaponRecoil,
      hitmarkerActive: this.hitmarkerTimer > 0,
      hitmarkerKill: this.hitmarkerKill,
      pointerLocked: this.pointerLocked,
    });
  }

  private afterDraw(cb: () => void) {
    const backend = this.renderer.backend as {
      isWebGPUBackend?: boolean;
      device?: GPUDevice;
      gl?: WebGL2RenderingContext;
    };

    if (backend?.isWebGPUBackend && backend.device?.queue?.onSubmittedWorkDone) {
      void backend.device.queue
        .onSubmittedWorkDone()
        .catch(() => undefined)
        .finally(() => {
          if (this.disposed) return;
          this.isTimeoutId = true;
          this.frameId = window.setTimeout(cb, 80);
        });
      return;
    }

    const gl = backend?.gl ?? (this.renderer.getContext() as WebGL2RenderingContext | null);
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.isTimeoutId = true;
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutId = true;
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.isTimeoutId = true;
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame() {
    if (this.disposed || !this.rendererReady) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.isTimeoutId = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed || !this.rendererReady) return;
    const now = performance.now();

    // Respect optional FPS cap (e.g. 30 / 60 / 120) on real GPUs
    if (!this.isSoftwareGl && this.settings.targetFps > 0) {
      const minDelta = 1000 / this.settings.targetFps - 1.5;
      if (now - this.lastFrameRenderMs < minDelta) {
        this.scheduleNextFrame();
        return;
      }
    }
    this.lastFrameRenderMs = now;

    const rawDt = Math.max(0.001, (now - this.lastTickMs) / 1000);
    const dt = Math.min(rawDt, 0.05);
    this.lastTickMs = now;

    this.fpsAccum += rawDt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.4) {
      this.displayFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.displayFrameMs = (this.fpsAccum / this.fpsFrames) * 1000;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.stepSimulation(dt);
    if (this.renderPipeline && this.settings.fxQuality !== 'low') {
      this.renderPipeline.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1 && this.screen === 'playing') {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.minimapAccum += dt;
    if (this.minimapAccum >= 0.1 && this.screen === 'playing') {
      this.minimapAccum = 0;
      this.drawMinimap();
    }

    this.scheduleNextFrame();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const { w, h } = this.computeRenderSize();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.computePixelRatio());
    this.renderer.setSize(w, h, false);
  };

  public setOverlayOpen(open: boolean) {
    this.overlayOpen = open;
    if (open) {
      this.keys.clear();
      this.mouseDown = false;
      this.dragLooking = false;
      this.adsActive = false;
      this.touchFire = false;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.overlayOpen) return;
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);

    if ((this.screen === 'title' || this.screen === 'gameover') && (code === 'Enter' || code === 'Space')) {
      this.startNewRun();
      return;
    }
    if (this.screen === 'choice') {
      if (code === 'Digit1') this.selectChoice(0);
      else if (code === 'Digit2') this.selectChoice(1);
      else if (code === 'Digit3') this.selectChoice(2);
      else if (code === 'ArrowLeft' || code === 'KeyA') this.moveChoiceFocus(-1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.moveChoiceFocus(1);
      else if (code === 'Enter' || code === 'Space') this.selectChoice(this.choiceIndex);
      else if (code === 'KeyG') this.rerollOffers();
      return;
    }
    if (this.screen === 'shop') {
      if (code === 'Digit1') this.purchaseShopOffer(0);
      else if (code === 'Digit2') this.purchaseShopOffer(1);
      else if (code === 'Digit3') this.purchaseShopOffer(2);
      else if (code === 'KeyG') this.rerollOffers();
      else if (code === 'Escape' || code === 'KeyB') this.resumeGame();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing' || this.screen === 'paused') this.togglePause();
      else if (this.screen === 'profile') this.closeProfile();
      return;
    }
    if (code === 'KeyB' && this.screen === 'playing') {
      this.openShop();
    } else if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyR' && (this.screen === 'playing' || this.screen === 'paused' || this.screen === 'gameover')) {
      this.startNewRun();
    } else if (code === 'KeyF' && this.screen === 'playing') {
      this.throwFlare();
    } else if (code === 'Space' && this.screen === 'playing') {
      this.triggerDash();
    } else if (code === 'KeyE' && this.screen === 'playing') {
      this.toggleAutoFire();
    } else if (code === 'KeyV' && this.screen === 'playing') {
      this.toggleCameraMode();
    } else if (code === 'Equal' || code === 'NumpadAdd') {
      this.adjustZoom(-0.12);
    } else if (code === 'Minus' || code === 'NumpadSubtract') {
      this.adjustZoom(0.12);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.mouseDown = false;
    this.dragLooking = false;
    this.adsActive = false;
    this.touchFire = false;
    this.touchMove.x = 0;
    this.touchMove.y = 0;
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.screen === 'playing') {
      this.adjustZoom(e.deltaY > 0 ? 0.08 : -0.08);
    }
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.screen !== 'playing' || e.target !== this.renderer.domElement) return;
    if (e.button === 2) {
      this.adsActive = true;
      return;
    }
    this.mouseDown = true;
    this.dragLooking = true;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    if (this.cameraMode === 'fpp' && document.pointerLockElement !== this.renderer.domElement) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // graceful fallback to drag-to-look
      }
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.screen !== 'playing' || this.cameraMode !== 'fpp') return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.addLookDelta(e.movementX, e.movementY);
    } else if (this.dragLooking) {
      this.addLookDelta(e.clientX - this.lastDragX, e.clientY - this.lastDragY);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 2) {
      this.adsActive = false;
      return;
    }
    this.mouseDown = false;
    this.dragLooking = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.screen === 'playing' && e.target === this.renderer.domElement) {
      e.preventDefault();
    }
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private attachEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('visibilitychange', this.handleBlur);
  }

  public dispose() {
    this.disposed = true;
    if (this.isTimeoutId) window.clearTimeout(this.frameId);
    else cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('visibilitychange', this.handleBlur);

    gameAudio.stopAmbientMusic();
    this.clearCombatEntities();
    this.enemyCache.dispose();
    Object.values(this.projMats).forEach(m => m.dispose());
    this.floorPbr?.dispose();
    this.rockPbr?.dispose();
    this.armorMaps.dispose();
    this.chitinMaps.dispose();
    this.fxPack.dispose();
    this.renderPipeline?.dispose();
    this.envRT?.dispose();
    if (this.rendererReady) {
      void this.renderer.dispose();
    }
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
