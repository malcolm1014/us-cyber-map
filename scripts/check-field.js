// Tests the real-world game: landmark data, check-in range, ciphers, points, badges and score cards.
// Usage: node scripts/check-field.js   (exits 1 on any failure)
// Runs as two processes, each taking half of the long per-landmark and per-state loops. FIELD_PARTS=1 runs it as one.
const fs = require('fs'), vm = require('vm'), path = require('path'), dir = path.join(__dirname, '..');
const PARTS = Math.max(1, +(process.env.FIELD_PARTS || Math.min(2, require('os').cpus().length))), PART = +(process.env.FIELD_PART || 0);
if (process.env.FIELD_PART === undefined && PARTS > 1){ runParts(); return; }
function runParts(){
  const { fork } = require('child_process'), all = []; let left = PARTS, broke = false;
  for (let k = 0; k < PARTS; k++){
    const p = fork(__filename, { env:{ ...process.env, FIELD_PARTS:String(PARTS), FIELD_PART:String(k) } }); p.on('message', m => { all[k] = m; });
    p.on('exit', code => { if (code || !all[k]) broke = true; if (--left) return;
      if (all.filter(Boolean).length < PARTS){ console.log('FAIL a part of the check stopped early'); process.exit(1); }
      const sum = f => all.reduce((t, m) => t + m[f], 0); report({ ...all[0], n:sum('n'), bad:sum('bad'), lonely:sum('lonely'), far:all.flatMap(m => m.far).sort((a, b) => b[0] - a[0]), trips:all.flatMap(m => m.trips) }); process.exit(broke || sum('bad') ? 1 : 0); });
  }
}
function report({ n, bad, lonely, far, trips, tail }){
  console.log('farthest first trips (miles):', far.slice(0, 6).map(x => x.join(' ')).join(', '), '| median', far[far.length >> 1][0], '| states that can finish within', [50, 100, 150, 200, 300, 999].map(m => m + ' mi: ' + trips.filter(t => t[0] === m).length).join(', '), '| over 100:', trips.filter(t => t[0] > 100).map(t => t[1]).sort().join(' '));
  console.log(`field checks ${n} | failed ${bad} | ${tail[0]} | with nothing nearby ${lonely} | ${tail[1]}`);
}
const read = f => fs.readFileSync(path.join(dir, f), 'utf8'), html = read('index.html'), quest = read('quest.js'), top = f => { const t = read(f); return t.slice(0, t.indexOf('/* ---- Page half')); }, field = read('landmarks.js') + top('field.js') + '\n' + top('story.js') + '\n' + top('signal.js') + '\n' + top('trips.js') + '\n' + top('legends.js') + '\n' + top('daily.js') + '\n' + top('conday.js') + '\n' + top('pinglife.js'), cat = read('cat.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('not found: ' + a); return s.slice(i, j + b.length); };
const c = { console, TextEncoder, TextDecoder, btoa, atob, Date };
const src = read('data.js') + '\n' + cut(html, 'const CERTS =', '\n};') + cut(html, 'const CERT_GROUPS =', '\n];') + cut(html, 'const CERT_INFO =', '\n};')
  + cut(html, 'function milesTo', '\n}') + '\n' + cut(html, 'function isVague', '}\n') + cut(html, 'function resourceId', '}\n')
  + "let TODAY_YMD = '2027-08-06'; const isPast = r => r.next < TODAY_YMD, looksInactive = () => false, CAT_LESSONS = Array.from({ length:26 }, (_, i) => ({ id:'l' + i }));" + 'const isOngoing = r => !!r.live, byId = new Map([...RESOURCES].reverse().map(r => [resourceId(r), r])), foundRows = () => [], beenRows = () => [], lessonsLearned = () => [], LESSON_POINTS = 5;\n'
  + field + '\nconst Q = { found:{}, been:{}, wins:{}, cat:{ learned:{} }, field:cleanField() }, BADGES = FIELD_BADGES;\n' + cut(quest, 'const points =', ';\n')
  + 'globalThis.G = { nextFind, LANDMARK_HOURS, RESOURCES, LANDMARKS, CIPHERS, CERTS, CERT_GROUPS, CERT_INFO, DEGREES, PEOPLE, Q, points, fieldPoints, inRange, FIELD_BADGES, makeCard, readCard, cleanField, normal, levelFor, resourceId, isVague, certPoints, LANDMARK_SETS, MISSIONS, weeklyMissions, settleMissions, weekOf, nearbyFor, LEGENDS, legendChoices, legendPoints, legendsMet, dailyFor, dailyStreak, dailyWeeks, dailyPoints, SQUARES, cardFor, cardPoints, cardsPoints, cardLines, conCards, TRIPS, tripStops, tripMiles, tripCons, tripsDone, setDone, CLUES, SIGNAL_END, stampFits, usableStamps, looksInactive, clueNear, signalSpot, signalPoints, signalDone, CASES, NIGHT, LIGHT, ROBOT, HOTEL, SERIES, PATHS, settlePaths, caseRight, casesSolved, pathDone, stepsDone, storyPoints, exactPin, setsDone, milesTo, setToday:d => { TODAY_YMD = d; } };';
vm.runInNewContext(src, c); const G = c.G; let n = 0, bad = 0;
/* Shared checks run in every part but count once, in part 0. A failure always counts. */
let mine = PART === 0; const ok = (name, v) => { if (mine) n++; if (!v){ bad++; console.log('FAIL', name); } };
const split = (list, fn) => { const was = mine; mine = true; list.forEach((x, i) => { if (i % PARTS === PART) fn(x, i); }); mine = was; };
const at = (o, acc = 20) => ({ lat:o.lat, lng:o.lng, accuracy:acc });
ok('unique landmark ids', new Set(G.LANDMARKS.map(l => l.id)).size === G.LANDMARKS.length);
split(G.LANDMARKS, l => {
  ok(l.id + ' fields', l.name && /, [A-Z]{2}$/.test(l.city) && l.clue && l.about && l.tip && l.radius > 0 && l.radius <= 1.3 && G.LANDMARK_SETS[l.set] && l.lat > 18 && l.lat < 72 && l.lng < -66 && l.lng > -180);
  ok(l.id + ' stamps on the spot', G.inRange(at(l)).some(h => h.id === 'lm:' + l.id));
  ok(l.id + ' not from 2 miles', !G.inRange({ lat:l.lat + 2 / 69, lng:l.lng, accuracy:1600 }).some(h => h.id === 'lm:' + l.id));
  ok(l.id + ' city agrees with map', G.RESOURCES.filter(r => r.st === l.city.slice(-2) && !G.isVague(r)).some(r => Math.hypot(r.lat - l.lat, (r.lng - l.lng) * .8) < 3));
  ok(l.id + ' riddle keeps the secret', !l.clue.toLowerCase().includes(l.name.toLowerCase()));
});
/* Opening hours: real ids, a secure link, short text, and no name that gives the riddle away. */
Object.entries(G.LANDMARK_HOURS).forEach(([id, h]) => { const l = G.LANDMARKS.find(x => x.id === id); ok('hours ' + id, l && h.length === 2 && /[.]$/.test(h[0]) && h[0].length <= 110 && !h[0].toLowerCase().includes(l.name.toLowerCase()) && new URL(h[1]).protocol === 'https:'); });
const con = G.RESOURCES.find(r => r.category === 'con' && !G.isVague(r)), has = () => G.inRange(at(con)).some(h => h.r === con);
ok('con closed when not running', !has()); con.live = 1; ok('con open while running', has()); delete con.live;
const named = n => G.RESOURCES.find(r => r.name === n); ok('city-center pins never stamp', !G.inRange(at(named('Elko ARC'))).some(h => h.r && !G.exactPin(h.r)) && !G.exactPin(named('Elko ARC')));
ok('a real address does stamp', G.inRange(at(named('SYN Shop'))).some(h => h.r === named('SYN Shop')));
const exact = G.RESOURCES.filter(r => r.category !== 'con' && G.exactPin(r)).length;
const vague = G.RESOURCES.find(G.isVague); ok('state-only pins never stamp', !vague || !G.inRange(at(vague)).some(h => h.r === vague));
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', shift = (s, k) => { let i = 0; return s.replace(/[A-Z]/g, ch => A[(A.indexOf(ch) - k(i++) + 26) % 26]); };
const morse = { '-...':'B', '.-':'A', '-..':'D', '--.':'G', '.':'E' };
const solve = { caesar:t => shift(t, () => 3), binary:t => t.split(' ').map(b => String.fromCharCode(parseInt(b, 2))).join(''), hex:t => t.split(' ').map(b => String.fromCharCode(parseInt(b, 16))).join(''), morse:t => t.split(' ').map(x => morse[x]).join(''),
  mirror:t => [...t].reverse().join(''), nato:t => t.split(' ').map(w => w[0]).join(''), numbers:t => t.split(/[ /]+/).map(x => A[x - 1]).join(''), atbash:t => t.replace(/[A-Z]/g, ch => A[25 - A.indexOf(ch)]), rot13:t => shift(t, () => 13),
  rail:t => { const [a, b] = t.split(' '); return [...a].map((ch, i) => ch + (b[i] || '')).join(''); }, polybius:t => t.split(' ').map(p => A.replace('J', '')[(p[0] - 1) * 5 + +p[1] - 1]).join(''), xor:t => t.split(' ').map(h => String.fromCharCode(parseInt(h, 16) ^ 0x2A)).join(''), base64:t => atob(t), vigenere:t => shift(t, i => A.indexOf('PING'[i % 4])) };
const kase = id => G.CASES.find(x => x.id === id), lessonIds = new Set([...cat.matchAll(/id:'([a-z0-9]+)'/g)].map(m => m[1]));
const everyCase = G.SERIES.flatMap(s => s.cases); everyCase.forEach(x => ok('case ' + x.id, x.story && x.evidence && x.ask && x.why && x.skill && (x.options ? x.options.length === 3 && G.caseRight(x, x.pick) && [0, 1, 2].filter(i => G.caseRight(x, i)).length === 1 : G.caseRight(x, ' ' + x.answer.toLowerCase() + '. ') && !G.caseRight(x, '') && x.hint)));
ok('nine letters spell the key', G.CASES.map(x => x.letter || '').join('') === 'BECURIOUS');
ok('finale decodes', G.normal(shift(kase('finale').evidence, i => A.indexOf('CURIOUS'[i % 7]))) === G.normal(kase('finale').answer));
ok('hash case has one mismatch', (() => { const [a, b] = kase('hash').evidence.split('WHAT WE FOUND').map(t => Object.fromEntries([...t.matchAll(/^(\w+)\s+([0-9a-f]{24})$/gm)].map(m => [m[1], m[2]]))); const d = Object.keys(a).filter(k => a[k] !== b[k]); return Object.keys(a).length === 3 && d.length === 1 && d[0] === kase('hash').answer; })());
ok('time case', new Date('2027-08-07T02:15:00Z').toLocaleString('en-US', { timeZone:'America/Los_Angeles', month:'long', day:'numeric', hour:'numeric', minute:'2-digit' }).replace(/\s/g, ' ') === 'August 6 at 7:15 PM');
ok('link case', ['A', 'B', 'C'].filter(k => new URL(kase('link').evidence.match(new RegExp(k + '\\s+(\\S+)'))[1]).hostname.endsWith('.example.com')).join() === kase('link').options[kase('link').pick]);
ok('photo case is Phoebe', (() => { const p = G.LANDMARKS.find(l => l.id === 'phoebe'); return kase('photo').evidence.includes(p.lat + ' N') && kase('photo').evidence.includes(-p.lng + ' W'); })());
ok('evidence uses reserved names only', everyCase.every(x => (x.evidence.match(/\b[\w-]+\.(com|net|org)\b/g) || []).every(h => /^(example|examp1e)\./.test(h)) && (x.evidence.match(/\d+\.\d+\.\d+\.\d+/g) || []).every(h => /^(203\.0\.113|192\.0\.2|198\.51\.100)\./.test(h))));
const pathText = cut(read('story.js'), 'const PATHS =', '\n];'), refs = (fn, set, what) => [...pathText.matchAll(new RegExp(fn + '\\(([^)]*)\\)', 'g'))].flatMap(m => m[1].match(/'[^']+'/g) || []).forEach(q => ok('path ' + what + ' ' + q, set.has(q.slice(1, -1))));
refs('hasCert', new Set(Object.keys(G.CERTS)), 'cert'); refs('talked', new Set(G.PEOPLE.map(p => p.id)), 'person'); refs('learnedAll', lessonIds, 'lesson'); refs('cracked', new Set(G.CIPHERS.map(x => x.id)), 'cipher'); refs('caseDone', new Set(everyCase.map(x => x.id)), 'case'); refs('setFound', new Set(Object.keys(G.LANDMARK_SETS)), 'collection'); refs('stampedKind', new Set(G.RESOURCES.map(x => x.category)), 'category');
G.CIPHERS.forEach(x => ok('cipher ' + x.id + ' → ' + solve[x.id](x.text), G.normal(solve[x.id](x.text)) === G.normal(x.answer)));
/* Road trips use real landmarks, once each, in a sensible driving order. */
G.TRIPS.forEach(t => { const s = G.tripStops(t); ok('trip ' + t.id, s.every(Boolean) && new Set(t.stops).size === t.stops.length && s.length >= 4); const d = s.slice(1).map((l, i) => Math.round(G.milesTo(s[i], l))), swaps = s.slice(1, -1).some((_, i) => { const u = [...t.stops]; [u[i + 1], u[i + 2]] = [u[i + 2], u[i + 1]]; return G.tripMiles({ stops:u }) < G.tripMiles(t) * .9; }); ok('trip legs ' + t.id + ' ' + d.join('/'), Math.max(...d) <= 330); ok('trip order ' + t.id, !swaps); if (!PART) console.log('trip', t.id, d.join(' + '), '=', Math.round(G.tripMiles(t)), 'mi | cons', G.tripCons(t).map(o => o.r.name + ' ' + o.r.next).join('; ') || 'none'); });
/* A collection finished before the second batch stays finished; an unfinished one does not. */
const before = k => Object.fromEntries(G.LANDMARKS.filter(l => !l.batch && (l.was || l.set) === k).map(l => ['lm:' + l.id, { on:'x' }]));
ok('old Vegas set kept', Object.keys(G.cleanField({ stamps:before('vegas') }).sets).join() === 'vegas'); ok('old odd set kept', Object.keys(G.cleanField({ stamps:before('odd') }).sets).join() === 'odd');
const almost = before('vegas'); delete almost['lm:mob']; ok('unfinished set not given', !Object.keys(G.cleanField({ stamps:almost }).sets).length); ok('new saves are not upgraded again', !Object.keys(G.cleanField({ roster:2, stamps:before('vegas') }).sets).length);
/* Legends: nobody's name is in their own clues, and every card has four different choices. */
G.LEGENDS.forEach(l => { const names = l.name.replace(/[“”]/g, '').split(' ').filter(w => w.length > 3), o = G.legendChoices(l); ok('legend ' + l.id, l.clues.length === 3 && l.about && new Set(o).size === 4 && o.every(x => x.group === l.group) && o.includes(l) && !l.clues.slice(0, 2).some(c => names.some(n => c.includes(n))) && (!l.see || G.LANDMARKS.some(x => x.id === l.see))); });
ok('legend answers are not always in one spot', new Set(G.LEGENDS.map(l => G.legendChoices(l).indexOf(l))).size === 4);
/* Daily puzzles: solve three years of them from what the player sees. */
const dots = { '.-':'A', '-...':'B', '-.-.':'C', '-..':'D', '.':'E', '..-.':'F', '--.':'G', '....':'H', '..':'I', '.---':'J', '-.-':'K', '.-..':'L', '--':'M', '-.':'N', '---':'O', '.--.':'P', '--.-':'Q', '.-.':'R', '...':'S', '-':'T', '..-':'U', '...-':'V', '.--':'W', '-..-':'X', '-.--':'Y', '--..':'Z' };
const crack = { 'Binary':p => { const [a, b] = p.evidence.split('\n').map(l => l.trim().split(/ +/).map(Number)); return a.reduce((n, v, i) => n + v * b[i], 0); }, 'Caesar cipher':p => shift(p.evidence, () => +p.ask.match(/moved (\d+)/)[1]), 'Counting hops':p => { const [a, b] = p.evidence.match(/\d+/g).map(Number); return a - b; }, 'Hexadecimal':p => parseInt(p.evidence, 16), 'Morse code':p => p.evidence.split('\n')[0].split('   ').map(c => dots[c]).join(''), 'File permissions':p => [...p.evidence.split('\n').pop()].reduce((n, c) => n + ({ r:4, w:2, x:1 }[c] || 0), 0), 'Reading links':p => new URL(p.evidence).hostname.split('.').slice(-2).join('.'), 'Well-known ports':p => { const m = { 'secure remote login':22, 'turning names into addresses':53, 'web pages without encryption':80, 'encrypted web pages':443, 'sending mail between servers':25, 'Windows remote desktop':3389, 'old-style file transfer':21, 'remote login with no encryption':23 }[p.ask.match(/for (.*)\?/)[1]]; return p.evidence.includes(String(m)) ? m : 'missing'; }, 'Network sizes':p => 2 ** (32 - p.evidence.match(/\/(\d+)/)[1]), 'Password math':p => { const [n, c] = [p.evidence.match(/^\d+/)[0], p.evidence.match(/\n(\d+)/)[1]]; return c ** n; } };
let badDays = 0; const kinds = {}, all3 = new Set(); for (let i = 0; i < 1096; i++){ const d = new Date(Date.UTC(2026, 11, 24 + i)).toISOString().slice(0, 10), p = G.dailyFor(d); kinds[p.skill] = (kinds[p.skill] || 0) + 1; all3.add(p.skill + p.evidence + p.ask); if (G.normal(crack[p.skill](p)) !== G.normal(p.answer) || !p.hint || !p.why || !p.answer){ badDays++; if (badDays < 4) console.log('bad day', d, p); } }
ok('three years of daily puzzles solve', badDays === 0 && Object.keys(kinds).length === 10); console.log('daily puzzles: 1096 days,', all3.size, 'different');
{ const f = G.Q.field; G.setToday('2027-03-10'); for (let i = 1; i <= 9; i++) f.daily['2027-03-0' + i] = 1; ok('streak waits for today', G.dailyStreak() === 9 && G.dailyWeeks() === 1 && G.dailyPoints() === 140); delete f.daily['2027-03-05']; ok('a missed day ends the streak', G.dailyStreak() === 4 && G.dailyWeeks() === 0);
  f.daily = {}; ['2027-02-27', '2027-02-28', '2027-03-01'].forEach(d => { f.daily[d] = 1; }); G.setToday('2027-03-01'); ok('streak crosses months', G.dailyStreak() === 3); f.daily = {}; G.setToday('2027-08-10');
  const c1 = G.RESOURCES.find(r => r.category === 'con'), id = G.resourceId(c1); f.cards[id] = {}; G.cardFor(id).forEach(s => { f.cards[id][s.id] = 'x'; }); ok('card needs a check-in', G.cardsPoints() === 0); f.stamps[id] = { on:'x' }; ok('full card pays 240', G.cardsPoints() === 240 && G.cardLines(id) === 8 && new Set(G.cardFor(id)).size === 9); G.cardFor(id).slice(3).forEach(s => { delete f.cards[id][s.id]; }); ok('one line pays 80', G.cardsPoints() === 80); f.cards = {}; f.stamps = {}; }
{ const b = read('backup.js'), clean = b.slice(b.indexOf('function cleanSave'), b.indexOf('/* Combine')), join = b.slice(b.indexOf('function mergeSaves'), b.indexOf('/* ---- The code')); Object.keys(G.cleanField()).filter(k => k !== 'roster').forEach(k => ok('backed up: ' + k, clean.includes(k + ':') && join.includes(k + ':'))); }
{ const names = [...cut(quest, 'const BADGES = [', '...FIELD_BADGES').matchAll(/name:'([^']+)'/g)].map(m => m[1]).concat(G.FIELD_BADGES.map(b => b.name)); names.forEach((x, i) => ok('badge name used once: ' + x, names.indexOf(x) === i)); }
const F = G.Q.field; ok('starts at zero', G.points() === 0);
Object.keys(G.LANDMARK_SETS).forEach(k => ok('collection size ' + k, G.LANDMARKS.filter(l => l.set === k).length >= 3));
G.LANDMARKS.forEach((l, i) => ok(l.id + ' is not a duplicate', !G.LANDMARKS.slice(i + 1).some(x => G.milesTo(l, x) < .05)));
/* Two years of weeks: always three different missions, and finishing them pays once. */
for (let w = 0; w < 104; w++){ const d = new Date(Date.UTC(2027, 0, 4 + w * 7)).toISOString().slice(0, 10); G.setToday(d); const m = G.weeklyMissions(); if (m.length !== 3 || new Set(m.map(x => x.id)).size !== 3){ ok('missions in week ' + d, false); } }
G.setToday('2027-08-08'); ok('Sunday and Monday are different weeks', G.weekOf('2027-08-08') + 1 === G.weekOf('2027-08-09') && G.weekOf('2027-08-02') === G.weekOf('2027-08-08'));
for (let i = 0; i < 5; i++) G.Q.found['f' + i] = '2027-08-03'; ['talk', 'newer', 'organizer', 'teacher'].forEach(kind => F.people.push({ kind, on:'2027-08-03' })); F.solved.caesar = '2027-08-03'; [0, 1, 2].forEach(i => { G.Q.cat.learned['l' + i] = '2027-08-03'; });
const grp = G.RESOURCES.find(r => r.category === 'meetup' && G.exactPin(r)); F.stamps[G.resourceId(grp)] = { on:'2027-08-03', photo:1 };
G.settleMissions(); G.settleMissions(); ok('all three missions finish once', Object.keys(F.missions).length === 3 && G.fieldPoints().missions === 120);
G.setToday('2027-08-10'); G.settleMissions(); ok('old progress does not count next week', Object.keys(F.missions).length === 3);
G.FIELD_BADGES.filter(b => /Mission ready|Perfect week/.test(b.name)).forEach(b => ok('badge can be earned: ' + b.name, b.ok())); G.Q.found = {}; G.Q.cat.learned = {}; F.people = []; F.solved = {}; F.missions = {}; delete F.stamps[G.resourceId(grp)]; G.setToday('2026-12-24');
let lonely = 0; split(G.LANDMARKS, l => { const near = G.nearbyFor(l), all = [...near.con, ...near.group, ...near.school]; if (!all.length) lonely++; ok(l.id + ' nearby list', near.landmark && all.length <= 6); });
const talk = cut(cat, 'const CAT_TALK =', '\n};'); vm.runInNewContext(talk + 'globalThis.T = CAT_TALK;', c); 
{ const g = read('greet.js'), Q2 = { run:null, cat:{ said:{}, quiet:false }, field:{ daily:{} } }, x = vm.createContext({ URLSearchParams, RESOURCES:G.RESOURCES, Q:Q2, CAT_MAX:210, TODAY_YMD:'2026-12-24', streak:0, isVague:G.isVague, looksInactive:() => false, fmtDates:() => 'Jan 30–Feb 2, 2027', plural:(k, one) => k + ' ' + one + (k === 1 ? '' : 's') });
  vm.runInContext('const dailyStreak = () => streak, savedSoon = () => null, pingAway = 9, pingNick = () => "Handshake", pingBook = () => ({ told:{ snack:1 } });\n' + top('pingself.js') + g.slice(0, g.indexOf('/* ---- Page half')) + '\nglobalThis.H = { tourLines, helloLines, nextCon, greetable };', x); const H = x.H, fine = v => v.length && v.every(l => l.t && l.t.length <= 210 && !/undefined|null|NaN/.test(l.t));
  ok('tour messages fit', fine(H.tourLines(true)) && fine(H.tourLines(false))); ok('next con is in the future', H.nextCon().next > '2026-12-24');
  for (const s of [0, 1, 9]) for (const d of [{}, { '2026-12-24':1 }]) for (const run of [null, { from:1, stops:['a'] }]){ x.streak = s || (d['2026-12-24'] ? 1 : 0); Q2.field.daily = d; Q2.run = run; ok('hello fits ' + s, fine(H.helloLines())); }
  ok('greets on a plain or filtered link', H.greetable('') && H.greetable('?r=2&q=radio')); ok('leaves shared places alone', ['?pin=a', '?trail=vegas', '?net=dc', '?play'].every(s => !H.greetable(s)));
  Q2.cat.said.nohello = 1; const off = !H.greetable(''); Q2.cat.said = {}; Q2.cat.quiet = true; ok('respects quiet', off && !H.greetable('')); }
/* Ping's cat life: captions, treasures, friendship, sound and rewards */
{ const all = read('pinglife.js'), t = all.slice(0, all.indexOf('/* ---- Page half')), poses = read('ping3d.js'), F = {}, x = vm.createContext({ Q:{ field:{ pets:{}, finds:{} } }, TODAY_YMD:'2026-12-24', FIELD_BADGES:[], SET_POINTS:250, TRIP_POINTS:150, LANDMARK_SETS:G.LANDMARK_SETS, TRIPS:G.TRIPS });
  vm.runInContext(poses.slice(0, poses.indexOf('/* ---- Page half')).replace(/^const wearing.*$/m, '') + t + '\nglobalThis.L = { FINDS, BONDS, CAPTIONS, PLACE_THOUGHTS, HOUR_THOUGHTS, hourThought, bondFor, nextBond, careTotal, nextFind, findsGot, purrWave, mrrpWave, rewardsFor, PING_POSES, PING_PROPS, OUTFITS, FIELD_BADGES };', x); const L = x.L, text = v => typeof v === 'string' && v.length > 2 && !/'/.test(v);
  ok('captions fit and match a pose', Object.entries(L.CAPTIONS).every(([k, v]) => (L.PING_POSES[k] || k === 'zoom') && v.every(c => text(c) && c.length <= 45))); ok('every kind of place has a thought', G.RESOURCES.every(r => L.PLACE_THOUGHTS[r.category]) && Object.values(L.PLACE_THOUGHTS).flat().every(c => text(c) && c.length <= 60));
  ok('a thought for every hour', [...Array(24).keys()].every(h => text(L.hourThought(h)))); ok('treasures', new Set(L.FINDS.map(f => f.id)).size === L.FINDS.length && L.FINDS.every(f => /^[a-z]+$/.test(f.id) && f.icon && text(f.name) && text(f.fact) && text(f.say) && f.fact.length <= 130));
  const seen = new Set(); for (let i = 0; i < L.FINDS.length; i++){ const f = L.nextFind(); seen.add(f.id); x.Q.field.finds[f.id] = 'x'; } ok('every treasure can be found', seen.size === L.FINDS.length && L.nextFind() === null);
  ok('friendship', L.bondFor(0).at === 0 && L.bondFor(9).at === 0 && L.bondFor(10).name === 'Buddy' && L.bondFor(9999).name === 'Family' && !L.nextBond(250)); x.Q.field.pets = { a:10, b:90 }; ok('Ping badges can be earned', L.careTotal() === 100 && L.FIELD_BADGES.every(b => b.ok()));
  const purr = L.purrWave(8000, 3), mrrp = L.mrrpWave(8000), peak = w => w.reduce((m, v) => Math.max(m, Math.abs(v)), 0); ok('purr and mrrp are clean', [purr, mrrp].every(w => w.every(Number.isFinite) && peak(w) > .15 && peak(w) <= 1 && Math.abs(w[0]) < .02 && Math.abs(w[w.length - 1]) < .02));
  const base = { pts:100, level:'A', wear:['bow'], sets:[], trips:[], bond:'New friend' }, r = (n, b = []) => L.rewardsFor(base, { ...base, ...n }, b);
  ok('no reward for nothing', !r({}).items.length && !r({}).pts); ok('undoing earns nothing', !r({ pts:50, level:'0' }).items.length && r({ pts:50 }).pts === 0); ok('small win', r({ pts:140 }).pts === 40 && !r({ pts:140 }).items.length);
  const big = r({ pts:900, level:'B', wear:['bow', 'party'], sets:['cats'], trips:['delta'], bond:'Buddy' }, [{ icon:'x', name:'Badge', how:'Do it' }]); ok('big win lists everything once', big.items.length === 6 && big.items.every(i => i.icon && text(i.name) && text(i.line)) && big.items.filter(i => i.wear).length === 1); }
/* 3D Ping: every pose, at any moment, in every outfit, gives real numbers and stays in the picture. */
{ const t = read('ping3d.js'), x = vm.createContext({}); vm.runInContext(read('pingmind.js') + t.slice(0, t.indexOf('/* ---- Page half')) + '\nglobalThis.P = { newMind, mindStep, moodWord, ROUTINES, nextRoutine, TOUCH, touchStep, touchZone, glide, sway, newLife, lifeStep, meowWave, dayPulse, pingSpots, OUTFITS, PING_POSES, PING_DANCES, PING_PROPS, SIT, poseAt, buildPing, pingShape };', x); const P = x.P, real = v => Array.from(v).every(Number.isFinite);
  Object.keys(P.PING_POSES).forEach(name => { let good = true, low = 9, high = 0; for (let i = 0; i < 60; i++){ const pose = P.poseAt(name, i * .173); if (Object.keys(pose).length !== Object.keys(P.SIT).length) good = false; P.buildPing(pose, P.OUTFITS[i % P.OUTFITS.length].id, P.PING_PROPS[name]).forEach(q => { if (!real(q.m) || !real(q.k) || !q.c || q.k.some(v => v <= 0)) good = false; low = Math.min(low, q.m[13]); high = Math.max(high, q.m[13]); }); } ok('pose ' + name, good && low > -.35 && high < 3); });
  /* Ping's mind and body language */
  const seeded = n => () => (n = n * 16807 % 2147483647) / 2147483647, poses = new Set(Object.keys(P.PING_POSES)); let steps = true, tame = true; const did = new Set();
  [0, 6, 12, 19].forEach(hour => { const rnd = seeded(hour + 5), m = P.newMind(hour, rnd); let last = '', asleep = 0, all = 0; for (let i = 0; i < 400; i++){ const r = P.nextRoutine(m, [0, 20, 60, 300][i % 4], rnd); did.add(r.name); if (r.name === last) steps = false; last = r.name; r.steps.forEach(([a, b, how]) => { if (a === 'go' ? !['far', 'prey', 'person', 'pin'].includes(b) || !poses.has(how) : !(b > 0 && b < 60) || a !== 'zoom' && !poses.has(a)) steps = false; const secs = a === 'go' ? 3 : b; all += secs; if (a === 'sleep') asleep += secs; for (let q = 0; q < secs; q += .5) P.mindStep(m, .5, { hour, act:a, fast:a === 'zoom', touched:false }); ['energy', 'play', 'social', 'dirty'].forEach(k => { if (!(m[k] >= 0 && m[k] <= 1)) tame = false; }); if (!P.moodWord(m)) tame = false; }); } ok('Ping naps, but not all day, at ' + hour, asleep / all > .03 && asleep / all < .5); });
  ok('routines use real poses and never repeat', steps); ok('moods stay in range', tame); ok('every routine happens', did.size === Object.keys(P.ROUTINES).length);
  const until = (zone, care) => { const m = P.newMind(12, seeded(3)); let n = 0; while (P.touchStep(m, zone, care) !== 'enough' && n < 500) n++; return n; }; ok('petting: chin beats belly, and friends get longer', until('chin', 0) > until('belly', 0) && until('belly', 300) > until('belly', 0) && until('chin', 0) >= 15);
  ok('every touch has a pose', Object.keys(P.TOUCH).every(z => [0, 50].every(c => poses.has(P.touchStep(P.newMind(9, seeded(8)), z, c)))) && poses.has('enough')); const spots = P.pingSpots(P.SIT); ok('hands land on the picture', Object.values(spots).flat().every(v => v > 0 && v < 1) && spots.head[1] < spots.belly[1] && Object.keys(spots).sort().join() === Object.keys(P.TOUCH).sort().join() && P.touchZone(spots, ...spots.chin) === 'chin');
  { const rnd = seeded(11), s = P.newLife(); let good = true, blinks = 0, was = 1; for (let i = 0; i < 9000; i++){ const v = P.lifeStep(s, [.016, .033, .1][i % 3], { asleep:i > 6000, speed:i % 900 < 200 ? 400 : 0, turning:i % 50 < 9 ? 14 : 0, excite:i % 700 < 90 ? 1 : 0, light:i % 2000 < 900, look:i % 400 < 200 ? [3, -3] : null }, rnd); if (!real(Object.values(v)) || v.pupil < 0 || v.pupil > 1 || Math.abs(v.w1) > 3 || Math.abs(v.w2) > 5 || Math.abs(v.gx) > 1) good = false; if (v.lid < .5 && was >= .5) blinks++; was = v.lid; if (i % 90 === 0) P.buildPing(P.poseAt('walk', i * .1), 'bow', '', v).forEach(q => { if (!real(q.m) || !real(q.k) || q.k.some(x => x <= 0)) good = false; }); } ok('small movements stay sane, with blinks', good && blinks > 40 && blinks < 300); }
  { let [a, v] = [0, 0], over = 0; for (let i = 0; i < 300; i++){ [a, v] = P.glide(a, v, 1, 9, .03); over = Math.max(over, a); } ok('gliding stops without overshoot', Math.abs(a - 1) < 1e-3 && over < 1.0001); }
  { const w = P.meowWave(8000), top = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0); ok('meow is clean', w.every(Number.isFinite) && top > .15 && top <= 1 && Math.abs(w[0]) < .02 && Math.abs(w[w.length - 1]) < .02); }
  ok('dances exist', P.PING_DANCES.every(d => P.PING_POSES[d])); const plain = P.buildPing(P.poseAt('sit', 1), '').length; P.OUTFITS.forEach(o => ok('outfit ' + o.id, P.buildPing(P.poseAt('sit', 1), o.id).length > plain && o.how && !/'/.test(o.how)));
  ['ball', 'cone', 'ring', 'box'].forEach(k => { const s = P.pingShape(k), pts = s.v.length / 6; ok('shape ' + k, real(s.v) && s.f.length % 3 === 0 && s.f.every(i => i < pts)); }); }
Object.entries(c.T).forEach(([k, v]) => ok('Ping talk ' + k, v.every(x => x.t && x.t.length <= 210)));
G.LANDMARKS.forEach(l => { F.stamps['lm:' + l.id] = { on:'x' }; }); const sets = Object.keys(G.LANDMARK_SETS).length; ok('landmarks 100 each, collections 250 each', G.points() === 100 * G.LANDMARKS.length + 250 * sets + 150 * G.TRIPS.length && G.tripsDone() === G.TRIPS.length && G.setsDone().length === sets);
F.stamps['lm:phoebe'].photo = 1; ok('photo adds 50', G.fieldPoints().places === 100 * G.LANDMARKS.length + 50);
F.stamps['lm:gone'] = { on:'x', photo:1 }; F.stamps['no|such|place'] = { on:'x' }; ok('unknown places score nothing', G.fieldPoints().places === 100 * G.LANDMARKS.length + 50);
const school = G.RESOURCES.find(r => r.category === 'school'); F.stamps[G.resourceId(school)] = { on:'x' }; F.stamps[G.resourceId(con)] = { on:'x' }; ok('school 75 and con 150', G.fieldPoints().places === 100 * G.LANDMARKS.length + 275);
Object.keys(G.CERTS).forEach(k => { ok('cert info ' + k, G.CERT_INFO[k]); F.certs[k] = 'x'; }); ok('every cert is listed once', G.CERT_GROUPS.flatMap(g => g.keys).sort().join() === Object.keys(G.CERTS).sort().join());
ok('cert tiers', G.certPoints(G.CERT_INFO.securityplus.level) === 150 && G.certPoints(G.CERT_INFO.ceh.level) === 250 && G.certPoints(G.CERT_INFO.oscp.level) === 400);
G.DEGREES.forEach(d => { F.degrees[d.id] = 'x'; }); G.PEOPLE.forEach(p => F.people.push({ kind:p.id })); G.CIPHERS.forEach(x => { F.solved[x.id] = 'x'; });
G.RESOURCES.filter(r => r.category === 'school').slice(0, 3).forEach(r => { F.stamps[G.resourceId(r)] = { on:'x' }; }); G.LANDMARKS.slice(0, 5).forEach(l => { F.stamps['lm:' + l.id].photo = 1; });
/* The Lost Signal */
const goal = G.LANDMARKS.find(l => l.id === G.SIGNAL_END.place); ok('six numbers lead to the landmark', goal && G.milesTo(G.signalSpot(), goal) < .02);
const sums = { static:0b00100010, letter:'C'.charCodeAt(0), hops:64 - 24, locker:0x56, note:4, lock:26 + 10 }; G.CLUES.forEach(x => ok('clue ' + x.id, +x.n === sums[x.id] && /^\d\d$/.test(x.n) && x.story && x.why && x.hint && x.look && x.sets.every(k => G.LANDMARK_SETS[k]) && x.cats.every(k => G.RESOURCES.some(r => r.category === k))));
ok('every collection is used', Object.keys(G.LANDMARK_SETS).every(k => G.CLUES.some(x => x.sets.includes(k)))); ok('combinations', 36 ** 2 === 1296 && Math.abs(36 ** 8 / 1e12 - 2.8) < .05);
const keep = F.stamps; F.stamps = {}; const p0 = G.signalPoints(); ok('no check-in opens nothing', G.CLUES.every(x => !G.usableStamps(x).length));
F.stamps['lm:mothman'] = { on:'x' }; const oddClue = G.CLUES.find(x => x.id === 'lock'); ok('a landmark opens its own clue', G.CLUES.filter(x => G.usableStamps(x).length).map(x => x.id).join() === 'lock');
F.signal.lock = { at:'lm:mothman', solved:'x' }; ok('landmark clue pays 100', G.signalPoints() - p0 === 100); const lib = G.RESOURCES.find(r => r.category === 'library'); F.stamps[G.resourceId(lib)] = { on:'x' };
ok('a library fits the reading clue', G.usableStamps(G.CLUES.find(x => x.id === 'note')).length === 1); F.signal.note = { at:G.resourceId(lib), solved:'x' }; ok('local clue pays 40, and a check-in is used once', G.signalPoints() - p0 === 140 && !G.usableStamps(oddClue).length);
/* From every state's landmark, each clue has somewhere local to go. */
F.stamps = {}; const far = []; split([...new Map(G.LANDMARKS.map(l => [l.city.slice(-2), l]))], ([st, l]) => G.CLUES.forEach(x => { const o = G.clueNear(x, l), d = Math.min(...[...o.lm, ...o.local].map(v => v.d)); far.push([Math.round(d), st + ' ' + x.id]); })); far.sort((a, b) => b[0] - a[0]);
/* Six clues need six different places. How far must a player near each state's landmark go to finish? */
const homes = [...new Map(G.LANDMARKS.map(l => [l.city.slice(-2), l]))], trips = [], lmBy = new Map(G.LANDMARKS.map(l => ['lm:' + l.id, l])), rBy = new Map([...G.RESOURCES].reverse().map(r => [G.resourceId(r), r]));
split(homes, ([st, l]) => {
  const all = [...[...lmBy].map(([id, x]) => [id, G.milesTo(l, x)]), ...[...rBy].filter(([, r]) => r.category !== 'con' && G.exactPin(r) && !G.looksInactive(r)).map(([id, r]) => [id, G.milesTo(l, r)])].sort((a, b) => a[1] - b[1]);
  /* Play it: always go to the nearest place that opens a clue still sealed, as a real player would. */
  F.stamps = {}; F.signal = {}; let far = 0; const usable = new Set(G.CLUES.map(x => x.id));
  for (let step = 0; usable.size && step < 12; step++){
    const hit = G.CLUES.find(x => usable.has(x.id) && G.usableStamps(x).length);
    if (hit){ F.signal[hit.id] = { at:G.usableStamps(hit)[0], solved:'x' }; usable.delete(hit.id); continue; }
    const go = all.find(([id]) => !F.stamps[id] && G.CLUES.some(x => usable.has(x.id) && G.stampFits(x, id))); if (!go) break;
    F.stamps[go[0]] = { on:'x' }; far = Math.max(far, go[1]);
  }
  trips.push([usable.size ? 999 : [50, 100, 150, 200, 300].find(m => far <= m) || 999, st]); F.stamps = {}; F.signal = {};
});
ok('every state can finish within 200 miles', trips.every(t => t[0] <= 200));
/* The places the page suggests must really open the clue. */
split(homes, ([st, l]) => G.CLUES.forEach(x => { const o = G.clueNear(x, l); ok('suggestions work ' + st + ' ' + x.id, o.local.length && o.local.every(v => G.stampFits(x, G.resourceId(v.r))) && o.lm.every(v => G.stampFits(x, 'lm:' + v.l.id))); }));
ok('Hilo is offered its own landmark', G.clueNear(G.CLUES.find(x => x.id === 'locker'), { lat:19.7, lng:-155.09 }).lm[0].l.id === 'imiloa');
F.stamps = keep; G.CLUES.forEach(x => { F.signal[x.id] = { at:'lm:' + G.LANDMARKS.find(l => x.sets.includes(l.set)).id, solved:'x' }; }); F.signal.end = { solved:'x' }; ok('finished signal pays 800', G.signalPoints() === 800);
{ const night = id => G.NIGHT.find(x => x.id === id), key = [...new Set(G.NIGHT.map(x => x.letter || '').join(''))], row = [...key, ...[...A].filter(ch => !key.includes(ch))], end = night('nend');
  ok('case ids are used once', new Set(everyCase.map(x => x.id)).size === everyCase.length && everyCase.every(x => /^[a-z0-9_-]{1,40}$/i.test(x.id)));
  ok('night letters spell STAY ALERT', G.NIGHT.map(x => x.letter || '').join('') === 'STAYALERT'); ok('only the last case has no letter', G.SERIES.every(s => s.cases.every((x, i) => !x.letter === (i === s.cases.length - 1))));
  const note = end.evidence.split('\n\n')[1]; ok('night note can be read', note.replace(/[A-Z]/g, ch => A[row.indexOf(ch)]) === end.answer && end.evidence.includes(key.join('') + '_'.repeat(26 - key.length)) && end.hint.includes(key.join('')));
  const calls = {}; night('nbeat').evidence.split('\n').forEach(l => { const [t, who] = l.split(/ +/), [h, m, s] = t.split(':').map(Number); (calls[who] = calls[who] || []).push(h * 3600 + m * 60 + s); });
  const even = Object.keys(calls).filter(w => new Set(calls[w].slice(1).map((t, i) => t - calls[w][i])).size === 1); ok('one computer keeps time', even.join() === night('nbeat').answer);
  ok('one file is open to all', night('nperm').evidence.split('\n').slice(1).map(l => l.trim().split(/ +/)).filter(p => p[2].includes('w')).map(p => p[3]).join() === night('nperm').answer);
  ok('every night case has a source', G.NIGHT.every(x => new URL(x.src).protocol === 'https:')); ok('evidence fits a phone', G.NIGHT.every(x => x.evidence.split('\n').every(l => l.length <= 45))); }
{ const lit = id => G.LIGHT.find(x => x.id === id), key = G.LIGHT.map(x => x.letter || '').join(''), end = lit('lend'), rows = id => lit(id).evidence.split('\n').map(l => l.trim().split(/ {2,}/));
  ok('lighthouse letters spell LAMP FIRST', key === 'LAMPFIRST' && new Set(key).size === 9);
  const parts = end.evidence.split('\n\n'), cols = parts[1].split(/\s+/), abc = [...key].sort(); ok('note has nine groups of four', cols.length === 9 && cols.every(x => /^[A-Z]{4}$/.test(x)) && parts[0].split('\n')[0].replace(/ /g, '') === key);
  ok('lighthouse note can be read', [0, 1, 2, 3].map(r => [...key].map(k => cols[abc.indexOf(k)][r]).join('')).join('') === G.normal(end.answer) && end.hint.includes(abc.join(', ')));
  ok('one factory password', rows('ldefault').filter(r => r[1] === 'factory').map(r => r[0]).join() === lit('ldefault').answer);
  const dns = rows('ldns').slice(2), odd = dns.filter(r => dns.filter(x => x[1] === r[1]).length === 1); ok('one odd DNS answer', dns.length === 4 && odd.map(r => r[0]).join() === lit('ldns').answer);
  const boat = rows('lgps').slice(1).map(r => [r[0], +r[1]]); ok('one jump, and it is too fast', boat.filter((r, i) => i && (r[1] - boat[i - 1][1]) * 6 > 20).map(r => r[0]).join() === lit('lgps').answer);
  ok('one strange order', rows('lorder').filter(r => r[2].startsWith('SET') && r[1] !== 'lampdesk').map(r => r[1]).join() === lit('lorder').answer);
  ok('sticker leads elsewhere', !lit('lqr').evidence.split('\n').pop().trim().endsWith('.example.com'));
  ok('every lighthouse case has a source', G.LIGHT.every(x => new URL(x.src).protocol === 'https:')); ok('lighthouse evidence fits a phone', G.LIGHT.every(x => x.evidence.split('\n').every(l => l.length <= 45))); }
{ const bot = id => G.ROBOT.find(x => x.id === id), all = G.ROBOT.map(x => x.letter || '').join(''), key = [...new Set(all)], grid = [...key, ...[...A].filter(ch => ch !== 'J' && !key.includes(ch))], end = bot('rend'), rows = id => bot(id).evidence.split('\n').map(l => l.trim().split(/ {2,}/));
  ok('robot letters spell ASK A HUMAN', all === 'ASKAHUMAN' && key.length === 7 && grid.length === 25);
  const [square, note] = end.evidence.split('\n\n'), shown = square.split('\n').slice(1).flatMap(l => l.trim().split(/ +/).slice(1)); ok('grid starts with the key', shown.length === 25 && shown.slice(0, 7).join('') === key.join('') && shown.slice(7).every(x => x === '_') && end.hint.includes(key.join('')));
  ok('robot note can be read', note.match(/\d\d/g).map(n => grid[(n[0] - 1) * 5 + +n[1] - 1]).join('') === G.normal(end.answer) && !end.answer.includes('J'));
  ok('one made-up exhibit', rows('rsure').slice(1).filter(r => !r[1].startsWith('room')).map(r => r[0]).join() === bot('rsure').answer);
  ok('one fake package', rows('rpack').slice(1).filter(r => r[0] !== r[1]).map(r => r[1]).join() === bot('rpack').answer);
  const seen = {}; rows('rcookie').slice(1).forEach(r => { (seen[r[1]] = seen[r[1]] || new Set()).add(r[2]); }); ok('one pass in two cities', Object.keys(seen).filter(k => seen[k].size > 1).join() === bot('rcookie').answer);
  ok('every robot case has a source', G.ROBOT.every(x => new URL(x.src).protocol === 'https:')); ok('robot evidence fits a phone', G.ROBOT.every(x => x.evidence.split('\n').every(l => l.length <= 45))); }
{ const inn = id => G.HOTEL.find(x => x.id === id), end = inn('hend'), rows = id => inn(id).evidence.split('\n').map(l => l.trim().split(/ {2,}/)), names = G.HOTEL.map(x => x.title.toUpperCase().replace(/[^A-Z]/g, ''));
  ok('hotel letters spell CASE NAMES', G.HOTEL.map(x => x.letter || '').join('') === 'CASENAMES');
  const at = (n, i) => names[n - 1][i - 1]; ok('hotel note can be read', end.evidence.split('\n\n')[1].split('\n').map(l => l.split(' ').map(p => at(...p.split('-').map(Number))).join('')).join(' ') === end.answer);
  const [, n, i, ch] = end.hint.match(/So (\d)-(\d+) is the ([A-Z]) in “The open door”/); ok('hotel hint example is right', n === '1' && at(1, +i) === ch);
  ok('one tailgater', rows('hdoor').slice(1).filter(r => +r[2] > 1).map(r => r[0]).join() === inn('hdoor').answer);
  const pw = rows('hreuse').slice(1), leak = pw.find(r => r[2] === 'LEAKED'); ok('one reused password', pw.filter(r => r !== leak && r[1] === leak[1]).map(r => r[0]).join() === inn('hreuse').answer);
  const near = rows('htag').slice(1).map(r => r[1].split(', ')); ok('one gadget follows', near[0].filter(g => near.every(x => x.includes(g))).join() === inn('htag').answer);
  ok('every hotel case has a source', G.HOTEL.every(x => new URL(x.src).protocol === 'https:')); ok('hotel evidence fits a phone', G.HOTEL.every(x => x.evidence.split('\n').every(l => l.length <= 45))); }
G.PATHS.forEach(p => ok('path starts unfinished ' + p.id, !G.pathDone(p))); ['Night owl', 'Until sunrise', 'Harbor watch', 'Keeper of the light', 'Robot wrangler', 'The last dance', 'Front desk', 'Checked out'].forEach(x => ok('badge starts locked: ' + x, !G.FIELD_BADGES.find(b => b.name === x).ok())); everyCase.forEach(x => { F.cases[x.id] = 'x'; }); lessonIds.forEach(id => { G.Q.cat.learned[id] = 'x'; }); F.people.push({ kind:'newer' }); F.friends.push({ name:'a' });
['meetup', 'hamradio'].forEach(k => { F.stamps[G.resourceId(G.RESOURCES.find(r => r.category === k))] = { on:'x' }; });
G.PATHS.forEach(p => ok('path can be finished ' + p.id, G.pathDone(p))); ok('story points', G.storyPoints().cases === 5 * (9 * 40 + 150) && G.storyPoints().paths === 200 * G.PATHS.length);
/* Paths finished before The Night Shift steps arrived stay finished; unfinished ones need the new step. */
{ const cases = F.cases, paths = F.paths, done = () => G.PATHS.filter(G.pathDone).map(p => p.id).join(), all = G.PATHS.map(p => p.id).join(), less = G.PATHS.filter(p => !p.steps.some(s => s.added)).map(p => p.id).join();
  F.cases = Object.fromEntries(G.CASES.map(x => [x.id, 'x'])); F.paths = {}; ok('four paths have a new step', G.PATHS.filter(p => p.steps.some(s => s.added)).length === 4); ok('a new save needs the new steps', done() === less);
  F.oldPaths = 1; ok('an old save shows its finished paths at once', done() === all); const mail = F.cases.mail; delete F.cases.mail; ok('an old save still needs every old step', !G.pathDone(G.PATHS.find(p => p.id === 'defender'))); F.cases.mail = mail;
  G.settleMissions(); ok('old finished paths are recorded once', !F.oldPaths && Object.keys(F.paths).join() === all && done() === all); F.cases = {}; ok('a recorded path stays finished', done() === all);
  ok('new players start with the new steps', !G.cleanField().oldPaths && G.cleanField({ paths:{} }).oldPaths === undefined && G.cleanField({}).oldPaths === 1); F.cases = cases; F.paths = paths; F.missions = {}; }
F.missions = { '3000:a':'x', '3000:b':'x', '3000:c':'x' }; ['Legend keeper', 'Hall of fame', 'Week streak', 'Puzzle regular', 'Three in a row', 'Did it all'].forEach(n => ok('badge starts locked: ' + n, !G.FIELD_BADGES.find(b => b.name === n).ok()));
G.LEGENDS.forEach(l => { F.legends[l.id] = { on:'x', pts:30 }; }); ok('legends pay up to 960', G.legendPoints() === 960); for (let i = 1; i <= 30; i++) F.daily['2027-04-' + String(i).padStart(2, '0')] = 1; { const id = G.conCards()[0]; F.cards[id] = {}; G.cardFor(id).forEach(s => { F.cards[id][s.id] = 'x'; }); }
F.pets = { a:100 }; for (let i = 0; i < 10; i++) F.finds[G.nextFind().id] = 'x';
G.FIELD_BADGES.forEach(b => ok('badge can be earned: ' + b.name, b.ok()));
const card = G.readCard('hi ' + G.makeCard('Zoë 🐱', G.points()) + ' bye'); ok('score card round trip', card && card.name === 'Zoë 🐱' && card.total === G.points() && card.badges === G.FIELD_BADGES.length);
const raw = v => 'PING1.' + Buffer.from(JSON.stringify(v)).toString('base64url');
[[1, 'x', -5, 0, 0, 0], [1, 'x', '<b>', 0, 0, 0], [1, '', 5, 0, 0, 0], [1, 'x', 1e99, 0, 0, 0], [2, 'x', 5, 0, 0, 0], { a:1 }].forEach((v, i) => ok('bad card ' + i, G.readCard(raw(v)) === null)); ok('junk card', G.readCard('hello') === null);
ok('damaged save is repaired', JSON.stringify(G.cleanField({ stamps:[], people:'x', name:7 })) === JSON.stringify({ roster:2, sets:{}, trips:{}, paths:{}, oldPaths:1, stamps:{}, certs:{}, degrees:{}, solved:{}, missions:{}, cases:{}, signal:{}, legends:{}, hints:{}, daily:{}, cards:{}, people:[], friends:[], name:'7', wear:'', pets:{}, finds:{}, ping:{}, study:{} }));
const out = { n, bad, lonely, far, trips, tail:[`landmarks ${G.LANDMARKS.length} in ${new Set(G.LANDMARKS.map(l => l.city.slice(-2))).size} states`, `places you can check in ${exact} | cases ${everyCase.length} | paths ${G.PATHS.length} | badges ${G.FIELD_BADGES.length} | ciphers ${G.CIPHERS.length} | certs ${Object.keys(G.CERTS).length}`] };
if (process.send) process.send(out, () => process.exit(bad ? 1 : 0)); else { report(out); process.exit(bad ? 1 : 0); }
