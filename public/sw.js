const CACHE_NAME = 'resq-offline-v2';
const OFFLINE_QUEUE_KEY = 'resq-offline-emergencies';

// Files to cache for offline access
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json'
];

// Install event - cache essential files
self.addEventListener('install', (event) => {
  console.log('[ServiceWorker] Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[ServiceWorker] Caching app shell');
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  console.log('[ServiceWorker] Activating...');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[ServiceWorker] Removing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - avoid caching dev bundles; keep offline shell support
self.addEventListener('fetch', (event) => {
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // Never cache Vite dev server prebundled deps or sourcemaps.
  // Caching these can cause mismatched React bundles ("useRef" null errors).
  if (url.pathname.includes('/node_modules/.vite/') || url.pathname.endsWith('.map')) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Navigation requests: cache-first app shell, fallback to network.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('/').then((cached) => cached || fetch(event.request).catch(() => caches.match('/')))
    );
    return;
  }

  const isAsset = ['script', 'style', 'worker'].includes(event.request.destination);

  // JS/CSS: network-first to avoid stale bundles, fallback to cache offline.
  if (isAsset) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Default: cache-first, then network and cache.
  event.respondWith(
    caches.match(event.request).then((response) => {
      if (response) return response;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
        return response;
      });
    })
  );
});

// Handle messages from the main app
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'QUEUE_EMERGENCY') {
    queueOfflineEmergency(event.data.emergency);
  }
  
  if (event.data && event.data.type === 'SYNC_OFFLINE') {
    syncOfflineEmergencies();
  }
});

// Queue emergency for later submission
async function queueOfflineEmergency(emergency) {
  try {
    const db = await openIndexedDB();
    const tx = db.transaction('emergencies', 'readwrite');
    const store = tx.objectStore('emergencies');
    
    emergency.queued_at = new Date().toISOString();
    emergency.synced = false;
    
    await store.add(emergency);
    console.log('[ServiceWorker] Emergency queued for offline sync:', emergency);
    
    // Notify all clients
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'EMERGENCY_QUEUED',
        emergency: emergency
      });
    });
  } catch (error) {
    console.error('[ServiceWorker] Failed to queue emergency:', error);
  }
}

// Sync offline emergencies when back online
async function syncOfflineEmergencies() {
  console.log('[ServiceWorker] Starting offline sync...');
  
  try {
    const db = await openIndexedDB();
    const tx = db.transaction('emergencies', 'readonly');
    const store = tx.objectStore('emergencies');
    const index = store.index('synced');
    const unsynced = await index.getAll(IDBKeyRange.only(false));
    
    console.log('[ServiceWorker] Found unsynced emergencies:', unsynced.length);
    
    for (const emergency of unsynced) {
      try {
        const response = await fetch(`${self.location.origin}/api/emergencies`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(emergency)
        });
        
        if (response.ok) {
          // Mark as synced
          const updateTx = db.transaction('emergencies', 'readwrite');
          const updateStore = updateTx.objectStore('emergencies');
          emergency.synced = true;
          emergency.synced_at = new Date().toISOString();
          await updateStore.put(emergency);
          
          console.log('[ServiceWorker] Emergency synced:', emergency.id);
          
          // Notify clients
          const clients = await self.clients.matchAll();
          clients.forEach(client => {
            client.postMessage({
              type: 'EMERGENCY_SYNCED',
              emergency: emergency
            });
          });
        }
      } catch (syncError) {
        console.error('[ServiceWorker] Failed to sync emergency:', syncError);
      }
    }
  } catch (error) {
    console.error('[ServiceWorker] Sync failed:', error);
  }
}

// Open IndexedDB
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ResqOfflineDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains('emergencies')) {
        const store = db.createObjectStore('emergencies', { keyPath: 'id', autoIncrement: true });
        store.createIndex('synced', 'synced', { unique: false });
        store.createIndex('queued_at', 'queued_at', { unique: false });
      }
    };
  });
}

// Background sync when online
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-emergencies') {
    event.waitUntil(syncOfflineEmergencies());
  }
});

// Listen for online status
self.addEventListener('online', () => {
  console.log('[ServiceWorker] Back online, syncing...');
  syncOfflineEmergencies();
});
