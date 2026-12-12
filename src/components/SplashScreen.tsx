import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';

const SPLASH_HOLD_MS = 1400;
const SPLASH_FADE_MS = 280;

export const SplashScreen: React.FC = () => {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, SPLASH_HOLD_MS);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, SPLASH_HOLD_MS + SPLASH_FADE_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') {
    return null;
  }

  return (
    <div
      aria-label="Apex Private Ledger launching"
      className={`fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#121212] flex flex-col items-center justify-between px-6 py-8 pb-safe transition-opacity duration-[280ms] ease-out ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="h-6" aria-hidden="true" />

      <div className="splash-enter flex flex-col items-center text-center">
        <BrandLogo className="w-16 h-16 rounded-2xl border border-[#E2E8F0] dark:border-[#2C2C35]" />
        <h1 className="mt-4 text-xl font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
          Apex Private Ledger
        </h1>
      </div>

      <div className="pb-2 text-center">
        <p className="font-mono text-xs tracking-wide text-slate-500 dark:text-[#94A3B8]">
          Powered by SkyTrack
        </p>
      </div>
    </div>
  );
};
