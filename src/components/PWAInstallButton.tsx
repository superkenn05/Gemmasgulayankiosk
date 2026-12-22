import {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'toolbar' | 'settings';
}

export function PWAInstallButton({variant = 'toolbar'}: PWAInstallButtonProps) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  // On the main kiosk toolbar, show directly when browser supports one-tap prompt or on iOS Safari
  if (variant === 'toolbar' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
          isInstallable
            ? 'bg-[#1F5E3B] text-white hover:bg-[#17472C]'
            : 'border border-[#DCE2D7] bg-white text-[#18221B] hover:bg-[#EFF2EC]'
        }`}
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#1F5E3B]" />
        )}
        <span>{isInstallable ? 'Install App' : isIOS ? 'Install on iPhone' : 'Install on Phone'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E2E6DC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-install-guide-title"
                  className="font-display text-lg font-bold text-[#18221B]"
                >
                  {isIOS ? 'Install on iPhone / iPad' : 'Install Sariwa POS on Phone'}
                </h3>
                <p className="mt-1 text-xs text-[#5B685E]">
                  Works offline after installation — saved prices, receipts, and balances stay on your device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="rounded-lg p-1.5 text-[#5B685E] hover:bg-[#EFF2EC] hover:text-[#18221B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#18221B]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#1F5E3B]">1.</span>
                  <span>
                    Open this app directly in <strong>Safari</strong> and tap the{' '}
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Share className="h-3.5 w-3.5 text-[#1F5E3B]" />
                      Share
                    </span>{' '}
                    button.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#1F5E3B]">2.</span>
                  <span>
                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap{' '}
                    <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#18221B]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#1F5E3B]">1.</span>
                  <span>
                    Open the standalone app link in <strong>Chrome</strong> or{' '}
                    <strong>Edge</strong> on your phone.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-[#1F5E3B]">2.</span>
                  <span>
                    Tap the browser menu (<strong>⋮</strong>) and choose{' '}
                    <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[40px] w-full rounded-xl bg-[#1F5E3B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17472C]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
