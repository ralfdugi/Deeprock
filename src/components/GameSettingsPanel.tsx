import React from 'react';
import { DEFAULT_SETTINGS } from '../game/data';
import type { GameSettings, TouchAnalogMode } from '../game/types';

interface GameSettingsPanelProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onOpenHudEditor?: () => void;
}

const TogglePill: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  labelOn?: string;
  labelOff?: string;
}> = ({ checked, onChange, labelOn = 'ON', labelOff = 'OFF' }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className={`min-w-[64px] px-3 py-1 rounded text-xs font-mono-num font-extrabold uppercase tracking-wider border cursor-pointer transition-colors ${
      checked
        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
        : 'bg-stone-900/90 border-stone-600 text-stone-400 hover:border-stone-400'
    }`}
  >
    {checked ? labelOn : labelOff}
  </button>
);

export const GameSettingsPanel: React.FC<GameSettingsPanelProps> = ({ settings, onUpdate, onOpenHudEditor }) => {
  return (
    <div className="space-y-4 max-h-[62vh] overflow-y-auto drg-scrollbar pr-1 text-xs">
      {/* Quick Reset Game Settings */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 border border-amber-400/35 rounded-md p-3">
        <div>
          <div className="font-display text-base font-bold text-amber-200 uppercase">
            Ustawienia / Gra i Sterowanie
          </div>
          <div className="text-[11px] text-stone-300">
            Dostosuj czułość celowania, wspomaganie, FOV kamery, auto-strzał i dotykowy analog.
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onUpdate({
              fov: DEFAULT_SETTINGS.fov,
              aimSensitivity: DEFAULT_SETTINGS.aimSensitivity,
              aimAssist: DEFAULT_SETTINGS.aimAssist,
              aimAssistStrength: DEFAULT_SETTINGS.aimAssistStrength,
              autoFire: DEFAULT_SETTINGS.autoFire,
              invertY: DEFAULT_SETTINGS.invertY,
              dynamicTouchStick: DEFAULT_SETTINGS.dynamicTouchStick,
              showCrosshair: DEFAULT_SETTINGS.showCrosshair,
              cameraBob: DEFAULT_SETTINGS.cameraBob,
            })
          }
          className="drg-btn-secondary px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          Domyślne gry
        </button>
      </div>

      {/* Section: Aiming & Aim Assist */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-3">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Celowanie i Wspomaganie (Aim Assist)
        </h3>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-200">
            Czułość celowania (<span className="font-mono-num text-amber-200">{settings.aimSensitivity.toFixed(2)}×</span>)
          </span>
          <input
            type="range"
            min={0.4}
            max={2.5}
            step={0.05}
            value={settings.aimSensitivity}
            onChange={e => onUpdate({ aimSensitivity: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-stone-200">Wspomaganie celowania</div>
            <div className="text-[11px] text-stone-400">Przyciąga celownik i pociski do wroga blisko krzyżyka</div>
          </div>
          <TogglePill
            checked={settings.aimAssist}
            onChange={next => onUpdate({ aimAssist: next })}
          />
        </div>

        <label className={`flex items-center justify-between gap-3 ${settings.aimAssist ? '' : 'opacity-45'}`}>
          <span className="text-stone-200">
            Siła wspomagania (<span className="font-mono-num text-amber-200">{Math.round(settings.aimAssistStrength * 100)}%</span>)
          </span>
          <input
            type="range"
            min={0.2}
            max={1.0}
            step={0.05}
            disabled={!settings.aimAssist}
            value={settings.aimAssistStrength}
            onChange={e => onUpdate({ aimAssistStrength: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <div className="flex items-center justify-between gap-3">
          <span className="text-stone-200">Odwrócenie osi Y (Invert Y)</span>
          <TogglePill
            checked={settings.invertY}
            onChange={next => onUpdate({ invertY: next })}
          />
        </div>
      </div>

      {/* Section: Combat, FOV & Camera */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-3">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Walka i Kamera FPP
        </h3>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-200">
            Pole widzenia kamery — FOV (<span className="font-mono-num text-amber-200">{Math.round(settings.fov)}°</span>)
          </span>
          <input
            type="range"
            min={60}
            max={110}
            step={2}
            value={settings.fov}
            onChange={e => onUpdate({ fov: Number(e.target.value) })}
            className="w-40 accent-amber-400"
          />
        </label>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-stone-200">Auto-strzał (Auto-Fire)</div>
            <div className="text-[11px] text-stone-400">Automatyczny ogień przy celu w zasięgu (lub tylko ręcznie po wyłączeniu)</div>
          </div>
          <TogglePill
            checked={settings.autoFire}
            onChange={next => onUpdate({ autoFire: next })}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-stone-200">Dynamiczny celownik na środku</span>
          <TogglePill
            checked={settings.showCrosshair}
            onChange={next => onUpdate({ showCrosshair: next })}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-stone-200">Kołysanie kamery i broni podczas biegu</span>
          <TogglePill
            checked={settings.cameraBob}
            onChange={next => onUpdate({ cameraBob: next })}
          />
        </div>
      </div>

      {/* Section: Mobile / Touch Analog Controls */}
      <div className="bg-black/40 border border-stone-700/80 rounded-md p-3 space-y-3">
        <h3 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300">
          Sterowanie Dotykowe (Telefon / Tablet)
        </h3>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-stone-200">Dynamiczny analog po lewej</div>
            <div className="text-[11px] text-stone-400">Pojawia się wyśrodkowany w miejscu dotknięcia ekranu</div>
          </div>
          <TogglePill
            checked={settings.dynamicTouchStick}
            onChange={next => onUpdate({ dynamicTouchStick: next })}
          />
        </div>

        <label className="flex items-center justify-between gap-3">
          <span className="text-stone-200">Widoczność sterowania dotykowego</span>
          <select
            value={settings.touchAnalogMode}
            onChange={e => onUpdate({ touchAnalogMode: e.target.value as TouchAnalogMode })}
            className="bg-stone-900 border border-stone-600 rounded px-2 py-1 text-stone-100"
          >
            <option value="auto">Auto (Dotyk / małe ekrany)</option>
            <option value="always">Zawsze aktywne</option>
            <option value="never">Wyłączone</option>
          </select>
        </label>

        {onOpenHudEditor && (
          <div className="pt-2 border-t border-stone-700/70 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-amber-200 font-bold">Układ przycisków i interfejsu (HUD)</div>
              <div className="text-[11px] text-stone-400">
                Przesuwaj przyciski, zmieniaj rozmiar, przejrzystość lub dodaj ADS i Obrót 180°
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenHudEditor}
              className="drg-btn-primary px-3.5 py-1.5 rounded text-xs font-display font-extrabold uppercase tracking-wider cursor-pointer"
            >
              Otwórz Edytor HUD
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
