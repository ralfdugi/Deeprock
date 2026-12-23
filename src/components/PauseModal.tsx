import React, { useState } from 'react';
import type { GameSettings, HudSnapshot } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';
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
}) => {
  const [tab, setTab] = useState<'main' | 'gear' | 'settings'>('main');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div className="drg-surface w-full max-w-2xl rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-700/80 pb-3 mb-4">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-amber-300">
            Pauza
          </h2>
          <div className="flex gap-1.5">
            {([
              ['main', 'Menu'],
              ['gear', 'Arsenał'],
              ['settings', 'Grafika i Dźwięk'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1 rounded text-xs font-bold uppercase tracking-wider cursor-pointer border ${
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
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-black/40 border border-stone-700/80 rounded p-2.5">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Fala</div>
                <div className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">{hud.wave}</div>
              </div>
              <div className="bg-black/40 border border-stone-700/80 rounded p-2.5">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Wynik</div>
                <div className="font-display text-2xl font-extrabold text-stone-100 tabular-nums">{hud.score}</div>
              </div>
              <div className="bg-black/40 border border-stone-700/80 rounded p-2.5">
                <div className="text-[10px] uppercase tracking-widest text-stone-400 font-bold">Pokonani</div>
                <div className="font-display text-2xl font-extrabold text-red-300 tabular-nums">{hud.kills}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onResume}
                className="drg-btn-primary w-full py-2.5 rounded-md font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer"
              >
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
                  className="drg-btn-secondary py-2 rounded-md text-sm font-bold uppercase tracking-wide cursor-pointer"
                >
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
