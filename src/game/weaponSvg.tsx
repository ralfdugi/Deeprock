import React from 'react';
import type { WeaponDef } from './types';

export const WeaponSvg: React.FC<{ weapon: WeaponDef; className?: string }> = ({ weapon, className = 'w-full h-14' }) => {
  const glow = weapon.element === 'Ogień' ? '#fb923c' : weapon.element === 'Lód' ? '#53d1ff' : '#f4c44e';
  const dark = '#1b1d24';
  const mid = '#474f5c';
  const light = '#a1abb8';
  const gradId = `wg-${weapon.id}`;

  switch (weapon.arch) {
    case 'shotgun':
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor={glow} />
            </linearGradient>
          </defs>
          <polygon points="10,38 48,28 56,42 20,58" fill="#6b3e1f" stroke="#2d190b" strokeWidth="1.5" />
          <rect x="48" y="24" width="82" height="18" rx="3" fill={dark} stroke={light} strokeWidth="1.2" />
          <circle cx="94" cy="48" r="14" fill={mid} stroke={glow} strokeWidth="2" />
          <circle cx="94" cy="48" r="5" fill={glow} />
          <rect x="130" y="25" width="86" height="8" rx="2" fill={`url(#${gradId})`} />
          <rect x="130" y="35" width="72" height="7" rx="2" fill={mid} />
          <rect x="68" y="14" width="26" height="8" rx="2" fill={dark} stroke={glow} strokeWidth="1.4" />
        </svg>
      );
    case 'minigun':
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <rect x="14" y="20" width="52" height="32" rx="5" fill={dark} stroke={glow} strokeWidth="1.5" />
          <rect x="66" y="18" width="46" height="36" rx="4" fill={mid} />
          <rect x="72" y="52" width="36" height="15" rx="2" fill="#7c5012" stroke="#f4c44e" strokeWidth="1.2" />
          <rect x="112" y="21" width="108" height="6" rx="2" fill={light} />
          <rect x="112" y="32" width="114" height="7" rx="2" fill={glow} />
          <rect x="112" y="44" width="108" height="6" rx="2" fill={light} />
        </svg>
      );
    case 'sniper':
    case 'railgun':
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <polygon points="8,36 52,27 56,41 16,54" fill={dark} stroke={mid} strokeWidth="1.5" />
          <rect x="52" y="25" width="72" height="16" rx="2" fill={mid} />
          <rect x="60" y="10" width="54" height="9" rx="3" fill={dark} stroke={glow} strokeWidth="1.5" />
          <rect x="124" y="26" width="104" height="6" rx="1" fill={light} />
          <rect x="124" y="34" width="98" height="5" rx="1" fill={glow} />
        </svg>
      );
    case 'flamer':
    case 'cryo':
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <rect x="24" y="38" width="60" height="20" rx="9" fill={glow} opacity="0.88" stroke="#fff" strokeWidth="1.2" />
          <rect x="30" y="18" width="54" height="18" rx="7" fill={dark} stroke={light} strokeWidth="1.2" />
          <rect x="84" y="22" width="82" height="22" rx="4" fill={mid} />
          <polygon points="166,24 208,16 208,50 166,42" fill={dark} stroke={glow} strokeWidth="2" />
          <circle cx="215" cy="33" r="6" fill={glow} />
        </svg>
      );
    case 'launcher':
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <rect x="20" y="18" width="180" height="32" rx="6" fill={dark} stroke={mid} strokeWidth="2" />
          <rect x="48" y="22" width="124" height="24" rx="3" fill={mid} />
          <rect x="156" y="18" width="18" height="32" fill={glow} />
          <rect x="80" y="9" width="32" height="9" rx="2" fill={glow} />
        </svg>
      );
    case 'saw':
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <rect x="24" y="26" width="110" height="20" rx="4" fill={dark} stroke={light} strokeWidth="1.4" />
          <circle cx="164" cy="36" r="24" fill={mid} stroke={glow} strokeWidth="2.5" strokeDasharray="8 5" />
          <circle cx="164" cy="36" r="8" fill={glow} />
        </svg>
      );
    default:
      return (
        <svg className={className} viewBox="0 0 240 72" aria-hidden="true">
          <polygon points="12,36 52,26 56,40 22,54" fill={dark} stroke={mid} strokeWidth="1.5" />
          <rect x="52" y="23" width="90" height="18" rx="3" fill={mid} stroke={light} strokeWidth="1" />
          <polygon points="94,41 112,41 118,62 100,62" fill={dark} stroke={glow} strokeWidth="1.5" />
          <rect x="74" y="13" width="36" height="9" rx="2" fill={dark} stroke={glow} strokeWidth="1.3" />
          <rect x="142" y="26" width="74" height="10" rx="2" fill={glow} />
        </svg>
      );
  }
};
