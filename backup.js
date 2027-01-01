/* Backup codes: move progress to another phone with copy and paste, or a file. Nothing is uploaded.
   A code can come from anyone, so cleanSave() rebuilds it from checked values only. Restoring
   combines two saves and never removes progress. Loaded after conday.js and before quest.js.
   Left out on purpose: photos (too big) and the quest in progress (it holds a starting location). */
const SAVE_MAX = 400000, SAVE_UNPACKED_MAX = 4000000;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const goodDate = v => typeof v === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
const goodPlace = k => k.length <= 200 && (k.includes('|') || /^lm:[a-z0-9]+$/.test(k));
const goodKey = k => /^[a-z0-9_-]{1,40}$/i.test(k) && !(k in {});
const goodText = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
/* Keep only entries whose key passes, with values rebuilt by make (undefined drops one). */
const pick = (o, key, make, max = 10000) => { const out = {}; if (isObj(o)) Object.entries(o).slice(0, max).forEach(([k, v]) => { if (!key(k)) return; const x = make(v, k); if (x !== undefined) out[k] = x; }); return out; };
const dateOnly = v => goodDate(v) ? v : undefined, whole = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
/* Ping's own self: which cat, what you've found out about it, and what you told it. */
function cleanPing(x){
  const p = isObj(x) ? x : {}; if (!whole(p.seed, 999999) || !p.seed || !goodDate(p.born)) return {};
  return { seed:p.seed, born:p.born, seen:goodDate(p.seen) ? p.seen : p.born, knows:pick(p.knows, goodKey, dateOnly, 50), told:pick(p.told, goodKey, v => whole(v, 2) ? v : undefined, 100), ...(typeof p.goal === 'string' && goodKey(p.goal) ? { goal:p.goal } : {}) };
}
function cleanSave(x){
  const s = isObj(x) ? x : {}, f = isObj(s.field) ? s.field : {}, c = isObj(s.cat) ? s.cat : {};
  const list = v => Array.isArray(v) ? v.filter(isObj) : [], dates = o => pick(o, goodKey, dateOnly);
  return { found:pick(s.found, goodPlace, dateOnly), been:pick(s.been, goodPlace, dateOnly), wins:pick(s.wins, k => QUESTS.some(q => q.key === k), dateOnly),
    favorites:Array.isArray(s.favorites) ? s.favorites.filter(k => typeof k === 'string' && goodPlace(k)).slice(0, 10000) : [],
    cat:{ learned:dates(c.learned), said:pick(c.said, goodKey, v => v ? 1 : undefined) },
    field:{ sets:pick(f.sets, goodKey, v => v === 'earlier' ? v : dateOnly(v)), trips:dates(f.trips), paths:dates(f.paths), ...(isObj(f.paths) && !f.oldPaths ? {} : { oldPaths:1 }), certs:dates(f.certs), degrees:dates(f.degrees), solved:dates(f.solved), cases:dates(f.cases),
      stamps:pick(f.stamps, goodPlace, v => isObj(v) && goodDate(v.on) ? { on:v.on, ...(v.photo ? { photo:1 } : {}) } : undefined),
      missions:pick(f.missions, k => /^\d{1,6}:[a-z0-9]{1,20}$/i.test(k), dateOnly),
      signal:pick(f.signal, goodKey, (v, k) => { if (!isObj(v)) return undefined; const at = typeof v.at === 'string' && goodPlace(v.at) ? v.at : '', o = {}; if (k !== 'end' && !at) return undefined; if (at) o.at = at; if (goodDate(v.solved)) o.solved = v.solved; if (v.note) o.note = goodText(v.note, 280); return o; }),
      legends:pick(f.legends, goodKey, v => isObj(v) && goodDate(v.on) && LEGEND_POINTS.includes(v.pts) ? { on:v.on, pts:v.pts } : undefined),
      hints:pick(f.hints, goodKey, v => whole(v, 3) && v ? v : undefined), daily:pick(f.daily, k => goodDate(k) && k <= TODAY_YMD, () => 1),
      cards:pick(f.cards, goodPlace, v => pick(v, goodKey, dateOnly, 50)),
      people:list(f.people).filter(p => PEOPLE.some(k => k.id === p.kind) && goodDate(p.on) && goodText(p.learned, 280)).slice(0, 2000).map(p => ({ kind:p.kind, who:goodText(p.who, 60), learned:goodText(p.learned, 280), on:p.on, ...(isObj(p.next) && goodKey(goodText(p.next.what, 20)) && goodDate(p.next.by) ? { next:{ what:p.next.what, by:p.next.by, ...(goodDate(p.next.done) ? { done:p.next.done } : {}) } } : {}) })),
      moments:pick(f.moments, goodPlace, v => isObj(v) && goodDate(v.on) && goodText(v.note, 600) ? { on:v.on, note:goodText(v.note, 600), ...(whole(v.with, 3) && v.with ? { with:v.with } : {}) } : undefined), plans:pick(f.plans, goodPlace, dateOnly),
      role:(r => ({ name:goodText(r.name, 24), strength:['careful', 'kind', 'calm', 'bold'].includes(r.strength) ? r.strength : '', ends:pick(r.ends, goodKey, dateOnly, 200), habits:pick(r.habits, k => ['careful', 'kind', 'calm', 'bold'].includes(k), v => whole(v, 99999) && v ? v : undefined) }))(isObj(f.role) ? f.role : {}),
      friends:list(f.friends).filter(p => goodText(p.name, 24).trim() && [p.total, p.places, p.stamps, p.badges].every(n => whole(n, 1e7))).slice(0, 50).map(p => ({ name:goodText(p.name, 24), total:p.total, places:p.places, stamps:p.stamps, badges:p.badges })),
      name:goodText(f.name, 24), wear:goodKey(goodText(f.wear, 20)) ? f.wear : '',
      pets:pick(f.pets, k => goodDate(k) && k <= TODAY_YMD, v => whole(v, CARE_DAILY) && v ? v : undefined), finds:dates(f.finds), ping:cleanPing(f.ping),
      study:pick(f.study, goodKey, v => isObj(v) && whole(v.b, 5) && goodDate(v.on) ? { b:v.b, on:v.on } : undefined, 500) } };
}
/* Combine two clean saves. The earlier date wins, and so does the higher score. */
const firstDate = (a, b) => a === 'earlier' ? b : b === 'earlier' ? a : a < b ? a : b;
const joinBy = (a, b, both) => { const out = { ...a }; Object.entries(b).forEach(([k, v]) => { out[k] = k in out ? both(out[k], v) : v; }); return out; };
/* Two different cats can't be combined: the one you've known longest stays. What you told either one is kept. */
function mergePing(a, b){
  if (!a.seed || !b.seed) return a.seed ? a : b; const old = a.born < b.born || a.born === b.born && a.seed <= b.seed ? a : b;
  const goal = [a.goal, b.goal].filter(Boolean).sort()[0];
  return { ...(goal ? { goal } : {}), seed:old.seed, born:old.born, seen:a.seen > b.seen ? a.seen : b.seen, knows:a.seed === b.seed ? joinBy(a.knows, b.knows, firstDate) : old.knows, told:joinBy(a.told, b.told, Math.min) };
}
/* The same conversation in both saves: keep the one that got further. */
const nextRank = p => p.next ? (p.next.done ? '2' : '1') + JSON.stringify(p.next) : '0', further = (p, q) => nextRank(p) > nextRank(q);
/* Two different notes about one place are both kept. */
const joinNotes = (x, y) => x.includes(y) ? x : y.includes(x) ? y : [x, y].sort().join(' / ').slice(0, 600);
function mergeSaves(a, b){
  const d = (x, y) => joinBy(x, y, firstDate), A = a.field, B = b.field, one = (x, y) => { const m = new Map(); [...x, ...y].forEach(p => { const k = JSON.stringify([p.kind, p.who, p.learned, p.on]); if (!m.has(k) || further(p, m.get(k))) m.set(k, p); }); return [...m.values()]; };
  const worth = v => (v.solved ? 2 : 0) + (String(v.at).startsWith('lm:') ? 1 : 0);
  const pals = new Map(); [...A.friends, ...B.friends].forEach(p => { if (!pals.has(p.name) || pals.get(p.name).total < p.total) pals.set(p.name, p); });
  return { found:d(a.found, b.found), been:d(a.been, b.been), wins:d(a.wins, b.wins), favorites:[...new Set([...a.favorites, ...b.favorites])],
    cat:{ learned:d(a.cat.learned, b.cat.learned), said:{ ...a.cat.said, ...b.cat.said } },
    field:{ sets:d(A.sets, B.sets), trips:d(A.trips, B.trips), paths:d(A.paths, B.paths), ...(A.oldPaths || B.oldPaths ? { oldPaths:1 } : {}), certs:d(A.certs, B.certs), degrees:d(A.degrees, B.degrees), solved:d(A.solved, B.solved), cases:d(A.cases, B.cases), missions:d(A.missions, B.missions),
      stamps:joinBy(A.stamps, B.stamps, (x, y) => ({ on:firstDate(x.on, y.on), ...(x.photo || y.photo ? { photo:1 } : {}) })),
      signal:joinBy(A.signal, B.signal, (x, y) => { const best = worth(y) > worth(x) ? y : x, note = best.note || x.note || y.note; return note ? { ...best, note } : best; }),
      legends:joinBy(A.legends, B.legends, (x, y) => y.pts > x.pts ? y : x), hints:joinBy(A.hints, B.hints, Math.max), daily:{ ...A.daily, ...B.daily },
      cards:joinBy(A.cards, B.cards, d), moments:joinBy(A.moments, B.moments, (x, y) => ({ on:firstDate(x.on, y.on), note:joinNotes(x.note, y.note), ...(x.with || y.with ? { with:Math.max(x.with || 0, y.with || 0) } : {}) })), plans:joinBy(A.plans, B.plans, (x, y) => x > y ? x : y), role:{ name:A.role.name || B.role.name, strength:A.role.strength || B.role.strength, ends:d(A.role.ends, B.role.ends), habits:joinBy(A.role.habits, B.role.habits, Math.max) }, people:one(A.people, B.people), friends:[...pals.values()].sort((x, y) => y.total - x.total).slice(0, 50), name:A.name || B.name, wear:A.wear || B.wear,
      pets:joinBy(A.pets, B.pets, Math.max), finds:d(A.finds, B.finds), ping:mergePing(A.ping, B.ping),
      study:joinBy(A.study, B.study, (x, y) => y.b > x.b || y.b === x.b && y.on > x.on ? y : x) } };
}
/* ---- The code itself: PINGSAVE1.<Z packed, U plain>.<text>.<check>.END ---- */
const toText = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromText = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
/* Read a stream to the end, but stop if it grows past max. */
async function readAll(stream, max){
  const r = stream.getReader(), parts = []; let n = 0;
  for (;;){ const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max){ r.cancel().catch(() => {}); throw new Error('too big'); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; parts.forEach(p => { out.set(p, at); at += p.length; }); return out;
}
async function packSave(save){
  let bytes = new TextEncoder().encode(JSON.stringify(save)), kind = 'U';
  if (typeof CompressionStream !== 'undefined'){ try { bytes = await readAll(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')), SAVE_UNPACKED_MAX); kind = 'Z'; } catch(e){ /* send it unpacked */ } }
  const text = toText(bytes); return `PINGSAVE1.${kind}.${text}.${seedOf(kind + text).toString(36)}.END`;
}
/* Returns { save } or { problem }. Chat apps can add line breaks, so spaces are ignored. */
async function unpackSave(raw){
  const text = String(raw).slice(0, SAVE_MAX * 2).replace(/\s+/g, ''), at = text.indexOf('PINGSAVE1.');
  if (at < 0) return { problem:'That doesn’t look like a backup code. It starts with PINGSAVE1.' };
  const m = text.slice(at).match(/^PINGSAVE1\.([ZU])\.([\w-]+)\.([0-9a-z]+)\.END/);
  if (!m || m[2].length > SAVE_MAX || seedOf(m[1] + m[2]).toString(36) !== m[3]) return { problem:'Part of the code is missing or changed. Copy all of it, from PINGSAVE1 to END.' };
  if (m[1] === 'Z' && typeof DecompressionStream === 'undefined') return { problem:'This browser is too old to read the code. Update it, then try again.' };
  try {
    let bytes = fromText(m[2]); if (m[1] === 'Z') bytes = await readAll(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')), SAVE_UNPACKED_MAX);
    const x = JSON.parse(new TextDecoder().decode(bytes)); if (!isObj(x) || !isObj(x.field)) throw new Error('shape'); return { save:cleanSave(x) };
  } catch(e){ return { problem:'I couldn’t read that code. Make a new one on your other phone and try again.' }; }
}

/* ---- Page half ---- */
const currentSave = () => cleanSave({ ...Q, favorites:[...favorites] });
/* Put a save into the game. The quest in progress and Ping's quiet setting stay as they are. */
function useSave(s){
  Object.assign(Q, { found:s.found, been:s.been, wins:s.wins, cat:{ ...Q.cat, learned:s.cat.learned, said:s.cat.said }, field:cleanField({ ...s.field, roster:2 }) });
}
/* Work out what a save is worth by trying it on for a moment. */
function scoreOf(s){
  const keep = { ...Q }; try { useSave(s); settleMissions(); return { points:points(), badges:BADGES.filter(b => b.ok(foundRows())).length, stamps:stampCount() }; } finally { Object.assign(Q, keep); }
}
const scoreText = o => `${o.points} points, ${plural(o.stamps, 'check-in')} and ${plural(o.badges, 'badge')}`;
function keepSave(s){
  useSave(s); s.favorites.forEach(id => favorites.add(id));
  try { localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites])); } catch(e){ /* private mode */ }
  saveQuest(); renderLogbook();
}
async function showBackup(){
  screen('Back up or move', 'Your progress lives only in this browser. A backup code lets you bring it back, or move it to another phone.');
  fieldHead('Save a backup');
  fieldNote('Keep the code private, like a diary. It includes places you checked in and your notes about people. Photos and a quest you’re in the middle of aren’t included.');
  const out = document.createElement('textarea'); out.readOnly = true; out.hidden = true; out.className = 'cardtext'; out.setAttribute('aria-label', 'Your backup code');
  const buttons = row(), msg = fieldNote(''); msg.setAttribute('role', 'status'); questBody.insertBefore(out, msg);
  const say = t => { msg.textContent = t; };
  /* Make the code first, so a tap can copy it right away. Phones refuse a copy that starts too late. */
  const ready = packSave(currentSave());
  fieldHead('Bring back a backup');
  const paste = field('Paste your code', SAVE_MAX, 'textarea'), said = fieldNote(''); said.setAttribute('role', 'status');
  const check = async text => { said.className = ''; said.textContent = 'Checking…'; const r = await unpackSave(text); if (!said.isConnected) return; if (r.problem){ said.className = 'fieldmsg'; said.textContent = r.problem; return; } showRestore(r.save); };
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.txt,text/plain'; input.hidden = true; questBody.appendChild(input);
  input.onchange = async () => { const f = input.files[0]; if (!f) return; if (f.size > SAVE_MAX * 2){ said.className = 'fieldmsg'; said.textContent = 'That file is too big to be a backup.'; return; } check(await f.text()); };
  row(primary(miniButton('Check the code', () => check(paste.value))), miniButton('Open a file', () => input.click()), miniButton('Back', openField));
  const code = await ready; if (!buttons.isConnected) return;
  buttons.append(primary(miniButton('Copy my code', async () => {
    try { await navigator.clipboard.writeText(code); say('Copied. Paste it somewhere safe, like a note to yourself.'); } catch(e){ out.value = code; out.hidden = false; out.focus(); out.select(); say('Copy the text above.'); }
  })), miniButton('Save as a file', () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([code + '\n'], { type:'text/plain' })); a.href = url; a.download = `us-cyber-map-backup-${TODAY_YMD}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); say('Saved to your downloads.');
  }));
}
function showRestore(save){
  const mine = currentSave(), both = mergeSaves(mine, save);
  screen('Combine these?', 'Nothing you have here will be erased.');
  fieldHead('In the backup'); fieldNote((save.field.name ? save.field.name + ': ' : '') + scoreText(scoreOf(save)) + '.');
  fieldHead('On this phone now'); fieldNote(scoreText(scoreOf(mine)) + '.');
  fieldHead('Together'); fieldNote(scoreText(scoreOf(both)) + '.');
  fieldNote('Only use your own code. Someone else’s would mix their progress with yours.');
  row(primary(miniButton('Combine them', () => {
    const before = JSON.stringify(Q), favs = [...favorites]; keepSave(both);
    screen('All set', `You now have ${scoreText(scoreOf(currentSave()))}.`);
    row(primary(miniButton('Keep playing', openField)), miniButton('Undo', () => {
      const old = JSON.parse(before); Object.assign(Q, { ...old, field:cleanField(old.field) }); favorites.clear(); favs.forEach(id => favorites.add(id));
      try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs)); } catch(e){ /* private mode */ }
      saveQuest(); renderLogbook(); screen('Undone', 'Everything is back the way it was.'); row(primary(miniButton('Back', showBackup)));
    }));
  })), miniButton('Cancel', showBackup));
}
