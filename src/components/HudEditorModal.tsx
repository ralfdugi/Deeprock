import React, { useRef, useState } from 'react';
import { Eye, EyeOff, Plus, RotateCcw, Save, X } from 'lucide-react';
import { DEFAULT_HUD_LAYOUT, HUD_ELEMENT_META, HUD_LAYOUT_PRESETS } from '../game/data';
import type { HudElementConfig, HudElementId, HudLayoutMap } from '../game/types';

interface HudEditorModalProps {
  layout: HudLayoutMap;
  onSave: (nextLayout: HudLayoutMap) => void;
  onClose: () => void;
}

const ELEMENT_ORDER: HudElementId[] = [
  'fire',
  'dash',
  'flare',
  'joystick',
  'minimap',
  'vitals',
  'weapons',
  'ads',
  'shopBtn',
  'turn180',
];

export const HudEditorModal: React.FC<HudEditorModalProps> = ({ layout, onSave, onClose }) => {
  const [draft, setDraft] = useState<HudLayoutMap>(() => {
    const copy = {} as HudLayoutMap;
    for (const id of ELEMENT_ORDER) {
      copy[id] = { ...layout[id] };
    }
    return copy;
  });
  const [selectedId, setSelectedId] = useState<HudElementId>('fire');
  const [showAddDrawer, setShowAddDrawer] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: HudElementId;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const selectedCfg = draft[selectedId];
  const hiddenElements = ELEMENT_ORDER.filter(id => !draft[id].visible);

  const updateElement = (id: HudElementId, patch: Partial<HudElementConfig>) => {
    setDraft(prev => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }));
  };

  const applyPreset = (presetLayout: HudLayoutMap) => {
    const copy = {} as HudLayoutMap;
    for (const id of ELEMENT_ORDER) {
      copy[id] = { ...presetLayout[id] };
    }
    setDraft(copy);
  };

  const startDrag = (id: HudElementId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setSelectedId(id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: draft[id].x,
      startY: draft[id].y,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  };

  const moveDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const dxPct = ((e.clientX - d.startClientX) / Math.max(1, rect.width)) * 100;
    const dyPct = ((e.clientY - d.startClientY) / Math.max(1, rect.height)) * 100;
    updateElement(d.id, {
      x: Math.round(Math.max(3, Math.min(97, d.startX + dxPct)) * 10) / 10,
      y: Math.round(Math.max(5, Math.min(95, d.startY + dyPct)) * 10) / 10,
    });
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hud-editor-title"
      className="fixed inset-0 z-[60] bg-stone-950/96 flex flex-col select-none"
    >
      {/* Top CoD Mobile / ML-style Command Header */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-black/80 border-b border-amber-500/30">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 id="hud-editor-title" className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-amber-300 leading-none">
              Edytor HUD
            </h2>
            <p className="text-[11px] text-stone-400">Przeciągaj przyciski na ekranie i dostosuj rozmiar, przejrzystość lub dodaj nowe</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {HUD_LAYOUT_PRESETS.map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.layout)}
                className="px-2.5 py-1 rounded border border-stone-700 bg-stone-900/90 hover:border-amber-400 text-[11px] font-bold text-stone-200 cursor-pointer"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddDrawer(v => !v)}
            className="drg-btn-secondary px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 text-emerald-300 border-emerald-500/50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Dodaj przycisk ({hiddenElements.length})
          </button>
          <button
            type="button"
            onClick={() => applyPreset(DEFAULT_HUD_LAYOUT)}
            className="drg-btn-secondary px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wide flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="drg-btn-primary px-4 py-1.5 rounded text-xs font-display font-extrabold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Zapisz układ
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij edytor HUD"
            className="p-1.5 rounded border border-stone-700 text-stone-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Drag-and-Drop HUD Canvas */}
      <div className="relative flex-1 min-h-0 overflow-hidden" ref={stageRef}>
        {/* Subtle CoD-style tactical alignment grid + center reticle */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(251,191,36,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(251,191,36,0.22) 1px, transparent 1px)',
            backgroundSize: '10% 10%',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border border-amber-300/40 pointer-events-none"
        />

        {/* Add Button Drawer */}
        {showAddDrawer && (
          <div className="absolute top-3 right-3 z-30 w-80 max-w-[92vw] drg-surface rounded-lg p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between border-b border-stone-700/80 pb-2">
              <span className="font-display text-sm font-bold uppercase tracking-wider text-emerald-300">
                Dodaj lub przywróć przycisk
              </span>
              <button
                type="button"
                onClick={() => setShowAddDrawer(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto drg-scrollbar pr-1">
              {ELEMENT_ORDER.map(id => {
                const meta = HUD_ELEMENT_META[id];
                const cfg = draft[id];
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-2 rounded bg-black/50 border border-stone-700/80 px-2.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-stone-100 truncate">{meta.label}</div>
                      <div className="text-[10px] text-stone-400 truncate">{meta.desc}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateElement(id, { visible: !cfg.visible });
                        setSelectedId(id);
                      }}
                      className={`shrink-0 px-2.5 py-1 rounded text-[11px] font-bold uppercase cursor-pointer border ${
                        cfg.visible
                          ? 'bg-red-500/20 border-red-400/60 text-red-200'
                          : 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      }`}
                    >
                      {cfg.visible ? 'Ukryj' : '+ Dodaj'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Draggable HUD Element Widgets */}
        {ELEMENT_ORDER.map(id => {
          const cfg = draft[id];
          if (!cfg.visible) return null;
          const meta = HUD_ELEMENT_META[id];
          const isSelected = selectedId === id;

          return (
            <div
              key={id}
              role="button"
              tabIndex={0}
              aria-label={`Przesuń ${meta.label}`}
              onClick={() => setSelectedId(id)}
              onPointerDown={e => startDrag(id, e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                left: `${cfg.x}%`,
                top: `${cfg.y}%`,
                transform: `translate(-${cfg.x}%, -${cfg.y}%) scale(${cfg.scale})`,
                opacity: cfg.opacity,
              }}
              className={`absolute touch-none cursor-grab active:cursor-grabbing rounded-lg transition-shadow ${
                isSelected
                  ? 'ring-2 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.55)] z-20'
                  : 'ring-1 ring-white/25 hover:ring-amber-200/70 z-10'
              }`}
            >
              {id === 'fire' ? (
                <div className="w-20 h-20 rounded-full border-2 border-red-300 bg-red-600/80 flex items-center justify-center font-display text-sm font-extrabold uppercase text-white">
                  Strzał
                </div>
              ) : id === 'dash' ? (
                <div className="px-4 py-2.5 rounded-lg border-2 border-amber-300 bg-amber-600/90 font-display text-sm font-extrabold uppercase text-stone-950 whitespace-nowrap">
                  Skok [Space]
                </div>
              ) : id === 'minimap' ? (
                <div className="w-24 h-24 rounded-full border-2 border-amber-400/70 bg-black/75 flex items-center justify-center text-[11px] font-bold uppercase text-amber-200">
                  Radar
                </div>
              ) : id === 'joystick' ? (
                <div className="w-28 h-28 rounded-full border-2 border-amber-300/75 bg-black/55 flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full bg-amber-400/85 border-2 border-amber-100" />
                </div>
              ) : id === 'vitals' ? (
                <div className="w-44 rounded-md border border-stone-500 bg-black/80 px-3 py-2 text-[11px]">
                  <div className="font-bold text-amber-300">PANCERZ HP 140/140</div>
                  <div className="h-2 bg-red-500 rounded-sm mt-1" />
                  <div className="text-[10px] text-sky-300 mt-1">Poz. 1 · Nitra / Złoto</div>
                </div>
              ) : id === 'weapons' ? (
                <div className="w-28 rounded-md border border-stone-500 bg-black/80 px-2.5 py-2 text-[11px] text-amber-200 font-bold text-center">
                  Arsenał (P1-P4)
                </div>
              ) : id === 'ads' ? (
                <div className="w-16 h-16 rounded-full border-2 border-sky-300 bg-sky-600/75 flex items-center justify-center font-display text-xs font-extrabold uppercase text-white">
                  ADS
                </div>
              ) : id === 'turn180' ? (
                <div className="w-14 h-14 rounded-full border-2 border-amber-300 bg-stone-800/85 flex items-center justify-center font-mono-num text-xs font-extrabold text-amber-200">
                  180°
                </div>
              ) : id === 'shopBtn' ? (
                <div className="px-3 py-2 rounded-lg border-2 border-red-400 bg-red-900/85 font-display text-xs font-extrabold uppercase text-amber-100 whitespace-nowrap">
                  Kapsuła [B]
                </div>
              ) : (
                <div className="px-3 py-2 rounded-md border border-lime-400/70 bg-black/80 font-bold text-xs text-lime-300 whitespace-nowrap">
                  Flara [F]
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Selected Element Inspector Bar */}
      <div className="shrink-0 bg-black/88 border-t border-amber-500/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-display text-sm font-bold uppercase">
            {HUD_ELEMENT_META[selectedId].label}
          </span>
          <span className="font-mono-num text-[11px] text-stone-400">
            X: {selectedCfg.x.toFixed(0)}% · Y: {selectedCfg.y.toFixed(0)}%
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2">
            <span className="text-stone-300">
              Rozmiar (<span className="font-mono-num text-amber-200">{Math.round(selectedCfg.scale * 100)}%</span>)
            </span>
            <input
              type="range"
              min={0.55}
              max={1.75}
              step={0.05}
              value={selectedCfg.scale}
              onChange={e => updateElement(selectedId, { scale: Number(e.target.value) })}
              className="w-28 sm:w-36 accent-amber-400"
            />
          </label>

          <label className="flex items-center gap-2">
            <span className="text-stone-300">
              Przejrzystość (<span className="font-mono-num text-amber-200">{Math.round(selectedCfg.opacity * 100)}%</span>)
            </span>
            <input
              type="range"
              min={0.15}
              max={1.0}
              step={0.05}
              value={selectedCfg.opacity}
              onChange={e => updateElement(selectedId, { opacity: Number(e.target.value) })}
              className="w-28 sm:w-36 accent-amber-400"
            />
          </label>

          <button
            type="button"
            onClick={() => updateElement(selectedId, { visible: !selectedCfg.visible })}
            className={`px-3 py-1 rounded text-xs font-bold uppercase border flex items-center gap-1.5 cursor-pointer ${
              selectedCfg.visible
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-red-500/20 border-red-400 text-red-200'
            }`}
          >
            {selectedCfg.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {selectedCfg.visible ? 'Widoczny' : 'Wyłączony'}
          </button>

          <button
            type="button"
            onClick={() => updateElement(selectedId, { ...DEFAULT_HUD_LAYOUT[selectedId] })}
            className="drg-btn-secondary px-2.5 py-1 rounded text-xs font-bold uppercase cursor-pointer"
          >
            Reset elementu
          </button>
        </div>
      </div>
    </div>
  );
};
