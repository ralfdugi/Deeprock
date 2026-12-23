import React from 'react';

export const TitleEmblemSvg: React.FC<{ className?: string }> = ({ className = 'w-full max-w-[440px] h-auto' }) => (
  <svg viewBox="0 0 460 112" className={className} role="img" aria-label="Deep Rock Survivor 3D">
    <defs>
      <linearGradient id="drgGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#ffe599" />
        <stop offset="48%" stopColor="#f2b238" />
        <stop offset="100%" stopColor="#b86b11" />
      </linearGradient>
    </defs>
    {/* Pickaxe diamond crest */}
    <polygon points="52,16 90,56 52,96 14,56" fill="#1a1622" stroke="#f2b238" strokeWidth="3.5" />
    <polygon points="52,25 81,56 52,87 23,56" fill="none" stroke="rgba(242,178,56,0.35)" strokeWidth="1.5" />
    <path d="M35 39 L69 73 M69 39 L35 73" stroke="#ffe599" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M29 44 Q42 30 58 34 M46 78 Q62 82 75 68" fill="none" stroke="#c98018" strokeWidth="4" strokeLinecap="round" />
    <circle cx="52" cy="56" r="6" fill="#53d1ff" stroke="#151008" strokeWidth="2" />

    {/* Typography lockup */}
    <text
      x="110"
      y="54"
      fontFamily="Barlow Condensed, sans-serif"
      fontWeight="800"
      fontSize="50"
      letterSpacing="2.5"
      fill="url(#drgGold)"
      stroke="#140d05"
      strokeWidth="5"
      paintOrder="stroke fill"
    >
      DEEP ROCK
    </text>
    <text
      x="112"
      y="89"
      fontFamily="Barlow Condensed, sans-serif"
      fontWeight="700"
      fontSize="33"
      letterSpacing="5.5"
      fill="#f4efe6"
      stroke="#140d05"
      strokeWidth="4"
      paintOrder="stroke fill"
    >
      SURVIVOR
    </text>
    <rect x="355" y="64" width="66" height="29" rx="3" fill="#f2b238" stroke="#140d05" strokeWidth="2.5" />
    <text
      x="388"
      y="86"
      textAnchor="middle"
      fontFamily="Barlow Condensed, sans-serif"
      fontWeight="800"
      fontSize="24"
      letterSpacing="1.5"
      fill="#181208"
    >
      3D
    </text>
  </svg>
);

export const OreIcon: React.FC<{ kind: 'nitra' | 'gold' | 'morkite' | 'xp'; className?: string }> = ({
  kind,
  className = 'w-5 h-5',
}) => {
  if (kind === 'nitra') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="12,2 20,8 17,21 7,21 4,8" fill="#dc2626" stroke="#1a0606" strokeWidth="2" />
        <polygon points="12,4 17,9 12,13 7,9" fill="#fca5a5" opacity="0.6" />
        <polygon points="12,13 17,9 15,19 12,19" fill="#991b1b" opacity="0.7" />
      </svg>
    );
  }
  if (kind === 'gold') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="5,17 9,7 17,6 20,14 14,20" fill="#f59e0b" stroke="#1f1404" strokeWidth="2" />
        <polygon points="9,7 17,6 13,13" fill="#fef08a" opacity="0.78" />
        <polygon points="13,13 20,14 14,20" fill="#b45309" opacity="0.7" />
      </svg>
    );
  }
  if (kind === 'morkite') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="12,2 18,9 15,22 9,22 6,9" fill="#06b6d4" stroke="#051e26" strokeWidth="2" />
        <polygon points="12,4 16,10 12,15 8,10" fill="#a5f3fc" opacity="0.75" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="12,2 19,12 12,22 5,12" fill="#38bdf8" stroke="#061926" strokeWidth="2" />
      <polygon points="12,5 16,12 12,13 8,12" fill="#e0f2fe" opacity="0.82" />
    </svg>
  );
};

export const UtilityIcon: React.FC<{
  kind: 'pause' | 'play' | 'mute' | 'unmute' | 'restart' | 'auto' | 'flare' | 'zoomIn' | 'zoomOut';
  className?: string;
}> = ({ kind, className = 'w-4 h-4' }) => {
  switch (kind) {
    case 'pause':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <rect x="6" y="4" width="4.5" height="16" rx="1" />
          <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
        </svg>
      );
    case 'play':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <polygon points="6,4 20,12 6,20" />
        </svg>
      );
    case 'mute':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11,5 6,9 2,9 2,15 6,15 11,19" fill="currentColor" stroke="none" />
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </svg>
      );
    case 'unmute':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11,5 6,9 2,9 2,15 6,15 11,19" fill="currentColor" stroke="none" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M19 5a9.5 9.5 0 0 1 0 14" />
        </svg>
      );
    case 'restart':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <polyline points="3 3 3 8 8 8" />
        </svg>
      );
    case 'auto':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="7" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <line x1="12" y1="2" x2="12" y2="6" />
          <line x1="12" y1="18" x2="12" y2="22" />
          <line x1="2" y1="12" x2="6" y2="12" />
          <line x1="18" y1="12" x2="22" y2="12" />
        </svg>
      );
    case 'flare':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" fill="#a3ff5c" stroke="#182e08" strokeWidth="1.5" />
          <line x1="12" y1="2" x2="12" y2="5.5" />
          <line x1="12" y1="18.5" x2="12" y2="22" />
          <line x1="2" y1="12" x2="5.5" y2="12" />
          <line x1="18.5" y1="12" x2="22" y2="12" />
          <line x1="5" y1="5" x2="7.5" y2="7.5" />
          <line x1="16.5" y1="16.5" x2="19" y2="19" />
          <line x1="19" y1="5" x2="16.5" y2="7.5" />
          <line x1="7.5" y1="16.5" x2="5" y2="19" />
        </svg>
      );
    case 'zoomIn':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <line x1="12" y1="6" x2="12" y2="18" />
          <line x1="6" y1="12" x2="18" y2="12" />
        </svg>
      );
    case 'zoomOut':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <line x1="6" y1="12" x2="18" y2="12" />
        </svg>
      );
  }
};
