/* Checks that the map survives trouble: offline, slow or broken servers, half-finished updates, bad rows and damaged saves. */
const fs = require('fs'), path = require('path'), vm = require('vm'), read = f => fs.readFileSync(path.join(__dirname, '..', f));
const text = f => read(f).toString('utf8'), HOME = 'https://example.test/us-cyber-map/';
let n = 0, bad = 0; const ok = (what, yes) => { n++; if (!yes){ bad++; console.log('FAIL', what); } };

/* ---- A pretend browser for sw.js ---- */
function fakeCaches(){
  const all = new Map(), abs = k => new URL(typeof k === 'string' ? k : k.url, HOME).href;
  const open = name => { if (!all.has(name)) all.set(name, new Map()); const m = all.get(name); return {
    match:async k => { const r = m.get(abs(k)); return r && r.clone(); }, put:async (k, r) => { m.delete(abs(k)); m.set(abs(k), r); }, keys:async () => [...m.keys()], delete:async k => m.delete(abs(k)) }; };
  return { all, open:async name => open(name), keys:async () => [...all.keys()], delete:async name => all.delete(name) };
}
function worker(net, caches, wait){
  const on = {}, self = { location:{ href:HOME + 'sw.js' }, addEventListener:(k, f) => { on[k] = f; }, skipWaiting:async () => {}, clients:{ claim:async () => {} } };
  const quick = (f, ms) => setTimeout(f, wait ? 5 : ms);
  const go = (req, o = {}) => new Promise((yes, no) => { if (o.signal) o.signal.addEventListener('abort', () => no(new Error('gave up'))); Promise.resolve().then(() => net(new URL(typeof req === 'string' ? req : req.url, HOME).href, o)).then(yes, no); });
  vm.runInNewContext(text('sw.js'), { self, caches, fetch:go, URL, Response, AbortController, setTimeout:quick, clearTimeout, crypto:globalThis.crypto, Uint8Array, Date, Math, Promise, JSON, Object, console });
  const life = async k => { let p; on[k]({ waitUntil:x => { p = x; } }); await p; };
  const get = async (url, mode = 'no-cors') => { const jobs = []; let p = null; on.fetch({ request:{ method:'GET', url:new URL(url, HOME).href, mode }, respondWith:x => { p = x; }, waitUntil:x => jobs.push(x) }); const r = p && await p; await Promise.all(jobs); return r; };
  return { life, get };
}
const site = (change = {}) => async url => {
  if (!url.startsWith(HOME)) return new Response('lib', { status:200 });
  const f = url.slice(HOME.length).split('?')[0] || 'index.html'; if (f in change) return change[f]();
  return new Response(read(f));
};
const fails = async p => { try { await p; return false; } catch(e){ return true; } }, down = async () => { throw new TypeError('offline'); }, hang = () => new Promise(() => {});

(async () => {
  const caches = fakeCaches(), info = JSON.parse(text('version.json')), shell = `uscm-${info.build}-shell`; let net = site(); const sw = worker((u, o) => net(u, o), caches, true);
  caches.all.set('uscm-v29-shell', new Map()); caches.all.set('uscm-v29-tiles', new Map()); caches.all.set('another-site', new Map());
  await sw.life('install'); await sw.life('activate');
  ok('stores every file', Object.keys(info.files).every(f => caches.all.get(shell).has(new URL(f, HOME).href))); ok('stores the map library', caches.all.get('uscm-lib-1').size === 4);
  ok('clears only its own old copies', !caches.all.has('uscm-v29-shell') && !caches.all.has('uscm-v29-tiles') && caches.all.has('another-site'));
  const body = async r => r && r.status === 200 ? r.text() : 'status ' + (r && r.status);

  const everything = async label => { for (const f of Object.keys(info.files)) if (!Buffer.from(await (await sw.get(f)).arrayBuffer()).equals(read(f))) ok(label + ' ' + f, false); ok(label + ' shared link', await body(await sw.get('./?pin=abc', 'navigate')) === text('index.html')); };
  net = down; await new Promise(r => setTimeout(r, 1)); await everything('offline:');
  ok('offline: the library still loads', await body(await sw.get('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js')) === 'lib');
  for (const [label, trouble] of [['hanging server:', hang], ['server error:', async () => new Response('oops', { status:503 })], ['garbage version file:', site({ 'version.json':() => new Response('<html>') })]]){
    const c2 = fakeCaches(); let t = site(); const w = worker((u, o) => t(u, o), c2, true); await w.life('install'); t = trouble;
    ok(label + ' page', await body(await w.get('./', 'navigate')) === text('index.html')); ok(label + ' data', await body(await w.get('data.js')) === text('data.js'));
  }
  { /* A new version goes live: changed files come from the network at once, unchanged ones from the stored copy. */
    const c2 = fakeCaches(), seen = []; let t = site(); const w = worker((u, o) => { seen.push(u.slice(HOME.length)); return t(u, o); }, c2, true); await w.life('install'); seen.length = 0;
    t = site({ 'version.json':() => new Response(JSON.stringify({ ...info, files:{ ...info.files, './data.js':'changed' } })), 'data.js':() => new Response('new data') });
    ok('update: new data shows at once', await body(await w.get('data.js')) === 'new data'); ok('update: the rest is not downloaded again', await body(await w.get('quest.js')) === text('quest.js') && !seen.includes('quest.js'));
  }
  for (const [label, change] of [['damaged file', { 'story.js':() => new Response('half a fi') }], ['missing file', { 'cat.js':() => new Response('', { status:404 }) }], ['half-updated site', { 'version.json':() => new Response(JSON.stringify({ ...info, build:'x' })) }]]){
    const c2 = fakeCaches(); c2.all.set('uscm-old-shell', new Map()); const w = worker(site(change), c2, true); ok(label + ' is refused', await fails(w.life('install'))); ok(label + ' leaves the old copy alone', c2.all.has('uscm-old-shell') && !c2.all.has(shell));
  }
  { const c2 = fakeCaches(), w = worker(async u => { if (!u.startsWith(HOME)) throw new TypeError('blocked'); return site()(u); }, c2, true); ok('a blocked CDN does not stop the rest', !await fails(w.life('install')) && c2.all.has(shell)); }
  { const w = worker(down, fakeCaches(), true), r = await w.get('quest.js'); ok('nothing stored: a script fails cleanly, never as a web page', r.type === 'error'); }
  { const w = worker(site(), fakeCaches(), true); ok('place searches are never stored', await w.get('https://nominatim.openstreetmap.org/search?q=x') === null); }
  { /* Tiles */
    const c2 = fakeCaches(), w = worker(async () => new Response('t'), c2, true), tile = i => `https://server.arcgisonline.com/t/${i}`; for (let i = 0; i < 1701; i++) await w.get(tile(i));
    const kept = c2.all.get('uscm-tiles'); ok('old tiles are dropped, new ones kept', kept.size <= 1600 && kept.has(tile(1700)) && !kept.has(tile(0)));
    const full = fakeCaches(), open = full.open; full.open = async k => ({ ...await open(k), put:async () => { throw new Error('QuotaExceeded'); } }); ok('full storage still shows tiles', (await worker(async () => new Response('t'), full, true).get(tile(1))).status === 200);
  }

  /* ---- Page: bad rows, damaged saves, load order ---- */
  const html = text('index.html'), part = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j); };
  const P = {}; vm.runInNewContext(part(html, 'function dropBadRows', 'dropBadRows(RESOURCES);') + ';out.drop = dropBadRows;', { out:P, CATEGORIES:{ con:{} }, REGIONS:{ 1:{} }, console:{ warn(){} } });
  const good = { name:'A', city:'B', st:'NY', lat:40, lng:-74, category:'con', region:1 }, rows = [good, null, undefined, {}, { ...good, lat:'40' }, { ...good, lng:999 }, { ...good, category:'x' }, { ...good, region:9 }, { ...good, name:'' }, { ...good, topics:'ai' }];
  ok('bad rows are skipped, good ones stay', P.drop(rows) === 8 && rows.length === 2 && rows[0] === good && !rows[1].topics);

  const quest = text('quest.js'), code = part(quest, "const QUEST_KEY = ", '/* A few places') + part(quest, '/* The save, plus a copy', 'const foundRows =') + part(text('field.js'), 'const cleanField =', 'const stampCount');
  const boot = (store, full) => { const notes = [], out = {}, put = (k, v) => { if (full) throw new Error('QuotaExceeded'); store[k] = v; }; let heard = null;
    /* cleanField lives in an earlier file on the page, so it has to come first here too. */
    vm.runInNewContext(`const settleMissions = () => {}, renderLogbook = () => {}, oldSets = () => [];\n${part(text('field.js'), 'const cleanField =', 'const stampCount')}\n${code.slice(0, code.lastIndexOf('const cleanField ='))}\nout.Q = Q; out.save = saveQuest;`, { out, localStorage:{ getItem:k => k in store ? store[k] : null, setItem:put }, uscm:{ note:t => notes.push(t) }, window:{ addEventListener:(k, f) => { heard = f; } } });
    return { ...out, notes, hear:e => heard(e) }; };
  const save = JSON.stringify({ found:{ p:'2026-12-01' }, been:{}, wins:{}, run:null, cat:{ learned:{ a:'x' } }, field:{ name:'Zed' } });
  { const s = { uscm_quest:save }, a = boot(s); ok('a good save loads and is copied', a.Q.found.p && a.Q.field.name === 'Zed' && s.uscm_quest_last === save); }
  for (const broken of ['{"found":{"p"', 'null', '[]', '7', '"x"']){ const s = { uscm_quest:broken, uscm_quest_last:save }, a = boot(s); a.save(); ok('damaged save comes back: ' + broken, a.Q.found.p === '2026-12-01' && s.uscm_quest_damaged === broken && JSON.parse(s.uscm_quest).found.p); }
  { const a = boot({ uscm_quest:'{"found":null,"been":[],"wins":3,"run":"x","cat":null,"field":9}' }); ok('wrong shapes are repaired', [a.Q.found, a.Q.been, a.Q.wins, a.Q.cat.learned].every(v => JSON.stringify(v) === '{}') && a.Q.run === null); }
  { const a = boot({}, true); a.save(); a.save(); ok('full storage is mentioned once', a.notes.length === 1); }
  { const a = boot({ uscm_quest:save }); a.Q.run = { mine:1 }; a.hear({ key:'uscm_quest', newValue:JSON.stringify({ found:{ p:'1', q:'2' }, run:{ theirs:1 } }) }); ok('another tab’s progress is taken in', a.Q.found.q && a.Q.run.mine); a.hear({ key:'uscm_quest', newValue:'{bad' }); a.hear({ key:'uscm_quest', newValue:null }); ok('junk from another tab is ignored', !!a.Q.found.q); }

  [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].forEach((m, i) => ok(`inline script ${i + 1} parses`, (() => { try { new vm.Script(m[1]); return true; } catch(e){ console.log(e.message); return false; } })()));
  ok('the safety net loads before everything else', html.indexOf('window.uscm =') < html.indexOf('<link rel="stylesheet"') && html.indexOf('window.uscm =') < html.indexOf('<script src') && html.indexOf('uscm.started();') > html.indexOf('applyUrlState();\nrefresh();'));
  ok('CDN files carry checksums', [...html.matchAll(/<(?:script|link)[^>]*(?:cdnjs|jsdelivr)[^>]*>/g)].every(m => /integrity="sha/.test(m[0]))); ok('every stored library is one the page uses', [...text('sw.js').matchAll(/'(https:\/\/cdnjs[^']+)'/g)].every(m => html.includes(`"${m[1]}"`)));
  console.log(`robustness checks ${n} | failed ${bad}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
