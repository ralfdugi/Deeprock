import React, { useState } from 'react';
import { Crosshair, Eye, LayoutGrid, Play, RotateCcw, Sliders, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameSettings, HudSnapshot } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';
import { GameSettingsPanel } from './GameSettingsPanel';
import { GraphicsSettingsPanel } from './GraphicsSettingsPanel';

interface PauseModalProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onSaveSlot: (slotIdx: number) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onApplyTurbo: () => void;
  onOpenArmory: () => void;
  onOpenHudEditor: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  settings,
  onResume,
  onRestart,
  onReturnTitle,
  onSaveSlot,
  onUpdateSettings,
  onApplyTurbo,
  onOpenArmory,
  onOpenHudEditor,
  onToggleCamera,
  onToggleMute,
}) => {
  const [tab, setTab] = useState<'main' | 'gear' | 'game' | 'settings'>('main');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-black/80">
      <div className="drg-surface w-full max-w-2xl rounded-lg p-4 sm:p-6 max-h-[94vh] overflow-y-auto drg-scrollbar">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700/80 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-amber-300">
              Pauza Taktyczna
            </h2>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 font-mono-num text-[11px] font-bold text-amber-200">
              Fala {hud.wave}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([
              ['main', 'Szybkie Menu'],
              ['gear', 'Arsenał'],
              ['game', 'Ustawienia / Gra'],
              ['settings', 'Grafika i Dźwięk'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-2.5 sm:px-3 py-1 rounded text-[11px] sm:text-xs font-bold uppercase tracking-wider cursor-pointer border ${
                  tab === key
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-black/40 border-stone-700 text-stone-300 hover:border-stone-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'main' && (
          <div className="space-y-4">
            {/* Compact Mission Strip */}
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="bg-black/45 border border-stone-700/80 rounded p-2">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Fala</div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-amber-300 tabular-nums">{hud.wave}</div>
              </div>
              <div className="bg-black/45 border border-stone-700/80 rounded p-2">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Wynik</div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-stone-100 tabular-nums">{hud.score}</div>
              </div>
              <div className="bg-black/45 border border-stone-700/80 rounded p-2">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Cele</div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-red-300 tabular-nums">{hud.kills}</div>
              </div>
              <div className="bg-black/45 border border-stone-700/80 rounded p-2">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Nitra</div>
                <div className="font-display text-xl sm:text-2xl font-extrabold text-red-200 tabular-nums">{hud.nitra}</div>
              </div>
            </div>

            {/* CoD Mobile / Mobile Legends Inspired Quick Tactical Controls */}
            <div className="bg-black/45 border border-stone-700/85 rounded-md p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold uppercase tracking-widest text-amber-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  Szybkie Przełączniki
                </span>
                <button
                  type="button"
                  onClick={onOpenHudEditor}
                  className="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/70 text-sky-200 hover:bg-sky-500/30 text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Edytor HUD
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ autoFire: !settings.autoFire })}
                  className={`rounded-md border px-2.5 py-2 flex flex-col items-start gap-1 cursor-pointer transition-colors ${
                    settings.autoFire
                      ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                      : 'bg-stone-900/80 border-stone-700 text-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Zap className="w-3.5 h-3.5" />
                    <span className="font-mono-num text-[10px] font-extrabold">{settings.autoFire ? 'ON' : 'OFF'}</span>
                  </div>
                  <span className="font-bold text-[11px]">Auto-strzał</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateSettings({ aimAssist: !settings.aimAssist })}
                  className={`rounded-md border px-2.5 py-2 flex flex-col items-start gap-1 cursor-pointer transition-colors ${
                    settings.aimAssist
                      ? 'bg-amber-500/20 border-amber-400/80 text-amber-200'
                      : 'bg-stone-900/80 border-stone-700 text-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Crosshair className="w-3.5 h-3.5" />
                    <span className="font-mono-num text-[10px] font-extrabold">{settings.aimAssist ? 'ON' : 'OFF'}</span>
                  </div>
                  <span className="font-bold text-[11px]">Wspomaganie</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleCamera}
                  className="rounded-md border border-sky-400/60 bg-sky-500/15 text-sky-200 px-2.5 py-2 flex flex-col items-start gap-1 cursor-pointer hover:bg-sky-500/25"
                >
                  <div className="flex items-center justify-between w-full">
                    <Eye className="w-3.5 h-3.5" />
                    <span className="font-mono-num text-[10px] font-extrabold">{hud.cameraMode.toUpperCase()}</span>
                  </div>
                  <span className="font-bold text-[11px]">Widok kamery</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`rounded-md border px-2.5 py-2 flex flex-col items-start gap-1 cursor-pointer transition-colors ${
                    !hud.muted
                      ? 'bg-stone-800/90 border-stone-500 text-stone-100'
                      : 'bg-red-500/15 border-red-400/60 text-red-200'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span className="font-mono-num text-[10px] font-extrabold">{hud.muted ? 'OFF' : 'ON'}</span>
                  </div>
                  <span className="font-bold text-[11px]">Dźwięk</span>
                </button>
              </div>

              {/* Inline Quick Sensitivity & FOV sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                <label className="flex items-center justify-between gap-2">
                  <span className="text-stone-300 whitespace-nowrap">
                    Czułość (<span className="font-mono-num text-amber-200">{settings.aimSensitivity.toFixed(2)}×</span>)
                  </span>
                  <input
                    type="range"
                    min={0.4}
                    max={2.5}
                    step={0.05}
                    value={settings.aimSensitivity}
                    onChange={e => onUpdateSettings({ aimSensitivity: Number(e.target.value) })}
                    className="w-32 accent-amber-400"
                  />
                </label>

                <label className="flex items-center justify-between gap-2">
                  <span className="text-stone-300 whitespace-nowrap">
                    FOV (<span className="font-mono-num text-amber-200">{Math.round(settings.fov)}°</span>)
                  </span>
                  <input
                    type="range"
                    min={60}
                    max={110}
                    step={2}
                    value={settings.fov}
                    onChange={e => onUpdateSettings({ fov: Number(e.target.value) })}
                    className="w-32 accent-amber-400"
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onResume}
                className="drg-btn-primary w-full py-2.5 rounded-md font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5 fill-current" />
                Wznów misję
              </button>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map(idx => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSaveSlot(idx)}
                    className="drg-btn-secondary py-2 rounded-md text-xs font-bold uppercase tracking-wide cursor-pointer"
                  >
                    Zapisz slot {idx + 1}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onRestart}
                  className="drg-btn-secondary py-2 rounded-md text-sm font-bold uppercase tracking-wide cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restart misji
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="drg-btn-secondary py-2 rounded-md text-sm font-bold uppercase tracking-wide cursor-pointer"
                >
                  Ekran główny
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'gear' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onOpenArmory}
                className="drg-btn-secondary px-3 py-1 rounded text-xs font-bold uppercase cursor-pointer"
              >
                Zobacz wszystkie 30 broni
              </button>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto drg-scrollbar pr-1">
              {hud.weaponDetails.map(w => (
                <div key={w.def.id} className="bg-black/45 border border-stone-700/80 rounded p-2.5 flex items-center gap-3">
                  <WeaponSvg weapon={w.def} className="w-20 h-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold text-stone-100 truncate">{w.def.name}</span>
                      <span className={`text-xs font-bold ${w.stats.rarity.cls}`}>
                        Poz. {w.level} · {w.stats.rarity.name}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono-num text-stone-300 mt-0.5">
                      OBR {Math.round(w.stats.dmg)} · CD {w.stats.cd.toFixed(2)}s · Salwa {w.stats.count}
                    </div>
                    <div className="text-[10px] text-amber-200/80 mt-0.5 truncate">{w.modText}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'game' && (
          <GameSettingsPanel
            settings={settings}
            onUpdate={onUpdateSettings}
            onOpenHudEditor={onOpenHudEditor}
          />
        )}

        {tab === 'settings' && (
          <GraphicsSettingsPanel
            settings={settings}
            onUpdate={onUpdateSettings}
            onApplyTurbo={onApplyTurbo}
          />
        )}
      </div>
    </div>
  );
};
