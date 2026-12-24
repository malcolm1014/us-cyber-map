// Tests the real-world game: landmark data, check-in range, ciphers, points, badges and score cards.
// Usage: node scripts/check-field.js   (exits 1 on any failure)
const fs = require('fs'), vm = require('vm'), path = require('path'), dir = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(dir, f), 'utf8'), html = read('index.html'), quest = read('quest.js'), field = read('field.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw Error('not found: ' + a); return s.slice(i, j + b.length); };
const c = { console, TextEncoder, TextDecoder, btoa, atob, today:'2027-08-06' };
const src = read('data.js') + '\n' + cut(html, 'const CERTS =', '\n};') + cut(html, 'const CERT_GROUPS =', '\n];') + cut(html, 'const CERT_INFO =', '\n};')
  + cut(html, 'function milesTo', '\n}') + '\n' + cut(html, 'function isVague', '}\n') + cut(html, 'function resourceId', '}\n')
  + 'const isOngoing = r => !!r.live, byId = new Map(RESOURCES.map(r => [resourceId(r), r])), foundRows = () => [], beenRows = () => [], lessonsLearned = () => [], LESSON_POINTS = 5;\n'
  + field.slice(0, field.indexOf('/* ---- Page half')) + '\nconst Q = { found:{}, been:{}, wins:{}, field:cleanField() }, BADGES = FIELD_BADGES;\n' + cut(quest, 'const points =', ';\n')
  + 'globalThis.G = { RESOURCES, LANDMARKS, CIPHERS, CERTS, CERT_GROUPS, CERT_INFO, DEGREES, PEOPLE, Q, points, fieldPoints, inRange, FIELD_BADGES, makeCard, readCard, cleanField, normal, levelFor, resourceId, isVague, certPoints };';
vm.runInNewContext(src, c); const G = c.G; let n = 0, bad = 0;
const ok = (name, v) => { n++; if (!v){ bad++; console.log('FAIL', name); } };
const at = (o, acc = 20) => ({ lat:o.lat, lng:o.lng, accuracy:acc });
ok('unique landmark ids', new Set(G.LANDMARKS.map(l => l.id)).size === G.LANDMARKS.length);
G.LANDMARKS.forEach(l => {
  ok(l.id + ' fields', l.name && /, [A-Z]{2}$/.test(l.city) && l.clue && l.about && l.tip && l.radius > 0 && l.radius <= .5 && l.lat > 18 && l.lat < 72 && l.lng < -66 && l.lng > -180);
  ok(l.id + ' stamps on the spot', G.inRange(at(l)).some(h => h.id === 'lm:' + l.id));
  ok(l.id + ' not from 2 miles', !G.inRange({ lat:l.lat + 2 / 69, lng:l.lng, accuracy:1600 }).some(h => h.id === 'lm:' + l.id));
  ok(l.id + ' city agrees with map', G.RESOURCES.filter(r => r.st === l.city.slice(-2) && !G.isVague(r)).some(r => Math.hypot(r.lat - l.lat, (r.lng - l.lng) * .8) < 1));
  ok(l.id + ' riddle keeps the secret', !l.clue.toLowerCase().includes(l.name.toLowerCase()));
});
const con = G.RESOURCES.find(r => r.category === 'con' && !G.isVague(r)), has = () => G.inRange(at(con)).some(h => h.r === con);
ok('con closed when not running', !has()); con.live = 1; ok('con open while running', has()); delete con.live;
const vague = G.RESOURCES.find(G.isVague); ok('state-only pins never stamp', !vague || !G.inRange(at(vague)).some(h => h.r === vague));
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', shift = (s, k) => { let i = 0; return s.replace(/[A-Z]/g, ch => A[(A.indexOf(ch) - k(i++) + 26) % 26]); };
const morse = { '-...':'B', '.-':'A', '-..':'D', '--.':'G', '.':'E' };
const solve = { caesar:t => shift(t, () => 3), binary:t => t.split(' ').map(b => String.fromCharCode(parseInt(b, 2))).join(''), hex:t => t.split(' ').map(b => String.fromCharCode(parseInt(b, 16))).join(''), morse:t => t.split(' ').map(x => morse[x]).join(''), base64:t => atob(t), vigenere:t => shift(t, i => A.indexOf('PING'[i % 4])) };
G.CIPHERS.forEach(x => ok('cipher ' + x.id + ' → ' + solve[x.id](x.text), G.normal(solve[x.id](x.text)) === G.normal(x.answer)));
const F = G.Q.field; ok('starts at zero', G.points() === 0);
G.LANDMARKS.forEach(l => { F.stamps['lm:' + l.id] = { on:'x' }; }); ok('landmarks 100 each', G.points() === 100 * G.LANDMARKS.length);
F.stamps['lm:phoebe'].photo = 1; ok('photo adds 50', G.fieldPoints().places === 100 * G.LANDMARKS.length + 50);
F.stamps['lm:gone'] = { on:'x', photo:1 }; F.stamps['no|such|place'] = { on:'x' }; ok('unknown places score nothing', G.fieldPoints().places === 100 * G.LANDMARKS.length + 50);
const school = G.RESOURCES.find(r => r.category === 'school'); F.stamps[G.resourceId(school)] = { on:'x' }; F.stamps[G.resourceId(con)] = { on:'x' }; ok('school 75 and con 150', G.fieldPoints().places === 100 * G.LANDMARKS.length + 275);
Object.keys(G.CERTS).forEach(k => { ok('cert info ' + k, G.CERT_INFO[k]); F.certs[k] = 'x'; }); ok('every cert is listed once', G.CERT_GROUPS.flatMap(g => g.keys).sort().join() === Object.keys(G.CERTS).sort().join());
ok('cert tiers', G.certPoints(G.CERT_INFO.securityplus.level) === 150 && G.certPoints(G.CERT_INFO.ceh.level) === 250 && G.certPoints(G.CERT_INFO.oscp.level) === 400);
G.DEGREES.forEach(d => { F.degrees[d.id] = 'x'; }); G.PEOPLE.forEach(p => F.people.push({ kind:p.id })); G.CIPHERS.forEach(x => { F.solved[x.id] = 'x'; });
G.RESOURCES.filter(r => r.category === 'school').slice(0, 3).forEach(r => { F.stamps[G.resourceId(r)] = { on:'x' }; }); G.LANDMARKS.slice(0, 5).forEach(l => { F.stamps['lm:' + l.id].photo = 1; });
G.FIELD_BADGES.forEach(b => ok('badge can be earned: ' + b.name, b.ok()));
const card = G.readCard('hi ' + G.makeCard('Zoë 🐱', G.points()) + ' bye'); ok('score card round trip', card && card.name === 'Zoë 🐱' && card.total === G.points() && card.badges === G.FIELD_BADGES.length);
const raw = v => 'PING1.' + Buffer.from(JSON.stringify(v)).toString('base64url');
[[1, 'x', -5, 0, 0, 0], [1, 'x', '<b>', 0, 0, 0], [1, '', 5, 0, 0, 0], [1, 'x', 1e99, 0, 0, 0], [2, 'x', 5, 0, 0, 0], { a:1 }].forEach((v, i) => ok('bad card ' + i, G.readCard(raw(v)) === null)); ok('junk card', G.readCard('hello') === null);
ok('damaged save is repaired', JSON.stringify(G.cleanField({ stamps:[], people:'x', name:7 })) === JSON.stringify({ stamps:{}, certs:{}, degrees:{}, solved:{}, people:[], friends:[], name:'7' }));
console.log(`field checks ${n} | failed ${bad} | landmarks ${G.LANDMARKS.length} | certs ${Object.keys(G.CERTS).length}`); process.exit(bad ? 1 : 0);
