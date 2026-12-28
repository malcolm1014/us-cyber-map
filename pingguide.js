/* Ping on the map: runs to real pins, sits beside them, fetches places you ask for, notices your searches,
   and coaches you toward a goal with the map's own schools, clubs, CTFs and test centers.
   Loaded after ping3d.js. Everything Ping says about a place is read from data.js, never made up. */

/* ---- Things you can send Ping to fetch ---- */
const daysTo = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const FETCH = {
  con:{ icon:'🎪', name:'The next con', on:r => r.category === 'con' && !!r.next, soon:true }, beginner:{ icon:'🐣', name:'Somewhere for beginners', on:r => r.beginner === true && ['meetup', 'maker', 'library', 'ctf'].includes(r.category) },
  club:{ icon:'🎓', name:'A student security club', on:r => r.category === 'school' && !!r.clubUrl }, ctf:{ icon:'🚩', name:'A place for CTFs', on:r => r.category === 'ctf' || (r.topics || []).includes('ctf') },
  test:{ icon:'📝', name:'A place to take a cert exam', on:r => r.category === 'testing' }, radio:{ icon:'📡', name:'Radio people', on:r => r.category === 'hamradio' }, build:{ icon:'🔧', name:'A workshop', on:r => r.category === 'maker' },
};
/* 'con', 'topic:forensics' or 'cert:securityplus' */
function fetchRule(kind){
  if (FETCH[kind]) return FETCH[kind]; const [k, v] = kind.split(':');
  return k === 'cert' ? { icon:'📝', name:CERTS[v], on:r => (r.certs || []).includes(v) } : { icon:'🔎', name:TOPICS[v], on:r => (r.topics || []).includes(v) };
}
/* The best place for the job: close by, and for cons, soon. skip holds places already shown. */
function fetchPick(kind, from, skip = new Set()){
  const f = fetchRule(kind), all = RESOURCES.filter(r => !skip.has(r) && f.on(r) && !isVague(r) && !looksInactive(r) && !isPast(r)).map(r => ({ r, d:milesTo(from, r) })).sort((a, b) => a.d - b.d);
  if (f.soon){ const near = all.filter(o => o.d <= 300).sort((a, b) => a.r.next < b.r.next ? -1 : a.r.next > b.r.next ? 1 : a.d - b.d); if (near.length) return near[0]; }
  return all[0] || null;
}
const fitText = (t, max) => t.length <= max ? t : t.slice(0, t.lastIndexOf(' ', max - 1)) + '…';
/* What Ping reports back: only things this map really says. */
function fetchWhy(o, here, kind = ''){
  const r = o.r, bits = [`${r.name}, in ${r.city}. ${o.d < 1 ? 'Right here' : `About ${plural(Math.round(o.d), 'mile')} from ${here ? 'you' : 'where you were looking'}`}.`], days = r.next ? daysTo(TODAY_YMD, r.next) : 0;
  if (o.d > 300) bits.push('That’s the closest one on the map.');
  if (r.next) bits.push(days > 0 ? `It’s ${fmtDates(r)}. ${days === 1 ? 'That’s tomorrow!' : `That’s ${days} days away.`}` : `It’s on now: ${fmtDates(r)}.`);
  else if (r.certs && r.certs.length) bits.push(`On its list: ${[...r.certs].sort((a, b) => (kind === 'cert:' + b) - (kind === 'cert:' + a)).slice(0, 3).map(c => CERTS[c]).join(', ')}${r.certs.length > 3 ? ` and ${r.certs.length - 3} more` : ''}.`);
  else if (r.when && r.when.length <= 70) bits.push(`The map says: ${r.when.replace(/[.\s]+$/, '')}.`); else if (r.clubUrl) bits.push('It has a student security club.');
  if (r.beginner) bits.push('Beginners welcome.'); return fitText(bits.join(' '), 260);
}
/* A short thought while sniffing at a pin. */
function pinRemark(r, today = TODAY_YMD){
  const d = r.next ? daysTo(today, r.next) : 0; if (r.category === 'con' && d > 0 && d < 200) return d === 1 ? 'this con is tomorrow! 🎪' : `con in ${d} days. I counted 📅`;
  if (r.clubUrl) return 'a student club lives here 🎓'; if (r.certs && r.certs.length === 1) return 'you can work on one cert here 📝'; if (r.certs && r.certs.length) return `${r.certs.length} certs on the list here 📝`;
  if (r.beginner) return 'beginners welcome. I can smell it 🐣'; return '';
}
const ballRemark = n => n > 200 ? `${n} pins in one ball. Mine 🧶` : `a ball of ${n} pins. I must bat it 🧶`;

/* ---- Noticing what you're looking for ---- */
function searchRemark(was, now){
  const cert = now.certs.find(c => !was.certs.includes(c)), topic = now.topics.find(t => !was.topics.includes(t));
  if (cert) return { kind:'cert:' + cert, cert, t:`${CERTS[cert]}! ${CERT_INFO[cert] ? CERT_INFO[cert].level + '. ' : ''}I found ${plural(now.n, 'place')} for it.` };
  if (topic) return { kind:'topic:' + topic, t:`${TOPICS[topic]}? Good nose. ${plural(now.n, 'place')} on the map.` };
  if (now.word !== was.word && now.word.length > 2) return { word:true, t:now.n ? `${now.n.toLocaleString('en-US')} found. I sniffed them all 👃` : 'nothing. I checked under the rug, too 🕳️', none:!now.n };
  return null;
}

/* ---- Coaching: a career path you choose, its next step, and somewhere real to do it ---- */
const PATH_FETCH = { defender:'topic:blueteam', ethical:'ctf', detective:'topic:forensics', signals:'radio', scholar:'club', builder:'beginner' };
/* A first cert for each path. These are the map's own cert entries. */
const PATH_CERT = { defender:'securityplus', ethical:'pentestplus', detective:'chfi', signals:'networkplus', scholar:'cc', builder:'cc' };
const coachPath = () => PATHS.find(p => p.id === Q.field.ping.goal) || null, coachStep = p => pathDone(p) ? null : p.steps.find(s => !s.ok()) || null;

/* ---- Page half: fetching ---- */
const fetched = { seen:new Set(), kind:'', id:0 };
const fetchFrom = () => suggestLoc || map.getCenter();
function pingFetch(kind, again){
  if (!again || fetched.kind !== kind){ fetched.seen = new Set(); fetched.from = fetchFrom(); } fetched.kind = kind;
  const o = fetchPick(kind, fetched.from, fetched.seen), id = ++fetched.id; if (!o){ if (pet.on) pingSay('That’s all of them. I looked everywhere.'); return; }
  fetched.seen.add(o.r); closeQuest(); map.closePopup(); pingSayEl && (pingSayEl.hidden = true); if (isMobile()) setMobileView('map');
  if (!pet.on || catPrefersStill()){ openResource(o.r); return; }
  pet.saidAt = performance.now(); pet.touched = performance.now(); flyTo([o.r._jlat, o.r._jlng], Math.max(11, Math.min(map.getZoom(), 13)), { duration:1 }); pingPin(o.r, 45000); pingCaption('on it! 💨', 2); pingNoise('mrrp');
  const t0 = performance.now(), wait = setInterval(() => {
    if (id !== fetched.id || !pet.on || questOn){ clearInterval(wait); return; } const now = performance.now(); if (now - t0 < 1400 || pet.moving && now - t0 < 7000) return; clearInterval(wait); if (document.querySelector('.leaflet-popup')) return;
    pingDo('happy', 2.2); pingSay(fetchWhy(o, !!suggestLoc, kind), [primary(miniButton('Open it', () => { pingSayEl.hidden = true; openResource(o.r); })), miniButton('Another', () => pingFetch(kind, true)), miniButton('Thanks', () => { pingSayEl.hidden = true; pingUnpin(); pingPet(); })]); pet.hushAt(25000);
  }, 120);
}
function showFetch(){
  screen('Send Ping to fetch', suggestLoc ? 'Ping looks near you first.' : 'Ping looks around the middle of your map first. Move the map, or turn on “near me”, to change that.');
  Object.entries(FETCH).forEach(([k, f]) => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${f.icon}</span><span><b>${esc(f.name)}</b></span>`, () => pingFetch(k))));
  row(miniButton('Back', showPing));
}

/* ---- Page half: visiting pins alone ---- */
/* Walk to a pin or a ball of pins that's on screen. Returns false when there's nothing close. */
function pingToPin(){
  const f = pingFree(), near = []; map.eachLayer(l => { const ball = l.getChildCount ? l.getChildCount() : 0; if (!ball && !l._data || !l.getLatLng || !l._icon) return; const p = pingScreen(l.getLatLng()); if (p.x > f.l && p.x < f.r && p.y > f.t && p.y < f.b && Math.hypot(p.x - pet.x, p.y - pet.y) < 480) near.push({ at:l.getLatLng(), r:l._data, ball }); });
  if (!near.length) return false; const o = near[Math.floor(Math.random() * near.length)]; pet.anchor = { at:o.at, until:performance.now() + 14000 };
  pet.plan = o.ball ? [['bat', 2.4], ['pounce', .85], ['look', 2]] : [['sniff', 2.2], ['look', 2.5]]; const say = o.ball ? ballRemark(o.ball) : pinRemark(o.r) || pickFrom(PLACE_THOUGHTS[o.r.category] || [''], cap.last); setTimeout(() => { if (pet.anchor && pet.anchor.at === o.at && pet.place === 'map') pingCaption(say, 4); }, 1800); return true;
}

/* ---- Page half: reacting to filters and searches ---- */
const lookNow = () => ({ certs:[...enabledCerts], topics:[...enabledTopics], word:searchTerm, n:RESOURCES.filter(visible).length });
let lookWas = lookNow(), lookTimer = 0;
{ const plain = refresh; refresh = function(){ plain(); clearTimeout(lookTimer); lookTimer = setTimeout(pingNoticeLook, 900); }; }
function pingNoticeLook(){
  const now = lookNow(), x = searchRemark(lookWas, now); lookWas = now; if (!x || !pet.on || Q.cat.quiet || questOn || giftCard || pet.toy) return;
  if (x.none){ pingRescue(); return; }
  if (x.word){ pingDo('perk', 1.8); pingCaption(x.t, 4); return; }
  pingDo('perk', 2); if (isMobile() && document.body.classList.contains('mobile-list-active')){ pingCaption(fitText(x.t, 60), 4); return; }
  pingSay(x.t, [...(now.n ? [miniButton('📍 Show me one', () => pingFetch(x.kind))] : []), ...(x.cert ? [miniButton('📝 About it', () => { pingSayEl.hidden = true; openQuest(); showCert(x.cert); })] : [])]);
}

/* ---- Page half: the coach ---- */
function showCoach(){
  const p = coachPath(), step = p && coachStep(p), due = studyDue().length; screen('Learn with Ping', `${studyGot().length} of ${STUDY_CARDS.length} study cards right so far${due ? `. ${due} ready for another look` : ''}.`);
  row(primary(miniButton('📖 Study 5 cards', () => showStudy())));
  fieldHead('Your goal');
  if (p){
    fieldNote(`${p.icon} ${p.name}. ${p.line}`); fieldNote(step ? `Step ${stepsDone(p) + 1} of ${p.steps.length}: ${step.text}.` : 'You finished this path! Pick another, or go and help someone start.');
    row(...(step ? [primary(miniButton('Do this step', STORY_GO[step.go]))] : []), miniButton('📍 Take me somewhere for it', () => pingFetch(PATH_FETCH[p.id])), miniButton(`📝 ${CERTS[PATH_CERT[p.id]]}`, () => showCert(PATH_CERT[p.id])), miniButton('Change goal', () => { delete Q.field.ping.goal; saveQuest(); showCoach(); }));
  } else { fieldNote('What would you like to become? I’ll find the next step, and a place to take it.'); row(...PATHS.map(x => miniButton(`${x.icon} ${x.name}`, () => { pingMe(); Q.field.ping.goal = x.id; saveQuest(); showCoach(); pingDo('happy', 1.6); }))); }
  fieldHead('Study by topic'); Object.entries(STUDY_SETS).forEach(([k, s]) => { const all = STUDY_CARDS.filter(c => c.set === k), n = all.filter(c => studyGot().includes(c)).length; fieldRow(`${s.icon} ${s.name}`, `${n} of ${all.length}`, n === all.length, () => showStudy(k)); });
  fieldHead('Certifications'); CERT_GROUPS.forEach(g => { fieldNote(g.label); row(...g.keys.map(c => miniButton((Q.field.certs[c] ? '✓ ' : '') + CERTS[c], () => showCert(c)))); });
  row(miniButton('Back', openField));
}
function showCert(c){
  const i = CERT_INFO[c], n = RESOURCES.filter(r => (r.certs || []).includes(c)).length; screen(CERTS[c], `${i.vendor}. ${i.level}.`);
  [['Covers', i.covers], ['Before you start', i.prereqs], ['Exam', i.format], ['Cost', i.cost], ['Renewal', i.renewal]].forEach(([k, v]) => { if (v){ const p = fieldNote(''); p.innerHTML = `<b>${k}:</b> ${esc(v)}`; } });
  fieldNote('Prices and rules change, so check the official page before you pay.'); fieldNote(n ? `${plural(n, 'place')} on this map ${n === 1 ? 'lists' : 'list'} it.` : 'No place on this map lists it. Many exams can be taken online, so look on the official page.');
  row(...(n ? [primary(miniButton('📍 Take me to one', () => pingFetch('cert:' + c)))] : []), miniButton('📖 Study', () => showStudy()), miniButton('Back', showCoach));
}
