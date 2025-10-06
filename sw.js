// PayBill Service Worker - PWA Support

const CACHE_NAME = 'paybill-v1';
const urlsToCache = [
  '/paybill-demos/',
  '/paybill-demos/index.html',
  '/paybill-demos/cliente.html',
  '/paybill-demos/dashboard.html',
  '/paybill-demos/manifest.json'
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('📦 PayBill cache opened');
        return cache.addAll(urlsToCache);
      })
  );
});

// Fetch event - serve from cache when offline
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // Return cached version or fetch from network
        if (response) {
          return response;
        }
        return fetch(event.request);
      }
    )
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('🗑️ Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Push notification support
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'Você tem uma nova notificação do PayBill!',
    icon: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTkyIiBoZWlnaHQ9IjE5MiIgdmlld0JveD0iMCAwIDE5MiAxOTIiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIxOTIiIGhlaWdodD0iMTkyIiByeD0iNDgiIGZpbGw9IiMxOTc2ZDIiLz4KPHN2ZyB4PSIzMiIgeT0iMzIiIHdpZHRoPSIxMjgiIGhlaWdodD0iMTI4IiB2aWV3Qm94PSIwIDAgMjQgMjQiIGZpbGw9IndoaXRlIj4KPHBhdGggZD0iTTE5IDdoLTNWNmEyLTIgMCAwIDAtMi0ySDhhMi0yIDAgMCAwLTIgMnYxSDVhMyAzIDAgMCAwLTMgM3Y4YTMgMyAwIDAgMCAzIDNoMTRhMyAzIDAgMCAwIDMtM1YxMGEzIDMgMCAwIDAtMy0zWk04IDZoOHYxSDhWNlptMyA4YTMgMyAwIDAgMS02IDAgMyAzIDAgMCAxIDYgMFptOCAwYTMgMyAwIDAgMS02IDAgMyAzIDAgMCAxIDYgMFoiLz4KPC9zdmc+Cjwvc3ZnPg==',
    badge: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNzIiIGhlaWdodD0iNzIiIHZpZXdCb3g9IjAgMCA3MiA3MiIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjcyIiBoZWlnaHQ9IjcyIiByeD0iMTYiIGZpbGw9IiMxOTc2ZDIiLz4KPHN2ZyB4PSIxMiIgeT0iMTIiIHdpZHRoPSI0OCIgaGVpZ2h0PSI0OCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJ3aGl0ZSI+CjxwYXRoIGQ9Ik0xOSA3aC0zVjZhMi0yIDAgMCAwLTItMkg4YTItMiAwIDAgMC0yIDJ2MUg1YTMgMyAwIDAgMC0zIDN2OGEzIDMgMCAwIDAgMyAzaDE0YTMgMyAwIDAgMCAzLTNWMTBhMyAzIDAgMCAwLTMtM1pNOCA2aDh2MUg4VjZabTMgOGEzIDMgMCAwIDEtNiAwIDMgMyAwIDAgMSA2IDBabTggMGEzIDMgMCAwIDEtNiAwIDMgMyAwIDAgMSA2IDBaIi8+Cjwvc3ZnPgo8L3N2Zz4=',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: '1'
    },
    actions: [
      {
        action: 'explore',
        title: 'Ver Detalhes',
        icon: '/images/checkmark.png'
      },
      {
        action: 'close',
        title: 'Fechar',
        icon: '/images/xmark.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('PayBill', options)
  );
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'explore') {
    // Open app
    event.waitUntil(
      clients.openWindow('/paybill-demos/cliente.html')
    );
  }
});