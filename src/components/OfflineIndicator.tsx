import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 left-4 right-4 md:right-auto z-40 inline-flex items-center gap-2 rounded-lg border border-[#F59E0B]/40 bg-amber-50 dark:bg-[#2A2315] px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-[#F59E0B] shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Entries are saved locally and will sync automatically when online.</span>
    </div>
  );
};
