import { WifiOff, Cloud, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useOfflineSync } from '@/hooks/useOfflineSync';

export function OfflineIndicator() {
  const { isOnline, pendingCount, isSyncing, syncPendingEmergencies } = useOfflineSync();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 z-50">
      {!isOnline ? (
        <Badge variant="destructive" className="flex items-center gap-2 px-3 py-2 text-sm">
          <WifiOff className="w-4 h-4" />
          <span>Offline Mode</span>
          {pendingCount > 0 && (
            <span className="bg-background/20 px-1.5 rounded-full text-xs">
              {pendingCount} pending
            </span>
          )}
        </Badge>
      ) : pendingCount > 0 ? (
        <Button
          onClick={syncPendingEmergencies}
          disabled={isSyncing}
          size="sm"
          className="flex items-center gap-2"
        >
          {isSyncing ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Cloud className="w-4 h-4" />
          )}
          <span>Sync {pendingCount} report(s)</span>
        </Button>
      ) : null}
    </div>
  );
}
