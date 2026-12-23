import React from 'react';
import type { ShopOfferDef } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';
import { OreIcon } from './HudIcons';

interface ShopModalProps {
  nitra: number;
  gold: number;
  rerollCostGold: number;
  offers: ShopOfferDef[];
  existingWeaponLevels: Record<number, number>;
  onPurchase: (idx: number) => void;
  onReroll: () => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  nitra,
  gold,
  rerollCostGold,
  offers,
  existingWeaponLevels,
  onPurchase,
  onReroll,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/78">
      <div className="drg-surface w-full max-w-4xl rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-red-400">
              Kapsuła Zaopatrzeniowa · Sklep za Nitrę
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-stone-100 mt-0.5">
              Bonusowa broń lub ulepszenie premium
            </h2>
          </div>

          <div className="flex items-center gap-3 text-sm font-mono-num font-bold">
            <span className="flex items-center gap-1.5 text-red-300 bg-black/50 border border-red-500/40 px-2.5 py-1 rounded">
              <OreIcon kind="nitra" className="w-4 h-4" />
              {nitra}
            </span>
            <span className="flex items-center gap-1.5 text-amber-300 bg-black/50 border border-amber-500/40 px-2.5 py-1 rounded">
              <OreIcon kind="gold" className="w-4 h-4" />
              {gold}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {offers.map((offer, idx) => {
            const affordable = nitra >= offer.costNitra;
            const curLvl = offer.weapon ? existingWeaponLevels[offer.weapon.id] || 0 : 0;
            return (
              <button
                key={offer.id}
                type="button"
                disabled={!affordable}
                onClick={() => onPurchase(idx)}
                className={`text-left rounded-md p-4 border transition-colors flex flex-col justify-between ${
                  affordable
                    ? 'bg-black/50 border-amber-400/70 hover:bg-amber-500/18 cursor-pointer'
                    : 'bg-black/30 border-stone-800 opacity-50 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold mb-2">
                    <span className="font-mono-num text-amber-300">[{idx + 1}]</span>
                    <span className={offer.kind === 'weapon' ? 'text-sky-300 uppercase' : 'text-amber-300 uppercase'}>
                      {offer.kind === 'weapon'
                        ? curLvl > 0
                          ? `Broń → P${curLvl + 1}`
                          : 'Bonusowa broń'
                        : '★ Premium'}
                    </span>
                  </div>
                  {offer.weapon && (
                    <div className="bg-black/45 rounded p-2 mb-3 border border-stone-800">
                      <WeaponSvg weapon={offer.weapon} className="w-full h-14" />
                    </div>
                  )}
                  <h3 className="font-display text-2xl font-bold text-stone-100 leading-tight">{offer.title}</h3>
                  <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">{offer.desc}</p>
                </div>

                <div className="mt-4 pt-2 border-t border-stone-700/70 flex items-center justify-between">
                  <span className="text-[11px] text-stone-400 uppercase font-bold">Koszt</span>
                  <span className="flex items-center gap-1 font-mono-num text-base font-extrabold text-red-300">
                    <OreIcon kind="nitra" className="w-4 h-4" />
                    {offer.costNitra} Nitry
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={gold < rerollCostGold}
            onClick={onReroll}
            className={`drg-btn-secondary px-4 py-2 rounded text-xs font-bold uppercase flex items-center gap-1.5 ${
              gold < rerollCostGold ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <OreIcon kind="gold" className="w-4 h-4" />
            Przelosuj ofertę ({rerollCostGold} Złota) [G]
          </button>

          <button
            type="button"
            onClick={onClose}
            className="drg-btn-secondary px-4 py-2 rounded text-xs font-bold uppercase cursor-pointer"
          >
            Wróć do gry [Esc]
          </button>
        </div>
      </div>
    </div>
  );
};
