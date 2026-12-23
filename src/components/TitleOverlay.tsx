import React, { useState } from 'react';
import { CLASSES_DB, MAPS_DB, STARTER_WEAPONS } from '../game/data';
import type { DwarfClassId } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';
import { TitleEmblemSvg } from './HudIcons';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  selectedClass: DwarfClassId;
  selectedMapIdx: number;
  selectedStarterIdx: number;
  bestScore: number;
  onSelectClass: (id: DwarfClassId) => void;
  onSelectMap: (idx: number) => void;
  onSelectStarter: (idx: number) => void;
  onStart: () => void;
  onContinue?: () => void;
  hasSavedRun?: boolean;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenArmory: () => void;
}

const CLASS_ORDER: DwarfClassId[] = ['gunner', 'scout', 'driller', 'engineer'];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedClass,
  selectedMapIdx,
  selectedStarterIdx,
  bestScore,
  onSelectClass,
  onSelectMap,
  onSelectStarter,
  onStart,
  onContinue,
  hasSavedRun,
  onOpenProfile,
  onOpenSettings,
  onOpenArmory,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentBiome = MAPS_DB[selectedMapIdx] || MAPS_DB[0];
  const currentClass = CLASSES_DB[selectedClass];
  const currentStarter = STARTER_WEAPONS[selectedStarterIdx] || STARTER_WEAPONS[0];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 md:p-8">
      {/* Upper-left negative space lockup */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
        <div className="max-w-4xl pointer-events-auto">
          <div className="py-1">
            <TitleEmblemSvg className="w-[300px] sm:w-[370px] md:w-[420px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)]" />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-start="true"
                onClick={e => {
                  e.currentTarget.blur();
                  onStart();
                }}
                className="drg-btn-primary px-6 py-2.5 rounded-md font-display text-2xl font-extrabold tracking-wider uppercase cursor-pointer whitespace-nowrap"
              >
                Rozpocznij misję
              </button>
              {hasSavedRun && onContinue && (
                <button
                  type="button"
                  onClick={e => {
                    e.currentTarget.blur();
                    onContinue();
                  }}
                  className="drg-btn-secondary border-amber-400/70 text-amber-200 px-4 py-2.5 rounded-md font-display text-lg font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap"
                >
                  Kontynuuj zapis
                </button>
              )}
              <button
                type="button"
                onClick={e => {
                  e.currentTarget.blur();
                  setDrawerOpen(v => !v);
                }}
                aria-expanded={drawerOpen}
                className="drg-btn-secondary px-3.5 py-2.5 rounded-md font-display text-base font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                {drawerOpen ? 'Ukryj sprzęt' : 'Klasa i biom'}
              </button>
              <button
                type="button"
                onClick={e => {
                  e.currentTarget.blur();
                  onOpenArmory();
                }}
                className="drg-btn-secondary px-3.5 py-2.5 rounded-md font-display text-base font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                Arsenał (30)
              </button>
              <button
                type="button"
                onClick={e => {
                  e.currentTarget.blur();
                  onOpenSettings();
                }}
                className="drg-btn-secondary px-3.5 py-2.5 rounded-md font-display text-base font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                Ustawienia
              </button>
              <button
                type="button"
                onClick={e => {
                  e.currentTarget.blur();
                  onOpenProfile();
                }}
                className="drg-btn-secondary px-3.5 py-2.5 rounded-md font-display text-base font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap"
              >
                Zapisy
              </button>
              <PWAInstallButton />
            </div>
            <div className="mt-2.5 inline-flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1 rounded-md bg-[#0d0c12]/88 border border-white/10 text-xs font-semibold text-stone-100 tracking-wide">
              <span style={{ color: currentClass.cssColor }}>{currentClass.shortName}</span>
              <span className="text-stone-400">·</span>
              <span style={{ color: currentBiome.accentCss }}>{currentBiome.name}</span>
              <span className="text-stone-400">·</span>
              <span className="text-amber-200">{currentStarter.name}</span>
              {bestScore > 0 && (
                <>
                  <span className="text-stone-400">·</span>
                  <span className="font-mono-num text-amber-300">Rekord: {bestScore}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable loadout & biome dock pinned neatly to the bottom */}
      <div className="flex flex-col items-center gap-3">
        {drawerOpen && (
          <div className="pointer-events-auto drg-surface w-full max-w-4xl rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Class selector */}
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300 mb-2">
                Klasa krasnoluda
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {CLASS_ORDER.map(id => {
                  const cls = CLASSES_DB[id];
                  const active = id === selectedClass;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectClass(id)}
                      className={`text-left px-2.5 py-2 rounded border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-black/40 border-stone-700/70 text-stone-300 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="font-display text-sm font-bold tracking-wide" style={{ color: cls.cssColor }}>
                        {cls.shortName}
                      </div>
                      <div className="text-[10px] text-stone-400 leading-tight mt-0.5">{cls.bonus}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Biome selector */}
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300 mb-2">
                Biom Hoxxes IV
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {MAPS_DB.map((m, idx) => {
                  const active = idx === selectedMapIdx;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMap(idx)}
                      className={`text-left px-2.5 py-2 rounded border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-stone-100'
                          : 'bg-black/40 border-stone-700/70 text-stone-300 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="font-display text-sm font-bold leading-tight" style={{ color: m.accentCss }}>
                        {m.name}
                      </div>
                      <div className="text-[10px] text-stone-400 mt-0.5">{m.hazard}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Starter weapon */}
            <div>
              <h2 className="font-display text-sm font-bold uppercase tracking-widest text-amber-300 mb-2">
                Broń startowa
              </h2>
              <div className="flex flex-col gap-1.5">
                {STARTER_WEAPONS.map((w, idx) => {
                  const active = idx === selectedStarterIdx;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectStarter(idx)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-black/40 border-stone-700/70 text-stone-300 hover:border-amber-500/50'
                      }`}
                    >
                      <WeaponSvg weapon={w} className="w-16 h-6 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{w.name}</div>
                        <div className="text-[10px] text-stone-400">
                          {w.range} · {w.element}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Single flat borderless control hint line */}
        <p className="px-20 sm:px-28 text-[10px] sm:text-xs font-semibold tracking-wider text-stone-300/90 text-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
          WASD Ruch · Mysz Celowanie · LPM Strzał · V FPP/TPP · Space Skok · F Flara · B Sklep (40 Nitry) · Esc Pauza
        </p>
      </div>
    </div>
  );
};
