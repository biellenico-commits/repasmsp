const CACHE_NAME = 'msp-repas-v2';
const urlsToCache = [
  './',
  './index.html',
  './logo-andapei.png',
  './manifest.json'
];

// Installation
self.addEventListener('install', event => {
  console.log('[SW] Installation...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] Cache ouvert');
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

// Activation
self.addEventListener('activate', event => {
  console.log('[SW] Activation...');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Suppression ancien cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch - stratégie Cache First pour les assets, Network First pour les données
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  
  // Filtrer les requêtes non-cachables
  // 1. Extensions Chrome
  if (url.protocol === 'chrome-extension:') {
    return;
  }
  
  // 2. Méthodes non-GET (PUT, POST, DELETE, etc.)
  if (event.request.method !== 'GET') {
    return;
  }
  
  // 3. APIs externes (JSONBin, etc.)
  if (url.hostname.includes('api.jsonbin.io')) {
    return;
  }
  
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // Si trouvé dans le cache, retourner
        if (cachedResponse) {
          return cachedResponse;
        }
        
        // Sinon, fetch depuis le réseau
        return fetch(event.request)
          .then(response => {
            // Vérifier si réponse valide
            if (!response || response.status !== 200 || response.type === 'error') {
              return response;
            }
            
            // Ne mettre en cache que les ressources locales
            if (url.origin !== location.origin) {
              return response;
            }
            
            // Cloner la réponse
            const responseToCache = response.clone();
            
            // Ajouter au cache
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseToCache);
            });
            
            return response;
          })
          .catch(() => {
            // Si erreur réseau, essayer de servir depuis le cache
            return caches.match(event.request);
          });
      })
  );
});
