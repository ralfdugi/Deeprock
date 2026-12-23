import React from 'react';
import type { ChoiceMode, PerkDef, WeaponDef } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';
import { OreIcon } from './HudIcons';

interface ChoiceModalProps {
  mode: ChoiceMode;
  level: number;
  choices: Array<WeaponDef | PerkDef>;
  focusIndex: number;
  existingWeaponLevels: Record<number, number>;
  gold: number;
  rerollCostGold: number;
  onSelect: (idx: number) => void;
  onReroll: () => void;
}

export const ChoiceModal: React.FC<ChoiceModalProps> = ({
  mode,
  level,
  choices,
  focusIndex,
  existingWeaponLevels,
  gold,
  rerollCostGold,
  onSelect,
  onReroll,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/72">
      <div className="drg-surface w-full max-w-4xl rounded-lg p-6">
        <div className="text-center mb-5">
          <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
            Awans na poziom {level}
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-stone-100 mt-1">
            {mode === 'WEAPON' ? 'Wybierz broń z kapsuły (1 z 3)' : 'Wybierz perk (1 z 3)'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {choices.map((item, idx) => {
            const focused = idx === focusIndex;
            if (mode === 'WEAPON') {
              const w = item as WeaponDef;
              const curLvl = existingWeaponLevels[w.id] || 0;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onSelect(idx)}
                  className={`text-left rounded-md p-4 border transition-colors cursor-pointer flex flex-col justify-between ${
                    focused
                      ? 'bg-amber-500/18 border-amber-400'
                      : 'bg-black/45 border-stone-700 hover:border-amber-400/70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                      <span className="font-mono-num text-amber-300">[{idx + 1}]</span>
                      <span className="uppercase tracking-wider text-sky-300">
                        {curLvl > 0 ? `Ulepszenie → P${curLvl + 1}` : 'Nowa broń'}
                      </span>
                    </div>
                    <div className="bg-black/40 rounded p-2 mb-3 border border-stone-800">
                      <WeaponSvg weapon={w} className="w-full h-14" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-stone-100">{w.name}</h3>
                    <p className="text-xs text-stone-300 mt-1 leading-relaxed">{w.desc}</p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-stone-700/70 flex items-center justify-between text-[11px] font-mono-num text-stone-300">
                    <span>{w.element}</span>
                    <span>OBR {w.dmg} · {w.range}</span>
                  </div>
                </button>
              );
            }

            const p = item as PerkDef;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(idx)}
                className={`text-left rounded-md p-5 border transition-colors cursor-pointer flex flex-col justify-between ${
                  focused
                    ? 'bg-amber-500/18 border-amber-400'
                    : 'bg-black/45 border-stone-700 hover:border-amber-400/70'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold mb-3">
                    <span className="font-mono-num text-amber-300">[{idx + 1}]</span>
                    <span className="uppercase tracking-wider text-emerald-300">Perk</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-stone-100">{p.title}</h3>
                  <p className="text-sm text-stone-300 mt-2 leading-relaxed">{p.desc}</p>
                </div>
                <div className="mt-5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  Wybierz [Enter]
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-300">
            <OreIcon kind="gold" className="w-4 h-4" />
            Złoto: {gold}
          </span>
          <button
            type="button"
            disabled={gold < rerollCostGold}
            onClick={onReroll}
            className={`drg-btn-secondary px-4 py-1.5 rounded text-xs font-bold uppercase flex items-center gap-1.5 ${
              gold < rerollCostGold ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            Przelosuj ({rerollCostGold} Złota) [G]
          </button>
        </div>
      </div>
    </div>
  );
};
