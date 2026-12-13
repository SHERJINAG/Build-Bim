import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Monitor, Smartphone, X, CheckCircle2, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress install prompt when already running in standalone Android/System app mode
  if (isInstalled) {
    return null;
  }

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  const buttonLabel = isInstallable
    ? isAndroid
      ? 'Install Android App'
      : 'Install App'
    : 'App / System';

  const modalNode =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install Android and Desktop System Application"
          >
            <div className="w-full max-w-lg rounded-lg bg-white border border-slate-200 shadow-2xl overflow-hidden">
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img src="/icon.svg" alt="BuildBIM AI" className="w-6 h-6 rounded" />
                  <div>
                    <h3 className="text-sm font-semibold">BuildBIM AI — Android &amp; Desktop System App</h3>
                    <p className="text-[11px] text-slate-300">
                      Offline-ready Progressive Web App · Standalone Window · Full 3D Touch &amp; Mouse
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install dialog"
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3 text-xs text-slate-700">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded border border-emerald-200 bg-emerald-50/70 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                      <Smartphone className="w-4 h-4 text-emerald-700" />
                      Android App (WebAPK)
                    </div>
                    {isIOS ? (
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700">
                        <li>Tap the <strong>Share</strong> icon in Safari toolbar.</li>
                        <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                        <li>Launch BuildBIM AI full-screen from your home screen.</li>
                      </ol>
                    ) : (
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700">
                        <li>Open in <strong>Android Chrome / Edge</strong>.</li>
                        <li>Tap the browser menu <strong>(⋮)</strong> → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                        <li>Launches like a native Android APK with touch orbit, pinch zoom &amp; offline project cache.</li>
                      </ol>
                    )}
                  </div>

                  <div className="p-3 rounded border border-blue-200 bg-blue-50/70 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-blue-900">
                      <Monitor className="w-4 h-4 text-blue-700" />
                      System Version ({platform === 'macos' ? 'macOS' : platform === 'windows' ? 'Windows' : 'Desktop OS'})
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700">
                      <li>Open in <strong>Chrome, Edge, or Brave</strong> outside any embedded preview frame.</li>
                      <li>Click the <strong>Install BuildBIM AI</strong> icon in the address bar (or <strong>Menu → Apps → Install</strong>).</li>
                      <li>Pins a native standalone desktop window to Windows Start, macOS Dock, or Linux Launcher.</li>
                    </ol>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Manifest, 192/512 Maskable Icons &amp; Offline Service Worker Active
                  </div>
                  <div className="flex items-center gap-2">
                    {isInstallable && (
                      <button
                        type="button"
                        onClick={install}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded"
                      >
                        Install Now
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowGuide(false)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium rounded"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={handlePrimaryClick}
        title="Install BuildBIM AI as an Android App (WebAPK) or Desktop System Application (Windows / macOS / Linux)"
        className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
      >
        {isAndroid ? (
          <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <Download className="w-3.5 h-3.5 text-blue-600" />
        )}
        <span className="hidden sm:inline">{buttonLabel}</span>
        <span className="sm:hidden">App</span>
      </button>

      {modalNode}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-12 left-3 z-50 flex items-center gap-1.5 rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Offline Mode — Cached BIM workspace active
    </div>
  );
};
