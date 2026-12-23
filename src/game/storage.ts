import { DEFAULT_HUD_LAYOUT, DEFAULT_SETTINGS } from './data';
import type { GameSettings, HudElementId, HudLayoutMap, SaveSlotData } from './types';

const SETTINGS_KEY = 'drg_survivor_settings_v2';
const SAVES_KEY = 'drg_survivor_saves_v2';

function clampFinite(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeHudLayout(raw?: Partial<HudLayoutMap>): HudLayoutMap {
  const result = {} as HudLayoutMap;
  const keys = Object.keys(DEFAULT_HUD_LAYOUT) as HudElementId[];
  for (const k of keys) {
    const def = DEFAULT_HUD_LAYOUT[k];
    const item = raw?.[k];
    result[k] = {
      id: k,
      x: clampFinite(item?.x, 4, 96, def.x),
      y: clampFinite(item?.y, 6, 95, def.y),
      scale: clampFinite(item?.scale, 0.55, 1.8, def.scale),
      opacity: clampFinite(item?.opacity, 0.1, 1.0, def.opacity),
      visible: item?.visible !== undefined ? Boolean(item.visible) : def.visible,
    };
  }
  return result;
}

export function sanitizeStoredSettings(parsed?: Partial<GameSettings> | null): GameSettings {
  if (!parsed || typeof parsed !== 'object') {
    return { ...DEFAULT_SETTINGS, hudLayout: sanitizeHudLayout() };
  }
  const parsedFps = Number(parsed.targetFps);
  const parsedShadow = Number(parsed.shadowMapSize);
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    cameraZoom: clampFinite(parsed.cameraZoom, 0.7, 1.8, DEFAULT_SETTINGS.cameraZoom),
    uiScale: clampFinite(parsed.uiScale, 0.75, 1.35, DEFAULT_SETTINGS.uiScale),
    hudScale: clampFinite(parsed.hudScale, 0.8, 1.35, DEFAULT_SETTINGS.hudScale),
    hudOpacity: clampFinite(parsed.hudOpacity, 0.65, 1.0, DEFAULT_SETTINGS.hudOpacity),
    renderScale: clampFinite(parsed.renderScale, 0.5, 1.25, DEFAULT_SETTINGS.renderScale),
    dpr: clampFinite(parsed.dpr, 0.5, 2.0, DEFAULT_SETTINGS.dpr),
    targetFps: Number.isFinite(parsedFps) && [30, 60, 120, 0].includes(parsedFps) ? parsedFps : DEFAULT_SETTINGS.targetFps,
    shadowMapSize: (Number.isFinite(parsedShadow) && [512, 1024, 2048].includes(parsedShadow)
      ? parsedShadow
      : DEFAULT_SETTINGS.shadowMapSize) as GameSettings['shadowMapSize'],
    fogMultiplier: clampFinite(parsed.fogMultiplier, 0.3, 2.0, DEFAULT_SETTINGS.fogMultiplier),
    maxEnemies: Math.round(clampFinite(parsed.maxEnemies, 20, 80, DEFAULT_SETTINGS.maxEnemies)),
    renderBackend: parsed.renderBackend === 'webgl' ? 'webgl' : 'auto',
    fov: Math.round(clampFinite(parsed.fov, 60, 110, DEFAULT_SETTINGS.fov)),
    aimSensitivity: clampFinite(parsed.aimSensitivity, 0.4, 2.5, DEFAULT_SETTINGS.aimSensitivity),
    aimAssist: parsed.aimAssist !== undefined ? Boolean(parsed.aimAssist) : DEFAULT_SETTINGS.aimAssist,
    aimAssistStrength: clampFinite(parsed.aimAssistStrength, 0.2, 1.0, DEFAULT_SETTINGS.aimAssistStrength),
    autoFire: parsed.autoFire !== undefined ? Boolean(parsed.autoFire) : DEFAULT_SETTINGS.autoFire,
    invertY: Boolean(parsed.invertY),
    dynamicTouchStick:
      parsed.dynamicTouchStick !== undefined ? Boolean(parsed.dynamicTouchStick) : DEFAULT_SETTINGS.dynamicTouchStick,
    showCrosshair:
      parsed.showCrosshair !== undefined ? Boolean(parsed.showCrosshair) : DEFAULT_SETTINGS.showCrosshair,
    cameraBob: parsed.cameraBob !== undefined ? Boolean(parsed.cameraBob) : DEFAULT_SETTINGS.cameraBob,
    hudLayout: sanitizeHudLayout(parsed.hudLayout),
  };
}

export function loadStoredSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return sanitizeStoredSettings(null);
    return sanitizeStoredSettings(JSON.parse(raw) as Partial<GameSettings>);
  } catch {
    return sanitizeStoredSettings(null);
  }
}

export function storeSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSaveSlots(): Array<SaveSlotData | null> {
  try {
    const raw = localStorage.getItem(SAVES_KEY);
    if (!raw) return [null, null, null];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [null, null, null];
    return [0, 1, 2].map(i => {
      const entry = parsed[i];
      return entry && typeof entry === 'object' ? (entry as SaveSlotData) : null;
    });
  } catch {
    return [null, null, null];
  }
}

export function storeSaveSlots(slots: Array<SaveSlotData | null>) {
  try {
    localStorage.setItem(SAVES_KEY, JSON.stringify(slots));
  } catch {
    // Ignore
  }
}

export function getBestScoreFromSaves(): number {
  return loadSaveSlots().reduce((best, slot) => Math.max(best, Number.isFinite(slot?.bestScore) ? slot!.bestScore : 0), 0);
}
