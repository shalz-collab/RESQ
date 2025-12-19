import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface OfflineEmergency {
  id?: number;
  emergency_type: string;
  location_address: string;
  latitude: number;
  longitude: number;
  description?: string;
  people_affected?: number;
  reporter_name?: string;
  reporter_phone?: string;
  queued_at?: string;
  synced?: boolean;
}

export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('Back online! Syncing pending reports...');
      syncPendingEmergencies();
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast.warning('You are offline. Reports will be saved locally.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Service Worker should only run in production builds.
    // In dev (Vite), caching /node_modules/.vite/deps can cause mismatched bundles.
    if (import.meta.env.PROD) {
      registerServiceWorker();

      // Listen for service worker messages
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('message', handleSWMessage);
      }
    }

    // Check pending count on mount
    checkPendingCount();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (import.meta.env.PROD && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      }
    };
  }, []);

  const handleSWMessage = (event: MessageEvent) => {
    if (event.data.type === 'EMERGENCY_QUEUED') {
      setPendingCount(prev => prev + 1);
      toast.info('Emergency report saved offline');
    }
    if (event.data.type === 'EMERGENCY_SYNCED') {
      setPendingCount(prev => Math.max(0, prev - 1));
      toast.success('Offline report synced successfully');
    }
  };

  const registerServiceWorker = async () => {
    if (!import.meta.env.PROD) return;

    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('ServiceWorker registered:', registration.scope);
      } catch (error) {
        console.error('ServiceWorker registration failed:', error);
      }
    }
  };

  const checkPendingCount = async () => {
    try {
      const db = await openIndexedDB();
      const tx = db.transaction('emergencies', 'readonly');
      const store = tx.objectStore('emergencies');
      const index = store.index('synced');
      
      const request = index.count(IDBKeyRange.only(false));
      request.onsuccess = () => {
        setPendingCount(request.result);
      };
    } catch (error) {
      console.error('Failed to check pending count:', error);
    }
  };

  const queueEmergency = useCallback(async (emergency: OfflineEmergency): Promise<boolean> => {
    if (isOnline) {
      // Try to submit directly
      return false;
    }

    try {
      const db = await openIndexedDB();
      const tx = db.transaction('emergencies', 'readwrite');
      const store = tx.objectStore('emergencies');

      const data = {
        ...emergency,
        queued_at: new Date().toISOString(),
        synced: false,
      };

      await new Promise<void>((resolve, reject) => {
        const request = store.add(data);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });

      setPendingCount(prev => prev + 1);
      toast.success('Emergency saved offline. Will sync when back online.');
      return true;
    } catch (error) {
      console.error('Failed to queue emergency:', error);
      toast.error('Failed to save emergency offline');
      return false;
    }
  }, [isOnline]);

  const syncPendingEmergencies = useCallback(async () => {
    if (!isOnline || isSyncing) return;

    setIsSyncing(true);
    
    try {
      const db = await openIndexedDB();
      const tx = db.transaction('emergencies', 'readonly');
      const store = tx.objectStore('emergencies');
      const index = store.index('synced');
      
      const unsynced = await new Promise<OfflineEmergency[]>((resolve, reject) => {
        const request = index.getAll(IDBKeyRange.only(false));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });

      console.log('Syncing', unsynced.length, 'pending emergencies');

      for (const emergency of unsynced) {
        try {
          // Generate tracking ID
          const trackingId = 'RQ' + Math.floor(10000 + Math.random() * 90000);
          
          const { error } = await supabase.from('emergencies').insert({
            emergency_type: emergency.emergency_type as any,
            location_address: emergency.location_address,
            latitude: emergency.latitude,
            longitude: emergency.longitude,
            description: emergency.description,
            people_affected: emergency.people_affected || 1,
            reporter_name: emergency.reporter_name,
            reporter_phone: emergency.reporter_phone,
            tracking_id: trackingId,
          });

          if (!error) {
            // Mark as synced
            const updateTx = db.transaction('emergencies', 'readwrite');
            const updateStore = updateTx.objectStore('emergencies');
            
            await new Promise<void>((resolve, reject) => {
              const request = updateStore.delete(emergency.id!);
              request.onsuccess = () => resolve();
              request.onerror = () => reject(request.error);
            });

            setPendingCount(prev => Math.max(0, prev - 1));
            console.log('Synced emergency:', trackingId);
          }
        } catch (syncError) {
          console.error('Failed to sync emergency:', syncError);
        }
      }

      if (unsynced.length > 0) {
        toast.success(`Synced ${unsynced.length} offline report(s)`);
      }
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, isSyncing]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    queueEmergency,
    syncPendingEmergencies,
  };
}

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ResqOfflineDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      if (!db.objectStoreNames.contains('emergencies')) {
        const store = db.createObjectStore('emergencies', { keyPath: 'id', autoIncrement: true });
        store.createIndex('synced', 'synced', { unique: false });
        store.createIndex('queued_at', 'queued_at', { unique: false });
      }
    };
  });
}
