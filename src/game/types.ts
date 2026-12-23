export type ElementType = 'Fizyczne' | 'Ogień' | 'Lód';

export type WeaponArch =
  | 'shotgun'
  | 'flamer'
  | 'cryo'
  | 'saw'
  | 'heavy'
  | 'plasma'
  | 'smg'
  | 'rifle'
  | 'minigun'
  | 'launcher'
  | 'sniper'
  | 'railgun';

export type ProjectileType =
  | 'pellet'
  | 'flame'
  | 'frost'
  | 'saw'
  | 'wave'
  | 'plasma'
  | 'shard'
  | 'bullet'
  | 'rocket'
  | 'laser';

export type DwarfClassId = 'gunner' | 'scout' | 'driller' | 'engineer';

export type EnemyKind = 'grunt' | 'guard' | 'praetorian';

export type DeviceProfile = 'auto' | 'gamepad' | 'touch' | 'tv' | 'steamdeck';

export type FxQuality = 'low' | 'medium' | 'high';

export type GameScreenState = 'title' | 'playing' | 'paused' | 'choice' | 'shop' | 'gameover' | 'profile';

export type ChoiceMode = 'PERK' | 'WEAPON';

export type TouchAnalogMode = 'auto' | 'always' | 'never';

export type ShadowMapSize = 512 | 1024 | 2048;

export type RenderBackendMode = 'auto' | 'webgl';

export type WaveEventKind = 'normal' | 'swarm' | 'phalanx' | 'boss';

export interface ShopOfferDef {
  id: string;
  kind: 'weapon' | 'premium_perk';
  title: string;
  desc: string;
  costNitra: number;
  weapon?: WeaponDef;
  perkId?: string;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
}

export interface BiomeDef {
  id: 'crystalline' | 'magma' | 'glacial' | 'radioactive';
  name: string;
  desc: string;
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  floorBase: string;
  floorMid: string;
  floorSpeck: string;
  rockHex: number;
  rockAccentHex: number;
  crystalA: number;
  crystalB: number;
  ambientSkyHex: number;
  ambientGroundHex: number;
  keyLightHex: number;
  rimLightHex: number;
  lavaGlowHex?: number;
  hazard: string;
  accentCss: string;
}

export interface DwarfClassDef {
  id: DwarfClassId;
  name: string;
  shortName: string;
  bonus: string;
  dmg: number;
  spd: number;
  hp: number;
  color: number;
  accentColor: number;
  cssColor: string;
}

export interface WeaponDef {
  id: number;
  arch: WeaponArch;
  name: string;
  range: 'Bliski' | 'Średni' | 'Daleki';
  rangeVal: number;
  element: ElementType;
  dmg: number;
  cd: number;
  speed: number;
  count: number;
  spread: number;
  type: ProjectileType;
  desc: string;
}

export interface WeaponModifierState {
  pierceBonus: number;
  damageBonus: number;
  rateBonus: number;
  statusBonus: number;
  areaBonus: number;
  statusDuration: number;
}

export interface WeaponModifierDef {
  name: string;
  desc: string;
  apply: (st: WeaponModifierState) => void;
}

export interface WeaponInstance {
  def: WeaponDef;
  timer: number;
  level: number;
}

export interface RarityInfo {
  name: string;
  cls: string;
  color: string;
  mult: number;
}

export interface ComputedWeaponStats {
  dmg: number;
  cd: number;
  range: number;
  speed: number;
  count: number;
  spread: number;
  biomeBonus: number;
  pierceBonus: number;
  statusBonus: number;
  areaBonus: number;
  statusDuration: number;
  rarity: RarityInfo;
}

export interface PerkDef {
  id: string;
  title: string;
  desc: string;
}

export interface GameSettings {
  resolution: string;
  customWidth: number;
  customHeight: number;
  renderScale: number;
  targetFps: number;
  dpr: number;
  uiScale: number;
  hudScale: number;
  hudOpacity: number;
  cameraZoom: number;
  deviceProfile: DeviceProfile;
  touchAnalogMode: TouchAnalogMode;
  showFpsGame: boolean;
  showFpsMenu: boolean;
  showFrametime: boolean;
  performanceMode: boolean;
  performanceRestoreDpr: number;
  shadows: boolean;
  shadowMapSize: ShadowMapSize;
  fxQuality: FxQuality;
  lights: boolean;
  dustEnabled: boolean;
  fogMultiplier: number;
  maxEnemies: number;
  postFx: boolean;
  renderBackend: RenderBackendMode;
  fov: number;
  aimSensitivity: number;
  aimAssist: boolean;
  aimAssistStrength: number;
  autoFire: boolean;
  invertY: boolean;
  dynamicTouchStick: boolean;
  showCrosshair: boolean;
  cameraBob: boolean;
  hudLayout: HudLayoutMap;
  volMaster: number;
  volMusic: number;
  volWeapons: number;
  volMonsters: number;
}

export type HudElementId =
  | 'fire'
  | 'dash'
  | 'flare'
  | 'minimap'
  | 'joystick'
  | 'vitals'
  | 'weapons'
  | 'ads'
  | 'shopBtn'
  | 'turn180';

export interface HudElementConfig {
  id: HudElementId;
  x: number;
  y: number;
  scale: number;
  opacity: number;
  visible: boolean;
}

export type HudLayoutMap = Record<HudElementId, HudElementConfig>;

export interface RunSnapshot {
  runId: number;
  time: number;
  wave: number;
  kills: number;
  score: number;
  nitra: number;
  gold: number;
  morkite: number;
  level: number;
  xp: number;
  xpNext: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  dmgMult: number;
  rateMult: number;
  rangeMult: number;
  accMult: number;
  projSpeedMult: number;
  bonusProjectiles: number;
  acquiredPerks: string[];
  posX: number;
  posZ: number;
  weapons: Array<{ id: number; level: number }>;
}

export interface SaveSlotData {
  date: string;
  dwarfClass: DwarfClassId;
  className: string;
  mapIdx: number;
  mapName: string;
  starterIdx: number;
  bestScore: number;
  totalKills: number;
  lastCountedRunId: number | null;
  lastCountedKills: number;
  runSnapshot: RunSnapshot | null;
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

export interface HudSnapshot {
  screen: GameScreenState;
  hp: number;
  maxHp: number;
  hpGhost: number;
  xp: number;
  xpNext: number;
  level: number;
  wave: number;
  time: number;
  kills: number;
  score: number;
  nitra: number;
  gold: number;
  morkite: number;
  mapName: string;
  autoFire: boolean;
  flareCooldown: number;
  flareActive: boolean;
  boscoSynergy: string;
  gamepadConnected: boolean;
  muted: boolean;
  cameraZoom: number;
  fps: number;
  frameMs: number;
  weapons: Array<{ id: number; name: string; level: number; element: ElementType; arch: WeaponArch }>;
  choiceMode: ChoiceMode;
  choices: Array<WeaponDef | PerkDef>;
  choiceIndex: number;
  dmgMult: number;
  rateMult: number;
  rangeMult: number;
  accMult: number;
  projSpeedMult: number;
  bonusProjectiles: number;
  moveSpeed: number;
  acquiredPerks: string[];
  loadedSlotIdx: number | null;
  selectedClass: DwarfClassId;
  selectedMapIdx: number;
  selectedStarterIdx: number;
  weaponDetails: Array<{
    def: WeaponDef;
    level: number;
    stats: ComputedWeaponStats;
    modText: string;
  }>;
  damageTaken: number;
  bestScore: number;
  // DRG:S Wave Director, Mining & Nitra Supply Shop
  waveProgress: number;
  waveDuration: number;
  waveEvent: WaveEventKind;
  waveBanner: string | null;
  boss: BossHudInfo | null;
  miningTargetLabel: string | null;
  miningProgress: number;
  nextShopNitra: number;
  shopReady: boolean;
  shopOffers: ShopOfferDef[];
  shopPurchaseCount: number;
  rerollCostGold: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  cameraMode: 'fpp' | 'tpp';
  headingDeg: number;
  crosshairSpread: number;
  hitmarkerActive: boolean;
  hitmarkerKill: boolean;
  pointerLocked: boolean;
}
