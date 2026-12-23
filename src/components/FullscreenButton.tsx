import React, { useEffect, useState } from 'react';

interface FullscreenButtonProps {
  onError?: (msg: string) => void;
}

export const FullscreenButton: React.FC<FullscreenButtonProps> = ({ onError }) => {
  const [isFs, setIsFs] = useState(false);

  useEffect(() => {
    const sync = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFs(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const toggle = async () => {
    try {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        else onError?.('Ta przeglądarka nie wspiera pełnego ekranu');
      }
    } catch {
      onError?.('Przeglądarka zablokowała pełny ekran — użyj F11');
    }
  };

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={e => {
        e.currentTarget.blur();
        void toggle();
      }}
      title={isFs ? 'Wyjdź z pełnego ekranu [F11]' : 'Pełny ekran [F11]'}
      aria-label={isFs ? 'Wyjdź z pełnego ekranu' : 'Włącz pełny ekran'}
      className="fixed bottom-3 right-3 z-50 pointer-events-auto drg-hud-panel h-9 px-2.5 rounded-md flex items-center gap-1.5 text-xs font-bold text-amber-200 hover:text-amber-100 hover:border-amber-400 cursor-pointer"
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {isFs ? (
          <>
            <polyline points="4 14 10 14 10 20" />
            <polyline points="20 10 14 10 14 4" />
            <line x1="14" y1="10" x2="21" y2="3" />
            <line x1="3" y1="21" x2="10" y2="14" />
          </>
        ) : (
          <>
            <polyline points="15 3 21 3 21 9" />
            <polyline points="9 21 3 21 3 15" />
            <line x1="21" y1="3" x2="14" y2="10" />
            <line x1="3" y1="21" x2="10" y2="14" />
          </>
        )}
      </svg>
      <span className="hidden sm:inline">{isFs ? 'Okno' : 'Pełny ekran'}</span>
    </button>
  );
};
