/*
 * NEXUS HUD — internetsiz çalışma (service worker)
 *
 * Tünelde ya da çekmeyen bölgede uygulama yine açılsın:
 * - Sayfa (HTML): önce ağ (her zaman güncel sürüm); ağ yoksa ya da 3,5 sn'de yanıt gelmezse kayıtlı kopya.
 * - /_expo/static ve /assets: dosya adları içerik özetli (hash) olduğu için doğrudan önbellekten.
 * - Diğer aynı-site dosyaları (simgeler, manifest): önbellekten, arkada güncellenir.
 * - Başka sitelere giden istekler (hava durumu) hiç önbelleğe alınmaz.
 *
 * Yeni sürümde CACHE adı değişir; eski önbellekler temizlenir.
 */
const CACHE = 'nexus-hud-v29';
const SHELL = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

/** Sayfadaki uygulama dosyalarını (JS/CSS) bul: ilk açılışta da önbelleğe girsinler */
async function shellAssets() {
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text();
    return Array.from(html.matchAll(/(?:src|href)="(\/_expo\/[^"]+)"/g)).map((m) => m[1]);
  } catch {
    return [];
  }
}

async function cacheAll(urls) {
  const c = await caches.open(CACHE);
  // Tek tek: biri başarısız olsa da diğerleri kaydedilsin
  await Promise.all(urls.map((u) => c.add(u).catch(() => {})));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    shellAssets()
      .then((assets) => cacheAll([...SHELL, ...assets]))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

// Sayfa, service worker devreye girmeden önce yüklenmiş dosyaları (yazı tipleri vb.) bildirir
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'cache' && Array.isArray(data.urls)) {
    const same = data.urls.filter((u) => {
      try {
        return new URL(u).origin === self.location.origin;
      } catch {
        return false;
      }
    });
    event.waitUntil(cacheAll(same));
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('nexus-hud-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function put(req, res) {
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
}

function withTimeout(ms, promise) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      withTimeout(3500, fetch(req))
        .then((res) => put('/', res))
        .catch(() => caches.match('/').then((hit) => hit || fetch(req))),
    );
    return;
  }

  if (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => put(req, res))
        .catch(() => hit);
      return hit || net;
    }),
  );
});
