import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="bg-app-accent-ink text-white text-xs px-3 py-1 flex items-center justify-center gap-1.5 shadow-2xs transition-all">
      <WifiOff className="w-3.5 h-3.5" />
      <span>오프라인이에요. 이 기기에 저장한 내용은 연결되면 맞춰요.</span>
    </div>
  );
};
