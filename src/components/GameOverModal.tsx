import React from 'react';
import type { HudSnapshot } from '../game/types';

interface GameOverModalProps {
  hud: HudSnapshot;
  onRetry: () => void;
  onReturnTitle: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ hud, onRetry, onReturnTitle }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/78">
      <div className="drg-surface w-full max-w-md rounded-lg p-6 text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-red-400">
          Misja zakończona
        </div>
        <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide text-stone-100 mt-1">
          Poległeś na Hoxxes IV
        </h2>

        <div className="grid grid-cols-2 gap-2.5 my-5">
          <div className="bg-black/45 border border-stone-700/80 rounded p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Fala / Czas</div>
            <div className="font-display text-2xl font-extrabold text-amber-300 tabular-nums mt-0.5">
              {hud.wave} · {formatDuration(hud.time)}
            </div>
          </div>
          <div className="bg-black/45 border border-stone-700/80 rounded p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Wynik / Rekord</div>
            <div className="font-display text-2xl font-extrabold text-stone-100 tabular-nums mt-0.5">
              {hud.score} <span className="text-sm text-amber-300">/ {hud.bestScore}</span>
            </div>
          </div>
          <div className="bg-black/45 border border-stone-700/80 rounded p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Pokonani</div>
            <div className="font-display text-2xl font-extrabold text-red-300 tabular-nums mt-0.5">{hud.kills}</div>
          </div>
          <div className="bg-black/45 border border-stone-700/80 rounded p-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">Otrzymane obr.</div>
            <div className="font-display text-2xl font-extrabold text-stone-300 tabular-nums mt-0.5">{hud.damageTaken}</div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="drg-btn-primary w-full py-3 rounded-md font-display text-2xl font-extrabold uppercase tracking-wider cursor-pointer"
          >
            Spróbuj ponownie
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="drg-btn-secondary w-full py-2.5 rounded-md font-display text-lg font-bold uppercase tracking-wider cursor-pointer"
          >
            Ekran główny
          </button>
        </div>
      </div>
    </div>
  );
};
