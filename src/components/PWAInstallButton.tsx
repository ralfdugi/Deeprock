import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const SHARED_GAME_URL = 'https://ais-pre-4nkcpdilzlko5arlt3j3wd-377801885298.europe-west2.run.app';

function getGeneratedGameUrl(): string {
  if (typeof window === 'undefined') return SHARED_GAME_URL;
  const { origin, hostname } = window.location;
  if (!origin || hostname === 'localhost' || hostname === '127.0.0.1' || origin.startsWith('capacitor://')) {
    return SHARED_GAME_URL;
  }
  return origin;
}

function buildAndroidChromeIntentUrl(url: string): string {
  const withoutProtocol = url.replace(/^https?:\/\//i, '');
  const scheme = url.startsWith('http://') ? 'http' : 'https';
  return `intent://${withoutProtocol}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const gameUrl = useMemo(() => getGeneratedGameUrl(), []);
  const chromeIntentUrl = useMemo(() => buildAndroidChromeIntentUrl(gameUrl), [gameUrl]);

  const handleOpenModal = () => {
    setCopied(false);
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(gameUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenModal}
        className="drg-btn-secondary px-3.5 py-2.5 rounded-md font-display text-base font-bold tracking-wide uppercase cursor-pointer whitespace-nowrap flex items-center gap-1.5 text-emerald-300 border-emerald-500/50 hover:border-emerald-300"
      >
        {isInstallable ? <Download className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
        Android APK
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="android-apk-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 pointer-events-auto"
        >
          <div className="drg-surface w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-lg p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-stone-700/80 pb-3 mb-4">
              <div>
                <h2 id="android-apk-title" className="font-display text-2xl font-extrabold uppercase tracking-wide text-amber-300">
                  Android APK i Google Chrome
                </h2>
                <p className="text-xs text-stone-400">Otwórz grę bezpośrednio w przeglądarce lub zainstaluj jako aplikację</p>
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

            <div className="rounded-md border border-emerald-500/40 bg-black/45 p-3.5 mb-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Wygenerowany link do gry (Google Chrome)
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={gameUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-0 truncate rounded bg-stone-900/90 border border-stone-700 px-2.5 py-1.5 text-xs font-mono text-amber-200 hover:text-amber-100 hover:border-amber-400 underline underline-offset-2"
                  title={gameUrl}
                >
                  {gameUrl}
                </a>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  aria-label="Kopiuj link do gry"
                  className="shrink-0 drg-btn-secondary px-2.5 py-1.5 rounded text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Skopiowano' : 'Kopiuj'}
                </button>
              </div>
              <a
                href={gameUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full drg-btn-primary py-2.5 px-4 rounded font-display text-base font-extrabold uppercase tracking-wide flex items-center justify-center gap-2 no-underline cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                Otwórz grę w Google Chrome
              </a>
              {isAndroid && (
                <a
                  href={chromeIntentUrl}
                  className="w-full drg-btn-secondary py-2 px-3 rounded text-xs font-bold uppercase tracking-wide flex items-center justify-center gap-1.5 text-emerald-300 border-emerald-500/40 no-underline cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Uruchom bezpośrednio w aplikacji Chrome (Android)
                </a>
              )}
            </div>

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={async () => {
                  await install();
                }}
                className="mb-4 w-full drg-btn-secondary py-2.5 px-4 rounded font-display text-base font-bold uppercase tracking-wide flex items-center justify-center gap-2 text-emerald-300 border-emerald-500/50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Zainstaluj teraz na Androidzie (PWA)
              </button>
            )}

            {isIOS ? (
              <div className="space-y-2 text-sm text-stone-200 leading-relaxed">
                <p>1. Otwórz link powyżej w przeglądarce <strong>Safari</strong> lub <strong>Chrome</strong>.</p>
                <p>2. Stuknij przycisk <strong>Udostępnij</strong> na pasku.</p>
                <p>3. Wybierz <strong>Do ekranu początkowego</strong> — ikona uruchomi grę natychmiast.</p>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm text-stone-200 leading-relaxed">
                <p>
                  <strong>Sposób 1 — Przeglądarka Google Chrome (PWA):</strong><br />
                  Kliknij link powyżej, aby otworzyć grę w <strong>Google Chrome</strong>, a następnie w menu{' '}
                  <strong>⋮</strong> wybierz <strong>„Zainstaluj aplikację”</strong> lub{' '}
                  <strong>„Dodaj do ekranu głównego”</strong>.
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
              className="mt-4 w-full drg-btn-secondary py-2 rounded font-display text-base font-bold uppercase cursor-pointer"
            >
              Zamknij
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
