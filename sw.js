/* Service worker: makes the map work offline and on bad connections.
   BUILD is stamped by `node scripts/gen-version.js`, which also lists every file's fingerprint in version.json.
   Run it after changing any file; GitHub's checks fail if you forget. */
const BUILD = 'd954c69bf641a0b4';
const SHELL_CACHE = `uscm-${BUILD}-shell`, TILE_CACHE = 'uscm-tiles', LIB_CACHE = 'uscm-lib-1';
const TILE_MAX = 1500, VERSION_WAIT = 5000, FILE_WAIT = 15000;

/* Every file the page needs. New page scripts go here, and nowhere else in this file. */
const SHELL_FILES = [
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
  './roleplay.js',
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
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',
  './icon-512-maskable.png',
];
/* The map library. Without it there is no map, so it is stored too. */
const LIB_FILES = [
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js',
];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

const fingerprint = async res => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
/* fetch() that gives up if the server hasn't started answering in time. */
async function fetchWithin(req, options, ms){
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try { return await fetch(req, { ...options, signal:stop.signal }); } finally { clearTimeout(timer); }
}

/* ---- Install: store one complete, matching set of files, or nothing ---- */
async function storeShell(){
  const info = await (await fetch('./version.json', { cache:'no-store' })).json();
  if (info.build !== BUILD) throw new Error('The site is being updated. The browser will try again on a later visit.');
  const older = await Promise.all((await caches.keys()).filter(n => n.startsWith('uscm-') && n.endsWith('-shell') && n !== SHELL_CACHE).map(n => caches.open(n)));
  const cache = await caches.open(SHELL_CACHE);
  try {
    await Promise.all(SHELL_FILES.map(async file => {
      const want = info.files[file];
      /* Most updates change a few files. Reuse the copies already on this device that still match. */
      for (const c of older){ const res = await c.match(file); if (res && await fingerprint(res) === want) return cache.put(file, res); }
      const res = await fetch(file, { cache:'no-cache' });
      if (!res.ok || await fingerprint(res) !== want) throw new Error('Wrong or incomplete file: ' + file);
      return cache.put(file, res);
    }));
    await cache.put('./version.json', new Response(JSON.stringify(info), { headers:{ 'Content-Type':'application/json' } }));
  } catch(e){ await caches.delete(SHELL_CACHE); throw e; }
}
/* Best effort: a blocked CDN must not stop the rest from being stored. */
async function storeLibraries(){
  const cache = await caches.open(LIB_CACHE);
  await Promise.allSettled(LIB_FILES.map(async url => { if (await cache.match(url)) return; const res = await fetchWithin(url, { mode:'cors' }, FILE_WAIT); if (res.ok) await cache.put(url, res); }));
}
self.addEventListener('install', event => event.waitUntil(Promise.all([storeShell(), storeLibraries().catch(() => {})]).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys()
  .then(names => Promise.all(names.filter(n => n.startsWith('uscm-') && ![SHELL_CACHE, TILE_CACHE, LIB_CACHE].includes(n)).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));

/* ---- The site's own files ----
   Ask the live version.json (small, never from a cache) which files changed. Unchanged files come from the stored copy,
   changed ones from the network. With no answer, the whole page comes from the stored set, so old and new never mix. */
let asked = null, askedAt = 0;
function liveFiles(){
  if (!asked || Date.now() - askedAt > 5000){
    askedAt = Date.now();
    asked = fetchWithin('./version.json', { cache:'no-store' }, VERSION_WAIT).then(r => r.ok ? r.json() : null).then(v => v && v.files || null).catch(() => null);
  }
  return asked;
}
async function serveShell(req, file){
  let stored = null, mine = {};
  try {
    const cache = await caches.open(SHELL_CACHE), v = await cache.match('./version.json');
    stored = await cache.match(file); if (v) mine = (await v.json()).files || {};
  } catch(e){ /* storage is unavailable: use the network */ }
  if (stored){
    const live = await liveFiles();
    if (!live || live[file] && live[file] === mine[file]) return stored;
  }
  try {
    const res = stored ? await fetchWithin(req.mode === 'navigate' ? req.url : req, { cache:'no-store' }, FILE_WAIT) : await fetch(req, { cache:'no-store' });
    return res.ok || !stored ? res : stored;
  } catch(e){ return stored || Response.error(); }
}
/* Which stored file a request is for, or null. "?pin=…" and the like don't matter. */
function shellFile(url){
  const home = new URL('./', self.location.href); if (url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) return null;
  const file = './' + (url.pathname.slice(home.pathname.length) || 'index.html'); return SHELL_FILES.includes(file) ? file : null;
}

/* ---- Map tiles and the library: stored copy first ---- */
const isTile = url => url.hostname === 'server.arcgisonline.com' || url.hostname === 'tile.openstreetmap.org' || url.hostname.endsWith('.tile.openstreetmap.org');
let tilePuts = 0;
/* Storing a tile again moves it to the back of the line, so the ones dropped are the longest unseen. */
async function storeTile(cache, req, res){
  try {
    await cache.put(req, res);
    if (tilePuts++ % 100 === 0){ const keys = await cache.keys(); await Promise.all(keys.slice(0, Math.max(0, keys.length - TILE_MAX)).map(k => cache.delete(k))); }
  } catch(e){ /* storage is full: the tile still shows */ }
}
async function serveTile(event){
  const req = event.request; let cache = null, stored = null;
  try { cache = await caches.open(TILE_CACHE); stored = await cache.match(req); } catch(e){ /* network only */ }
  /* Opaque responses count as several MB each against the storage limit, so only readable ones are kept. */
  const network = fetch(req).then(res => { if (res.ok && cache) event.waitUntil(storeTile(cache, req, res.clone())); return res; }).catch(() => null);
  if (stored){ event.waitUntil(network); return stored; }
  return await network || new Response('', { status:504 });
}
async function serveLibrary(req){
  let cache = null; try { cache = await caches.open(LIB_CACHE); const hit = await cache.match(req.url); if (hit) return hit; } catch(e){ /* network only */ }
  const res = await fetch(req); if (res.ok && cache) cache.put(req.url, res.clone()).catch(() => {});
  return res;
}

/* Anything not listed here, such as place searches, goes straight to the network: an old answer would be wrong. */
self.addEventListener('fetch', event => {
  const req = event.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), file = shellFile(url);
  if (file) event.respondWith(serveShell(req, file));
  else if (isTile(url)) event.respondWith(serveTile(event));
  else if (LIB_HOSTS.includes(url.hostname)) event.respondWith(serveLibrary(req));
});
