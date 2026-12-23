import React from 'react';
import type { SaveSlotData } from '../game/types';

interface ProfileModalProps {
  slots: Array<SaveSlotData | null>;
  onLoad: (idx: number) => void;
  onDelete: (idx: number) => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ slots, onLoad, onDelete, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div className="drg-surface w-full max-w-2xl rounded-lg p-6">
        <div className="flex items-center justify-between border-b border-stone-700/80 pb-3 mb-4">
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-amber-300">
            Profile i zapisy misji
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="drg-btn-secondary px-3 py-1.5 rounded text-xs font-bold uppercase cursor-pointer"
          >
            Zamknij
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {slots.map((slot, idx) => (
            <div
              key={idx}
              className="bg-black/45 border border-stone-700/80 rounded-md p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
                  Slot {idx + 1}
                </div>
                {slot ? (
                  <>
                    <div className="font-display text-xl font-bold text-stone-100 mt-0.5">
                      {slot.className} · {slot.mapName}
                    </div>
                    <div className="text-xs text-stone-400 font-mono-num mt-0.5">
                      Rekord: {slot.bestScore} · Pokonani: {slot.totalKills} · {slot.date}
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-stone-400 mt-1">Pusty slot zapisu</div>
                )}
              </div>

              {slot && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onLoad(idx)}
                    className="drg-btn-primary px-4 py-2 rounded text-sm font-display font-bold uppercase cursor-pointer"
                  >
                    {slot.runSnapshot ? 'Wznów' : 'Wczytaj'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(idx)}
                    className="drg-btn-secondary px-3 py-2 rounded text-xs font-bold uppercase text-red-300 hover:text-red-200 cursor-pointer"
                  >
                    Usuń
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
