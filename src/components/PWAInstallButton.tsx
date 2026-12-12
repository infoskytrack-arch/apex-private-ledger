import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0F172A] dark:border-[#F8FAFC] bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs min-h-[38px]' : 'px-4 py-2 text-sm min-h-[40px]'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#16161B] text-[#0F172A] dark:text-[#F8FAFC] font-medium hover:bg-slate-50 dark:hover:bg-[#25252D] whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-1.5 text-xs min-h-[38px]' : 'px-4 py-2 text-sm min-h-[40px]'
          }`}
        >
          <Share className="w-3.5 h-3.5" />
          Install App
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3
                  id="ios-install-title"
                  className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                >
                  Install Apex Private Ledger
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="p-1.5 text-slate-500 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Share</span> icon in your Safari toolbar.
                </li>
                <li>
                  Scroll down and select{' '}
                  <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Add to Home Screen</span>.
                </li>
                <li>
                  Tap <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Add</span> to launch like a native app with offline sync.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full h-11 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-200"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
