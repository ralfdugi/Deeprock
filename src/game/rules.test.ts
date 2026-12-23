import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHudLayout, sanitizeStoredSettings } from './storage';
import { DEFAULT_HUD_LAYOUT, DEFAULT_SETTINGS, WEAPONS_DB } from './data';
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
  getWeaponRarity,
  resolveObstacleCollision,
  snapTo8Directions,
} from './rules';

test('getWeaponRarity scales cleanly from Zwykła to Legendarna', () => {
  assert.equal(getWeaponRarity(1).name, 'Zwykła');
  assert.equal(getWeaponRarity(2).name, 'Rzadka');
  assert.equal(getWeaponRarity(3).name, 'Epicka');
  assert.equal(getWeaponRarity(4).name, 'Elitarna');
  assert.equal(getWeaponRarity(5).name, 'Legendarna');
  assert.equal(getWeaponRarity(5).mult, 1.6);
});

test('getComputedWeaponStats applies biome bonus and legendary perks', () => {
  const flamer = WEAPONS_DB.find(w => w.element === 'Ogień')!;
  const base = getComputedWeaponStats(flamer, 1, 0, {
    dmgMult: 1,
    rateMult: 1,
    rangeMult: 1,
    accMult: 1,
    projSpeedMult: 1,
    bonusProjectiles: 0,
  });
  const magma = getComputedWeaponStats(flamer, 5, 1, {
    dmgMult: 1.2,
    rateMult: 1,
    rangeMult: 1,
    accMult: 1,
    projSpeedMult: 1,
    bonusProjectiles: 1,
  });
  assert.equal(base.biomeBonus, 1);
  assert.equal(magma.biomeBonus, 1.15);
  assert.ok(magma.dmg > base.dmg * 1.9);
  assert.equal(magma.count, flamer.count + 1);
  assert.ok(magma.statusBonus >= 0.35);
});

test('snapTo8Directions respects deadzone and unit length', () => {
  assert.deepEqual(snapTo8Directions(0.05, 0.05), { x: 0, y: 0 });
  const diag = snapTo8Directions(1, 0.9);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-6);
  assert.ok(Math.abs(diag.x - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(diag.y - Math.SQRT1_2) < 1e-6);
});

test('resolveObstacleCollision clamps inside arena and pushes out of pillars', () => {
  const clamped = resolveObstacleCollision(100, 0, 0.65, [], 40);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 39.0);

  const pushed = resolveObstacleCollision(10.5, 0, 0.65, [{ x: 10, z: 0, r: 1.5 }], 40);
  assert.ok(Math.hypot(pushed.x - 10, pushed.z) >= 2.14);
});

test('computeElementalReaction triggers thermal shock and shatter properly', () => {
  const shock = computeElementalReaction({
    element: 'Ogień',
    baseDmg: 20,
    statusBonus: 0.2,
    statusDuration: 1,
    areaBonus: 0.15,
    currentBurnTimer: 0,
    currentBurnDps: 0,
    currentChillTimer: 2,
    currentChillSlow: 0.5,
  });
  assert.equal(shock.label, 'Szok termiczny');
  assert.equal(shock.bonusDamage, 7);
  assert.equal(shock.chillTimer, 0);
  assert.equal(shock.triggersSplash, true);

  const shatter = computeElementalReaction({
    element: 'Fizyczne',
    baseDmg: 30,
    statusBonus: 0,
    statusDuration: 0,
    areaBonus: 0,
    currentBurnTimer: 0,
    currentBurnDps: 0,
    currentChillTimer: 2.0,
    currentChillSlow: 0.55,
  });
  assert.equal(shatter.label, 'Rozbicie');
  assert.equal(shatter.bonusDamage, 15);
  assert.equal(shatter.chillTimer, 1.2);
});

test('applyXpGain unlocks weapon drop every 3 levels', () => {
  const res = applyXpGain(2, 30, 35, 10);
  assert.equal(res.leveledUp, true);
  assert.equal(res.level, 3);
  assert.equal(res.mode, 'WEAPON');
  assert.equal(res.xp, 5);
});

test('calculateEnemyStatsForTime scales difficulty across time', () => {
  const early = calculateEnemyStatsForTime('grunt', 0);
  const late = calculateEnemyStatsForTime('grunt', 120);
  assert.ok(late.maxHp > early.maxHp);
  assert.ok(late.speed > early.speed);
});

test('detectBoscoSynergy matches active elemental combos', () => {
  assert.equal(detectBoscoSynergy(new Set(['Ogień', 'Lód'])).label, 'Kriotermiczna');
  assert.equal(detectBoscoSynergy(new Set(['Fizyczne', 'Lód'])).label, 'Kinetyczna');
  assert.equal(detectBoscoSynergy(new Set(['Ogień'])).label, 'Termiczna');
});

test('arsenal contains exactly 30 weapons split across 3 ranges and 3 elements', () => {
  assert.equal(WEAPONS_DB.length, 30);
  assert.equal(WEAPONS_DB.filter(w => w.range === 'Bliski').length, 10);
  assert.equal(WEAPONS_DB.filter(w => w.range === 'Średni').length, 10);
  assert.equal(WEAPONS_DB.filter(w => w.range === 'Daleki').length, 10);
  assert.ok(WEAPONS_DB.filter(w => w.element === 'Fizyczne').length >= 8);
  assert.ok(WEAPONS_DB.filter(w => w.element === 'Ogień').length >= 8);
  assert.ok(WEAPONS_DB.filter(w => w.element === 'Lód').length >= 8);
});

test('Nitra shop cost is always 40 and gold reroll costs scale cleanly', () => {
  assert.equal(getNextShopNitraThreshold(0), 40);
  assert.equal(getNextShopNitraThreshold(1), 40);
  assert.equal(getNextShopNitraThreshold(5), 40);
  assert.equal(getGoldRerollCost(0), 15);
  assert.equal(getGoldRerollCost(2), 35);
});

test('computeWaveSchedule triggers swarm on wave 2 and boss on wave 3', () => {
  const w1 = computeWaveSchedule(5);
  assert.equal(w1.wave, 1);
  assert.equal(w1.eventKind, 'normal');

  const w2Swarm = computeWaveSchedule(28 + 10);
  assert.equal(w2Swarm.wave, 2);
  assert.equal(w2Swarm.eventKind, 'swarm');
  assert.ok(w2Swarm.spawnInterval < w1.spawnInterval);

  const w3Boss = computeWaveSchedule(56 + 4);
  assert.equal(w3Boss.wave, 3);
  assert.equal(w3Boss.eventKind, 'boss');
  assert.equal(w3Boss.shouldSpawnBoss, true);

  const w4Phalanx = computeWaveSchedule(28 * 3 + 20);
  assert.equal(w4Phalanx.wave, 4);
  assert.equal(w4Phalanx.eventKind, 'phalanx');
  assert.equal(w4Phalanx.shouldSpawnBoss, false);
});

test('computeAimAssistSteer pulls crosshair toward enemy in frontal cone and rejects enemies behind player', () => {
  // Looking straight along -Z (yaw = 0); enemy slightly to the left (-X, -Z)
  const res = computeAimAssistSteer({
    enabled: true,
    strength: 0.8,
    dt: 0.05,
    eyeX: 0,
    eyeY: 1.6,
    eyeZ: 0,
    yaw: 0,
    pitch: 0,
    candidates: [{ x: -2.2, y: 1.2, z: -14 }],
  });
  assert.equal(res.hasTarget, true);
  assert.ok(res.yawDelta > 0); // positive yaw turns toward -X

  const behind = computeAimAssistSteer({
    enabled: true,
    strength: 1,
    dt: 0.05,
    eyeX: 0,
    eyeY: 1.6,
    eyeZ: 0,
    yaw: 0,
    pitch: 0,
    candidates: [{ x: 0, y: 1.6, z: 12 }],
  });
  assert.equal(behind.hasTarget, false);
  assert.equal(behind.yawDelta, 0);

  const disabled = computeAimAssistSteer({
    enabled: false,
    strength: 1,
    dt: 0.05,
    eyeX: 0,
    eyeY: 1.6,
    eyeZ: 0,
    yaw: 0,
    pitch: 0,
    candidates: [{ x: -2.2, y: 1.2, z: -14 }],
  });
  assert.equal(disabled.hasTarget, false);
  assert.equal(disabled.yawDelta, 0);
});

test('computeBulletMagnetismDir nudges shots toward target inside crosshair cone', () => {
  const bent = computeBulletMagnetismDir({
    enabled: true,
    strength: 0.8,
    eyeX: 0,
    eyeY: 1.6,
    eyeZ: 0,
    dirX: 0,
    dirY: 0,
    dirZ: -1,
    candidates: [{ x: 1.5, y: 1.6, z: -16 }],
  });
  assert.ok(bent.x > 0.02);
  assert.ok(Math.abs(Math.hypot(bent.x, bent.y, bent.z) - 1) < 1e-6);
});

test('sanitizeHudLayout and sanitizeStoredSettings clamp NaN, Infinity, and out-of-range inputs safely', () => {
  const layout = sanitizeHudLayout({
    fire: {
      id: 'fire',
      x: Number.NaN,
      y: 250,
      scale: Number.POSITIVE_INFINITY,
      opacity: -3,
      visible: false,
    },
  });
  assert.equal(layout.fire.x, DEFAULT_HUD_LAYOUT.fire.x);
  assert.equal(layout.fire.y, 95);
  assert.equal(layout.fire.scale, DEFAULT_HUD_LAYOUT.fire.scale);
  assert.equal(layout.fire.opacity, 0.1);
  assert.equal(layout.fire.visible, false);
  assert.equal(Number.isFinite(layout.dash.x), true);

  const settings = sanitizeStoredSettings({
    fov: Number.NaN,
    aimSensitivity: 99,
    targetFps: 999,
    shadowMapSize: 4096 as never,
    renderBackend: 'invalid' as never,
    hudLayout: layout,
  });
  assert.equal(settings.fov, DEFAULT_SETTINGS.fov);
  assert.equal(settings.aimSensitivity, 2.5);
  assert.equal(settings.targetFps, DEFAULT_SETTINGS.targetFps);
  assert.equal(settings.shadowMapSize, DEFAULT_SETTINGS.shadowMapSize);
  assert.equal(settings.renderBackend, 'auto');
});
