/* ============ QUEST MODE ============
   A walkthrough of the real map, played like a game: pick a quest, a style and
   a starting place, then choose between "doors". Each door is a real entry with
   its name hidden until you open it. Everything is worked out in the browser
   from data.js; progress lives only in this browser's localStorage.
   Loaded after the main script in index.html and uses its helpers. */
const QUESTS = [
  { key:'con', icon:'🎪', name:'Road to the big con', line:'From a local meetup to a major hacker con in six stops.', steps:[
    { t:'Find your people', d:'Every con-goer starts with a local group.', cats:['meetup'] },
    { t:'Build something', d:'Pick up a skill you can show around.', cats:['maker', 'library'] },
    { t:'Test yourself', d:'Try a competition or a certification.', cats:['ctf', 'testing'] },
    { t:'Your first con', d:'Start close to home.', cats:['con'] },
    { t:'Follow the connection', d:'One con leads to the next.', cats:['con'] },
    { t:'The main event', d:'A headline con, or a week with several.', cats:['con'], big:true } ] },
  { key:'school', icon:'🎓', name:'Campus quest', line:'Tour cyber schools, and see what is around each one.', steps:[
    { t:'The spark', d:'Somewhere beginners can try things.', cats:['library', 'youth'] },
    { t:'First campus', d:'See what a cyber program looks like.', cats:['school'] },
    { t:'Life outside class', d:'Where do students go to build and meet people?', cats:['maker', 'meetup'] },
    { t:'A different campus', d:'Compare it with somewhere else.', cats:['school'] },
    { t:'Prove it', d:'Turn study into something you can show.', cats:['testing', 'ctf'] },
    { t:'Dream campus', d:'One more. Think big.', cats:['school'] } ] },
  { key:'season', icon:'🗓️', name:'Con season', line:'Plan five cons in date order: a trip you could really take.', steps:[
    { t:'Season opener', d:'Something coming up in the next few months.', cats:['con'], dated:true },
    { t:'Keep it rolling', d:'Every con here starts after your last one ends.', cats:['con'], dated:true },
    { t:'Midseason', d:'Try somewhere you have never been.', cats:['con'], dated:true },
    { t:'The long haul', d:'You know the hallway track by now.', cats:['con'], dated:true },
    { t:'Season finale', d:'Last one. Then add them all to your calendar.', cats:['con'], dated:true } ] },
  { key:'open', icon:'🧭', name:'Open world', line:'No script. Wander the whole map for as long as you like.', steps:null },
];
const STYLES = [
  { key:'breaker', icon:'🔓', name:'Breaker', line:'Red team, CTFs, locks', topics:['redteam', 'ctf', 'physical', 'malware', 'socialengineering'], re:/red team|offens|pentest|capture the flag|\bctf|lock ?pick|exploit/i },
  { key:'defender', icon:'🛡️', name:'Defender', line:'Blue team, forensics, cloud', topics:['blueteam', 'forensics', 'cloud', 'ics'], re:/defen[cs]|forensic|incident|blue team|cloud/i },
  { key:'builder', icon:'🔧', name:'Builder', line:'Hardware, robots, 3D printing', topics:['iot', 'ai'], re:/electronic|hardware|3d print|solder|robot|laser|arduino/i },
  { key:'signal', icon:'📡', name:'Signal chaser', line:'Radio, SDR, wireless', topics:['radio'], re:/\bradio|\bsdr\b|wireless|antenna/i, extra:{ meetup:'hamradio', maker:'hamradio' } },
  { key:'scholar', icon:'📚', name:'Scholar', line:'Research, classes, student groups', topics:['research', 'crypto', 'privacy', 'policy'], re:/research|student|scholar|doctoral|\bcae\b/i },
  { key:'career', icon:'🚀', name:'Career jumper', line:'Certifications, hiring, startups', topics:['hiring', 'policy'], re:/certif|career|\bjobs?\b|hiring|networking|professional/i },
];
const QUEST_KEY = 'uscm_quest';
/* A few places are listed under two categories with one id. The first listing wins. */
const byId = new Map([...RESOURCES].reverse().map(r => [resourceId(r), r]));
/* The save, plus a copy from the last time it opened fine. If the save is ever damaged, the copy steps in
   and the damaged text is set aside instead of being written over. */
const QUEST_LAST = QUEST_KEY + '_last', QUEST_DAMAGED = QUEST_KEY + '_damaged';
const plainObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function parseQuest(text){
  let x; try { x = JSON.parse(text || ''); } catch(e){ return null; }
  if (!plainObj(x)) return null;
  const o = v => plainObj(v) ? v : {}, c = o(x.cat);
  return { ...x, found:o(x.found), been:o(x.been), wins:o(x.wins), run:plainObj(x.run) ? x.run : null, cat:{ quiet:false, ...c, learned:o(c.learned), said:o(c.said) }, field:cleanField(x.field) };
}
const Q = (() => {
  const get = k => { try { return localStorage.getItem(k); } catch(e){ return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch(e){ /* full or private */ } };
  const text = get(QUEST_KEY), good = parseQuest(text);
  if (good) put(QUEST_LAST, text); else if (text) put(QUEST_DAMAGED, text);
  return good || parseQuest(get(QUEST_LAST)) || { found:{}, been:{}, wins:{}, run:null, cat:{ learned:{}, said:{}, quiet:false }, field:cleanField() };
})();
let saveWarned = false;
function saveQuest(){
  settleMissions();
  try { localStorage.setItem(QUEST_KEY, JSON.stringify(Q)); saveWarned = false; }
  catch(e){ /* full or private mode: progress lasts for this visit only, so say so once */
    if (!saveWarned && typeof uscm !== 'undefined') uscm.note('This browser isn’t saving your progress. Make a backup code before you close the page.');
    saveWarned = true;
  }
}
/* Progress made in another tab: take it in, so this tab can't write over it. The quest open here stays. */
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', e => {
  const theirs = e.key === QUEST_KEY && parseQuest(e.newValue); if (!theirs) return;
  Object.assign(Q, theirs, { run:Q.run }); renderLogbook();
});
const foundRows = () => Object.keys(Q.found).map(id => byId.get(id)).filter(Boolean);
const beenRows = () => Object.keys(Q.been).map(id => byId.get(id)).filter(Boolean);
const uniq = list => new Set(list).size;

const BADGES = [
  { icon:'👣', name:'First steps', how:'Discover 1 place', ok:f => f.length >= 1 },
  { icon:'🧩', name:'All-rounder', how:'Discover 6 kinds of place', ok:f => uniq(f.map(r => r.category)) >= 6 },
  { icon:'🎪', name:'Con crawler', how:'Discover 5 cons', ok:f => f.filter(r => r.category === 'con').length >= 5 },
  { icon:'🎓', name:'Campus tour', how:'Discover 5 schools', ok:f => f.filter(r => r.category === 'school').length >= 5 },
  { icon:'🗺️', name:'Ten states', how:'Discover places in 10 states', ok:f => uniq(f.map(r => r.st)) >= 10 },
  { icon:'🌎', name:'Coast to coast', how:'Discover all 5 sectors', ok:f => uniq(f.map(r => r.region)) >= 5 },
  { icon:'🔗', name:'Connected', how:'Discover every stop in a set of connected events', ok:f => TRAILS.some(x => x.rows.every(r => f.includes(r))) },
  { icon:'🏁', name:'Quest complete', how:'Finish a quest', ok:() => Object.keys(Q.wins).length >= 1 },
  { icon:'🗓️', name:'Season pass', how:'Finish the Con season quest', ok:() => !!Q.wins.season },
  { icon:'🐾', name:'Friend of Ping', how:'Learn 8 lessons from Ping', ok:() => lessonsLearned().length >= 8 },
  { icon:'🤝', name:'Good company', how:'Learn every con manners lesson', ok:() => CAT_LESSONS.every(l => l.set !== 'manners' || Q.cat.learned[l.id]) },
  { icon:'🥾', name:'Boots on the ground', how:'Visit a place in real life', ok:() => beenRows().length >= 1 || stampCount() >= 1 },
  ...FIELD_BADGES,
];
const LESSON_POINTS = 5;
const points = () => lessonsLearned().length * LESSON_POINTS + foundRows().length * 10 + beenRows().filter(r => !Q.field.stamps[resourceId(r)]).length * 50 + Object.keys(Q.wins).length * 100 + fieldPoints().total;

const scoreLine = () => `${points()} pts · ${foundRows().length} found`;

/* ---- Choosing what is behind each door ---- */
const isBig = r => !!trailOf(r) || NETWORKS.some(n => n.heads.includes(r));
const looksInactive = r => /may be inactive|not meeting yet|currently inactive|confirm (it is|the chapter is) still active/i.test((r.notes || '') + ' ' + (r.when || ''));
function styleScore(r, style){
  const topics = [r, ...(r.events || []), ...(r.talks || [])].flatMap(x => x.topics || []);
  return topics.filter(t => style.topics.includes(t)).length * 2 + (style.re.test(r.name + ' ' + (r.notes || '')) ? 2 : 0)
    + (style.key === 'career' && r.certs ? 2 : 0) + (style.key === 'signal' && r.category === 'hamradio' ? 2 : 0);
}
function linkedPlaces(r){
  const trail = trailOf(r), net = networkOf(r);
  return [...(trail ? trail.rows : []), ...(net ? net.heads : []), ...sameTrip(r)].filter((x, i, a) => x !== r && a.indexOf(x) === i);
}
function doorsFor(run){
  const quest = QUESTS.find(x => x.key === run.quest), style = STYLES.find(x => x.key === run.style);
  const step = quest.steps && quest.steps[run.stops.length];
  const here = run.stops.length ? byId.get(run.stops[run.stops.length - 1]) : null;
  const from = here || run.from;
  const cats = step ? [...step.cats, ...step.cats.map(c => (style.extra || {})[c]).filter(Boolean)] : null;
  /* Con season: each con starts after the last one ends, within about four months. */
  const last = here && here.next ? conEndYMD(here) : TODAY_YMD, DAY = 86400000;
  const fits = r => (!cats || cats.includes(r.category)) && !isVague(r) && !looksInactive(r) && !run.stops.includes(resourceId(r))
    && !(r.category === 'con' && !r.next) && !(r.next && isPast(r)) && !(step && step.big && !isBig(r)) && !(step && step.dated && r.next <= last);
  const seen = run.seen || (run.seen = {});
  let all = RESOURCES.filter(fits).map(r => ({ r, d: milesTo(from, r), s: styleScore(r, style), old: !!Q.found[resourceId(r)] }))
    /* Somewhere new beats somewhere already discovered, then closest first. */
    .sort((a, b) => a.old - b.old || a.d - b.d);
  if (step && step.dated){
    const soon = all.filter(o => (parseISO(o.r.next) - parseISO(last)) / DAY <= 120);
    if (soon.length >= 3) all = soon;
    /* Leave enough of the calendar for the steps still to come. */
    const left = quest.steps.length - run.stops.length - 1, dates = RESOURCES.filter(r => fits(r)).map(r => r.next).sort();
    const cut = dates[Math.max(0, dates.length - 1 - left * 8)], early = all.filter(o => o.r.next < cut);
    if (left && early.length >= 3) all = early;
  }
  /* A door you walked past doesn't come straight back, unless little else is left. */
  const unseen = all.filter(o => !seen[resourceId(o.r)]), pool = unseen.length >= 6 ? unseen : all;
  /* Kinds a style adds (ham clubs) only stand behind the "Your style" door. */
  const core = o => !step || step.cats.includes(o.r.category);
  const doors = [];
  const add = (kind, o) => { if (o && !doors.some(x => x.r === o.r)) doors.push({ kind, ...o }); };
  const oneOf = list => list[Math.floor(Math.random() * list.length)];
  /* Prefer a kind of place no other door has, when the step allows more than one. */
  const varied = list => {
    const left = list.filter(o => !doors.some(x => x.r === o.r)), other = left.filter(o => !doors.some(x => x.r.category === o.r.category));
    return other.length ? other : left;
  };
  if (here){
    const links = linkedPlaces(here);
    add('Connected to where you are', all.find(o => links.includes(o.r)));
  }
  const near = varied(pool.filter(o => core(o) && !(here && !step && o.r.category === here.category)));
  if (near.length) add('Close by', oneOf(near.filter(o => o.old === near[0].old && o.d <= Math.max(20, near[0].d * 1.3)).slice(0, 5)));
  const styled = varied(pool.filter(o => o.s > 0 && o.d < 600)).sort((a, b) => a.old - b.old || (b.s * 60 - b.d) - (a.s * 60 - a.d));
  if (styled.length) add('Your style', oneOf(styled.slice(0, 5)));
  const far = pool.filter(o => core(o) && !o.old && o.d > 300), farStyled = far.filter(o => o.s > 0);
  add('Wild card', oneOf(varied(farStyled.length > 5 ? farStyled : far)));
  while (doors.length < 3){ const o = varied(pool)[0] || varied(all)[0]; if (!o) break; add('Another way', o); }
  /* Keep the wild card in the final three. */
  const three = doors.length > 3 ? [...doors.slice(0, 2), doors.find(x => x.kind === 'Wild card') || doors[2]] : doors;
  const used = [];
  three.forEach(o => {
    seen[resourceId(o.r)] = 1;
    const list = cluesFor(o.r, style);
    o.clue = list.find(c => !used.includes(c)) || list[0]; used.push(o.clue);
  });
  return three;
}
function heading(a, b){
  const rad = Math.PI / 180, dl = (b.lng - a.lng) * rad;
  const y = Math.sin(dl) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(dl);
  return ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(((Math.atan2(y, x) / rad + 360) % 360) / 45) % 8];
}
/* True hints that don't give the name away, best first. */
function cluesFor(r, style){
  const out = [], notes = r.notes || '', net = networkOf(r);
  if (r.next && !isPast(r)){
    const fmt = o => parseISO(r.next).toLocaleDateString('en-US', o);
    out.push(isOngoing(r) ? 'happening right now' : trailOf(r) ? `${fmt({ month:'long', year:'numeric' })}, with another event right beside it` : 'next in ' + fmt({ month:'long', year:'numeric' }));
    out.push('starts ' + fmt({ weekday:'long', month:'long', day:'numeric' }));
  }
  if (net && net.groups.includes(r)) out.push('a local path to ' + net.heads[0].name);
  if (r.certs && r.certs.length) r.certs.forEach(c => { if (CERTS[c]) out.push('you could train for ' + CERTS[c]); });
  const topics = (r.topics || []).filter(t => TOPICS[t] && !['community', 'cfp', 'cft', 'cfv', 'ctf'].includes(t));
  [...topics.filter(t => style.topics.includes(t)), ...topics.filter(t => !style.topics.includes(t))].forEach(t => out.push('known for ' + TOPICS[t]));
  if (r.category !== 'ctf' && /\bCTF\b|capture the flag/i.test(notes)) out.push('people here play capture the flag');
  if (/3d print/i.test(notes)) out.push('there are 3D printers');
  if (/laser/i.test(notes)) out.push('there is a laser cutter');
  if (/electronic|solder/i.test(notes)) out.push('bring your soldering skills');
  if (/\bCAE\b/.test(notes)) out.push('an NSA-recognized cyber program');
  const day = (r.when || '').match(/\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?\b/);
  if (day) out.push('meets on a ' + day[1] + 'day');
  if (r.clubUrl) out.push('it has a student security club');
  if (r.beginner) out.push('good for beginners');
  if (/(^|[\s(])free (public|and open|program|class|member|event|workshop|summer|k-12|to attend)/i.test(notes)) out.push('something here is free');
  if (r.category === 'ctf' && /online/i.test((r.when || '') + r.city)) out.push('you can play from home');
  if (r.phone) out.push('you can call them');
  out.push('in ' + stateName(r.st), 'near ' + r.city);
  return out;
}

/* ---- Map layer ---- */
const questLayer = L.layerGroup().addTo(map);
const questCard = document.getElementById('questCard'), questBody = document.getElementById('questBody');
let questOn = false, questDoors = [];
function drawQuest(run, doors){
  questLayer.clearLayers();
  const stops = run.stops.map(id => byId.get(id)).filter(Boolean);
  const start = [run.from.lat, run.from.lng], path = [start, ...stops.map(r => [r.lat, r.lng])];
  L.polyline(path, { color:getCSS('--gold'), weight:3, interactive:false }).addTo(questLayer);
  const icon = (cls, text) => L.divIcon({ className:'', iconSize:[26, 26], iconAnchor:[13, 13], html:`<div class="${cls}">${text}</div>` });
  L.marker(start, { icon:icon('stopnum qstart', '⚑'), alt:'Start', title:'Start' }).addTo(questLayer);
  stops.forEach((r, i) => L.marker([r.lat, r.lng], { icon:icon('stopnum', i + 1), zIndexOffset:900, alt:`Stop ${i + 1}: ${r.name}`, title:r.name }).on('click', () => openResource(r)).addTo(questLayer));
  const here = path[path.length - 1];
  /* Ping sits just above wherever the player is standing. */
  L.marker(here, { icon:L.divIcon({ className:'', iconSize:[38, 38], iconAnchor:[19, 50], html:`<div class="catpin">${catSvg()}</div>` }), zIndexOffset:1500, alt:'Ask Ping the cat', title:'Ask Ping' }).on('click', askPing).addTo(questLayer);
  doors.forEach((o, i) => {
    L.polyline([here, [o.r.lat, o.r.lng]], { color:getCSS('--accent'), weight:2, dashArray:'3 8', opacity:.8, interactive:false }).addTo(questLayer);
    L.marker([o.r.lat, o.r.lng], { icon:icon('qdoor', '?'), zIndexOffset:1200, alt:`Door ${i + 1}`, title:`Door ${i + 1}` }).on('click', () => openDoor(o)).addTo(questLayer);
  });
  return here;
}
/* Fit points into the part of the map the panel and card don't cover. */
function fitQuest(points, maxZoom){
  const side = isMobile() ? 0 : document.getElementById('panel').getBoundingClientRect().right;
  const low = isMobile() ? questCard.offsetHeight + 24 : 40, right = isMobile() ? 24 : questCard.offsetWidth + 60;
  flyToBounds(L.latLngBounds(points), { duration:1.1, maxZoom, paddingTopLeft:[side + 34, 60], paddingBottomRight:[right, low] });
}

/* ---- Screens ---- */
function qButton(cls, html, fn){
  const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; b.onclick = fn; return b;
}
function screen(title, intro){
  questBody.innerHTML = ''; questBody.classList.remove('cat-hold');
  document.getElementById('questTitle').textContent = title;
  document.getElementById('questScore').textContent = scoreLine();
  if (intro){ const p = document.createElement('p'); p.textContent = intro; questBody.appendChild(p); }
  questCard.scrollTop = 0;
  document.getElementById('questTitle').focus({ preventScroll:true });
}
function row(...buttons){ const d = document.createElement('div'); d.className = 'btnrow'; d.append(...buttons); questBody.appendChild(d); return d; }
function openQuest(){
  if (activeLink) clearLink();
  map.closePopup(); hideLocBanner();
  if (isMobile()) setMobileView('map');
  questOn = true; questCard.hidden = false; document.body.classList.remove('greeting');
  document.body.classList.add('quest-on');
  if (Q.run && Q.run.from) showStep(); else pickQuest();
}
function closeQuest(){
  questOn = false; questCard.hidden = true; questLayer.clearLayers();
  document.body.classList.remove('quest-on', 'greeting'); renderLogbook();
}
function pickQuest(){
  questLayer.clearLayers();
  screen('Choose your quest', 'Every place you find is real. Names stay hidden until you open the door.');
  questBody.appendChild(qButton('qopt', '<span class="qi" aria-hidden="true">📍</span><span><b>Real-world game</b><span>Check in at landmarks, cons and schools. Earn points and badges.</span></span>', openField));
  QUESTS.forEach(x => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${x.icon}</span><span><b>${esc(x.name)}</b><span>${esc(x.line)}</span></span>`, () => pickStyle(x.key))));
  row(miniButton('🐾 Ask Ping', askPing));
  catOnce('welcome', { hold:true });
}
function pickStyle(quest, from){
  screen('Pick your style', 'This shapes which doors you are shown.');
  const g = document.createElement('div'); g.className = 'qgrid';
  STYLES.forEach(x => g.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${x.icon}</span><span><b>${esc(x.name)}</b><span>${esc(x.line)}</span></span>`, () => from ? startRun(quest, x.key, from) : pickPlace(quest, x.key))));
  questBody.appendChild(g);
  row(miniButton('Back', pickQuest));
  catOnce('style');
}
const stateName = k => STATES[k] ? STATES[k].name : ({ AK:'Alaska', HI:'Hawaii', PR:'Puerto Rico', DC:'Washington, DC', GU:'Guam', VI:'U.S. Virgin Islands' })[k] || k;
const startStates = () => [...new Set(RESOURCES.map(r => r.st))].filter(Boolean).sort((a, b) => stateName(a).localeCompare(stateName(b)));
/* Start at the entry nearest the middle of the state's entries, so it's always somewhere real. */
function stateStart(k){
  const rows = RESOURCES.filter(r => r.st === k), pick = rows.filter(r => !isVague(r)), use = pick.length ? pick : rows;
  const mid = { lat:use.reduce((n, r) => n + r.lat, 0) / use.length, lng:use.reduce((n, r) => n + r.lng, 0) / use.length };
  const r = use.reduce((a, b) => milesTo(mid, b) < milesTo(mid, a) ? b : a);
  return { lat:r.lat, lng:r.lng, label:stateName(k) };
}
function pickPlace(quest, style){
  screen('Where do you start?', '');
  const go = from => startRun(quest, style, from), buttons = [];
  if (suggestLoc) buttons.push(miniButton('Near ' + suggestLabel, () => go({ ...suggestLoc, label:suggestLabel })));
  else if (navigator.geolocation){
    const b = miniButton('My location', () => {
      b.textContent = 'Locating…';
      navigator.geolocation.getCurrentPosition(p => go({ lat:p.coords.latitude, lng:p.coords.longitude, label:'your location' }),
        () => { b.textContent = 'Location blocked. Pick a state'; }, { timeout:10000, maximumAge:300000 });
    });
    buttons.push(b);
  }
  buttons.push(miniButton('Surprise me', () => {
    const pool = RESOURCES.filter(r => !isVague(r)), r = pool[Math.floor(Math.random() * pool.length)];
    go({ lat:r.lat, lng:r.lng, label:r.city });
  }));
  row(...buttons);
  const label = document.createElement('label'); label.className = 'qstate'; label.textContent = 'Or start in a state ';
  const sel = document.createElement('select');
  sel.innerHTML = '<option value="">Choose…</option>' + startStates().map(k => `<option value="${k}">${esc(stateName(k))}</option>`).join('');
  sel.onchange = () => { if (!sel.value) return; go(stateStart(sel.value)); };
  label.appendChild(sel); questBody.appendChild(label);
  row(miniButton('Back', () => pickStyle(quest)));
  catOnce('place');
}
function startRun(quest, style, from){
  /* About half a mile is close enough; don't keep an exact position. */
  from = { ...from, lat:Number(from.lat.toFixed(2)), lng:Number(from.lng.toFixed(2)) };
  Q.run = { quest, style, from, stops:[] }; saveQuest(); showStep();
}
/* Any entry on the map can be the start of a wander. */
function questFrom(r){
  openQuest();
  pickStyle('open', { lat:r.lat, lng:r.lng, label:r.name });
}
function showStep(){
  const run = Q.run, quest = QUESTS.find(x => x.key === run.quest);
  if (quest.steps && run.stops.length >= quest.steps.length) return showFinish();
  const step = quest.steps ? quest.steps[run.stops.length] : { t:'Where next?', d:'Three ways to go from here.' };
  /* Coming back to a quest shows the same three doors you left. */
  const kept = (run.doors || []).map(x => ({ ...x, r:byId.get(x.id) }));
  questDoors = kept.length === 3 && kept.every(x => x.r && !(x.r.next && isPast(x.r))) ? kept : doorsFor(run);
  run.doors = questDoors.map(o => ({ id:resourceId(o.r), kind:o.kind, d:o.d, clue:o.clue })); saveQuest();
  screen(step.t, step.d);
  if (quest.steps){
    const p = document.createElement('div'); p.className = 'qprog'; p.setAttribute('role', 'img'); p.setAttribute('aria-label', `Stop ${run.stops.length + 1} of ${quest.steps.length}`);
    p.innerHTML = quest.steps.map((_, i) => `<i class="${i < run.stops.length ? 'done' : i === run.stops.length ? 'now' : ''}"></i>`).join('');
    questBody.prepend(p);
  }
  const from = run.stops.length ? byId.get(run.stops[run.stops.length - 1]) : run.from;
  questDoors.forEach(o => questBody.appendChild(qButton('qopt door', `<span class="qi" style="--cc:${CATEGORIES[o.r.category].color}" aria-hidden="true">?</span><span><b>${esc(o.kind)}</b><span>${esc(CATEGORIES[o.r.category].label)} · ${fmtMiles(o.d)}${o.d >= 1 ? ' ' + heading(from, o.r) : ''}</span><span>Clue: ${esc(o.clue)}</span></span>`, () => openDoor(o))));
  row(miniButton('Show other doors', () => { run.doors = null; showStep(); }), miniButton('🐾 Ask Ping', askPing), miniButton('Logbook', showLogbook), miniButton('New quest', () => { Q.run = null; saveQuest(); pickQuest(); }));
  /* First time out Ping explains the doors; after that, each new quest opens with the local scene. */
  if (!run.stops.length && !run.briefed && !Q.cat.quiet){
    run.briefed = 1; const local = localLines(run.from, questDoors.map(o => o.r));
    if (Q.cat.said.doors) catSay(local); else { Q.cat.said.doors = 1; catSay([...CAT_TALK.doors, ...local]); }
    saveQuest();
  }
  const here = drawQuest(run, questDoors);
  fitQuest([here, ...questDoors.map(o => [o.r.lat, o.r.lng])], 11);
}
function openDoor(o){
  const run = Q.run, r = o.r, id = resourceId(r), before = BADGES.filter(b => b.ok(foundRows())), was = progressNow();
  const isNew = !Q.found[id], newState = !run.stops.some(x => (byId.get(x) || {}).st === r.st);
  if (typeof pingDo === 'function') pingDo('wow', 1.4);
  run.stops.push(id); run.doors = null; if (isNew) Q.found[id] = TODAY_YMD;
  const quest = QUESTS.find(x => x.key === run.quest);
  if (quest.steps && run.stops.length === quest.steps.length) Q.wins[run.quest] = TODAY_YMD;
  saveQuest(); renderLogbook();
  reveal(r, isNew, BADGES.filter(b => b.ok(foundRows()) && !before.includes(b)));
  pingReward(was, BADGES.filter(b => b.ok(foundRows()) && !before.includes(b)));
  if (!Q.cat.quiet) catSay(doorLines(r, newState));
  drawQuest(run, []); fitQuest([[r.lat, r.lng]], 11);
}
function reveal(r, isNew, badges){
  screen(r.name, '');
  const id = resourceId(r), d = document.createElement('div'); d.className = 'qreveal';
  d.innerHTML = `<div class="qtag">${isNew ? 'New discovery · +10' : 'You have been past here before'}</div>
    <div class="qmeta"><span class="dot" style="background:${CATEGORIES[r.category].color}"></span>${esc(CATEGORIES[r.category].label)} · ${esc(r.city)}</div>
    ${r.when ? `<div class="qmeta">${esc(r.when)}</div>` : ''}${r.notes ? `<p class="qnotes">${esc(r.notes)}</p>` : ''}
    ${badges.map(b => `<div class="qbadge"><span aria-hidden="true">${b.icon}</span> Badge earned: <b>${esc(b.name)}</b></div>`).join('')}`;
  questBody.appendChild(d);
  const links = linkedPlaces(r);
  if (links.length){ const p = document.createElement('p'); p.textContent = `This opens a path to ${links.slice(0, 2).map(x => x.name).join(' and ')}${links.length > 2 ? ` and ${links.length - 2} more` : ''}.`; questBody.appendChild(p); }
  const save = miniButton(favorites.has(id) ? '★ Saved' : '☆ Save to My list', () => { toggleFavorite(r); save.textContent = favorites.has(id) ? '★ Saved' : '☆ Save to My list'; });
  const been = miniButton(Q.been[id] ? '✓ Been there' : 'I have been here', () => {
    if (Q.been[id]) delete Q.been[id]; else Q.been[id] = TODAY_YMD;
    saveQuest(); renderLogbook(); been.textContent = Q.been[id] ? '✓ Been there' : 'I have been here';
    document.getElementById('questScore').textContent = scoreLine();
  });
  const next = miniButton('Keep going', showStep); next.classList.add('primary');
  row(next, miniButton('🐾 Ask Ping', askPing), miniButton('Full details', () => openResource(r)), save, been);
}
function showFinish(){
  const run = Q.run, stops = run.stops.map(id => byId.get(id)).filter(Boolean);
  const total = stops.reduce((n, r, i) => n + milesTo(i ? stops[i - 1] : run.from, r), 0);
  screen('Quest complete', `${stops.length} real places, ${uniq(stops.map(r => r.st))} ${uniq(stops.map(r => r.st)) === 1 ? 'state' : 'states'}, ${fmtMiles(total)} as the crow flies. Tap any stop to look closer.`);
  stops.forEach((r, i) => { const b = stopButton(r, r.next && !isPast(r) ? r.city + ' · ' + fmtDates(r) : r.city); b.querySelector('b').prepend(`${i + 1}. `); questBody.appendChild(b); });
  const dated = stops.filter(r => r.next && !isPast(r));
  const again = miniButton('New quest', () => { Q.run = null; saveQuest(); pickQuest(); }); again.classList.add('primary');
  row(again, miniButton('Keep wandering', () => { const last = stops[stops.length - 1]; startRun('open', run.style, { lat:last.lat, lng:last.lng, label:last.name }); }),
    miniButton('Save all to My list', () => stops.forEach(r => { if (!favorites.has(resourceId(r))) toggleFavorite(r); })),
    ...(dated.length ? [miniButton(`Add ${plural(dated.length, 'event')} to calendar`, () => downloadIcs(dated, 'quest'))] : []));
  if (!Q.cat.quiet && !run.cheered){ run.cheered = 1; saveQuest(); catSay(CAT_TALK.finish); }
  drawQuest(run, []); fitQuest([[run.from.lat, run.from.lng], ...stops.map(r => [r.lat, r.lng])], 10);
}

/* ---- Logbook (in the Explore tab) ---- */
function showLogbook(){
  setPanelTab('explore');
  if (isMobile()) setMobileView('list');
  document.getElementById('questHome').scrollIntoView({ block:'start' });
}
function renderLogbook(){
  const el = document.getElementById('questLog'), f = foundRows();
  const bar = (label, n, of) => `<div class="qbar"><span>${label}</span><span class="qtrack"><i style="width:${Math.min(100, n / of * 100)}%"></i></span><span>${n} / ${of}</span></div>`;
  el.innerHTML = '';
  const playing = Q.run && Q.run.from;
  const play = miniButton(playing ? 'Continue your quest' : 'Start a quest', openQuest); play.classList.add('primary');
  const top = document.createElement('div'); top.className = 'btnrow'; top.appendChild(play);
  if (playing) top.appendChild(miniButton('New quest', () => { Q.run = null; saveQuest(); openQuest(); }));
  top.appendChild(miniButton('📍 Real-world game', openField));
  el.appendChild(top);
  if (!f.length && !beenRows().length && !lessonsLearned().length && !fieldPoints().total) return;
  const d = document.createElement('div');
  d.innerHTML = `<div class="sg-head" style="margin-top:14px">${points()} points · ${plural(f.length, 'place')} discovered</div>`
    + bar('States', uniq(f.map(r => r.st)), uniq(RESOURCES.map(r => r.st))) + bar('Kinds of place', uniq(f.map(r => r.category)), Object.keys(CATEGORIES).length)
    + bar('Cons', f.filter(r => r.category === 'con').length, RESOURCES.filter(r => r.category === 'con').length)
    + bar('Schools', f.filter(r => r.category === 'school').length, RESOURCES.filter(r => r.category === 'school').length)
    + bar('Ping’s lessons', lessonsLearned().length, CAT_LESSONS.length) + bar('Landmarks', landmarkCount(), LANDMARKS.length) + bar('States visited', statesVisited(), uniq(RESOURCES.map(r => r.st)))
    + `<ul class="qbadges">${BADGES.map(b => { const ok = b.ok(f); return `<li class="${ok ? 'got' : ''}"><span aria-hidden="true">${b.icon}</span><span><b>${esc(b.name)}</b><span>${ok ? 'Earned' : esc(b.how)}</span></span></li>`; }).join('')}</ul>`;
  el.appendChild(d);
  const det = document.createElement('details'); det.className = 'trail';
  det.innerHTML = '<summary>Places you have discovered</summary>';
  f.slice(-50).reverse().forEach(r => det.appendChild(stopButton(r, r.city)));
  el.appendChild(det);
  const foot = document.createElement('div'); foot.className = 'btnrow'; foot.style.marginTop = '10px';
  /* Two taps to erase, since it can't be undone. */
  const wipe = miniButton('Reset progress', () => {
    if (!wipe.dataset.sure){ wipe.dataset.sure = '1'; wipe.textContent = 'Tap again to erase everything'; setTimeout(() => { delete wipe.dataset.sure; wipe.textContent = 'Reset progress'; }, 4000); return; }
    Object.assign(Q, { found:{}, been:{}, wins:{}, run:null, cat:{ learned:{}, said:{}, quiet:false }, field:cleanField() }); wipePhotos(); [QUEST_LAST, QUEST_DAMAGED].forEach(k => { try { localStorage.removeItem(k); } catch(e){ /* nothing stored */ } }); saveQuest(); closeQuest();
  });
  foot.append(miniButton('Back up', () => { openQuest(); showBackup(); }), wipe); el.appendChild(foot);
}
document.getElementById('questClose').onclick = closeQuest;
document.getElementById('tabPlay').onclick = openQuest;
document.getElementById('tabPlayM').onclick = openQuest;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && questOn && !document.querySelector('.leaflet-popup')) closeQuest(); });
renderLogbook();
if (new URLSearchParams(OPENED_WITH).has('play')) openQuest();
