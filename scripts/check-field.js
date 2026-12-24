// Tests the real-world game: landmark data, check-in range, ciphers, points, badges and score cards.
// Usage: node scripts/check-field.js   (exits 1 on any failure)
const fs = require('fs'), vm = require('vm'), path = require('path'), dir = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8'), html = read('index.html'), quest = read('quest.js'), top = f => { const t = read(f); return t.slice(0, t.indexOf('/* ---- Page half')); }, field = read('landmarks.js') + top('field.js') + '\n' + top('story.js') + '\n' + top('signal.js') + '\n' + top('trips.js'), cat = read('cat.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('not found: ' + a); return s.slice(i, j + b.length); };
const c = { console, TextEncoder, TextDecoder, btoa, atob, Date };
const src = read('data.js') + '\n' + cut(html, 'const CERTS =', '\n};') + cut(html, 'const CERT_GROUPS =', '\n];') + cut(html, 'const CERT_INFO =', '\n};')
  + cut(html, 'function milesTo', '\n}') + '\n' + cut(html, 'function isVague', '}\n') + cut(html, 'function resourceId', '}\n')
  + "let TODAY_YMD = '2027-08-06'; const isPast = r => r.next < TODAY_YMD, looksInactive = () => false, CAT_LESSONS = Array.from({ length:26 }, (_, i) => ({ id:'l' + i }));" + 'const isOngoing = r => !!r.live, byId = new Map([...RESOURCES].reverse().map(r => [resourceId(r), r])), foundRows = () => [], beenRows = () => [], lessonsLearned = () => [], LESSON_POINTS = 5;\n'
  + field + '\nconst Q = { found:{}, been:{}, wins:{}, cat:{ learned:{} }, field:cleanField() }, BADGES = FIELD_BADGES;\n' + cut(quest, 'const points =', ';\n')
  + 'globalThis.G = { RESOURCES, LANDMARKS, CIPHERS, CERTS, CERT_GROUPS, CERT_INFO, DEGREES, PEOPLE, Q, points, fieldPoints, inRange, FIELD_BADGES, makeCard, readCard, cleanField, normal, levelFor, resourceId, isVague, certPoints, LANDMARK_SETS, MISSIONS, weeklyMissions, settleMissions, weekOf, nearbyFor, TRIPS, tripStops, tripMiles, tripCons, tripsDone, setDone, CLUES, SIGNAL_END, stampFits, usableStamps, looksInactive, clueNear, signalSpot, signalPoints, signalDone, CASES, PATHS, caseRight, casesSolved, pathDone, stepsDone, storyPoints, exactPin, setsDone, milesTo, setToday:d => { TODAY_YMD = d; } };';
vm.runInNewContext(src, c); const G = c.G; let n = 0, bad = 0;
const ok = (name, v) => { n++; if (!v){ bad++; console.log('FAIL', name); } };
const at = (o, acc = 20) => ({ lat:o.lat, lng:o.lng, accuracy:acc });
ok('unique landmark ids', new Set(G.LANDMARKS.map(l => l.id)).size === G.LANDMARKS.length);
G.LANDMARKS.forEach(l => {
  ok(l.id + ' fields', l.name && /, [A-Z]{2}$/.test(l.city) && l.clue && l.about && l.tip && l.radius > 0 && l.radius <= 1.3 && G.LANDMARK_SETS[l.set] && l.lat > 18 && l.lat < 72 && l.lng < -66 && l.lng > -180);
  ok(l.id + ' stamps on the spot', G.inRange(at(l)).some(h => h.id === 'lm:' + l.id));
  ok(l.id + ' not from 2 miles', !G.inRange({ lat:l.lat + 2 / 69, lng:l.lng, accuracy:1600 }).some(h => h.id === 'lm:' + l.id));
  ok(l.id + ' city agrees with map', G.RESOURCES.filter(r => r.st === l.city.slice(-2) && !G.isVague(r)).some(r => Math.hypot(r.lat - l.lat, (r.lng - l.lng) * .8) < 3));
  ok(l.id + ' riddle keeps the secret', !l.clue.toLowerCase().includes(l.name.toLowerCase()));
});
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
G.CASES.forEach(x => ok('case ' + x.id, x.story && x.evidence && x.ask && x.why && x.skill && (x.options ? x.options.length === 3 && G.caseRight(x, x.pick) && [0, 1, 2].filter(i => G.caseRight(x, i)).length === 1 : G.caseRight(x, ' ' + x.answer.toLowerCase() + '. ') && !G.caseRight(x, '') && x.hint)));
ok('nine letters spell the key', G.CASES.map(x => x.letter || '').join('') === 'BECURIOUS');
ok('finale decodes', G.normal(shift(kase('finale').evidence, i => A.indexOf('CURIOUS'[i % 7]))) === G.normal(kase('finale').answer));
ok('hash case has one mismatch', (() => { const [a, b] = kase('hash').evidence.split('WHAT WE FOUND').map(t => Object.fromEntries([...t.matchAll(/^(\w+)\s+([0-9a-f]{24})$/gm)].map(m => [m[1], m[2]]))); const d = Object.keys(a).filter(k => a[k] !== b[k]); return Object.keys(a).length === 3 && d.length === 1 && d[0] === kase('hash').answer; })());
ok('time case', new Date('2027-08-07T02:15:00Z').toLocaleString('en-US', { timeZone:'America/Los_Angeles', month:'long', day:'numeric', hour:'numeric', minute:'2-digit' }).replace(/\s/g, ' ') === 'August 6 at 7:15 PM');
ok('link case', ['A', 'B', 'C'].filter(k => new URL(kase('link').evidence.match(new RegExp(k + '\\s+(\\S+)'))[1]).hostname.endsWith('.example.com')).join() === kase('link').options[kase('link').pick]);
ok('photo case is Phoebe', (() => { const p = G.LANDMARKS.find(l => l.id === 'phoebe'); return kase('photo').evidence.includes(p.lat + ' N') && kase('photo').evidence.includes(-p.lng + ' W'); })());
ok('evidence uses reserved names only', G.CASES.every(x => (x.evidence.match(/\b[\w-]+\.(com|net|org)\b/g) || []).every(h => /^(example|examp1e)\./.test(h)) && (x.evidence.match(/\d+\.\d+\.\d+\.\d+/g) || []).every(h => /^(203\.0\.113|192\.0\.2|198\.51\.100)\./.test(h))));
const pathText = cut(read('story.js'), 'const PATHS =', '\n];'), refs = (fn, set, what) => [...pathText.matchAll(new RegExp(fn + '\\(([^)]*)\\)', 'g'))].flatMap(m => m[1].match(/'[^']+'/g) || []).forEach(q => ok('path ' + what + ' ' + q, set.has(q.slice(1, -1))));
refs('hasCert', new Set(Object.keys(G.CERTS)), 'cert'); refs('talked', new Set(G.PEOPLE.map(p => p.id)), 'person'); refs('learnedAll', lessonIds, 'lesson'); refs('cracked', new Set(G.CIPHERS.map(x => x.id)), 'cipher'); refs('caseDone', new Set(G.CASES.map(x => x.id)), 'case'); refs('setFound', new Set(Object.keys(G.LANDMARK_SETS)), 'collection'); refs('stampedKind', new Set(G.RESOURCES.map(x => x.category)), 'category');
G.CIPHERS.forEach(x => ok('cipher ' + x.id + ' → ' + solve[x.id](x.text), G.normal(solve[x.id](x.text)) === G.normal(x.answer)));
/* Road trips use real landmarks, once each, in a sensible driving order. */
G.TRIPS.forEach(t => { const s = G.tripStops(t); ok('trip ' + t.id, s.every(Boolean) && new Set(t.stops).size === t.stops.length && s.length >= 4); const d = s.slice(1).map((l, i) => Math.round(G.milesTo(s[i], l))), swaps = s.slice(1, -1).some((_, i) => { const u = [...t.stops]; [u[i + 1], u[i + 2]] = [u[i + 2], u[i + 1]]; return G.tripMiles({ stops:u }) < G.tripMiles(t) * .9; }); ok('trip legs ' + t.id + ' ' + d.join('/'), Math.max(...d) <= 330); ok('trip order ' + t.id, !swaps); console.log('trip', t.id, d.join(' + '), '=', Math.round(G.tripMiles(t)), 'mi | cons', G.tripCons(t).map(o => o.r.name + ' ' + o.r.next).join('; ') || 'none'); });
/* A collection finished before the second batch stays finished; an unfinished one does not. */
const before = k => Object.fromEntries(G.LANDMARKS.filter(l => !l.batch && (l.was || l.set) === k).map(l => ['lm:' + l.id, { on:'x' }]));
ok('old Vegas set kept', Object.keys(G.cleanField({ stamps:before('vegas') }).sets).join() === 'vegas'); ok('old odd set kept', Object.keys(G.cleanField({ stamps:before('odd') }).sets).join() === 'odd');
const almost = before('vegas'); delete almost['lm:mob']; ok('unfinished set not given', !Object.keys(G.cleanField({ stamps:almost }).sets).length); ok('new saves are not upgraded again', !Object.keys(G.cleanField({ roster:2, stamps:before('vegas') }).sets).length);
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
let lonely = 0; G.LANDMARKS.forEach(l => { const near = G.nearbyFor(l), all = [...near.con, ...near.group, ...near.school]; if (!all.length) lonely++; ok(l.id + ' nearby list', near.landmark && all.length <= 6); });
const talk = cut(cat, 'const CAT_TALK =', '\n};'); vm.runInNewContext(talk + 'globalThis.T = CAT_TALK;', c); Object.entries(c.T).forEach(([k, v]) => ok('Ping talk ' + k, v.every(x => x.t && x.t.length <= 210)));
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
F.stamps = {}; const far = []; new Map(G.LANDMARKS.map(l => [l.city.slice(-2), l])).forEach((l, st) => G.CLUES.forEach(x => { const o = G.clueNear(x, l), d = Math.min(...[...o.lm, ...o.local].map(v => v.d)); far.push([Math.round(d), st + ' ' + x.id]); })); far.sort((a, b) => b[0] - a[0]);
/* Six clues need six different places. How far must a player near each state's landmark go to finish? */
const homes = [...new Map(G.LANDMARKS.map(l => [l.city.slice(-2), l]))], trips = [], lmBy = new Map(G.LANDMARKS.map(l => ['lm:' + l.id, l])), rBy = new Map([...G.RESOURCES].reverse().map(r => [G.resourceId(r), r]));
homes.forEach(([st, l]) => {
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
homes.forEach(([st, l]) => G.CLUES.forEach(x => { const o = G.clueNear(x, l); ok('suggestions work ' + st + ' ' + x.id, o.local.length && o.local.every(v => G.stampFits(x, G.resourceId(v.r))) && o.lm.every(v => G.stampFits(x, 'lm:' + v.l.id))); }));
F.stamps = keep; G.CLUES.forEach(x => { F.signal[x.id] = { at:'lm:' + G.LANDMARKS.find(l => x.sets.includes(l.set)).id, solved:'x' }; }); F.signal.end = { solved:'x' }; ok('finished signal pays 800', G.signalPoints() === 800);
G.PATHS.forEach(p => ok('path starts unfinished ' + p.id, !G.pathDone(p))); G.CASES.forEach(x => { F.cases[x.id] = 'x'; }); lessonIds.forEach(id => { G.Q.cat.learned[id] = 'x'; }); F.people.push({ kind:'newer' }); F.friends.push({ name:'a' });
['meetup', 'hamradio'].forEach(k => { F.stamps[G.resourceId(G.RESOURCES.find(r => r.category === k))] = { on:'x' }; });
G.PATHS.forEach(p => ok('path can be finished ' + p.id, G.pathDone(p))); ok('story points', G.storyPoints().cases === 9 * 40 + 150 && G.storyPoints().paths === 200 * G.PATHS.length);
F.missions = { '3000:a':'x', '3000:b':'x', '3000:c':'x' }; G.FIELD_BADGES.forEach(b => ok('badge can be earned: ' + b.name, b.ok()));
const card = G.readCard('hi ' + G.makeCard('Zoë 🐱', G.points()) + ' bye'); ok('score card round trip', card && card.name === 'Zoë 🐱' && card.total === G.points() && card.badges === G.FIELD_BADGES.length);
const raw = v => 'PING1.' + Buffer.from(JSON.stringify(v)).toString('base64url');
[[1, 'x', -5, 0, 0, 0], [1, 'x', '<b>', 0, 0, 0], [1, '', 5, 0, 0, 0], [1, 'x', 1e99, 0, 0, 0], [2, 'x', 5, 0, 0, 0], { a:1 }].forEach((v, i) => ok('bad card ' + i, G.readCard(raw(v)) === null)); ok('junk card', G.readCard('hello') === null);
ok('damaged save is repaired', JSON.stringify(G.cleanField({ stamps:[], people:'x', name:7 })) === JSON.stringify({ roster:2, sets:{}, trips:{}, stamps:{}, certs:{}, degrees:{}, solved:{}, missions:{}, cases:{}, signal:{}, people:[], friends:[], name:'7' }));
console.log('farthest first trips (miles):', far.slice(0, 6).map(x => x.join(' ')).join(', '), '| median', far[far.length >> 1][0], '| states that can finish within', [50, 100, 150, 200, 300, 999].map(m => m + ' mi: ' + trips.filter(t => t[0] === m).length).join(', '), '| over 100:', trips.filter(t => t[0] > 100).map(t => t[1]).join(' ')); console.log(`field checks ${n} | failed ${bad} | landmarks ${G.LANDMARKS.length} in ${new Set(G.LANDMARKS.map(l => l.city.slice(-2))).size} states | with nothing nearby ${lonely} | places you can check in ${exact} | cases ${G.CASES.length} | paths ${G.PATHS.length} | badges ${G.FIELD_BADGES.length} | ciphers ${G.CIPHERS.length} | certs ${Object.keys(G.CERTS).length}`); process.exit(bad ? 1 : 0);
