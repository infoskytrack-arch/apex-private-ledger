import React, { useState } from 'react';
import { ShieldCheck, Cloud, FileText, Landmark, Moon, Sun } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthGate: React.FC = () => {
  const { signInWithGoogle, authError } = useLedger();
  const { isDark, toggleTheme } = useTheme();
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#121212] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col justify-between">
      <header className="w-full border-b border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <BrandLogo className="w-8 h-8 rounded-lg shrink-0" />
            <span className="text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
              Apex Private Ledger
            </span>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#16161B] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#25252D]"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] tracking-wide">
              Private Credit &amp; Repayment Management System
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-tight [text-wrap:balance]">
              High-clarity private ledger control for every credit cycle.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-[#94A3B8] leading-relaxed max-w-xl">
              Track disbursements, monitor custom due dates automatically, reconcile repayments across bank accounts, and issue amount-locked UPI QR statements from any device.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#E2E8F0] dark:border-[#2C2C35] pt-6">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] shrink-0" />
                  <span>Isolated Vault</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  Every ledger entry is isolated strictly under your personal account ID.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  <Cloud className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] shrink-0" />
                  <span>Offline Cloud Sync</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  Record entries offline and sync automatically across mobile or desktop.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  <FileText className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] shrink-0" />
                  <span>Amount-Locked QR</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  Generate crisp PDF statements with exact payable UPI QR codes.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-center">
            <div className="w-full bg-white dark:bg-[#1E1E24] border border-[#E2E8F0] dark:border-[#2C2C35] rounded-xl p-6 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                <Landmark className="w-4 h-4" />
                <span>Free Open Access · Instant Setup</span>
              </div>
              <h2 className="mt-3 text-xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Sign in to your ledger
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                Use your Google account to create or restore your private ledger immediately.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="mt-6 w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#121212] text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 flex items-center justify-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.71-2.88c-.98.66-2.23 1.06-3.57 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                </svg>
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>

              <p className="mt-4 text-xs text-slate-500 dark:text-[#94A3B8] leading-relaxed">
                Zero setup fees. Your client lists, bank accounts, and UPI settings stay private to your Google login even if you reset or change your phone.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] py-4 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
          <span>Apex Private Ledger · Private Credit &amp; Repayment Management System</span>
          <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            Engineered &amp; Powered by SkyTrack
          </span>
        </div>
      </footer>
    </div>
  );
};
