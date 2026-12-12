import React from 'react';
import {
  BookOpen,
  Calculator,
  Grid2x2,
  Landmark,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { useTheme } from '../context/ThemeContext';
import type { NavTab } from '../types/ledger';
import { BrandLogo } from './BrandLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ledger', label: 'Ledger', icon: BookOpen },
  { id: 'collection', label: 'Collection', icon: Landmark },
  { id: 'calci', label: 'Calci', icon: Calculator },
  { id: 'more', label: 'More', icon: Grid2x2 },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  children,
}) => {
  const { user, logout, effectiveBusinessName } = useLedger();
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#121212] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col">
      {/* Top Header Bar: 3-zone contract with sleek Sun/Moon Theme Toggle */}
      <header className="w-full bg-white dark:bg-[#1E1E24] border-b border-[#E2E8F0] dark:border-[#2C2C35] md:sticky md:top-0 md:z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('ledger')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-400"
          >
            <BrandLogo className="w-7 h-7 md:w-8 md:h-8 rounded-lg shrink-0" />
            <span className="text-base font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] truncate max-w-[180px] sm:max-w-[260px]">
              {effectiveBusinessName}
            </span>
          </button>

          {/* Zone 2: Desktop flat 4-tab navigation */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#0F172A] text-white dark:bg-[#F8FAFC] dark:text-[#121212]'
                      : 'text-slate-600 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#25252D]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Toggle + Install + Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#16161B] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#25252D]"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              title={user?.email ? `Sign out (${user.email})` : 'Sign out'}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] rounded-lg border border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#16161B] text-xs font-medium text-slate-700 dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#25252D] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:py-7">
        {children}
      </main>

      {/* Fixed Engineer Signature Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#2C2C35] bg-white dark:bg-[#1E1E24] pb-20 md:pb-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#94A3B8]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1">
            <span className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              Apex Private Ledger
            </span>
            <span aria-hidden="true">·</span>
            <span>Private Credit &amp; Repayment Management System</span>
          </div>
          <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight whitespace-nowrap shrink-0">
            Engineered &amp; Powered by SkyTrack
          </span>
        </div>
      </footer>

      {/* Mobile Fixed 4-Tab Bottom Navigation Bar: Ledger, Collection, Calci, More */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#1E1E24]/95 backdrop-blur-md border-t border-[#E2E8F0] dark:border-[#2C2C35] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-1 ${
                  isActive
                    ? 'text-[#0F172A] dark:text-[#F8FAFC]'
                    : 'text-slate-400 dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap ${
                    isActive ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
};
