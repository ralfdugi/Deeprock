import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="drg-btn-secondary px-3.5 py-2.5 rounded-md font-display text-base font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap flex items-center gap-1.5 text-emerald-300 border-emerald-500/50 hover:border-emerald-300"
      >
        {isInstallable ? <Download className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
        Android App
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 pointer-events-auto">
          <div className="drg-surface w-full max-w-md rounded-lg p-6">
            <div className="flex items-start justify-between gap-3 border-b border-stone-700/80 pb-3 mb-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-amber-300">
                  Uruchamianie na Androidzie
                </h2>
                <p className="text-xs text-stone-400">Tryb pełnoekranowej aplikacji offline (PWA)</p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Zamknij"
                className="text-stone-400 hover:text-stone-100 cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-sm text-stone-200 leading-relaxed">
                <p>1. Otwórz grę w przeglądarce <strong>Safari</strong>.</p>
                <p>2. Stuknij przycisk <strong>Udostępnij</strong> na pasku.</p>
                <p>3. Wybierz <strong>Do ekranu początkowego</strong> — ikona uruchomi grę natychmiast.</p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-stone-200 leading-relaxed">
                <p>
                  <strong>Sposób 1 — Natychmiast na telefonie (PWA):</strong><br />
                  Otwórz link gry w <strong>Chrome na Androidzie</strong>, stuknij menu <strong>⋮</strong> i wybierz{' '}
                  <strong>„Zainstaluj aplikację”</strong> lub <strong>„Dodaj do ekranu głównego”</strong>. Po stuknięciu ikony
                  gra uruchomi się od razu w trybie pełnego ekranu (również offline).
                </p>
                <p className="text-xs text-stone-400 border-t border-stone-700/70 pt-2">
                  Projekt zawiera też gotowy plik konfiguracyjny <code className="text-amber-300">capacitor.config.json</code> do
                  spakowania buildu <code className="text-amber-300">dist/</code> w plik APK na komputerze z Android SDK.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full drg-btn-primary py-2 rounded font-display text-lg font-extrabold uppercase cursor-pointer"
            >
              Rozumiem
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex items-center gap-2 rounded-md bg-amber-600/95 px-3 py-1 text-xs font-bold text-stone-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      Tryb offline — uruchomiono z pamięci podręcznej
    </div>
  );
};
