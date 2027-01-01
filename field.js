/* Field game: real-world check-ins, a career path, people, ciphers and a scoreboard.
   Everything is stored in this browser. Location is read only when the player taps
   the check-in button, compared on the device, and never saved or sent anywhere.
   Loaded before quest.js, which owns Q (saved progress), BADGES and the quest card. */

/* Career path. Self-reported, so the scoreboard keeps it apart from GPS check-ins. */
const DEGREES = [
  { id:'cert', name:'College certificate', pts:200 }, { id:'assoc', name:'Associate degree', pts:400 },
  { id:'bach', name:'Bachelor’s degree', pts:800 }, { id:'mast', name:'Master’s degree', pts:1200 }, { id:'doc', name:'Doctorate', pts:2000 },
];
const certPoints = level => /Intermediate/i.test(level) ? 250 : /Advanced|Professional/i.test(level) ? 400 : 150;

const PEOPLE = [
  { id:'known', icon:'🌟', name:'Someone well known in security', pts:75, tip:'A keynote speaker, an author, a famous researcher. Say hello, keep it short, and ask one real question.' },
  { id:'speaker', icon:'🎤', name:'A speaker, after their talk', pts:50, tip:'Tell them one thing you’ll try because of the talk.' },
  { id:'builder', icon:'🛠️', name:'Someone who built a tool you use', pts:50, tip:'Thank them first. Then ask what they’d build next.' },
  { id:'organizer', icon:'📣', name:'An organizer or volunteer', pts:40, tip:'Ask how you can help next time.' },
  { id:'player', icon:'🚩', name:'A CTF player', pts:40, tip:'Ask which challenge taught them the most.' },
  { id:'teacher', icon:'🎓', name:'A teacher or professor', pts:40, tip:'Ask what they wish students asked more often.' },
  { id:'hiring', icon:'💼', name:'Someone who hires', pts:40, tip:'Ask what makes a beginner stand out.' },
  { id:'newer', icon:'🌱', name:'Someone newer than you', pts:50, tip:'Show them around. Someone did it for you, or should have.' },
];

/* Stamps (GPS check-ins) unlock harder ciphers. Answers ignore case, spaces and punctuation. */
const CIPHERS = [
  { id:'caesar', need:0, name:'The shifted note', text:'PHHW PH DW WKH IODPLQJR', hint:'Julius Caesar moved every letter three places forward. Move them back.', answer:'MEET ME AT THE FLAMINGO', learn:'This is a Caesar cipher. There are only 25 shifts to try, so it’s easy to break.' },
  { id:'binary', need:0, name:'Ones and zeros', text:'01001000 01000001 01000011 01001011', hint:'Each group of eight is one letter. 01000001 is A.', answer:'HACK', learn:'Computers store letters as numbers. This table of numbers is called ASCII.' },
  { id:'hex', need:1, name:'Base sixteen', text:'44 45 46 20 43 4F 4E', hint:'Each pair is one character, counted in base 16. 41 is A, and 20 is a space.', answer:'DEF CON', learn:'Hexadecimal is a shorter way to write binary. You’ll see it all over security work.' },
  { id:'morse', need:2, name:'Dots and dashes', text:'-... .- -.. --. .', hint:'Ham radio operators still use this code.', answer:'BADGE', learn:'Morse code still gets through when voices can’t.' },
  { id:'base64', need:3, name:'Not really encrypted', text:'QmUga2luZA==', hint:'The = signs at the end give it away. It’s an encoding, and it has the number 64 in its name.', answer:'BE KIND', learn:'Base64 hides nothing. Anyone can decode it, so never use it to protect a secret.' },
  { id:'vigenere', need:5, name:'The cat’s key', text:'LZVZT QG JDEA', hint:'A Vigenère cipher. The key is the cat’s name.', answer:'WRITE IT DOWN', learn:'Each letter of the key gives a different shift, which makes it harder to break than Caesar.' },
  { id:'mirror', need:0, name:'Seen in a mirror', text:'SWONK TAC EHT', hint:'Start at the other end.', answer:'THE CAT KNOWS', learn:'Reversing text is the simplest trick there is. Always look for the easy answer first.' },
  { id:'nato', need:0, name:'Radio voices', text:'Sierra Hotel Alfa Romeo Echo', hint:'Pilots and radio operators spell this way. Only the first letters matter.', answer:'SHARE', learn:'The NATO alphabet keeps letters clear over a noisy radio.' },
  { id:'numbers', need:0, name:'By the numbers', text:'8 5 12 12 15 / 23 15 18 12 4', hint:'A is 1, B is 2, and so on.', answer:'HELLO WORLD', learn:'“Hello, world” is the first program many people write.' },
  { id:'atbash', need:1, name:'Upside-down alphabet', text:'ZHP URIHG', hint:'Swap A with Z, B with Y, C with X.', answer:'ASK FIRST', learn:'This is Atbash, a very old cipher first used with Hebrew letters. Its message is the first rule of ethical hacking.' },
  { id:'rot13', need:1, name:'Halfway around', text:'GEHFG OHG IREVSL', hint:'Shift every letter 13 places. Do it twice and you’re back where you started.', answer:'TRUST BUT VERIFY', learn:'ROT13 has long been used online to hide spoilers and punch lines.' },
  { id:'rail', need:3, name:'Two rails', text:'KELANN EPERIG', hint:'The message was written in a zigzag on two lines. Take one letter from each group in turn.', answer:'KEEP LEARNING', learn:'A rail fence cipher moves letters around instead of replacing them.' },
  { id:'polybius', need:4, name:'Knock knock', text:'34 35 15 33 14 34 34 42', hint:'Make a 5 by 5 grid of the alphabet, with I and J sharing a box. Each pair is a row, then a column.', answer:'OPEN DOOR', learn:'This is a Polybius square. Prisoners have tapped messages through walls with grids like this.' },
  { id:'xor', need:8, name:'Capture the flag', text:'6C 66 6B 6D', hint:'Each byte was XORed with 2A in hex. XOR it with 2A again to undo it.', answer:'FLAG', learn:'XOR undoes itself. It’s inside many real ciphers, and you’ll meet it in CTFs.' },
];
CIPHERS.sort((a, b) => a.need - b.need);

const LEVELS = [[0, 'Newcomer'], [250, 'Regular'], [750, 'Explorer'], [1500, 'Builder'], [3000, 'Mentor'], [6000, 'Legend'], [12000, 'Folk hero']];
const levelFor = pts => LEVELS.filter(l => pts >= l[0]).pop();
const nextLevel = pts => LEVELS.find(l => pts < l[0]);

const PHOTO_POINTS = 50, CIPHER_POINTS = 50, SET_POINTS = 250, MISSION_POINTS = 40;
const checkinPoints = r => r.category === 'con' ? 150 : r.category === 'school' ? 75 : 50;
const cleanField = f => {
  const o = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, x = o(f);
  const sets = o(x.sets), trips = o(x.trips);
  if (x.roster !== 2) oldSets(o(x.stamps)).forEach(k => { sets[k] = sets[k] || 'earlier'; });
  return { roster:2, sets, trips, paths:o(x.paths), ...(f && (x.oldPaths || !x.paths) ? { oldPaths:1 } : {}), stamps:o(x.stamps), certs:o(x.certs), degrees:o(x.degrees), solved:o(x.solved), missions:o(x.missions), cases:o(x.cases), signal:o(x.signal), legends:o(x.legends), hints:o(x.hints), daily:o(x.daily), cards:o(x.cards), moments:o(x.moments), plans:o(x.plans), role:{ name:String(o(x.role).name || '').slice(0, 24), strength:String(o(x.role).strength || ''), ends:o(o(x.role).ends), habits:o(o(x.role).habits) }, people:Array.isArray(x.people) ? x.people : [], friends:Array.isArray(x.friends) ? x.friends : [], name:String(x.name || '').slice(0, 24), wear:typeof x.wear === 'string' ? x.wear.slice(0, 20) : '', pets:o(x.pets), finds:o(x.finds), ping:o(x.ping), study:o(x.study) };
};
const stampCount = () => Object.keys(Q.field.stamps).length;
const landmarkCount = () => LANDMARKS.filter(l => Q.field.stamps['lm:' + l.id]).length;
const stampedOf = cat => Object.keys(Q.field.stamps).filter(id => (byId.get(id) || {}).category === cat).length;
const setRows = key => LANDMARKS.filter(l => l.set === key), setFound = key => setRows(key).filter(l => Q.field.stamps['lm:' + l.id]).length;
/* A finished collection or trip stays finished, even when more landmarks are added later. */
const setDone = k => !!Q.field.sets[k] || setFound(k) === setRows(k).length, setsDone = () => Object.keys(LANDMARK_SETS).filter(setDone);
/* States with at least one GPS stamp. */
const statesVisited = () => new Set(Object.keys(Q.field.stamps).map(id => { const l = id.startsWith('lm:') && LANDMARKS.find(x => 'lm:' + x.id === id); return l ? l.city.slice(-2) : (byId.get(id) || {}).st; }).filter(Boolean)).size;
const countOf = o => Object.keys(o).length;
function fieldPoints(){
  const F = Q.field, sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const places = sum(Object.keys(F.stamps), id => {
    const base = id.startsWith('lm:') ? (LANDMARKS.some(l => 'lm:' + l.id === id) ? 100 : 0) : byId.get(id) ? checkinPoints(byId.get(id)) : 0;
    return base && base + (F.stamps[id].photo ? PHOTO_POINTS : 0);
  });
  const skills = sum(Object.keys(F.certs).filter(c => CERT_INFO[c]), c => certPoints(CERT_INFO[c].level)) + sum(DEGREES.filter(d => F.degrees[d.id]), d => d.pts);
  const people = sum(F.people, p => (PEOPLE.find(x => x.id === p.kind) || { pts:0 }).pts);
  const puzzles = CIPHERS.filter(c => F.solved[c.id]).length * CIPHER_POINTS;
  const sets = setsDone().length * SET_POINTS, missions = countOf(F.missions) * MISSION_POINTS;
  const { cases, paths } = storyPoints(), signal = signalPoints(), trips = tripsDone() * TRIP_POINTS, legends = legendPoints(), daily = dailyPoints(), cards = cardsPoints(), terminal = termPoints(), journey = journeyPoints(), roles = rolePoints();
  return { places, skills, people, puzzles, sets, missions, cases, paths, signal, trips, legends, daily, cards, terminal, journey, roles, total:places + skills + people + puzzles + sets + missions + cases + paths + signal + trips + legends + daily + cards + terminal + journey + roles };
}
const FIELD_BADGES = [
  { icon:'📍', name:'On the map', how:'Check in anywhere with GPS', ok:() => stampCount() >= 1 },
  { icon:'🦩', name:'Flamingo spotter', how:'Check in with Phoebe in Tampa', ok:() => !!Q.field.stamps['lm:phoebe'] },
  { icon:'🐇', name:'Down the rabbit hole', how:'Check in with Leap in Sacramento', ok:() => !!Q.field.stamps['lm:leap'] },
  { icon:'🗿', name:'Landmark hunter', how:'Check in at 5 landmarks', ok:() => landmarkCount() >= 5 },
  { icon:'📸', name:'Got the shot', how:'Add photos to 5 check-ins', ok:() => Object.values(Q.field.stamps).filter(s => s.photo).length >= 5 },
  { icon:'🎟️', name:'I was there', how:'Check in at a con while it’s on', ok:() => stampedOf('con') >= 1 },
  { icon:'🏫', name:'On campus', how:'Check in at 3 schools', ok:() => stampedOf('school') >= 3 },
  { icon:'📜', name:'Certified', how:'Add your first certification', ok:() => countOf(Q.field.certs) >= 1 },
  { icon:'🧑‍🎓', name:'Graduate', how:'Add a degree', ok:() => countOf(Q.field.degrees) >= 1 },
  { icon:'💬', name:'Good conversation', how:'Log your first conversation', ok:() => Q.field.people.length >= 1 },
  { icon:'🌟', name:'Met a legend', how:'Talk with someone well known', ok:() => Q.field.people.some(p => p.kind === 'known') },
  { icon:'🫂', name:'Whole community', how:'Talk with all 8 kinds of people', ok:() => PEOPLE.every(k => Q.field.people.some(p => p.kind === k.id)) },
  { icon:'🔓', name:'Code breaker', how:'Solve 6 ciphers', ok:() => CIPHERS.filter(c => Q.field.solved[c.id]).length >= 6 },
  { icon:'🧠', name:'Master code breaker', how:'Solve every cipher', ok:() => CIPHERS.every(c => Q.field.solved[c.id]) },
  { icon:'🧭', name:'Trailblazer', how:'Check in at 25 landmarks', ok:() => landmarkCount() >= 25 },
  { icon:'🗃️', name:'Collector', how:'Finish a landmark collection', ok:() => setsDone().length >= 1 },
  { icon:'🎰', name:'Summer camper', how:'Finish the Las Vegas collection', ok:() => setsDone().includes('vegas') },
  { icon:'🐻', name:'Argent’s zoo', how:'Find the red rabbit and the blue bear', ok:() => !!(Q.field.stamps['lm:leap'] && Q.field.stamps['lm:argent']) },
  { icon:'🛂', name:'Passport', how:'Check in in 5 states', ok:() => statesVisited() >= 5 },
  { icon:'🎯', name:'Mission ready', how:'Finish 3 weekly missions', ok:() => countOf(Q.field.missions) >= 3 },
  { icon:'⚡', name:'Perfect week', how:'Finish all 3 missions in one week', ok:() => { const n = {}; Object.keys(Q.field.missions).forEach(k => { const w = k.split(':')[0]; n[w] = (n[w] || 0) + 1; }); return Object.values(n).some(x => x >= 3); } },
];

/* Three missions a week, the same for everyone: one at home, one with people, one outside.
   They change on Mondays and complete themselves from dates already saved with progress. */
const dayNumber = ymd => Math.round(Date.parse(ymd + 'T00:00:00Z') / 86400000);
const weekOf = ymd => Math.floor((dayNumber(ymd) + 3) / 7);
const thisWeek = o => Object.values(o).filter(v => { const d = typeof v === 'string' ? v : v && v.on; return /^\d{4}-\d\d-\d\d$/.test(d || '') && weekOf(d) === weekOf(TODAY_YMD); }).length;
const stampsNow = test => thisWeek(Object.fromEntries(Object.entries(Q.field.stamps).filter(([id]) => test(id))));
const MISSIONS = [
  [ { id:'doors', text:'Open 5 new doors in a quest', goal:5, n:() => thisWeek(Q.found) },
    { id:'cipher', text:'Solve a cipher', goal:1, n:() => thisWeek(Q.field.solved), can:() => CIPHERS.some(c => stampCount() >= c.need && (!Q.field.solved[c.id] || thisWeek({ x:Q.field.solved[c.id] }))) },
    { id:'lessons', text:'Learn 3 new things from Ping', goal:3, n:() => thisWeek(Q.cat.learned), can:() => CAT_LESSONS.length - lessonsLearned().length + thisWeek(Q.cat.learned) >= 3 } ],
  [ { id:'talk', text:'Have a real conversation and write down what you learned', goal:1, n:() => thisWeek(Q.field.people) },
    { id:'newer', text:'Help someone newer than you', goal:1, n:() => thisWeek(Q.field.people.filter(p => p.kind === 'newer')) },
    { id:'organizer', text:'Ask an organizer or volunteer how you can help', goal:1, n:() => thisWeek(Q.field.people.filter(p => p.kind === 'organizer')) },
    { id:'teacher', text:'Ask a teacher a question you’re curious about', goal:1, n:() => thisWeek(Q.field.people.filter(p => p.kind === 'teacher')) } ],
  [ { id:'stamp', text:'Check in at any place on the map', goal:1, n:() => stampsNow(() => true) },
    { id:'group', text:'Check in at a meetup, makerspace or ham club', goal:1, n:() => stampsNow(id => ['meetup', 'maker', 'hamradio'].includes((byId.get(id) || {}).category)) },
    { id:'photo', text:'Check in somewhere new and take a photo', goal:1, n:() => thisWeek(Object.values(Q.field.stamps).filter(s => s.photo)) } ],
];
/* A mission that can no longer be done, such as when every cipher is solved, gives way to the next. */
const weeklyMissions = () => MISSIONS.map((list, i) => {
  const w = weekOf(TODAY_YMD), done = list.find(m => Q.field.missions[w + ':' + m.id]);
  if (done) return done;
  const from = (w + i) % list.length, order = [...list.slice(from), ...list.slice(0, from)];
  return order.find(m => !m.can || m.can()) || order[0];
});
function settleMissions(){
  setsDone().forEach(k => { Q.field.sets[k] = Q.field.sets[k] || TODAY_YMD; });
  TRIPS.filter(tripDone).forEach(t => { Q.field.trips[t.id] = Q.field.trips[t.id] || TODAY_YMD; });
  settlePaths();
  const w = weekOf(TODAY_YMD);
  weeklyMissions().forEach(m => { const k = w + ':' + m.id; if (!Q.field.missions[k] && m.n() >= m.goal) Q.field.missions[k] = TODAY_YMD; });
}

/* What else is worth the trip: real entries from the map, closest first. */
function nearbyFor(l){
  const pick = (cats, miles, n, test = () => true) => RESOURCES.filter(r => cats.includes(r.category) && (r.category === 'con' ? !isVague(r) : exactPin(r)) && !looksInactive(r) && test(r)).map(r => ({ r, d:milesTo(l, r) })).filter(o => o.d <= miles).sort((a, b) => a.d - b.d).slice(0, n);
  return { con:pick(['con'], 150, 2, r => r.next && !isPast(r)), group:pick(['meetup', 'maker', 'hamradio'], 40, 3), school:pick(['school'], 40, 1),
    landmark:LANDMARKS.filter(x => x !== l && !Q.field.stamps['lm:' + x.id]).map(x => ({ l:x, d:milesTo(l, x) })).sort((a, b) => a.d - b.d)[0] };
}

const MILE = 1609.34;
/* Some listings have no exact address, so their pin sits in the middle of a city, often on top of
   others. Those can't be stamped: standing downtown isn't the same as being at the club. */
const streetNumber = r => ((r.address || '').match(/\b\d+[A-Za-z]?(?:-\d+)?(?=\s+\w)/) || [''])[0];
const pinShare = RESOURCES.reduce((m, r) => { const k = r.lat + ',' + r.lng; return m.set(k, (m.get(k) || new Set()).add(streetNumber(r))); }, new Map());
const exactPin = r => !isVague(r) && pinShare.get(r.lat + ',' + r.lng).size === 1 && (!!streetNumber(r) || r.category === 'school');
/* A con with only a city pin gets a circle wide enough for the city's venues. */
const placeRadius = r => r.category === 'con' ? (exactPin(r) ? 1.5 : 6) : r.category === 'school' ? .75 : .25;
/* What can be stamped from this spot. A con counts only while it's running. */
function inRange(pos){
  const slack = Math.min(pos.accuracy / MILE, .3), hit = [];
  LANDMARKS.forEach(l => { const d = milesTo(pos, l); if (d <= l.radius + slack) hit.push({ id:'lm:' + l.id, lm:l, d }); });
  RESOURCES.forEach(r => {
    if (r.category === 'con' ? isVague(r) || !isOngoing(r) : !exactPin(r)) return;
    const d = milesTo(pos, r);
    if (d <= placeRadius(r) + slack) hit.push({ id:resourceId(r), r, d });
  });
  return hit.sort((a, b) => !!b.lm - !!a.lm || a.d - b.d);
}
const normal = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

/* Score cards are plain text a player chooses to share. They carry a nickname and
   totals only: no places, people, photos or dates. */
function makeCard(name, total){
  const p = fieldPoints(), json = JSON.stringify([1, name, total, p.places, stampCount(), BADGES.filter(b => b.ok(foundRows())).length]);
  return 'PING1.' + btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function readCard(text){
  const m = String(text).match(/PING1\.([A-Za-z0-9_-]{8,400})/);
  if (!m) return null;
  try {
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    const num = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
    if (!Array.isArray(a) || a[0] !== 1 || typeof a[1] !== 'string' || !a[1].trim() || !num(a[2], 1e7) || !num(a[3], 1e7) || !num(a[4], 1e5) || !num(a[5], 1e3)) return null;
    return { name:a[1].trim().slice(0, 24), total:a[2], places:a[3], stamps:a[4], badges:a[5] };
  } catch(e){ return null; }
}

/* ---- Page half ---- */
const PHOTO_KEY = 'uscm_photos';
const readPhotos = () => { try { return JSON.parse(localStorage.getItem(PHOTO_KEY) || '{}') || {}; } catch(e){ return {}; } };
function writePhotos(p){ try { localStorage.setItem(PHOTO_KEY, JSON.stringify(p)); return true; } catch(e){ return false; } }
const wipePhotos = () => { try { localStorage.removeItem(PHOTO_KEY); } catch(e){ /* nothing stored */ } };

const fieldNote = (text, cls) => { const p = document.createElement('p'); p.textContent = text; if (cls) p.className = cls; questBody.appendChild(p); return p; };
const fieldHead = text => { const h = document.createElement('h3'); h.className = 'cathead'; h.textContent = text; questBody.appendChild(h); };
const fieldRow = (left, right, got, fn) => { const b = qButton('catlesson' + (got ? ' got' : ''), `<span>${esc(left)}</span><span>${esc(right)}</span>`, fn); questBody.appendChild(b); return b; };
const primary = b => { b.classList.add('primary'); return b; };
/* Run a change, save it, and return the badges it earned. */
function earn(change){
  const before = BADGES.filter(b => b.ok(foundRows())), was = progressNow(); change(); saveQuest(); renderLogbook();
  const won = BADGES.filter(b => b.ok(foundRows()) && !before.includes(b)); pingReward(was, won);
  return won;
}
const badgeHtml = list => list.map(b => `<div class="qbadge"><span aria-hidden="true">${b.icon}</span> Badge earned: <b>${esc(b.name)}</b></div>`).join('');
function showBadges(list){ const d = document.createElement('div'); d.innerHTML = badgeHtml(list); questBody.appendChild(d); }

function openField(){
  if (!questOn){ openQuest(); }
  questLayer.clearLayers();
  const pts = points(), lv = levelFor(pts), nx = nextLevel(pts), F = Q.field;
  screen('Real-world game', `Level: ${lv[1]}.${nx ? ` ${nx[0] - pts} points to ${nx[1]}.` : ' Top level!'} Go places, meet people and build your skills.`);
  row(primary(miniButton('📍 Check in where I am', checkIn)));
  const opt = (icon, name, line, fn) => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${icon}</span><span><b>${esc(name)}</b><span>${esc(line)}</span></span>`, fn));
  const wk = weeklyMissions();
  fieldHead('Today');
  opt('🧩', 'Daily puzzle', Q.field.daily[TODAY_YMD] ? `Solved. ${plural(dailyStreak(), 'day')} in a row.` : dailyStreak() ? `Keep your ${dailyStreak()}-day streak going.` : 'A new one every day. It takes a minute.', showDaily);
  opt('🎯', 'This week’s missions', `${wk.filter(m => Q.field.missions[weekOf(TODAY_YMD) + ':' + m.id]).length} of 3 done. New ones every Monday.`, showMissions);
  fieldHead('Go together');
  opt('💌', 'Plan a day out', openPlans().length ? `${plural(openPlans().length, 'plan')} made. Pick a place and invite someone.` : 'Pick a place, pick a day, and invite someone.', showOutings);
  opt('🧊', 'Break the ice', 'A good first question, and an even better second one.', () => showIce());
  opt('💬', 'People', `${plural(F.people.length, 'conversation')} logged. Learn from the community.`, showPeople);
  opt('💛', 'Keep in touch', openTouches().length ? `${plural(openTouches().length, 'person', 'people')} to get back to.` : 'Turn a good conversation into a friend.', () => showTouches());
  opt('📔', 'My story', storyLines().length ? 'The places, the people, and your trail on the map.' : 'It starts with one place or one hello.', showStory);
  fieldHead('Play a part');
  opt('🎭', 'Step into a role', endsSeen() ? `${endsSeen()} of ${endsTotal()} endings found. Try a part again, and choose differently.` : 'Answer the call. Calm the clinic. Talk to the guard. What would you say?', showRoles);
  fieldHead('Mysteries');
  SERIES.forEach(x => { const c = nextCase(x.cases); opt(x.icon, x.name, c ? `Case ${x.cases.indexOf(c) + 1} of ${x.cases.length}: ${c.title}` : x.over, () => showCases(x)); });
  opt('🕊️', 'The Lost Signal', signalDone() ? 'You found Pong. Good work.' : `${cluesSolved()} of ${CLUES.length} clues found. This one happens at real places.`, showSignal);
  fieldHead('Hands on');
  opt('⌨️', 'Ping’s Terminal', termNext() ? `Mission ${TERM_MISSIONS.indexOf(termNext()) + 1} of ${TERM_MISSIONS.length}: ${termNext().title}. Type real Linux commands.` : 'You know who ordered the tuna. Come back and play.', showTerminal);
  fieldHead('Go places');
  opt('❓', 'Ask Ping', '“BSides near Tampa.” “What is phishing?” Ask in your own words.', () => showAsk());
  opt('📍', 'Send Ping to fetch', 'A con, a club, a CTF. Ping runs there on the map.', showFetch);
  opt('🗿', 'Landmark hunt', `${landmarkCount()} of ${LANDMARKS.length} found. Solve the riddle, then go there.`, showLandmarks);
  opt('🚙', 'Road trips', `${tripsDone()} of ${TRIPS.length} finished. Landmarks that go well together.`, showTrips);
  opt('🎟️', 'Con day', conCards().length ? `${plural(conCards().length, 'con card')}. Nine things worth doing at each one.` : 'Get ready for a con, and get a card when you arrive.', showConDay);
  fieldHead('Build yourself');
  opt('📖', 'Learn with Ping', `${studyDue().length ? plural(studyDue().length, 'card') + ' ready for another look. ' : ''}Study cards, certs and a goal.`, showCoach);
  opt('🧭', 'Career paths', `${PATHS.filter(pathDone).length} of ${PATHS.length} finished. Choose who you want to become.`, showPaths);
  opt('🏛️', 'Legends', `${legendsMet()} of ${LEGENDS.length} met. Guess the people who built this world.`, showLegends);
  opt('📜', 'Certs and degrees', `${countOf(F.certs) + countOf(F.degrees)} earned. Your real skills count.`, showSkills);
  opt('🔐', 'Ciphers', `${countOf(F.solved)} of ${CIPHERS.length} solved. Check-ins unlock more.`, showCiphers);
  fieldHead('Show it off');
  opt('🔋', 'My electronic badge', 'Light it up, then show it off.', showBadge);
  opt('🐈', 'All about Ping', `${TEMPERS[pingMe().main].name} cat. ${bondFor(careTotal()).name}. ${findsGot().length} of ${FINDS.length} treasures. Pets, treats and games.`, showPing);
  opt('🎩', 'Ping’s closet', `${OUTFITS.filter(o => o.ok()).length} of ${OUTFITS.length} outfits. Dress up your guide.`, () => showCloset());
  opt('🏆', 'Scoreboard', `${pts} points. Compare with friends.`, showBoard);
  opt('💾', 'Back up or move', 'Get a code, so a new phone doesn’t mean starting over.', showBackup);
  row(miniButton('Badges and log', showLogbook), miniButton('Back to quests', pickQuest));
  catOnce('field');
}
function showMissions(){
  settleMissions(); saveQuest();
  screen('This week’s missions', `One to do at home, one with people, and one outside. Each is worth ${MISSION_POINTS} points. They change on Monday.`);
  const go = { doors:pickQuest, cipher:showCiphers, lessons:askPing, talk:showPeople, newer:showPeople, organizer:showPeople, teacher:showPeople, touch:() => showTouches(), moment:showStory };
  weeklyMissions().forEach(m => { const got = !!Q.field.missions[weekOf(TODAY_YMD) + ':' + m.id]; fieldRow(m.text, got ? '✓ Done' : m.goal > 1 ? `${Math.min(m.n(), m.goal)} of ${m.goal}` : `+${MISSION_POINTS}`, got, go[m.id] || checkIn); });
  fieldNote(`${plural(countOf(Q.field.missions), 'mission')} finished so far.`);
  row(miniButton('Back', openField));
}

/* ---- Check-in ---- */
function checkIn(){
  screen('Check in', 'Finding you. Your phone may ask for permission.');
  fieldNote('Your location is compared on this device. It isn’t saved or sent to us.');
  row(miniButton('Back', openField));
  const mine = questBody.firstChild, live = () => questOn && questBody.contains(mine);
  const fail = text => { if (!live()) return; screen('Check in', text); row(primary(miniButton('Try again', checkIn)), miniButton('Back', openField)); };
  if (!navigator.geolocation){ fail('This browser can’t share a location, so check-ins won’t work here.'); return; }
  navigator.geolocation.getCurrentPosition(p => {
    if (!live()) return;
    const pos = { lat:p.coords.latitude, lng:p.coords.longitude, accuracy:p.coords.accuracy };
    if (pos.accuracy > 1600){ fail('Your location is too fuzzy right now. Turn on precise location, step outside or near a window, and try again.'); return; }
    showInRange(pos);
  }, e => fail(e.code === 1 ? 'Location is turned off for this site. Allow it in your browser settings, then try again.' : 'I couldn’t find you. Step outside or near a window and try again.'),
  { enableHighAccuracy:true, timeout:20000, maximumAge:0 });
}
function showInRange(pos){
  const hits = inRange(pos), fresh = hits.filter(h => !Q.field.stamps[h.id]), done = hits.length - fresh.length;
  screen('Check in', fresh.length ? 'You’re close enough to stamp these:' : done ? 'You’ve already stamped everything here. Nice work.' : 'Nothing to stamp right here.');
  fresh.slice(0, 12).forEach(h => fieldRow(h.lm ? h.lm.name : h.r.name, '+' + (h.lm ? 100 : checkinPoints(h.r)), false, () => {
    const got = earn(() => { Q.field.stamps[h.id] = { on:TODAY_YMD }; }); showStamp(h.id, got);
  }));
  if (!fresh.length){
    const next = LANDMARKS.filter(l => !Q.field.stamps['lm:' + l.id]).map(l => ({ l, d:milesTo(pos, l) })).sort((a, b) => a.d - b.d)[0];
    if (next) fieldNote(`The nearest landmark you haven’t found is ${fmtMiles(next.d)} away, in ${next.l.city}.`);
    fieldNote('Cons can only be stamped while they’re running.');
  }
  row(miniButton('Check again', checkIn), miniButton('Back', openField));
}
const stampName = id => { const l = LANDMARKS.find(x => 'lm:' + x.id === id), r = byId.get(id); return l ? l.name : r ? r.name : 'A place no longer on the map'; };
function showStamp(id, badges = [], message = ''){
  const s = Q.field.stamps[id], l = LANDMARKS.find(x => 'lm:' + x.id === id), r = byId.get(id), pic = readPhotos()[id];
  screen(stampName(id), '');
  const d = document.createElement('div');
  d.innerHTML = `<div class="qtag">Stamped ${esc(s.on)} · +${(l ? 100 : r ? checkinPoints(r) : 0) + (s.photo ? PHOTO_POINTS : 0)}</div>` + badgeHtml(badges);
  if (typeof pic === 'string' && pic.startsWith('data:image/jpeg;base64,')){ const i = new Image(); i.src = pic; i.className = 'stampshot'; i.alt = 'Your photo of ' + stampName(id); d.appendChild(i); }
  questBody.appendChild(d);
  if (l){ fieldNote(l.about); setLine(l); }
  if (message) fieldNote(message, 'fieldmsg');
  if (!s.photo) fieldNote(`Add a photo for ${PHOTO_POINTS} more points. A small copy stays in this browser and isn’t uploaded. Ask before photographing people, and follow the place’s photo rules.`);
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', 'environment'); input.hidden = true;
  input.onchange = () => { if (input.files[0]) savePhoto(id, input.files[0]); };
  questBody.appendChild(input);
  const shot = miniButton(s.photo ? 'Replace photo' : '📸 Take a photo', () => input.click()); if (!s.photo) primary(shot);
  row(shot, miniButton('Check in again', checkIn), miniButton('Back', openField));
  offerMoment(id);
  offerClue(id);
  if (r && r.category === 'con'){ fieldHead('While you’re here'); fieldRow('🎟️ Your con card', `${ticks(id).filter(Boolean).length} of 9`, false, () => showConCard(id)); }
  if (l) showNearby(l);
}
function setLine(l){ const s = LANDMARK_SETS[l.set], n = setFound(l.set), of = setRows(l.set).length; fieldNote(`${s.icon} ${s.name}: ${n} of ${of} found${setDone(l.set) ? `. Collection finished, +${SET_POINTS}!` : ''}`); }
function showNearby(l){
  const near = nearbyFor(l), all = [...near.con, ...near.group, ...near.school];
  if (all.length) fieldHead('While you’re there');
  all.forEach(o => questBody.appendChild(stopButton(o.r, (o.r.next && !isPast(o.r) ? fmtDates(o.r) + ' · ' : '') + (exactPin(o.r) ? fmtMiles(o.d) : 'in ' + o.r.city))));
  if (near.landmark){ fieldHead('Next closest mystery'); fieldRow('Mystery in ' + near.landmark.l.city, fmtMiles(near.landmark.d), false, () => showLandmark(near.landmark.l)); }
}
/* Redrawing on a canvas shrinks the picture and drops its hidden data, such as GPS tags. */
async function savePhoto(id, file){
  try {
    const url = URL.createObjectURL(file), img = new Image();
    try { img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
    const k = Math.min(1, 360 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const all = readPhotos(); all[id] = c.toDataURL('image/jpeg', .72);
    if (!writePhotos(all)){ showStamp(id, [], 'This browser has no room left for photos, so it wasn’t saved.'); return; }
    showStamp(id, earn(() => { Q.field.stamps[id].photo = 1; }));
  } catch(e){ showStamp(id, [], 'That picture couldn’t be opened. Try another one.'); }
}

/* ---- Landmarks ---- */
function drawLandmarks(list = LANDMARKS){
  questLayer.clearLayers();
  list.forEach(l => { const got = Q.field.stamps['lm:' + l.id];
    L.marker([l.lat, l.lng], { icon:L.divIcon({ className:'', iconSize:[30, 30], iconAnchor:[15, 15], html:`<div class="lmpin${got ? ' got' : ''}">${got ? '★' : '?'}</div>` }), zIndexOffset:1300, alt:got ? l.name : 'Mystery landmark in ' + l.city, title:got ? l.name : 'Mystery landmark' }).on('click', () => showLandmark(l)).addTo(questLayer); });
}
const landmarkRow = l => { const got = !!Q.field.stamps['lm:' + l.id]; fieldRow(got ? l.name : 'Mystery in ' + l.city, got ? '★ Found' : suggestLoc ? fmtMiles(milesTo(suggestLoc, l)) : '100 pts', got, () => showLandmark(l)); };
const landmarkOrder = list => list.slice().sort((a, b) => suggestLoc ? milesTo(suggestLoc, a) - milesTo(suggestLoc, b) : a.city.slice(-2).localeCompare(b.city.slice(-2)) || a.city.localeCompare(b.city));
function showLandmarks(){
  screen('Landmark hunt', 'Each riddle points to a real place. Go there and check in for 100 points, plus 50 for a photo.');
  fieldNote('Stay on public ground, go during open hours, and bring a grown-up if you’re a kid. Never play while driving.');
  if (suggestLoc){ fieldHead('Closest to you'); landmarkOrder(LANDMARKS.filter(l => !Q.field.stamps['lm:' + l.id])).slice(0, 4).forEach(landmarkRow); }
  fieldHead(`Collections · +${SET_POINTS} for each one you finish`);
  Object.keys(LANDMARK_SETS).forEach(k => { const n = setFound(k), of = setRows(k).length; fieldRow(LANDMARK_SETS[k].icon + ' ' + LANDMARK_SETS[k].name, setDone(k) ? '★ Finished' : `${n} of ${of}`, setDone(k), () => showSet(k)); });
  row(miniButton(`All ${LANDMARKS.length} by ${suggestLoc ? 'distance' : 'state'}`, () => showSet('')), miniButton('Back', openField));
  drawLandmarks(); fitQuest(LANDMARKS.filter(l => l.lng > -130).map(l => [l.lat, l.lng]), 5);
}
function showSet(key){
  const list = key ? setRows(key) : LANDMARKS, s = LANDMARK_SETS[key];
  screen(s ? s.name : 'All landmarks', s && s.line || '');
  landmarkOrder(list).forEach(landmarkRow);
  row(miniButton('Back', showLandmarks));
  drawLandmarks(list); fitQuest(list.map(l => [l.lat, l.lng]), 11);
}
function showLandmark(l){
  if (Q.field.stamps['lm:' + l.id]){ showStamp('lm:' + l.id); return; }
  screen('Mystery in ' + l.city, '“' + l.clue + '”');
  const open = LANDMARK_HOURS[l.id]; if (open) fieldNote(`🕒 ${open[0]} Checked ${HOURS_CHECKED}, so confirm before you go.`);
  const tell = miniButton('Give me the answer', () => { tell.remove(); const a = document.createElement('div'); a.innerHTML = `<div class="qtag">${esc(l.name)}</div><p>${esc(l.about)}</p><p>${esc(l.tip)}</p>${open ? `<p><a style="color:var(--accent)" href="${esc(open[1])}" target="_blank" rel="noopener">Official site ↗</a></p>` : ''}`; questBody.insertBefore(a, buttons); });
  const buttons = row(primary(miniButton('📍 I’m here', checkIn)), miniButton('💌 Go with someone', () => showPlan('lm:' + l.id)), tell, miniButton('All landmarks', showLandmarks));
  setLine(l); showNearby(l);
  drawLandmarks(); fitQuest([[l.lat, l.lng]], 12);
}

/* ---- People ---- */
function showPeople(){
  const list = Q.field.people;
  screen('People', 'The best part of this community is who you meet. Have a real conversation, then write down what you learned.');
  PEOPLE.forEach(k => { const n = list.filter(p => p.kind === k.id).length; fieldRow(k.icon + ' ' + k.name, (n ? `✓ ${n} · ` : '') + `+${k.pts}`, n > 0, () => logPerson(k)); });
  if (list.length){
    fieldHead('Your notes');
    list.slice().reverse().forEach(p => {
      const k = PEOPLE.find(x => x.id === p.kind), n = fieldNote(`${p.on} · ${p.who || (k ? k.name : 'Someone')}: ${p.learned} `, 'fieldlog');
      const x = miniButton('Delete', () => { list.splice(list.indexOf(p), 1); saveQuest(); renderLogbook(); showPeople(); }); x.setAttribute('aria-label', 'Delete this note'); n.appendChild(x);
    });
  }
  row(miniButton('Back', openField));
}
function field(label, max, tag = 'input'){
  const w = document.createElement('label'), i = document.createElement(tag); w.className = 'qstate'; w.textContent = label; i.maxLength = max; i.autocomplete = 'off'; w.appendChild(i); questBody.appendChild(w); return i;
}
function logPerson(k){
  screen(k.name, k.tip);
  const who = field('Who was it? (optional)', 60), learned = field('What did you learn?', 280, 'textarea'), msg = fieldNote('Notes stay in this browser. They’re never part of your score card.');
  row(primary(miniButton(`Save · +${k.pts}`, () => {
    if (learned.value.trim().length < 10){ msg.textContent = 'Write a few words about what you learned first.'; msg.className = 'fieldmsg'; learned.focus(); return; }
    const p = { kind:k.id, who:who.value.trim(), learned:learned.value.trim(), on:TODAY_YMD }, got = earn(() => { Q.field.people.push(p); });
    pickTouch(p, got);
  })), miniButton('Back', showPeople));
}

/* ---- Certs and degrees ---- */
function showSkills(){
  const F = Q.field, flip = (set, id) => { const top = questCard.scrollTop, got = earn(() => { if (set[id]) delete set[id]; else set[id] = TODAY_YMD; }); showSkills(); questCard.scrollTop = top; if (got.length){ const d = document.createElement('div'); d.innerHTML = badgeHtml(got); questBody.prepend(d); questCard.scrollTop = 0; } };
  screen('Certs and degrees', 'Tap what you’ve really earned. This part runs on honor.');
  const item = (set, id, name, pts) => fieldRow(name, (set[id] ? '✓ ' : '+') + pts, !!set[id], () => flip(set, id)).setAttribute('aria-pressed', String(!!set[id]));
  fieldHead('Degrees'); DEGREES.forEach(d => item(F.degrees, d.id, d.name, d.pts));
  CERT_GROUPS.forEach(g => { fieldHead(g.label); g.keys.forEach(c => item(F.certs, c, CERTS[c], certPoints(CERT_INFO[c].level))); });
  row(miniButton('Back', openField));
}

/* ---- Ciphers ---- */
function showCiphers(){
  screen('Ciphers', 'Secret messages, from easy to tricky. Check in at real places to unlock more.');
  CIPHERS.forEach(c => { const got = !!Q.field.solved[c.id], open = got || stampCount() >= c.need;
    const b = fieldRow(c.name, got ? '✓ Solved' : open ? `+${CIPHER_POINTS}` : `🔒 ${plural(c.need, 'check-in')}`, got, () => showCipher(c)); b.disabled = !open; });
  row(miniButton('Back', openField));
}
function showCipher(c){
  const got = !!Q.field.solved[c.id];
  screen(c.name, '');
  const code = document.createElement('div'); code.className = 'cipher'; code.textContent = c.text; questBody.appendChild(code);
  if (got){ fieldNote('Answer: ' + c.answer); fieldNote(c.learn); row(miniButton('Back', showCiphers)); return; }
  const guess = field('What does it say?', 60), msg = fieldNote(''); msg.setAttribute('role', 'status');
  const go = () => {
    if (normal(guess.value) !== normal(c.answer)){ msg.className = 'fieldmsg'; msg.textContent = 'Not yet. Try again, or take a hint.'; return; }
    const badges = earn(() => { Q.field.solved[c.id] = TODAY_YMD; }); showCipher(c); showBadges(badges);
  };
  guess.onkeydown = e => { if (e.key === 'Enter') go(); };
  row(primary(miniButton('Check', go)), miniButton('Hint', () => { msg.className = ''; msg.textContent = c.hint; }), miniButton('Back', showCiphers));
}

/* ---- Scoreboard ---- */
function showBoard(){
  const F = Q.field, p = fieldPoints(), total = points();
  screen('Scoreboard', '');
  const rows = [{ name:F.name || 'You', total, places:p.places, stamps:stampCount(), badges:BADGES.filter(b => b.ok(foundRows())).length, me:1 }, ...F.friends].sort((a, b) => b.total - a.total);
  const d = document.createElement('div');
  d.innerHTML = `<table class="board"><thead><tr><th>Player</th><th>Level</th><th>Check-ins</th><th>Points</th></tr></thead><tbody>${rows.map(r => `<tr${r.me ? ' class="me"' : ''}><td>${esc(r.name)}</td><td>${esc(levelFor(r.total)[1])}</td><td>${Number(r.stamps)}</td><td>${Number(r.total)}</td></tr>`).join('')}</tbody></table>`;
  questBody.appendChild(d);
  fieldNote(`Yours: ${p.places} from places, ${p.skills} from certs and degrees, ${p.people} from people, ${p.puzzles} from ciphers, ${p.sets} from collections, ${p.trips} from road trips, ${p.legends} from legends, ${p.daily} from daily puzzles, ${p.cards} from con cards, ${p.journey} from looking closer and keeping in touch, ${p.missions} from missions, ${p.cases + p.signal} from mysteries, ${p.terminal} from Ping’s Terminal, ${p.paths} from career paths, ${total - p.total} from quests.`);
  fieldHead('Play with friends');
  fieldNote('Send a friend your score card, and paste theirs here. It holds your nickname, points, and check-in and badge counts. Scores run on trust, so play fair.');
  const name = field('Your nickname (skip your real name)', 24); name.value = F.name;
  const msg = fieldNote(''); msg.setAttribute('role', 'status');
  const out = document.createElement('textarea'); out.readOnly = true; out.hidden = true; out.className = 'cardtext'; out.setAttribute('aria-label', 'Your score card');
  row(primary(miniButton('Share my score card', async () => {
    F.name = name.value.trim(); if (!F.name){ msg.className = 'fieldmsg'; msg.textContent = 'Pick a nickname first.'; name.focus(); return; }
    saveQuest();
    const text = `${F.name} has ${total} points on the US Cyber Resource Map. Add me to your scoreboard: ${makeCard(F.name, total)}`;
    try { if (navigator.share && isMobile()) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); msg.className = ''; msg.textContent = 'Copied. Paste it to a friend.'; } }
    catch(e){ if (e.name === 'AbortError') return; out.value = text; out.hidden = false; out.focus(); out.select(); msg.textContent = 'Copy the text below.'; }
  })));
  questBody.appendChild(out);
  const paste = field('Paste a friend’s score card', 600), said = fieldNote(''); said.setAttribute('role', 'status');
  row(miniButton('Add friend', () => {
    const c = readCard(paste.value); if (!c){ said.className = 'fieldmsg'; said.textContent = 'That doesn’t look like a score card. Copy the whole message.'; return; }
    F.friends = [...F.friends.filter(f => f.name !== c.name), c].slice(-50); saveQuest(); showBoard();
  }), ...(F.friends.length ? [miniButton('Clear friends', () => { F.friends = []; saveQuest(); showBoard(); })] : []), miniButton('Back', openField));
}
