import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { ArmoryModal } from './components/ArmoryModal';
import { ChoiceModal } from './components/ChoiceModal';
import { FullscreenButton } from './components/FullscreenButton';
import { GameOverModal } from './components/GameOverModal';
import { GameSettingsPanel } from './components/GameSettingsPanel';
import { GraphicsSettingsPanel } from './components/GraphicsSettingsPanel';
import { HudEditorModal } from './components/HudEditorModal';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { ProfileModal } from './components/ProfileModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { ShopModal } from './components/ShopModal';
import { TitleOverlay } from './components/TitleOverlay';
import {
  DEFAULT_HUD_LAYOUT,
  DEFAULT_SETTINGS,
  HUD_ELEMENT_META,
  HUD_LAYOUT_PRESETS,
  MAPS_DB,
} from './game/data';
import { DeepRockEngine } from './game/engine';
import { loadSaveSlots, loadStoredSettings } from './game/storage';
import type { GameSettings, HudElementId, HudSnapshot, SaveSlotData } from './game/types';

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

const HUD_SUMMARY_IDS: HudElementId[] = [
  'fire',
  'dash',
  'joystick',
  'ads',
  'turn180',
  'shopBtn',
  'flare',
  'minimap',
  'vitals',
  'weapons',
];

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
  const [settingsTab, setSettingsTab] = useState<'game' | 'hud' | 'graphics'>('game');
  const [showHudEditor, setShowHudEditor] = useState(false);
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
    const overlayOpen = showArmory || showTitleSettings || showHudEditor;
    engineRef.current?.setOverlayOpen(overlayOpen);
    if (!overlayOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (showHudEditor) setShowHudEditor(false);
        else if (showArmory) setShowArmory(false);
        else if (showTitleSettings) setShowTitleSettings(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [showArmory, showTitleSettings, showHudEditor]);

  const existingWeaponLevels = useMemo(() => {
    const map: Record<number, number> = {};
    for (const w of hud.weapons) {
      map[w.id] = w.level;
    }
    return map;
  }, [hud.weapons]);

  const activeLayout = settings.hudLayout ?? DEFAULT_HUD_LAYOUT;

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
          onAdsChange={active => engineRef.current?.setAdsActive(active)}
          onQuickTurn180={() => engineRef.current?.quickTurn180()}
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

      {/* Expanded CoD Mobile / Mobile Legends Style Main Settings Hub */}
      {showTitleSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-black/80">
          <div className="drg-surface w-full max-w-3xl rounded-lg p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700/80 pb-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-amber-300">
                  Ustawienia
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    ['game', 'Ustawienia / Gra'],
                    ['hud', 'Układ HUD'],
                    ['graphics', 'Grafika i Dźwięk'],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSettingsTab(key)}
                      className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wider cursor-pointer border ${
                        settingsTab === key
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-black/40 border-stone-700 text-stone-300 hover:border-stone-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTitleSettings(false)}
                className="drg-btn-secondary px-4 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
              >
                Zamknij
              </button>
            </div>

            {settingsTab === 'game' && (
              <GameSettingsPanel
                settings={settings}
                onUpdate={patch => engineRef.current?.updateSettings(patch)}
                onOpenHudEditor={() => setShowHudEditor(true)}
              />
            )}

            {settingsTab === 'hud' && (
              <div className="space-y-4 max-h-[62vh] overflow-y-auto drg-scrollbar pr-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-sky-500/10 border border-sky-400/40 rounded-md p-3.5">
                  <div>
                    <div className="font-display text-lg font-bold text-sky-200 uppercase">
                      Edytor HUD (Call of Duty Mobile / Mobile Legends)
                    </div>
                    <div className="text-[11px] text-stone-300">
                      Przesuwaj przyciski na ekranie, zmieniaj skalę, przejrzystość, wyłączaj elementy lub dodawaj nowe (ADS, 180°, Kapsuła).
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHudEditor(true)}
                    className="drg-btn-primary px-4 py-2 rounded font-display text-sm font-extrabold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                  >
                    <LayoutGrid className="w-4 h-4" />
                    Otwórz Interaktywny Edytor HUD
                  </button>
                </div>

                {/* Preset Layouts */}
                <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-2.5">
                  <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
                    Gotowe Schematy Sterowania
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {HUD_LAYOUT_PRESETS.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          engineRef.current?.updateSettings({ hudLayout: p.layout });
                          showToast(`Załadowano schemat HUD: ${p.name}`);
                        }}
                        className="rounded border border-stone-600 bg-stone-900/90 hover:border-amber-400 px-3 py-2 text-left cursor-pointer"
                      >
                        <div className="font-bold text-amber-200">{p.name}</div>
                        <div className="text-[10px] text-stone-400 mt-0.5">
                          Kliknij, aby zastosować natychmiast
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Element Status Overview */}
                <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-2">
                  <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
                    Aktywne Elementy i Dodatkowe Przyciski
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {HUD_SUMMARY_IDS.map(id => {
                      const cfg = activeLayout[id] ?? DEFAULT_HUD_LAYOUT[id];
                      const meta = HUD_ELEMENT_META[id];
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            const nextLayout = {
                              ...activeLayout,
                              [id]: { ...cfg, visible: !cfg.visible },
                            };
                            engineRef.current?.updateSettings({ hudLayout: nextLayout });
                          }}
                          className={`rounded border px-2 py-1.5 text-left cursor-pointer transition-colors ${
                            cfg.visible
                              ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-100'
                              : 'bg-stone-900/70 border-stone-700 text-stone-400'
                          }`}
                        >
                          <div className="font-bold text-[11px] truncate">{meta.short}</div>
                          <div className="text-[10px] font-mono-num">
                            {cfg.visible ? `${Math.round(cfg.scale * 100)}% · ${Math.round(cfg.opacity * 100)}%` : 'Ukryty'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'graphics' && (
              <GraphicsSettingsPanel
                settings={settings}
                onUpdate={patch => engineRef.current?.updateSettings(patch)}
                onApplyTurbo={() => engineRef.current?.applyPerformancePreset()}
              />
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Interactive HUD Layout Editor */}
      {showHudEditor && (
        <HudEditorModal
          layout={activeLayout}
          onSave={hudLayout => {
            engineRef.current?.updateSettings({ hudLayout });
            showToast('Zapisano własny układ HUD');
          }}
          onClose={() => setShowHudEditor(false)}
        />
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
          onOpenHudEditor={() => setShowHudEditor(true)}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onToggleMute={() => engineRef.current?.toggleMute()}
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
          className="fixed top-28 left-1/2 -translate-x-1/2 z-[70] pointer-events-none drg-hud-panel rounded-md px-4 py-1.5 text-xs font-bold tracking-wide text-amber-200"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
