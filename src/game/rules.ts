import { ARENA_RADIUS, MAPS_DB, WEAPON_MODIFIERS } from './data';
import type {
  ComputedWeaponStats,
  ElementType,
  EnemyKind,
  Obstacle,
  RarityInfo,
  WeaponDef,
  WeaponModifierState,
} from './types';

export interface PlayerStatMultipliers {
  dmgMult: number;
  rateMult: number;
  rangeMult: number;
  accMult: number;
  projSpeedMult: number;
  bonusProjectiles: number;
}

export function getWeaponRarity(level: number): RarityInfo {
  if (level >= 5) return { name: 'Legendarna', cls: 'text-amber-300', color: '#facc15', mult: 1.6 };
  if (level >= 4) return { name: 'Elitarna', cls: 'text-orange-300', color: '#fb923c', mult: 1.35 };
  if (level >= 3) return { name: 'Epicka', cls: 'text-violet-300', color: '#c084fc', mult: 1.15 };
  if (level >= 2) return { name: 'Rzadka', cls: 'text-sky-300', color: '#38bdf8', mult: 1.0 };
  return { name: 'Zwykła', cls: 'text-stone-300', color: '#cbd5e1', mult: 1.0 };
}

export function getWeaponUpgradeText(def: WeaponDef, level: number): string {
  const mods = WEAPON_MODIFIERS[def.element] || [];
  const unlocked = Math.max(0, Math.min(3, (level || 1) - 1));
  return mods.slice(0, unlocked).map(m => m.name).join(' · ') || 'Brak odblokowanych modyfikatorów';
}

export function getComputedWeaponStats(
  def: WeaponDef,
  level: number,
  mapIdx: number,
  mults: PlayerStatMultipliers,
): ComputedWeaponStats {
  const map = MAPS_DB[mapIdx] || MAPS_DB[0];
  let biomeBonus = 1.0;
  if (map.id === 'magma' && def.element === 'Ogień') biomeBonus = 1.15;
  if (map.id === 'glacial' && def.element === 'Lód') biomeBonus = 1.15;
  if (map.id === 'radioactive' && def.element === 'Fizyczne') biomeBonus = 1.15;

  const dmg = def.dmg * mults.dmgMult * biomeBonus;
  const cd = Math.max(0.05, def.cd / mults.rateMult);
  const range = def.rangeVal * mults.rangeMult;
  const speed = def.speed * mults.projSpeedMult;
  const count = def.count + mults.bonusProjectiles;
  const spread = def.spread / mults.accMult;
  const mods = WEAPON_MODIFIERS[def.element] || [];
  const modState: WeaponModifierState = {
    pierceBonus: 0,
    damageBonus: 0,
    rateBonus: 0,
    statusBonus: 0,
    areaBonus: 0,
    statusDuration: 0,
  };
  mods.slice(0, Math.max(0, Math.min(3, (level || 1) - 1))).forEach(m => m.apply(modState));
  const rarity = getWeaponRarity(level || 1);
  const isLegendary = (level || 1) >= 5;
  if (isLegendary && def.element === 'Fizyczne') modState.pierceBonus += 1;
  if (isLegendary && def.element === 'Ogień') modState.statusBonus += 0.15;
  if (isLegendary && def.element === 'Lód') modState.statusDuration += 1.2;

  return {
    dmg: dmg * rarity.mult * (1 + modState.damageBonus),
    cd: Math.max(0.05, cd / (1 + modState.rateBonus)),
    range,
    speed,
    count,
    spread,
    biomeBonus,
    pierceBonus: modState.pierceBonus,
    statusBonus: modState.statusBonus,
    areaBonus: modState.areaBonus,
    statusDuration: modState.statusDuration,
    rarity,
  };
}

export function snapTo8Directions(vx: number, vy: number): { x: number; y: number } {
  const mag = Math.hypot(vx, vy);
  if (mag < 0.22) return { x: 0, y: 0 };
  const angle = Math.atan2(vy, vx);
  const octant = Math.round(angle / (Math.PI / 4));
  const snappedAngle = octant * (Math.PI / 4);
  return { x: Math.cos(snappedAngle), y: Math.sin(snappedAngle) };
}

export function resolveObstacleCollision(
  x: number,
  z: number,
  actorRadius: number,
  obstacles: Obstacle[],
  arenaRadius: number = ARENA_RADIUS,
): { x: number; z: number } {
  let nx = x;
  let nz = z;
  const maxR = Math.max(1, arenaRadius - actorRadius - 0.5);
  const distFromCenter = Math.hypot(nx, nz);
  if (distFromCenter > maxR && distFromCenter > 0.0001) {
    nx = (nx / distFromCenter) * maxR;
    nz = (nz / distFromCenter) * maxR;
  }
  for (const obs of obstacles) {
    const dx = nx - obs.x;
    const dz = nz - obs.z;
    const d = Math.hypot(dx, dz);
    const minD = obs.r + actorRadius;
    if (d < minD && d > 0.001) {
      nx = obs.x + (dx / d) * minD;
      nz = obs.z + (dz / d) * minD;
    }
  }
  return { x: nx, z: nz };
}

export function calculateEnemyStatsForTime(
  kind: EnemyKind,
  elapsedSec: number,
): { maxHp: number; speed: number; radius: number; damage: number; xp: number; score: number } {
  const baseHp = kind === 'praetorian' ? 145 : kind === 'guard' ? 58 : 26;
  const hpScale = 1 + Math.max(0, elapsedSec) * 0.015;
  const speedScale = 1 + Math.min(0.45, Math.max(0, elapsedSec) * 0.0018);
  const baseSpeed = kind === 'praetorian' ? 2.65 : kind === 'guard' ? 3.55 : 4.45;
  return {
    maxHp: Math.round(baseHp * hpScale),
    speed: baseSpeed * speedScale,
    radius: kind === 'praetorian' ? 1.32 : kind === 'guard' ? 0.88 : 0.65,
    damage: kind === 'praetorian' ? 22 : kind === 'guard' ? 14 : 10,
    xp: kind === 'praetorian' ? 35 : kind === 'guard' ? 16 : 9,
    score: kind === 'praetorian' ? 120 : kind === 'guard' ? 40 : 20,
  };
}

export interface ElementalReactionResult {
  bonusDamage: number;
  label: string | null;
  burnTimer: number;
  burnDps: number;
  chillTimer: number;
  chillSlow: number;
  triggersSplash: boolean;
  splashRadius: number;
}

export function computeElementalReaction(params: {
  element: ElementType;
  baseDmg: number;
  statusBonus: number;
  statusDuration: number;
  areaBonus: number;
  currentBurnTimer: number;
  currentBurnDps: number;
  currentChillTimer: number;
  currentChillSlow: number;
}): ElementalReactionResult {
  const {
    element,
    baseDmg,
    statusBonus,
    statusDuration,
    areaBonus,
    currentBurnTimer,
    currentBurnDps,
    currentChillTimer,
    currentChillSlow,
  } = params;

  if (element === 'Ogień') {
    const isThermalShock = currentChillTimer > 0;
    return {
      bonusDamage: isThermalShock ? baseDmg * 0.35 : 0,
      label: isThermalShock ? 'Szok termiczny' : null,
      burnTimer: Math.max(currentBurnTimer, 3.0 + statusDuration),
      burnDps: Math.max(currentBurnDps, baseDmg * 0.35 * (1 + statusBonus)),
      chillTimer: isThermalShock ? 0 : currentChillTimer,
      chillSlow: isThermalShock ? 0 : currentChillSlow,
      triggersSplash: true,
      splashRadius: 1.85 * (1 + areaBonus),
    };
  }
  if (element === 'Lód') {
    return {
      bonusDamage: 0,
      label: null,
      burnTimer: currentBurnTimer,
      burnDps: currentBurnDps,
      chillTimer: Math.max(currentChillTimer, 3.2 + statusDuration),
      chillSlow: Math.min(0.85, Math.max(currentChillSlow, 0.55 * (1 + statusBonus))),
      triggersSplash: false,
      splashRadius: 0,
    };
  }
  const isShatter = currentChillTimer > 0;
  return {
    bonusDamage: isShatter ? baseDmg * 0.5 : 0,
    label: isShatter ? 'Rozbicie' : null,
    burnTimer: currentBurnTimer,
    burnDps: currentBurnDps,
    chillTimer: isShatter ? Math.max(0, currentChillTimer - 0.8) : currentChillTimer,
    chillSlow: currentChillSlow,
    triggersSplash: false,
    splashRadius: 0,
  };
}

export function applyXpGain(
  currentLevel: number,
  currentXp: number,
  xpNext: number,
  gain: number,
): { level: number; xp: number; xpNext: number; leveledUp: boolean; mode: 'PERK' | 'WEAPON' } {
  const xp = currentXp + gain;
  if (xp >= xpNext) {
    const nextLevel = currentLevel + 1;
    return {
      level: nextLevel,
      xp: xp - xpNext,
      xpNext: Math.round(xpNext * 1.28 + 15),
      leveledUp: true,
      mode: nextLevel % 3 === 0 ? 'WEAPON' : 'PERK',
    };
  }
  return {
    level: currentLevel,
    xp,
    xpNext,
    leveledUp: false,
    mode: 'PERK',
  };
}

export function detectBoscoSynergy(elements: Set<ElementType>): { label: string; color: number } {
  const hasFire = elements.has('Ogień');
  const hasIce = elements.has('Lód');
  const hasPhysical = elements.has('Fizyczne');
  if (hasFire && hasIce) return { label: 'Kriotermiczna', color: 0xb784ff };
  if (hasPhysical && (hasFire || hasIce)) return { label: 'Kinetyczna', color: 0xf4c44e };
  if (hasFire) return { label: 'Termiczna', color: 0xff7b29 };
  if (hasIce) return { label: 'Kriogeniczna', color: 0x52caff };
  return { label: 'Salwa kinetyczna', color: 0xf4c44e };
}

export const NITRA_SHOP_COST = 40;

export function getNextShopNitraThreshold(_purchaseCount?: number): number {
  return NITRA_SHOP_COST;
}

export function getGoldRerollCost(rerollCount: number): number {
  return 15 + Math.max(0, Math.floor(rerollCount)) * 10;
}

export interface WaveScheduleInfo {
  wave: number;
  waveDuration: number;
  waveProgress: number;
  eventKind: 'normal' | 'swarm' | 'phalanx' | 'boss';
  spawnInterval: number;
  batchSize: number;
  shouldSpawnBoss: boolean;
  bannerText: string;
}

export function computeWaveSchedule(elapsedSec: number): WaveScheduleInfo {
  const t = Math.max(0, elapsedSec);
  const waveDuration = 28;
  const wave = 1 + Math.floor(t / waveDuration);
  const waveElapsed = t % waveDuration;
  const waveProgress = Math.min(1, waveElapsed / waveDuration);

  let eventKind: WaveScheduleInfo['eventKind'] = 'normal';
  let bannerText = `FALA ${wave}`;
  if (wave % 3 === 0) {
    eventKind = 'boss';
    bannerText = `BOSS: PANCERNY DREADNOUGHT (FALA ${wave})`;
  } else if (wave % 2 === 0 && waveElapsed >= 6 && waveElapsed <= 19) {
    eventKind = 'swarm';
    bannerText = `NADCHODZI RÓJ! (FALA ${wave})`;
  } else if (wave >= 2 && waveElapsed >= 16) {
    eventKind = 'phalanx';
    bannerText = `FALANGA STRAŻNIKÓW (FALA ${wave})`;
  }

  const baseInterval = Math.max(0.85, 2.7 - wave * 0.24);
  const spawnInterval =
    eventKind === 'swarm' ? Math.max(0.55, baseInterval * 0.62) : eventKind === 'boss' ? baseInterval * 1.15 : baseInterval;
  const batchSize = Math.min(
    eventKind === 'swarm' ? 6 : 4,
    (eventKind === 'swarm' ? 2 : 1) + Math.floor(wave / 2),
  );

  return {
    wave,
    waveDuration,
    waveProgress,
    eventKind,
    spawnInterval,
    batchSize,
    shouldSpawnBoss: wave % 3 === 0,
    bannerText,
  };
}

