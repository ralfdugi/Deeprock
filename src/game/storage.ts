import { DEFAULT_HUD_LAYOUT, DEFAULT_SETTINGS } from './data';
import type { GameSettings, HudElementId, HudLayoutMap, SaveSlotData } from './types';

const SETTINGS_KEY = 'drg_survivor_settings_v2';
const SAVES_KEY = 'drg_survivor_saves_v2';

function sanitizeHudLayout(raw?: Partial<HudLayoutMap>): HudLayoutMap {
  const result = {} as HudLayoutMap;
  const keys = Object.keys(DEFAULT_HUD_LAYOUT) as HudElementId[];
  for (const k of keys) {
    const def = DEFAULT_HUD_LAYOUT[k];
    const item = raw?.[k];
    result[k] = {
      id: k,
      x: Math.max(4, Math.min(96, Number(item?.x ?? def.x))),
      y: Math.max(6, Math.min(95, Number(item?.y ?? def.y))),
      scale: Math.max(0.55, Math.min(1.8, Number(item?.scale ?? def.scale))),
      opacity: Math.max(0.1, Math.min(1.0, Number(item?.opacity ?? def.opacity))),
      visible: item?.visible !== undefined ? Boolean(item.visible) : def.visible,
    };
  }
  return result;
}

export function loadStoredSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, hudLayout: sanitizeHudLayout() };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      cameraZoom: Math.max(0.7, Math.min(1.8, Number(parsed.cameraZoom) || 1.0)),
      uiScale: Math.max(0.75, Math.min(1.35, Number(parsed.uiScale) || 1.0)),
      hudScale: Math.max(0.8, Math.min(1.35, Number(parsed.hudScale) || 1.0)),
      hudOpacity: Math.max(0.65, Math.min(1.0, Number(parsed.hudOpacity) || 0.94)),
      renderScale: Math.max(0.5, Math.min(1.25, Number(parsed.renderScale) || 1.0)),
      dpr: Math.max(0.5, Math.min(2.0, Number(parsed.dpr) || 1.0)),
      targetFps: [30, 60, 120, 0].includes(Number(parsed.targetFps)) ? Number(parsed.targetFps) : 60,
      shadowMapSize: ([512, 1024, 2048].includes(Number(parsed.shadowMapSize))
        ? Number(parsed.shadowMapSize)
        : 1024) as GameSettings['shadowMapSize'],
      fogMultiplier: Math.max(0.3, Math.min(2.0, Number(parsed.fogMultiplier) || 1.0)),
      maxEnemies: Math.max(20, Math.min(80, Number(parsed.maxEnemies) || 48)),
      renderBackend: parsed.renderBackend === 'webgl' ? 'webgl' : 'auto',
      fov: Math.max(60, Math.min(110, Number(parsed.fov) || DEFAULT_SETTINGS.fov)),
      aimSensitivity: Math.max(0.4, Math.min(2.5, Number(parsed.aimSensitivity) || DEFAULT_SETTINGS.aimSensitivity)),
      aimAssist: parsed.aimAssist !== undefined ? Boolean(parsed.aimAssist) : DEFAULT_SETTINGS.aimAssist,
      aimAssistStrength: Math.max(0.2, Math.min(1.0, Number(parsed.aimAssistStrength) || DEFAULT_SETTINGS.aimAssistStrength)),
      autoFire: parsed.autoFire !== undefined ? Boolean(parsed.autoFire) : DEFAULT_SETTINGS.autoFire,
      invertY: Boolean(parsed.invertY),
      dynamicTouchStick:
        parsed.dynamicTouchStick !== undefined ? Boolean(parsed.dynamicTouchStick) : DEFAULT_SETTINGS.dynamicTouchStick,
      showCrosshair:
        parsed.showCrosshair !== undefined ? Boolean(parsed.showCrosshair) : DEFAULT_SETTINGS.showCrosshair,
      cameraBob: parsed.cameraBob !== undefined ? Boolean(parsed.cameraBob) : DEFAULT_SETTINGS.cameraBob,
      hudLayout: sanitizeHudLayout(parsed.hudLayout),
    };
  } catch {
    return { ...DEFAULT_SETTINGS, hudLayout: sanitizeHudLayout() };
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
    return [parsed[0] || null, parsed[1] || null, parsed[2] || null];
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
  return loadSaveSlots().reduce((best, slot) => Math.max(best, slot?.bestScore || 0), 0);
}
