import React, { useMemo, useState } from 'react';
import { WEAPONS_DB } from '../game/data';
import type { ElementType } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';

interface ArmoryModalProps {
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({ onClose }) => {
  const [rangeFilter, setRangeFilter] = useState<'ALL' | 'Bliski' | 'Średni' | 'Daleki'>('ALL');
  const [elFilter, setElFilter] = useState<'ALL' | ElementType>('ALL');

  const filtered = useMemo(() => {
    return WEAPONS_DB.filter(w => {
      if (rangeFilter !== 'ALL' && w.range !== rangeFilter) return false;
      if (elFilter !== 'ALL' && w.element !== elFilter) return false;
      return true;
    });
  }, [rangeFilter, elFilter]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80">
      <div className="drg-surface w-full max-w-5xl rounded-lg p-5 flex flex-col max-h-[88vh]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-700/80 pb-3 mb-3">
          <div>
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-amber-300">
              Arsenał 30 broni
            </h2>
            <p className="text-xs text-stone-300">
              3 rodzaje zasięgu (Bliski / Średni / Daleki) · 3 rodzaje obrażeń (Fizyczne / Ogień / Lód)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="drg-btn-secondary px-4 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
          >
            Zamknij
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-4 mb-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-bold uppercase">Zasięg:</span>
            {(['ALL', 'Bliski', 'Średni', 'Daleki'] as const).map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setRangeFilter(r)}
                className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                  rangeFilter === r
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-black/40 border-stone-700 text-stone-300'
                }`}
              >
                {r === 'ALL' ? 'Wszystkie (30)' : r}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-stone-400 font-bold uppercase">Obrażenia:</span>
            {(['ALL', 'Fizyczne', 'Ogień', 'Lód'] as const).map(el => (
              <button
                key={el}
                type="button"
                onClick={() => setElFilter(el)}
                className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                  elFilter === el
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-black/40 border-stone-700 text-stone-300'
                }`}
              >
                {el === 'ALL' ? 'Wszystkie' : el}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 overflow-y-auto drg-scrollbar pr-1">
          {filtered.map(w => (
            <div key={w.id} className="bg-black/45 border border-stone-700/80 rounded-md p-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[10px] font-bold uppercase mb-1">
                  <span className="text-amber-300">#{w.id} · {w.range}</span>
                  <span
                    className={
                      w.element === 'Ogień' ? 'text-orange-400' : w.element === 'Lód' ? 'text-sky-300' : 'text-stone-200'
                    }
                  >
                    {w.element}
                  </span>
                </div>
                <div className="bg-black/40 rounded p-1.5 mb-2 border border-stone-800">
                  <WeaponSvg weapon={w} className="w-full h-11" />
                </div>
                <h3 className="font-display text-lg font-bold text-stone-100 leading-tight">{w.name}</h3>
                <p className="text-[11px] text-stone-300 mt-1 leading-snug">{w.desc}</p>
              </div>
              <div className="mt-2 pt-1.5 border-t border-stone-800 flex items-center justify-between text-[11px] font-mono-num text-stone-300">
                <span>OBR {w.dmg}</span>
                <span>CD {w.cd.toFixed(2)}s</span>
                <span>Salwa {w.count}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
