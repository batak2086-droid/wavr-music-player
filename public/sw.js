const SHELL_CACHE = 'wavr-shell-v3';
const OFFLINE_MEDIA_CACHE = 'wavr-offline-audio-v1';

async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch('/index.html', { cache: 'no-store' });
    if (res && res.ok) {
      await cache.put('/', res.clone());
      await cache.put('/index.html', res.clone());
      const html = await res.text();
      const assetUrls = new Set();
      const re = /(?:src|href)=["'](\/assets\/[^"']+)["']/g;
      let m;
      while ((m = re.exec(html)) !== null) {
        assetUrls.add(m[1]);
      }
      await Promise.all(
        [...assetUrls].map(async (u) => {
          try {
            const aRes = await fetch(u);
            if (aRes && aRes.ok) {
              await cache.put(u, aRes);
            }
          } catch {
            // Skip individual asset errors
          }
        })
      );
    }
  } catch {
    await cache.addAll(['/', '/index.html']).catch(() => {});
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precacheShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('wavr-shell-') && k !== SHELL_CACHE)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Serve saved offline album artwork directly from offline media cache
  if (url.pathname.startsWith('/offline-art/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(OFFLINE_MEDIA_CACHE);
        const hit = await cache.match(url.pathname);
        if (hit) return hit;
        return new Response('', { status: 404 });
      })()
    );
    return;
  }

  // Leave internal offline-audio cache keys, APK downloads, and sw.js alone
  if (url.pathname.startsWith('/offline-audio/')) return;
  if (url.pathname.endsWith('.apk')) return;
  if (url.pathname === '/sw.js') return;

  // 1. Navigation / index.html: Network-First for instant Live-Sync, fallback to cached shell offline!
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        try {
          const fresh = await fetch(req, { cache: 'no-store' });
          if (fresh && fresh.ok) {
            cache.put('/', fresh.clone()).catch(() => {});
            cache.put('/index.html', fresh.clone()).catch(() => {});
            // Warm newly deployed JS/CSS assets in background for seamless offline next boot
            fresh
              .clone()
              .text()
              .then((html) => {
                const re = /(?:src|href)=["'](\/assets\/[^"']+)["']/g;
                let m;
                while ((m = re.exec(html)) !== null) {
                  const assetPath = m[1];
                  cache.match(assetPath).then((exists) => {
                    if (!exists) {
                      fetch(assetPath)
                        .then((aRes) => {
                          if (aRes && aRes.ok) cache.put(assetPath, aRes).catch(() => {});
                        })
                        .catch(() => {});
                    }
                  });
                }
              })
              .catch(() => {});
          }
          return fresh;
        } catch {
          return (
            (await cache.match('/')) ||
            (await cache.match('/index.html')) ||
            new Response('<h1>wavr is offline</h1>', {
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
          );
        }
      })()
    );
    return;
  }

  // 2. Hashed static assets (/assets/*): Cache-First + save for offline!
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.match(req.url) || await cache.match(url.pathname);
        if (cached) return cached;
        try {
          const res = await fetch(req);
          if (res && res.ok) {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        } catch {
          return new Response('', { status: 504 });
        }
      })()
    );
  }
});
