/* Service worker for offline support — bump CACHE_VERSION on any deploy that
   changes cached files (data.js updates especially) so the activate handler
   purges the old cache instead of stranding visitors on stale data. */
const CACHE_VERSION = 'uscm-v29';
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const TILE_CACHE = `${CACHE_VERSION}-tiles`;

const SHELL_FILES = [
  './',
  './index.html',
  './regions.js',
  './terrain.js',
  './data.js',
  './cat.js',
  './landmarks.js',
  './field.js',
  './story.js',
  './terminal.js',
  './signal.js',
  './trips.js',
  './legends.js',
  './daily.js',
  './conday.js',
  './journey.js',
  './backup.js',
  './greet.js',
  './ping3d.js',
  './pingmind.js',
  './pinglife.js',
  './pingself.js',
  './pingstudy.js',
  './pingguide.js',
  './pinghelp.js',
  './quest.js',
  './version.json',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
  './og-image.png',
];

/* Files gated by version.json: data.js (~535KB gz) and regions.js (~91KB
   gz) are large and edited often, but most visits see NO change to them.
   Blindly no-store-refetching both on every single load (the prior
   behavior) wastes ~625KB gz per visit even when nothing changed. Instead:
   fetch the tiny version.json (always no-store, ~100 bytes, so freshness
   is still guaranteed) and compare its hash against what's already in our
   OWN Cache Storage (author-controlled, not the browser's implicit HTTP
   cache — the no-store discipline below for the big files themselves is
   UNCHANGED and still what actually protects against staleness; this is
   purely a cheap skip-the-fetch gate layered on top). */
const VERSIONED_FILES = { './data.js': 'dataHash', './regions.js': 'regionsHash' };
const VERSION_CACHE_KEY = './__version_cache__';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => Promise.all(
      names
        .filter(name => name.startsWith('uscm-') && name !== SHELL_CACHE && name !== TILE_CACHE)
        .map(name => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

function isTileRequest(url){
  return url.hostname === 'server.arcgisonline.com'
    || url.hostname.endsWith('.tile.openstreetmap.org')
    || url.hostname === 'tile.openstreetmap.org';
}
function isShellRequest(url){
  if (url.origin !== self.location.origin) return false;
  const last = url.pathname.split('/').pop();
  return ['', 'index.html', 'data.js', 'cat.js', 'landmarks.js', 'field.js', 'story.js', 'terminal.js', 'signal.js', 'trips.js', 'legends.js', 'daily.js', 'conday.js', 'journey.js', 'backup.js', 'greet.js', 'ping3d.js', 'pingmind.js', 'pinglife.js', 'pingself.js', 'pingstudy.js', 'pingguide.js', 'pinghelp.js', 'quest.js', 'regions.js', 'terrain.js', 'manifest.json', 'version.json'].includes(last);
}

/* Returns the versioned-file key ('./data.js' or './regions.js') if this
   request is for one of them, else null. */
function versionedKeyFor(url){
  const last = '/' + url.pathname.split('/').pop();
  for (const key of Object.keys(VERSIONED_FILES)) {
    if (key === '.' + last) return key;
  }
  return null;
}

/* Reads the hash object we last stored for the versioned files, stashed as
   a synthetic cached Response's JSON body under VERSION_CACHE_KEY. Returns
   {} if nothing stored yet (first install, or cache was cleared). */
async function readStoredHashes(cache){
  const res = await cache.match(VERSION_CACHE_KEY);
  if (!res) return {};
  try { return await res.json(); } catch { return {}; }
}
async function writeStoredHashes(cache, hashes){
  await cache.put(VERSION_CACHE_KEY, new Response(JSON.stringify(hashes)));
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* Never cache Nominatim geocoding results — a stale "where is X" answer
     would be actively wrong, not just outdated. Let it hit the network
     directly and fail normally offline. */
  if (url.hostname === 'nominatim.openstreetmap.org') return;

  /* Map tiles: cache-first. Static imagery — safe to serve from cache
     indefinitely, and this is the main offline win (previously-viewed areas
     stay visible with no connection), updating the cache in the background
     on every hit so it doesn't go stale forever. */
  if (isTileRequest(url)){
    event.respondWith(
      caches.open(TILE_CACHE).then(async cache => {
        /* Terrain reads its tiles' pixels, which a stored opaque copy doesn't allow, so skip those. */
        const hit = await cache.match(req), cached = hit && hit.type === 'opaque' && req.mode === 'cors' ? null : hit;
        const network = fetch(req).then(res => {
          /* Tile <img> loads are browser-issued as mode:'no-cors', so even a
             CORS-friendly server (Esri's is) comes back as an opaque
             response here: type:'opaque', status:0, ok:FALSE — a plain
             `res.ok` check silently skips caching every tile, which is
             exactly what happened until this was caught in testing. Opaque
             responses are still valid to cache and replay as an <img> src,
             just not inspectable, so accept them explicitly. */
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        }).catch(() => null);
        return cached || (await network) || new Response('', { status: 504 });
      })
    );
    return;
  }

  /* App shell + data: network-first, but with {cache:'no-store'} — plain
     network-first still lets the BROWSER's own HTTP cache silently serve
     stale bytes even when this worker's own strategy intends to fetch
     fresh (the exact bug already hit and fixed on the sibling
     path-to-freedom-map site's service worker). Falls back to the cached
     copy only when the network is genuinely unreachable. */
  const versionedKey = versionedKeyFor(url);
  if (versionedKey){
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        // version.json itself is tiny — always fetch it fresh, no-store,
        // same freshness guarantee as before. If this fails, fail OPEN
        // (fall through to a normal full no-store fetch of the big file)
        // rather than risk ever serving stale data silently.
        const versionRes = await fetch('./version.json', { cache: 'no-store' });
        if (!versionRes.ok) throw new Error('version.json fetch not ok');
        const remoteHashes = await versionRes.json();
        const remoteHash = remoteHashes[VERSIONED_FILES[versionedKey]];
        const storedHashes = await readStoredHashes(cache);
        const cachedCopy = await cache.match(req);

        if (remoteHash && cachedCopy && storedHashes[versionedKey] === remoteHash) {
          // Hash matches what we already have cached — skip the big fetch.
          return cachedCopy;
        }

        // Changed (or no cached copy yet, or hash missing/unreadable):
        // do the real no-store fetch, exactly as before.
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) {
          await cache.put(req, res.clone());
          if (remoteHash) {
            const updated = Object.assign({}, storedHashes, { [versionedKey]: remoteHash });
            await writeStoredHashes(cache, updated);
          }
        }
        return res;
      } catch {
        // version.json unreachable or malformed — fail open: behave exactly
        // like the pre-existing no-store strategy, never trust a guess.
        try {
          const res = await fetch(req, { cache: 'no-store' });
          if (res && res.ok) await cache.put(req, res.clone());
          return res;
        } catch {
          const cached = await cache.match(req);
          return cached || caches.match('./index.html');
        }
      }
    })());
    return;
  }

  if (isShellRequest(url)){
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          if (res && res.ok){
            const copy = res.clone();
            caches.open(SHELL_CACHE).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  /* Everything else (icons, og-image, third-party CDN scripts/styles):
     cache-first, network fallback — static assets, fine to serve stale
     until a new service worker version replaces the whole cache bucket. */
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res && res.ok && url.origin === self.location.origin){
        const copy = res.clone();
        caches.open(SHELL_CACHE).then(cache => cache.put(req, copy));
      }
      return res;
    }).catch(() => cached))
  );
});
