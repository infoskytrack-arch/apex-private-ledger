import React, { useState } from 'react';
import { AppShell } from './components/AppShell';
import { AuthGate } from './components/AuthGate';
import { BrandLogo } from './components/BrandLogo';
import { CalciTab } from './components/CalciTab';
import { CollectionTab } from './components/CollectionTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeTab } from './components/HomeTab';
import { NewEntryTab } from './components/NewEntryTab';
import { SettingsTab } from './components/SettingsTab';
import { SplashScreen } from './components/SplashScreen';
import { LedgerProvider, useLedger } from './context/LedgerContext';
import { ThemeProvider } from './context/ThemeContext';
import type { NavTab } from './types/ledger';

const LedgerAppRouter: React.FC = () => {
  const { authReady, user } = useLedger();
  const [activeTab, setActiveTab] = useState<NavTab>('ledger');
  const [isNewEntryOpen, setIsNewEntryOpen] = useState(false);
  const [entryPrefill, setEntryPrefill] = useState<{
    principal?: number;
    rate?: number;
    days?: number;
  } | null>(null);

  const handleSelectTab = (tab: NavTab) => {
    setIsNewEntryOpen(false);
    setActiveTab(tab);
  };

  if (!authReady) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#121212] flex flex-col items-center justify-center p-6">
        <BrandLogo className="w-12 h-12 rounded-xl" />
        <p className="mt-4 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          Apex Private Ledger
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#94A3B8]">
          Connecting to your private ledger...
        </p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  return (
    <AppShell activeTab={activeTab} onSelectTab={handleSelectTab}>
      {isNewEntryOpen ? (
        <NewEntryTab
          prefill={entryPrefill}
          onClearPrefill={() => setEntryPrefill(null)}
          onNavigateHome={() => {
            setIsNewEntryOpen(false);
            setActiveTab('ledger');
          }}
        />
      ) : (
        <>
          {activeTab === 'ledger' && (
            <HomeTab onOpenNewEntry={() => setIsNewEntryOpen(true)} />
          )}
          {activeTab === 'collection' && <CollectionTab />}
          {activeTab === 'calci' && (
            <CalciTab
              onApplyToNewEntry={(principal, rate, days) => {
                setEntryPrefill({ principal, rate, days });
                setActiveTab('ledger');
                setIsNewEntryOpen(true);
              }}
            />
          )}
          {activeTab === 'more' && <SettingsTab />}
        </>
      )}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LedgerProvider>
          <SplashScreen />
          <LedgerAppRouter />
        </LedgerProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
