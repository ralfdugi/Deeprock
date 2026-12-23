import React from 'react';
import { RESOLUTION_PRESETS } from '../game/data';
import type { FxQuality, GameSettings, RenderBackendMode, ShadowMapSize, TouchAnalogMode } from '../game/types';

interface GraphicsSettingsPanelProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onApplyTurbo: () => void;
}

export const GraphicsSettingsPanel: React.FC<GraphicsSettingsPanelProps> = ({
  settings,
  onUpdate,
  onApplyTurbo,
}) => {
  return (
    <div className="space-y-4 max-h-[62vh] overflow-y-auto drg-scrollbar pr-1 text-xs">
      {/* One-click 60 FPS Turbo preset */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/12 border border-amber-400/40 rounded-md p-3">
        <div>
          <div className="font-display text-base font-bold text-amber-200 uppercase">
            Szybka optymalizacja 60 FPS (1920×1080)
          </div>
          <div className="text-[11px] text-stone-300">
            Wyłącza ciężkie cienie/pył i ustawia skalę 80% dla maksymalnej płynności.
          </div>
        </div>
        <button
          type="button"
          onClick={onApplyTurbo}
          className="drg-btn-primary px-3.5 py-2 rounded text-xs font-display font-extrabold uppercase tracking-wider cursor-pointer"
        >
          Tryb Ultra 60 FPS
        </button>
      </div>

      {/* Section: Performance & Resolution */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-2.5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Wydajność i Rozdzielczość
        </h3>

        <label className="flex items-center justify-between gap-3">
          <div>
            <span className="text-stone-300">Silnik renderowania (WebGPU / WebGL2)</span>
            <div className="text-[10px] text-stone-400">
              WebGPU przyspiesza GPU na POCO F9 Ultra i Steam Deck (wymaga odświeżenia)
            </div>
          </div>
          <select
            value={settings.renderBackend}
            onChange={e => onUpdate({ renderBackend: e.target.value as RenderBackendMode })}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100 shrink-0"
          >
            <option value="auto">Auto (WebGPU + WebGL2)</option>
            <option value="webgl">WebGL2 (Kompatybilność TV)</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Preset rozdzielczości</span>
          <select
            value={settings.resolution}
            onChange={e => {
              const p = RESOLUTION_PRESETS.find(r => r.id === e.target.value);
              if (p) {
                onUpdate({
                  resolution: p.id,
                  customWidth: p.width || settings.customWidth,
                  customHeight: p.height || settings.customHeight,
                  renderScale: p.renderScale,
                });
              }
            }}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100"
          >
            {RESOLUTION_PRESETS.map(p => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">
            Skala renderowania (<span className="font-mono-num text-amber-200">{Math.round(settings.renderScale * 100)}%</span>)
          </span>
          <input
            type="range"
            min={0.5}
            max={1.25}
            step={0.05}
            value={settings.renderScale}
            onChange={e => onUpdate({ renderScale: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">
            Gęstość pikseli DPR (<span className="font-mono-num text-amber-200">{settings.dpr.toFixed(2)}×</span>)
          </span>
          <input
            type="range"
            min={0.5}
            max={2.0}
            step={0.25}
            value={settings.dpr}
            onChange={e => onUpdate({ dpr: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Limit FPS</span>
          <select
            value={settings.targetFps}
            onChange={e => onUpdate({ targetFps: Number(e.target.value) })}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100"
          >
            <option value={30}>30 FPS (Oszczędny)</option>
            <option value={60}>60 FPS (Zalecany Full HD)</option>
            <option value={120}>120 FPS (Płynny)</option>
            <option value={0}>Bez limitu</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">
            Maks. liczba wrogów (<span className="font-mono-num text-amber-200">{settings.maxEnemies}</span>)
          </span>
          <input
            type="range"
            min={20}
            max={80}
            step={4}
            value={settings.maxEnemies}
            onChange={e => onUpdate({ maxEnemies: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>
      </div>

      {/* Section: Image Quality & Lighting */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-2.5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Jakość Obrazu i Światło
        </h3>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-stone-300">Cienie dynamiczne</span>
          <input
            type="checkbox"
            checked={settings.shadows}
            onChange={e => onUpdate({ shadows: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Rozdzielczość cieni</span>
          <select
            value={settings.shadowMapSize}
            onChange={e => onUpdate({ shadowMapSize: Number(e.target.value) as ShadowMapSize })}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100"
          >
            <option value={512}>512×512 (Szybkie)</option>
            <option value={1024}>1024×1024 (Zrównoważone)</option>
            <option value={2048}>2048×2048 (Ultra)</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Jakość cząsteczek i FX</span>
          <select
            value={settings.fxQuality}
            onChange={e => onUpdate({ fxQuality: e.target.value as FxQuality })}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100"
          >
            <option value="low">Niska (Maks FPS)</option>
            <option value="medium">Średnia</option>
            <option value="high">Wysoka</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-stone-300">Oświetlenie dynamiczne (Reflektor / Flary)</span>
          <input
            type="checkbox"
            checked={settings.lights}
            onChange={e => onUpdate({ lights: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-stone-300">Pył atmosferyczny w jaskini</span>
          <input
            type="checkbox"
            checked={settings.dustEnabled}
            onChange={e => onUpdate({ dustEnabled: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">
            Gęstość mgły (<span className="font-mono-num text-amber-200">{Math.round(settings.fogMultiplier * 100)}%</span>)
          </span>
          <input
            type="range"
            min={0.3}
            max={1.8}
            step={0.1}
            value={settings.fogMultiplier}
            onChange={e => onUpdate({ fogMultiplier: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">
            Odległość kamery (<span className="font-mono-num text-amber-200">{settings.cameraZoom.toFixed(2)}×</span>)
          </span>
          <input
            type="range"
            min={0.7}
            max={1.6}
            step={0.05}
            value={settings.cameraZoom}
            onChange={e => onUpdate({ cameraZoom: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>
      </div>

      {/* Section: Controls & Diagnostics */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-2.5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Sterowanie, HUD i Diagnostyka
        </h3>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Analog na ekranie (Joystick)</span>
          <select
            value={settings.touchAnalogMode}
            onChange={e => onUpdate({ touchAnalogMode: e.target.value as TouchAnalogMode })}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100"
          >
            <option value="auto">Auto (Dotyk / małe ekrany)</option>
            <option value="always">Zawsze widoczny</option>
            <option value="never">Wyłączony</option>
          </select>
        </label>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">
            Przejrzystość HUD (<span className="font-mono-num text-amber-200">{Math.round(settings.hudOpacity * 100)}%</span>)
          </span>
          <input
            type="range"
            min={0.65}
            max={1.0}
            step={0.05}
            value={settings.hudOpacity}
            onChange={e => onUpdate({ hudOpacity: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-stone-300">Licznik FPS w grze</span>
          <input
            type="checkbox"
            checked={settings.showFpsGame}
            onChange={e => onUpdate({ showFpsGame: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-stone-300">Pokazuj czas klatki (ms)</span>
          <input
            type="checkbox"
            checked={settings.showFrametime}
            onChange={e => onUpdate({ showFrametime: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
        </label>
      </div>

      {/* Section: Audio */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-2.5">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Dźwięk
        </h3>
        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Głośność główna</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volMaster}
            onChange={e => onUpdate({ volMaster: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Muzyka ambientowa</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volMusic}
            onChange={e => onUpdate({ volMusic: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Bronie i strzały</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volWeapons}
            onChange={e => onUpdate({ volWeapons: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>
        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-300">Odgłosy potworów</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volMonsters}
            onChange={e => onUpdate({ volMonsters: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>
      </div>
    </div>
  );
};
