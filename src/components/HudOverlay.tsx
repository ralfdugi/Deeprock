import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_HUD_LAYOUT } from '../game/data';
import type { GameSettings, HudElementId, HudSnapshot } from '../game/types';
import { WeaponSvg } from '../game/weaponSvg';
import { OreIcon, UtilityIcon } from './HudIcons';

interface HudOverlayProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onPause: () => void;
  onMute: () => void;
  onRestart: () => void;
  onToggleAutoFire: () => void;
  onThrowFlare: () => void;
  onDash: () => void;
  onOpenShop: () => void;
  onZoom: (delta: number) => void;
  onTouchMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number, isTouchSwipe?: boolean) => void;
  onTouchFire: (firing: boolean) => void;
  onToggleCamera: () => void;
  onAdsChange?: (active: boolean) => void;
  onQuickTurn180?: () => void;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
}

const COMPASS_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function formatHeading(deg: number): string {
  const norm = ((Math.round(deg) % 360) + 360) % 360;
  const idx = Math.round(norm / 45) % 8;
  return `${COMPASS_DIRS[idx]} ${norm}°`;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  settings,
  onPause,
  onMute,
  onRestart,
  onToggleAutoFire,
  onThrowFlare,
  onDash,
  onOpenShop,
  onZoom,
  onTouchMove,
  onLookDelta,
  onTouchFire,
  onToggleCamera,
  onAdsChange,
  onQuickTurn180,
  minimapRef,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.hpGhost / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpNext)) * 100));
  const lowHp = hpPct <= 30;
  const shopPct = Math.max(0, Math.min(100, (hud.nitra / Math.max(1, hud.nextShopNitra)) * 100));

  const stickRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const stickOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [stickOrigin, setStickOrigin] = useState<{ x: number; y: number } | null>(null);
  const lookPointerIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const firePointerIdRef = useRef<number | null>(null);
  const lastFirePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const adsPointerIdRef = useRef<number | null>(null);
  const [adsHeld, setAdsHeld] = useState(false);
  const [touchAimRing, setTouchAimRing] = useState<{ x: number; y: number } | null>(null);
  const [autoShowStick, setAutoShowStick] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const touchCap = navigator.maxTouchPoints > 0;
      const narrow = window.innerWidth < 900;
      setAutoShowStick(coarse || touchCap || narrow);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const showAnalog =
    settings.touchAnalogMode === 'always'
      ? true
      : settings.touchAnalogMode === 'never'
        ? false
        : autoShowStick;

  const isDynamicStick = settings.dynamicTouchStick !== false;
  const layout = settings.hudLayout ?? DEFAULT_HUD_LAYOUT;
  const getCfg = (id: HudElementId) => layout[id] ?? DEFAULT_HUD_LAYOUT[id];
  const hudPosStyle = (id: HudElementId): React.CSSProperties => {
    const cfg = getCfg(id);
    const scale = cfg.scale * (settings.hudScale || 1);
    return {
      left: `${cfg.x}%`,
      top: `${cfg.y}%`,
      transform: `translate(-${cfg.x}%, -${cfg.y}%) scale(${scale})`,
      opacity: Math.max(0.1, Math.min(1, cfg.opacity * (settings.hudOpacity ?? 1))),
    };
  };

  const fireCfg = getCfg('fire');
  const dashCfg = getCfg('dash');
  const flareCfg = getCfg('flare');
  const minimapCfg = getCfg('minimap');
  const joystickCfg = getCfg('joystick');
  const vitalsCfg = getCfg('vitals');
  const weaponsCfg = getCfg('weapons');
  const adsCfg = getCfg('ads');
  const shopBtnCfg = getCfg('shopBtn');
  const turn180Cfg = getCfg('turn180');

  const updateStickFromOrigin = (originX: number, originY: number, clientX: number, clientY: number, maxR = 46) => {
    let dx = clientX - originX;
    let dy = clientY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0.001) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    onTouchMove(dx / maxR, dy / maxR);
  };

  const updateFixedStickFromEvent = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    updateStickFromOrigin(cx, cy, clientX, clientY, maxR);
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    stickOriginRef.current = null;
    setStickOrigin(null);
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
    onTouchMove(0, 0);
  };

  const crosshairGap = 8 + Math.round(Math.min(1, hud.crosshairSpread) * 14);
  const isFpp = hud.cameraMode === 'fpp';

  return (
    <div className="fixed inset-0 z-15 pointer-events-none select-none">
      {/* Dynamic Left Touch Movement Zone: analog spawns centered ONLY where touched */}
      {showAnalog && isDynamicStick && joystickCfg.visible && (
        <div
          role="application"
          aria-label="Strefa lewego analoga chodzenia"
          onPointerDown={e => {
            if (activePointerIdRef.current !== null) return;
            activePointerIdRef.current = e.pointerId;
            const origin = { x: e.clientX, y: e.clientY };
            stickOriginRef.current = origin;
            setStickOrigin(origin);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore unsupported capture
            }
            onTouchMove(0, 0);
          }}
          onPointerMove={e => {
            if (activePointerIdRef.current !== e.pointerId || !stickOriginRef.current) return;
            updateStickFromOrigin(
              stickOriginRef.current.x,
              stickOriginRef.current.y,
              e.clientX,
              e.clientY,
              46 * joystickCfg.scale,
            );
          }}
          onPointerUp={e => {
            if (activePointerIdRef.current === e.pointerId) resetStick();
          }}
          onPointerCancel={e => {
            if (activePointerIdRef.current === e.pointerId) resetStick();
          }}
          onLostPointerCapture={resetStick}
          className="pointer-events-auto fixed top-14 bottom-0 left-0 w-[44%] touch-none"
        />
      )}

      {/* Floating Left Analog Joystick centered at exact touch location */}
      {showAnalog && isDynamicStick && joystickCfg.visible && stickOrigin && (
        <div
          aria-hidden="true"
          style={{
            left: `${stickOrigin.x}px`,
            top: `${stickOrigin.y}px`,
            transform: `translate(-50%, -50%) scale(${joystickCfg.scale})`,
            opacity: Math.max(0.15, joystickCfg.opacity * (settings.hudOpacity ?? 1)),
          }}
          className="fixed w-32 h-32 rounded-full border-2 border-amber-300/75 bg-black/50 flex items-center justify-center pointer-events-none shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
        >
          <div className="absolute inset-2 rounded-full border border-amber-200/25 pointer-events-none" />
          <div
            ref={knobRef}
            className="w-12 h-12 rounded-full bg-amber-400/90 border-2 border-amber-100 shadow-md pointer-events-none"
          />
        </div>
      )}

      {/* Right-Side Touch Aim Zone (independent multi-touch + floating thumb ring) */}
      {showAnalog && isFpp && (
        <>
          <div
            role="presentation"
            aria-hidden="true"
            onPointerDown={e => {
              if (lookPointerIdRef.current !== null) return;
              lookPointerIdRef.current = e.pointerId;
              lastLookPosRef.current = { x: e.clientX, y: e.clientY };
              setTouchAimRing({ x: e.clientX, y: e.clientY });
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore unsupported capture
              }
            }}
            onPointerMove={e => {
              if (lookPointerIdRef.current !== e.pointerId) return;
              const dx = e.clientX - lastLookPosRef.current.x;
              const dy = e.clientY - lastLookPosRef.current.y;
              lastLookPosRef.current = { x: e.clientX, y: e.clientY };
              setTouchAimRing({ x: e.clientX, y: e.clientY });
              onLookDelta(dx, dy, true);
            }}
            onPointerUp={e => {
              if (lookPointerIdRef.current === e.pointerId) {
                lookPointerIdRef.current = null;
                setTouchAimRing(null);
              }
            }}
            onPointerCancel={e => {
              if (lookPointerIdRef.current === e.pointerId) {
                lookPointerIdRef.current = null;
                setTouchAimRing(null);
              }
            }}
            onLostPointerCapture={() => {
              lookPointerIdRef.current = null;
              setTouchAimRing(null);
            }}
            className="pointer-events-auto fixed top-14 bottom-0 right-0 w-[56%] touch-none"
          />
          {touchAimRing && (
            <div
              aria-hidden="true"
              className="fixed w-14 h-14 -ml-7 -mt-7 rounded-full border border-amber-300/65 bg-amber-300/10 pointer-events-none"
              style={{ left: `${touchAimRing.x}px`, top: `${touchAimRing.y}px` }}
            >
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-amber-300/80" />
            </div>
          )}
        </>
      )}

      {/* Centered Dynamic Tactical FPP Crosshair & Hitmarker */}
      {isFpp && settings.showCrosshair && (
        <div
          aria-hidden="true"
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        >
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(245,158,11,0.95)]" />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-amber-100/90 shadow-[0_0_4px_rgba(0,0,0,0.95)] transition-[top] duration-75"
            style={{ top: `${-(crosshairGap + 10)}px` }}
          />
          <div
            className="absolute left-1/2 -translate-x-1/2 w-[2px] h-2.5 bg-amber-100/90 shadow-[0_0_4px_rgba(0,0,0,0.95)] transition-[top] duration-75"
            style={{ top: `${crosshairGap}px` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-amber-100/90 shadow-[0_0_4px_rgba(0,0,0,0.95)] transition-[left] duration-75"
            style={{ left: `${-(crosshairGap + 10)}px` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 h-[2px] w-2.5 bg-amber-100/90 shadow-[0_0_4px_rgba(0,0,0,0.95)] transition-[left] duration-75"
            style={{ left: `${crosshairGap}px` }}
          />
          {hud.hitmarkerActive && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7">
              <div
                className={`absolute left-1/2 top-1/2 w-3.5 h-[2.5px] -translate-x-1/2 -translate-y-1/2 rotate-45 ${
                  hud.hitmarkerKill ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)]' : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                }`}
                style={{ clipPath: 'polygon(0 0, 34% 0, 34% 100%, 0 100%, 66% 100%, 66% 0, 100% 0, 100% 100%, 66% 100%)' }}
              />
              <div
                className={`absolute left-1/2 top-1/2 w-3.5 h-[2.5px] -translate-x-1/2 -translate-y-1/2 -rotate-45 ${
                  hud.hitmarkerKill ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)]' : 'bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                }`}
                style={{ clipPath: 'polygon(0 0, 34% 0, 34% 100%, 0 100%, 66% 100%, 66% 0, 100% 0, 100% 100%, 66% 100%)' }}
              />
            </div>
          )}
        </div>
      )}

      {/* Low HP or Swarm edge vignette */}
      {(lowHp || hud.waveEvent === 'swarm') && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: lowHp
              ? 'inset 0 0 110px 28px rgba(220, 38, 38, 0.42)'
              : 'inset 0 0 90px 18px rgba(251, 146, 60, 0.22)',
          }}
        />
      )}

      {/* VITALS CLUSTER (Customizable via HUD Editor) */}
      {vitalsCfg.visible && (
        <div
          style={hudPosStyle('vitals')}
          className="fixed flex flex-col gap-2 max-w-[265px]"
        >
          <div className="drg-hud-panel rounded-md px-3 py-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Pancerz HP</span>
              <span className="font-mono-num text-base font-bold text-stone-100">
                {hud.hp}
                <span className="text-xs text-stone-400">/{hud.maxHp}</span>
              </span>
            </div>
            <div className="relative h-2.5 w-full bg-stone-900 rounded-sm overflow-hidden mt-1 border border-stone-700">
              <div
                className="absolute inset-y-0 left-0 bg-amber-300/70 transition-all duration-200"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 bg-red-500 transition-all duration-75"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="flex items-baseline justify-between gap-3 mt-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300">Poz. {hud.level}</span>
              <span className="font-mono-num text-[11px] font-semibold text-sky-200">
                {hud.xp}/{hud.xpNext} XP
              </span>
            </div>
            <div className="h-1.5 w-full bg-stone-900 rounded-sm overflow-hidden mt-0.5 border border-stone-700">
              <div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          <div className="drg-hud-panel rounded-md px-2.5 py-1.5 flex items-center gap-3 text-xs font-mono-num font-bold">
            <span className="flex items-center gap-1 text-red-300" title="Nitra">
              <OreIcon kind="nitra" className="w-4 h-4" />
              {hud.nitra}
            </span>
            <span className="flex items-center gap-1 text-amber-300" title="Złoto">
              <OreIcon kind="gold" className="w-4 h-4" />
              {hud.gold}
            </span>
            <span className="flex items-center gap-1 text-cyan-300" title="Morkit">
              <OreIcon kind="morkite" className="w-4 h-4" />
              {hud.morkite}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={e => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className={`pointer-events-auto rounded-md px-2.5 py-1.5 text-left border transition-colors cursor-pointer ${
              hud.shopReady
                ? 'bg-red-900/90 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                : 'drg-hud-panel text-stone-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span>{hud.shopReady ? 'Kapsuła gotowa! [B]' : 'Sklep za Nitrę [B]'}</span>
              <span className="font-mono-num text-red-300">
                {hud.nitra}/{hud.nextShopNitra}
              </span>
            </div>
            <div className="h-1.5 w-full bg-stone-950 rounded-sm overflow-hidden mt-1 border border-stone-700/70">
              <div
                className={`h-full transition-all duration-150 ${hud.shopReady ? 'bg-amber-400' : 'bg-red-500'}`}
                style={{ width: `${shopPct}%` }}
              />
            </div>
          </button>
        </div>
      )}

      {/* TOP-CENTER: Wave / Event progress / Clock / Score + Boss Bar */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
        <div className="drg-hud-panel rounded-md px-4 py-1.5 hidden sm:flex flex-col gap-1 min-w-[290px]">
          <div className="flex items-center justify-center gap-5">
            <div className="text-center leading-none">
              <div className="text-[9px] font-bold uppercase tracking-widest text-stone-400">
                {hud.waveEvent === 'swarm' ? 'RÓJ' : hud.waveEvent === 'boss' ? 'BOSS' : hud.waveEvent === 'phalanx' ? 'FALANGA' : 'Fala'}
              </div>
              <div className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">{hud.wave}</div>
            </div>
            <div className="h-6 w-px bg-stone-700/80" />
            <div className="text-center leading-none">
              <div className="text-[9px] font-bold uppercase tracking-widest text-stone-400">Czas</div>
              <div className="font-mono-num text-lg font-bold text-stone-100">{formatClock(hud.time)}</div>
            </div>
            <div className="h-6 w-px bg-stone-700/80" />
            <div className="text-center leading-none">
              <div className="text-[9px] font-bold uppercase tracking-widest text-stone-400">Wynik</div>
              <div className="font-display text-2xl font-extrabold text-stone-100 tabular-nums">{hud.score}</div>
            </div>
            <div className="h-6 w-px bg-stone-700/80" />
            <div className="text-center leading-none">
              <div className="text-[9px] font-bold uppercase tracking-widest text-stone-400">Cele</div>
              <div className="font-mono-num text-lg font-bold text-red-300">{hud.kills}</div>
            </div>
          </div>
          <div className="h-1 w-full bg-stone-900 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                hud.waveEvent === 'boss'
                  ? 'bg-red-500'
                  : hud.waveEvent === 'swarm'
                    ? 'bg-orange-400'
                    : hud.waveEvent === 'phalanx'
                      ? 'bg-purple-400'
                      : 'bg-amber-400'
              }`}
              style={{ width: `${Math.round(hud.waveProgress * 100)}%` }}
            />
          </div>
          {isFpp && (
            <div className="flex items-center justify-center gap-2 pt-0.5 text-[10px] font-mono-num font-bold tracking-widest text-amber-200/90">
              <span>{formatHeading(hud.headingDeg)}</span>
            </div>
          )}
        </div>

        {isFpp && (
          <div className="sm:hidden drg-hud-panel rounded px-2.5 py-0.5 font-mono-num text-[11px] font-bold tracking-widest text-amber-200">
            {formatHeading(hud.headingDeg)}
          </div>
        )}

        {hud.boss && (
          <div className="drg-hud-panel rounded-md px-3 py-1.5 w-[290px] sm:w-[380px] border-red-500/70">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-red-300">
              <span>{hud.boss.name}</span>
              <span className="font-mono-num">
                {hud.boss.hp}/{hud.boss.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-stone-950 rounded-sm overflow-hidden mt-1 border border-red-500/50">
              <div
                className="h-full bg-red-500 transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%` }}
              />
            </div>
          </div>
        )}

        {hud.waveBanner && (
          <div className="bg-red-950/90 border border-amber-400/70 px-4 py-1 rounded text-xs font-display font-extrabold uppercase tracking-widest text-amber-200">
            {hud.waveBanner}
          </div>
        )}
      </div>

      {/* Proximity Ore Mining progress bar */}
      {hud.miningTargetLabel && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 drg-hud-panel rounded-md px-4 py-2 w-60">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-200">
            <span>{hud.miningTargetLabel}</span>
            <span className="font-mono-num">{Math.round(hud.miningProgress * 100)}%</span>
          </div>
          <div className="h-2 w-full bg-stone-900 rounded-sm overflow-hidden mt-1 border border-amber-400/40">
            <div
              className="h-full bg-amber-400 transition-all duration-75"
              style={{ width: `${Math.round(hud.miningProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* TOP-RIGHT: Utility Square Icon Buttons + FPS */}
      <div className="fixed top-3 right-3 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label={isFpp ? 'Przełącz na widok TPP (V)' : 'Przełącz na widok FPP (V)'}
            title="Widok FPP / TPP [V]"
            onClick={e => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            className={`h-9 px-2.5 rounded-md border font-mono-num text-[11px] font-extrabold tracking-wider flex items-center justify-center cursor-pointer transition-colors ${
              isFpp
                ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                : 'drg-hud-panel text-stone-300 hover:text-amber-300'
            }`}
          >
            {isFpp ? 'FPP' : 'TPP'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.autoFire ? 'Wyłącz auto-ogień (E)' : 'Włącz auto-ogień (E)'}
            title="Auto-ogień [E]"
            onClick={e => {
              e.currentTarget.blur();
              onToggleAutoFire();
            }}
            className={`w-9 h-9 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
              hud.autoFire
                ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                : 'drg-hud-panel text-stone-400 hover:text-stone-100'
            }`}
          >
            <UtilityIcon kind="auto" className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Włącz dźwięk (M)' : 'Wycisz dźwięk (M)'}
            title="Dźwięk [M]"
            onClick={e => {
              e.currentTarget.blur();
              onMute();
            }}
            className="drg-hud-panel w-9 h-9 rounded-md flex items-center justify-center text-stone-200 hover:text-amber-300 cursor-pointer"
          >
            <UtilityIcon kind={hud.muted ? 'mute' : 'unmute'} className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart misji (R)"
            title="Restart [R]"
            onClick={e => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="drg-hud-panel w-9 h-9 rounded-md flex items-center justify-center text-stone-200 hover:text-amber-300 cursor-pointer"
          >
            <UtilityIcon kind="restart" className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pauza (Esc / P)"
            title="Pauza [Esc]"
            onClick={e => {
              e.currentTarget.blur();
              onPause();
            }}
            className="drg-hud-panel w-9 h-9 rounded-md flex items-center justify-center text-amber-300 hover:text-amber-100 cursor-pointer"
          >
            <UtilityIcon kind="pause" className="w-4 h-4" />
          </button>
        </div>

        {(settings.showFpsGame || settings.showFrametime) && (
          <div className="font-mono-num text-[11px] font-bold text-emerald-300 bg-black/75 border border-stone-700/80 px-2 py-0.5 rounded">
            {settings.showFpsGame ? `${hud.fps} FPS` : ''}
            {settings.showFpsGame && settings.showFrametime ? ' · ' : ''}
            {settings.showFrametime ? `${hud.frameMs.toFixed(1)} ms` : ''}
          </div>
        )}
      </div>

      {/* WEAPONS LIST (Customizable via HUD Editor) */}
      {weaponsCfg.visible && (
        <div
          style={hudPosStyle('weapons')}
          className="fixed flex flex-col gap-1.5"
        >
          {hud.weapons.map(w => (
            <div key={w.id} className="drg-hud-panel rounded-md px-2 py-1 flex items-center gap-2 min-w-[112px]">
              <WeaponSvg
                weapon={{ ...w, range: 'Średni', rangeVal: 12, dmg: 1, cd: 1, speed: 1, count: 1, spread: 0, type: 'bullet', desc: '' }}
                className="w-12 h-5 shrink-0"
              />
              <div className="flex flex-col leading-none">
                <span className="font-mono-num text-[11px] font-bold text-amber-300">P{w.level}</span>
                <span className="text-[9px] text-stone-400 uppercase">{w.element.slice(0, 3)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* RADAR MINIMAP (Customizable via HUD Editor; canvas stays mounted for engine) */}
      <div
        style={hudPosStyle('minimap')}
        className={`fixed drg-hud-panel rounded-full p-1 ${minimapCfg.visible ? 'hidden sm:block' : 'hidden'}`}
      >
        <canvas ref={minimapRef} width={96} height={96} className="block rounded-full" />
      </div>

      {/* FLARE + BOSCO BADGE (Customizable via HUD Editor) */}
      {flareCfg.visible && (
        <div
          style={hudPosStyle('flare')}
          className="fixed pointer-events-auto flex items-center gap-2"
        >
          <button
            type="button"
            tabIndex={-1}
            disabled={hud.flareCooldown > 0}
            onClick={e => {
              e.currentTarget.blur();
              onThrowFlare();
            }}
            aria-label="Rzuć flarę (F)"
            className={`drg-hud-panel rounded-md px-2.5 py-2 flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
              hud.flareCooldown > 0 ? 'opacity-60 text-stone-400' : 'text-lime-300 hover:border-lime-400'
            }`}
          >
            <UtilityIcon kind="flare" className="w-4 h-4" />
            <span className="font-mono-num">
              {hud.flareCooldown > 0 ? `${hud.flareCooldown.toFixed(1)}s` : '[F]'}
            </span>
          </button>

          <div className="drg-hud-panel rounded-md px-2.5 py-2 text-[10px] leading-tight hidden md:block">
            <div className="text-stone-400 uppercase tracking-wider font-bold">Bosco</div>
            <div className="text-amber-300 font-bold">{hud.boscoSynergy}</div>
          </div>
        </div>
      )}

      {/* Subtle borderless desktop FPP aiming hint */}
      {isFpp && !hud.pointerLocked && !showAnalog && !hud.miningTargetLabel && (
        <p className="fixed bottom-3 left-1/2 -translate-x-1/2 text-[11px] font-semibold tracking-wider text-stone-300/80 whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] pointer-events-none">
          Kliknij lub przeciągnij: celowanie · LPM Strzał · PPM Zoom · V FPP/TPP
        </p>
      )}

      {/* Manual Touch FIRE Button — Customizable position/size/opacity & CoD Mobile drag-aim */}
      {showAnalog && fireCfg.visible && (
        <div style={hudPosStyle('fire')} className="fixed pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Strzał i celowanie"
            onPointerDown={e => {
              e.preventDefault();
              firePointerIdRef.current = e.pointerId;
              lastFirePosRef.current = { x: e.clientX, y: e.clientY };
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore unsupported capture
              }
              onTouchFire(true);
            }}
            onPointerMove={e => {
              if (firePointerIdRef.current !== e.pointerId || !isFpp) return;
              const dx = e.clientX - lastFirePosRef.current.x;
              const dy = e.clientY - lastFirePosRef.current.y;
              lastFirePosRef.current = { x: e.clientX, y: e.clientY };
              onLookDelta(dx, dy, true);
            }}
            onPointerUp={e => {
              if (firePointerIdRef.current === e.pointerId) {
                firePointerIdRef.current = null;
                onTouchFire(false);
              }
            }}
            onPointerCancel={e => {
              if (firePointerIdRef.current === e.pointerId) {
                firePointerIdRef.current = null;
                onTouchFire(false);
              }
            }}
            onLostPointerCapture={() => {
              firePointerIdRef.current = null;
              onTouchFire(false);
            }}
            className="w-20 h-20 rounded-full border-2 border-red-300/90 bg-red-600/80 active:bg-red-500 text-amber-50 font-display text-sm font-extrabold uppercase tracking-wider shadow-[0_0_22px_rgba(239,68,68,0.5)] touch-none cursor-pointer"
          >
            Strzał
          </button>
        </div>
      )}

      {/* Optional Extra HUD Button: ADS Scope Zoom (added via HUD Editor) */}
      {adsCfg.visible && (
        <div style={hudPosStyle('ads')} className="fixed pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Przybliżenie celownika ADS"
            onPointerDown={e => {
              e.preventDefault();
              adsPointerIdRef.current = e.pointerId;
              setAdsHeld(true);
              onAdsChange?.(true);
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
            }}
            onPointerUp={e => {
              if (adsPointerIdRef.current === e.pointerId) {
                adsPointerIdRef.current = null;
                setAdsHeld(false);
                onAdsChange?.(false);
              }
            }}
            onPointerCancel={e => {
              if (adsPointerIdRef.current === e.pointerId) {
                adsPointerIdRef.current = null;
                setAdsHeld(false);
                onAdsChange?.(false);
              }
            }}
            onLostPointerCapture={() => {
              adsPointerIdRef.current = null;
              setAdsHeld(false);
              onAdsChange?.(false);
            }}
            className={`w-16 h-16 rounded-full border-2 font-display text-xs font-extrabold uppercase tracking-wider touch-none cursor-pointer transition-colors ${
              adsHeld
                ? 'bg-sky-500 border-white text-white shadow-[0_0_20px_rgba(56,189,248,0.75)]'
                : 'bg-sky-700/80 border-sky-300 text-sky-50 shadow-[0_0_16px_rgba(14,165,233,0.45)]'
            }`}
          >
            ADS
          </button>
        </div>
      )}

      {/* Optional Extra HUD Button: Quick 180° Turn (added via HUD Editor) */}
      {turn180Cfg.visible && (
        <div style={hudPosStyle('turn180')} className="fixed pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Szybki obrót o 180 stopni"
            onClick={e => {
              e.currentTarget.blur();
              onQuickTurn180?.();
            }}
            className="w-14 h-14 rounded-full border-2 border-amber-300/90 bg-stone-900/85 active:bg-amber-600/80 font-mono-num text-xs font-extrabold text-amber-200 shadow-lg cursor-pointer"
          >
            180°
          </button>
        </div>
      )}

      {/* Optional Extra HUD Button: Dedicated Large Nitra Shop Button */}
      {shopBtnCfg.visible && (
        <div style={hudPosStyle('shopBtn')} className="fixed pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Szybkie otwarcie kapsuły Nitry"
            onClick={e => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className={`px-3.5 py-2 rounded-lg border-2 font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer ${
              hud.shopReady
                ? 'bg-red-700/90 border-amber-300 text-amber-100 shadow-[0_0_18px_rgba(245,158,11,0.55)]'
                : 'bg-red-950/85 border-red-400/75 text-stone-200'
            }`}
          >
            Kapsuła {hud.nitra}/{hud.nextShopNitra}
          </button>
        </div>
      )}

      {/* DASH BUTTON (Customizable via HUD Editor) */}
      {dashCfg.visible && (
        <div style={hudPosStyle('dash')} className="fixed pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            disabled={hud.dashCooldown > 0}
            onClick={e => {
              e.currentTarget.blur();
              onDash();
            }}
            aria-label="Heroiczny skok (Space)"
            className={`relative overflow-hidden rounded-lg px-4 py-2.5 border-2 font-display text-sm font-extrabold uppercase tracking-wider cursor-pointer transition-colors ${
              hud.dashCooldown > 0
                ? 'bg-black/75 border-stone-700 text-stone-400'
                : 'bg-amber-600/90 border-amber-300 text-stone-950 shadow-[0_0_20px_rgba(245,158,11,0.5)] hover:bg-amber-500'
            }`}
          >
            {hud.dashCooldown > 0 && (
              <div
                className="absolute inset-y-0 left-0 bg-amber-500/30 pointer-events-none"
                style={{
                  width: `${Math.round((1 - hud.dashCooldown / Math.max(0.1, hud.dashMaxCooldown)) * 100)}%`,
                }}
              />
            )}
            <span className="relative z-10 font-mono-num">
              {hud.dashCooldown > 0 ? `SKOK ${hud.dashCooldown.toFixed(1)}s` : 'SKOK [SPACE]'}
            </span>
          </button>
        </div>
      )}

      {!isFpp && (
        <div className="fixed bottom-3 right-32 pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Przybliż kamerę"
            onClick={e => {
              e.currentTarget.blur();
              onZoom(-0.12);
            }}
            className="drg-hud-panel w-9 h-9 rounded-md flex items-center justify-center text-stone-200 hover:text-amber-300 cursor-pointer"
          >
            <UtilityIcon kind="zoomIn" className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Oddal kamerę"
            onClick={e => {
              e.currentTarget.blur();
              onZoom(0.12);
            }}
            className="drg-hud-panel w-9 h-9 rounded-md flex items-center justify-center text-stone-200 hover:text-amber-300 cursor-pointer"
          >
            <UtilityIcon kind="zoomOut" className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Fixed Virtual Analog Joystick (only when dynamic touch stick is disabled in settings) */}
      {showAnalog && !isDynamicStick && joystickCfg.visible && (
        <div
          ref={stickRef}
          role="application"
          aria-label="Wirtualny analog sterowania"
          style={hudPosStyle('joystick')}
          onPointerDown={e => {
            activePointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore unsupported capture
            }
            updateFixedStickFromEvent(e.clientX, e.clientY);
          }}
          onPointerMove={e => {
            if (activePointerIdRef.current !== e.pointerId) return;
            updateFixedStickFromEvent(e.clientX, e.clientY);
          }}
          onPointerUp={e => {
            if (activePointerIdRef.current === e.pointerId) resetStick();
          }}
          onPointerCancel={e => {
            if (activePointerIdRef.current === e.pointerId) resetStick();
          }}
          onLostPointerCapture={resetStick}
          className="pointer-events-auto fixed w-32 h-32 rounded-full border-2 border-amber-300/60 bg-black/45 flex items-center justify-center touch-none shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
        >
          <div className="absolute inset-2 rounded-full border border-amber-200/20 pointer-events-none" />
          <div
            ref={knobRef}
            className="w-12 h-12 rounded-full bg-amber-400/85 border-2 border-amber-100 shadow-md pointer-events-none"
          />
        </div>
      )}
    </div>
  );
};
