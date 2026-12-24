// Tests the real-world game: landmark data, check-in range, ciphers, points, badges and score cards.
// Usage: node scripts/check-field.js   (exits 1 on any failure)
const fs = require('fs'), vm = require('vm'), path = require('path'), dir = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8'), html = read('index.html'), quest = read('quest.js'), field = read('landmarks.js') + read('field.js'), cat = read('cat.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('not found: ' + a); return s.slice(i, j + b.length); };
const c = { console, TextEncoder, TextDecoder, btoa, atob, Date };
const src = read('data.js') + '\n' + cut(html, 'const CERTS =', '\n};') + cut(html, 'const CERT_GROUPS =', '\n];') + cut(html, 'const CERT_INFO =', '\n};')
  + cut(html, 'function milesTo', '\n}') + '\n' + cut(html, 'function isVague', '}\n') + cut(html, 'function resourceId', '}\n')
  + "let TODAY_YMD = '2027-08-06'; const isPast = r => r.next < TODAY_YMD, looksInactive = () => false, CAT_LESSONS = Array.from({ length:26 }, (_, i) => ({ id:'l' + i }));" + 'const isOngoing = r => !!r.live, byId = new Map(RESOURCES.map(r => [resourceId(r), r])), foundRows = () => [], beenRows = () => [], lessonsLearned = () => [], LESSON_POINTS = 5;\n'
  + field.slice(0, field.indexOf('/* ---- Page half')) + '\nconst Q = { found:{}, been:{}, wins:{}, cat:{ learned:{} }, field:cleanField() }, BADGES = FIELD_BADGES;\n' + cut(quest, 'const points =', ';\n')
  + 'globalThis.G = { RESOURCES, LANDMARKS, CIPHERS, CERTS, CERT_GROUPS, CERT_INFO, DEGREES, PEOPLE, Q, points, fieldPoints, inRange, FIELD_BADGES, makeCard, readCard, cleanField, normal, levelFor, resourceId, isVague, certPoints, LANDMARK_SETS, MISSIONS, weeklyMissions, settleMissions, weekOf, nearbyFor, exactPin, setsDone, milesTo, setToday:d => { TODAY_YMD = d; } };';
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
G.CIPHERS.forEach(x => ok('cipher ' + x.id + ' → ' + solve[x.id](x.text), G.normal(solve[x.id](x.text)) === G.normal(x.answer)));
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
G.LANDMARKS.forEach(l => { F.stamps['lm:' + l.id] = { on:'x' }; }); const sets = Object.keys(G.LANDMARK_SETS).length; ok('landmarks 100 each, collections 250 each', G.points() === 100 * G.LANDMARKS.length + 250 * sets && G.setsDone().length === sets);
F.stamps['lm:phoebe'].photo = 1; ok('photo adds 50', G.fieldPoints().places === 100 * G.LANDMARKS.length + 50);
F.stamps['lm:gone'] = { on:'x', photo:1 }; F.stamps['no|such|place'] = { on:'x' }; ok('unknown places score nothing', G.fieldPoints().places === 100 * G.LANDMARKS.length + 50);
const school = G.RESOURCES.find(r => r.category === 'school'); F.stamps[G.resourceId(school)] = { on:'x' }; F.stamps[G.resourceId(con)] = { on:'x' }; ok('school 75 and con 150', G.fieldPoints().places === 100 * G.LANDMARKS.length + 275);
Object.keys(G.CERTS).forEach(k => { ok('cert info ' + k, G.CERT_INFO[k]); F.certs[k] = 'x'; }); ok('every cert is listed once', G.CERT_GROUPS.flatMap(g => g.keys).sort().join() === Object.keys(G.CERTS).sort().join());
ok('cert tiers', G.certPoints(G.CERT_INFO.securityplus.level) === 150 && G.certPoints(G.CERT_INFO.ceh.level) === 250 && G.certPoints(G.CERT_INFO.oscp.level) === 400);
G.DEGREES.forEach(d => { F.degrees[d.id] = 'x'; }); G.PEOPLE.forEach(p => F.people.push({ kind:p.id })); G.CIPHERS.forEach(x => { F.solved[x.id] = 'x'; });
G.RESOURCES.filter(r => r.category === 'school').slice(0, 3).forEach(r => { F.stamps[G.resourceId(r)] = { on:'x' }; }); G.LANDMARKS.slice(0, 5).forEach(l => { F.stamps['lm:' + l.id].photo = 1; });
F.missions = { '3000:a':'x', '3000:b':'x', '3000:c':'x' }; G.FIELD_BADGES.forEach(b => ok('badge can be earned: ' + b.name, b.ok()));
const card = G.readCard('hi ' + G.makeCard('Zoë 🐱', G.points()) + ' bye'); ok('score card round trip', card && card.name === 'Zoë 🐱' && card.total === G.points() && card.badges === G.FIELD_BADGES.length);
const raw = v => 'PING1.' + Buffer.from(JSON.stringify(v)).toString('base64url');
[[1, 'x', -5, 0, 0, 0], [1, 'x', '<b>', 0, 0, 0], [1, '', 5, 0, 0, 0], [1, 'x', 1e99, 0, 0, 0], [2, 'x', 5, 0, 0, 0], { a:1 }].forEach((v, i) => ok('bad card ' + i, G.readCard(raw(v)) === null)); ok('junk card', G.readCard('hello') === null);
ok('damaged save is repaired', JSON.stringify(G.cleanField({ stamps:[], people:'x', name:7 })) === JSON.stringify({ stamps:{}, certs:{}, degrees:{}, solved:{}, missions:{}, people:[], friends:[], name:'7' }));
console.log(`field checks ${n} | failed ${bad} | landmarks ${G.LANDMARKS.length} in ${new Set(G.LANDMARKS.map(l => l.city.slice(-2))).size} states | with nothing nearby ${lonely} | places you can check in ${exact} | ciphers ${G.CIPHERS.length} | certs ${Object.keys(G.CERTS).length}`); process.exit(bad ? 1 : 0);
