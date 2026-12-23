import { useEffect, useMemo, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { ChoiceModal } from './components/ChoiceModal';
import { FullscreenButton } from './components/FullscreenButton';
import { GameOverModal } from './components/GameOverModal';
import { GraphicsSettingsPanel } from './components/GraphicsSettingsPanel';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { ProfileModal } from './components/ProfileModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShopModal } from './components/ShopModal';
import { TitleOverlay } from './components/TitleOverlay';
import { DEFAULT_SETTINGS, MAPS_DB } from './game/data';
import { DeepRockEngine } from './game/engine';
import { loadSaveSlots, loadStoredSettings } from './game/storage';
import type { GameSettings, HudSnapshot, SaveSlotData } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  hp: 140,
  maxHp: 140,
  hpGhost: 140,
  xp: 0,
  xpNext: 35,
  level: 1,
  wave: 1,
  time: 0,
  kills: 0,
  score: 0,
  nitra: 0,
  gold: 0,
  morkite: 0,
  mapName: MAPS_DB[0].name,
  autoFire: true,
  flareCooldown: 0,
  flareActive: false,
  boscoSynergy: 'Salwa kinetyczna',
  gamepadConnected: false,
  muted: false,
  cameraZoom: 1,
  fps: 60,
  frameMs: 16.6,
  weapons: [],
  choiceMode: 'PERK',
  choices: [],
  choiceIndex: 0,
  dmgMult: 1.15,
  rateMult: 1,
  rangeMult: 1,
  accMult: 1,
  projSpeedMult: 1,
  bonusProjectiles: 0,
  moveSpeed: 7.4,
  acquiredPerks: [],
  loadedSlotIdx: null,
  selectedClass: 'gunner',
  selectedMapIdx: 0,
  selectedStarterIdx: 0,
  weaponDetails: [],
  damageTaken: 0,
  bestScore: 0,
  waveProgress: 0,
  waveDuration: 28,
  waveEvent: 'normal',
  waveBanner: null,
  boss: null,
  miningTargetLabel: null,
  miningProgress: 0,
  nextShopNitra: 40,
  shopReady: false,
  shopOffers: [],
  shopPurchaseCount: 0,
  rerollCostGold: 15,
  dashCooldown: 0,
  dashMaxCooldown: 3.0,
  cameraMode: 'fpp',
  headingDeg: 0,
  crosshairSpread: 0,
  hitmarkerActive: false,
  hitmarkerKill: false,
  pointerLocked: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const popupLayerRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DeepRockEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadStoredSettings() || DEFAULT_SETTINGS);
  const [saves, setSaves] = useState<Array<SaveSlotData | null>>(() => loadSaveSlots());
  const [toast, setToast] = useState<string | null>(null);
  const [showTitleSettings, setShowTitleSettings] = useState(false);
  const [showArmory, setShowArmory] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new DeepRockEngine(mount, {
      onHudUpdate: next => setHud(next),
      onSettingsChange: next => setSettings(next),
      onSavesChange: next => setSaves(next),
      onToast: showToast,
    });
    engine.attachPopupLayer(popupLayerRef.current);
    engineRef.current = engine;

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.attachMinimapCanvas(hud.screen === 'playing' ? minimapRef.current : null);
  }, [hud.screen]);

  useEffect(() => {
    const overlayOpen = showArmory || showTitleSettings;
    engineRef.current?.setOverlayOpen(overlayOpen);
    if (!overlayOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (showArmory) setShowArmory(false);
        else if (showTitleSettings) setShowTitleSettings(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [showArmory, showTitleSettings]);

  const existingWeaponLevels = useMemo(() => {
    const map: Record<number, number> = {};
    for (const w of hud.weapons) {
      map[w.id] = w.level;
    }
    return map;
  }, [hud.weapons]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a090d]">
      {/* Isolated WebGL canvas host */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" aria-label="Arena 3D Deep Rock Survivor" />

      {/* Floating damage popups layer */}
      <div ref={popupLayerRef} className="fixed inset-0 z-10 pointer-events-none overflow-hidden" />

      {/* Active HUD */}
      {hud.screen === 'playing' && (
        <HudOverlay
          hud={hud}
          settings={settings}
          onPause={() => engineRef.current?.togglePause()}
          onMute={() => engineRef.current?.toggleMute()}
          onRestart={() => engineRef.current?.startNewRun()}
          onToggleAutoFire={() => engineRef.current?.toggleAutoFire()}
          onThrowFlare={() => engineRef.current?.throwFlare()}
          onDash={() => engineRef.current?.triggerDash()}
          onOpenShop={() => engineRef.current?.openShop()}
          onZoom={d => engineRef.current?.adjustZoom(d)}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onLookDelta={(dx, dy, isTouchSwipe) => engineRef.current?.addLookDelta(dx, dy, isTouchSwipe)}
          onTouchFire={firing => engineRef.current?.setTouchFire(firing)}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          minimapRef={minimapRef}
        />
      )}

      {/* Title Screen */}
      {hud.screen === 'title' && (
        <TitleOverlay
          selectedClass={hud.selectedClass}
          selectedMapIdx={hud.selectedMapIdx}
          selectedStarterIdx={hud.selectedStarterIdx}
          bestScore={hud.bestScore}
          onSelectClass={id => engineRef.current?.setSelection({ dwarfClass: id })}
          onSelectMap={idx => engineRef.current?.setSelection({ mapIdx: idx })}
          onSelectStarter={idx => engineRef.current?.setSelection({ starterIdx: idx })}
          onStart={() => engineRef.current?.startNewRun()}
          hasSavedRun={saves.some(s => Boolean(s?.runSnapshot))}
          onContinue={() => {
            const idx = saves.findIndex(s => Boolean(s?.runSnapshot));
            if (idx >= 0) engineRef.current?.loadFromSlot(idx);
          }}
          onOpenProfile={() => engineRef.current?.openProfile()}
          onOpenSettings={() => setShowTitleSettings(true)}
          onOpenArmory={() => setShowArmory(true)}
        />
      )}

      {/* Title Screen Advanced Graphics Settings Modal */}
      {showTitleSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/78">
          <div className="drg-surface w-full max-w-2xl rounded-lg p-6">
            <div className="flex items-center justify-between border-b border-stone-700/80 pb-3 mb-4">
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-amber-300">
                Ustawienia grafiki i dźwięku
              </h2>
              <button
                type="button"
                onClick={() => setShowTitleSettings(false)}
                className="drg-btn-secondary px-4 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
              >
                Zamknij
              </button>
            </div>
            <GraphicsSettingsPanel
              settings={settings}
              onUpdate={patch => engineRef.current?.updateSettings(patch)}
              onApplyTurbo={() => engineRef.current?.applyPerformancePreset()}
            />
          </div>
        </div>
      )}

      {/* Browseable 30-Weapon Armory */}
      {showArmory && <ArmoryModal onClose={() => setShowArmory(false)} />}

      {/* Profile / Save Slots Modal */}
      {hud.screen === 'profile' && (
        <ProfileModal
          slots={saves}
          onLoad={idx => engineRef.current?.loadFromSlot(idx)}
          onDelete={idx => engineRef.current?.deleteSlot(idx)}
          onClose={() => engineRef.current?.closeProfile()}
        />
      )}

      {/* Level-up Perk / Weapon Choice Modal */}
      {hud.screen === 'choice' && (
        <ChoiceModal
          mode={hud.choiceMode}
          level={hud.level}
          choices={hud.choices}
          focusIndex={hud.choiceIndex}
          existingWeaponLevels={existingWeaponLevels}
          gold={hud.gold}
          rerollCostGold={hud.rerollCostGold}
          onSelect={idx => engineRef.current?.selectChoice(idx)}
          onReroll={() => engineRef.current?.rerollOffers()}
        />
      )}

      {/* Nitra Supply Pod Shop Modal */}
      {hud.screen === 'shop' && (
        <ShopModal
          nitra={hud.nitra}
          gold={hud.gold}
          rerollCostGold={hud.rerollCostGold}
          offers={hud.shopOffers}
          existingWeaponLevels={existingWeaponLevels}
          onPurchase={idx => engineRef.current?.purchaseShopOffer(idx)}
          onReroll={() => engineRef.current?.rerollOffers()}
          onClose={() => engineRef.current?.resumeGame()}
        />
      )}

      {/* Pause Modal */}
      {hud.screen === 'paused' && (
        <PauseModal
          hud={hud}
          settings={settings}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => engineRef.current?.startNewRun()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onSaveSlot={idx => engineRef.current?.saveToSlot(idx)}
          onUpdateSettings={patch => engineRef.current?.updateSettings(patch)}
          onApplyTurbo={() => engineRef.current?.applyPerformancePreset()}
          onOpenArmory={() => setShowArmory(true)}
        />
      )}

      {/* Game Over Modal */}
      {hud.screen === 'gameover' && (
        <GameOverModal
          hud={hud}
          onRetry={() => engineRef.current?.startNewRun()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* ALWAYS-AVAILABLE Fullscreen Button */}
      <FullscreenButton onError={showToast} />
      <OfflineIndicator />

      {/* Transient toast feedback */}
      {toast && (
        <div
          role="status"
          className="fixed top-28 left-1/2 -translate-x-1/2 z-50 pointer-events-none drg-hud-panel rounded-md px-4 py-1.5 text-xs font-bold tracking-wide text-amber-200"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
