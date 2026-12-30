/* Checks who Ping is: every possible cat works, the text fits, and nothing guilt-trips the player. */
const fs = require('fs'), path = require('path'), vm = require('vm'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), top = f => { const t = read(f); return t.slice(0, t.indexOf('/* ---- Page half')); };
const c = vm.createContext({}); vm.runInContext(top('ping3d.js').replace(/^const wearing.*$/m, '') + read('pingmind.js') + top('pingself.js') + '\nglobalThis.S = { PING_POSES, ROUTINES, newMind, mindStep, nextRoutine, TOUCH, TEMPERS, TREATS, TREAT_SAY, QUIRKS, SPOT_NAMES, SPOT_SAY, KIND_LOVE, selfFrom, leanOf, PING_ASKS, PING_VIEWS, NOTICES, NICKNAMES, nickFor, DIARY_SOLO, diaryLine, daysBack, AWAY, awayLine, recallLine };', c); const S = c.S;
let n = 0, bad = 0; const ok = (what, yes) => { n++; if (!yes){ bad++; console.log('FAIL', what); } }, cats = read('index.html').match(/const CATEGORIES = \{[\s\S]*?\n\};/)[0], kinds = [...cats.matchAll(/^\s+(\w+)\s*:\s*\{/gm)].map(m => m[1]);
const small = v => v && v.length <= 45 && !/'/.test(v), talk = v => v && v.length <= 210 && !/'|undefined|null|NaN/.test(v);
ok('captions fit', [...Object.values(S.TEMPERS).flatMap(t => t.caps), ...Object.values(S.TREAT_SAY).flat(), ...S.SPOT_SAY, ...Object.values(S.KIND_LOVE).flat()].every(small)); ok('teasing fits', Object.values(S.NOTICES).flat().every(v => v.length <= 60 && !/'/.test(v)));
ok('names point at real things', Object.values(S.TEMPERS).every(t => Object.keys(t.lean).every(k => S.ROUTINES[k])) && Object.keys(S.QUIRKS).every(k => S.ROUTINES[k]) && Object.keys(S.SPOT_NAMES).every(k => S.TOUCH[k]) && [...Object.keys(S.KIND_LOVE), ...Object.keys(S.NICKNAMES)].every(k => kinds.includes(k)) && kinds.every(k => S.NICKNAMES[k]));
ok('questions', new Set(S.PING_ASKS.map(q => q.id)).size === S.PING_ASKS.length && S.PING_ASKS.every(q => /^[a-z]+$/.test(q.id) && talk(q.ask) && q.a.length === 3 && q.a.every(a => a.length === 3 && a[0].length <= 24 && talk(a[1]) && talk(a[2]))));
ok('opinions', S.PING_VIEWS.every(v => talk(v.q) && talk(v.t) && Object.keys(v).every(k => ['id', 'q', 't'].includes(k) || S.TEMPERS[k] && talk(v[k]))));
/* 5,000 cats: always the same from the same number, all combinations reachable, no contradictions. */
const all = Array.from({ length:5000 }, (_, i) => S.selfFrom(1 + i * 199)), count = k => new Set(all.map(k)).size; ok('same number, same cat', JSON.stringify(S.selfFrom(4242)) === JSON.stringify(S.selfFrom(4242)));
ok('cats make sense', all.every(m => m.main !== m.also && m.treat !== m.meh && S.TEMPERS[m.main] && S.TEMPERS[m.also])); ok('every kind of cat turns up', count(m => m.main + m.also) === 20 && count(m => m.treat + m.meh) === 12 && count(m => m.spot) === 3 && count(m => m.quirk) === 6 && count(m => m.kind) === 7);
const share = Object.keys(S.TEMPERS).map(t => all.filter(m => m.main === t).length / all.length); ok('temperaments are about even', share.every(v => v > .14 && v < .26));
/* Live with one cat of every temperament and quirk: still naps, still does everything, and really does differ. */
const seeded = k => () => (k = k * 16807 % 2147483647) / 2147483647, days = {};
Object.keys(S.TEMPERS).forEach((main, t) => Object.keys(S.QUIRKS).forEach((quirk, q) => { const also = Object.keys(S.TEMPERS)[(t + 1 + q % 4) % 5], lean = S.leanOf({ main, also, quirk }), rnd = seeded(77 + t * 10 + q), did = {}; let twice = false, asleep = 0, time = 0, shown = 0;
  /* 100 visits of 15 routines, at every hour, with the short rests Ping takes in between. */
  for (let v = 0; v < 100; v++){ const hour = v * 7 % 24, m = S.newMind(hour, rnd), rest = act => S.mindStep(m, 1, { hour, act, fast:act === 'zoom', touched:false }); let last = '', saw = false;
    for (let i = 0; i < 15; i++){ const r = S.nextRoutine(m, 60, rnd, lean); did[r.name] = (did[r.name] || 0) + 1; if (r.name === last) twice = true; last = r.name; if (r.name === quirk) saw = true;
      r.steps.forEach(([a, b]) => { const secs = a === 'go' ? 3 : b; time += secs; if (a === 'sleep') asleep += secs; for (let s = 0; s < secs; s++) rest(a); }); for (let s = 0; s < 6; s++) rest(''); time += 6; } if (saw) shown++; }
  days[main + quirk] = did; const missing = Object.keys(S.ROUTINES).filter(k => !did[k]); if (process.env.SHOW) console.log(main, quirk, 'quirk seen in', shown, 'of 100 visits, asleep', (asleep / time).toFixed(2), missing.join());
  ok(`${main} + ${quirk} lives a full life`, !twice && !missing.length && asleep / time > .02 && asleep / time < .55); ok(`${main} + ${quirk} shows the quirk`, shown >= 40); }));
const sum = (main, r) => Object.keys(S.QUIRKS).reduce((a, q) => a + days[main + q][r], 0); ok('temperament shows', sum('silly', 'tail') > sum('grand', 'tail') * 1.3 && sum('cuddly', 'visit') > sum('bold', 'visit') * 1.3 && sum('grand', 'wash') > sum('silly', 'wash'));
/* Memory, names, diary and hellos */
ok('nicknames', S.nickFor([]) === '' && S.nickFor(['con', 'con']) === '' && S.nickFor(['con', 'con', 'ctf', 'con']) === 'Badge');
ok('remembers answers', S.recallLine({}, '2026-12-27') === '' && S.recallLine({ pets:1 }, '2026-12-27').includes('dogs') && S.recallLine({ gone:1 }, '2026-12-27') === ''); ok('days count back', S.daysBack('2027-01-01', 1) === '2026-12-31' && S.daysBack('2027-03-01', 1) === '2027-02-28');
const none = { stamps:0, found:0, puzzle:false, find:'', pets:0 }, week = Array.from({ length:16 }, (_, i) => S.diaryLine(9, S.daysBack('2026-12-27', i), none, '')); ok('quiet days all differ', new Set(week).size === S.DIARY_SOLO.length && S.DIARY_SOLO.every(talk));
ok('busy days fit', [0, 1, 3].every(a => [0, 1, 5].every(b => [0, 3, 10].every(p => ['', 'Professor'].every(w => talk(S.diaryLine(3, '2026-12-27', { stamps:a, found:b, puzzle:true, find:'a mystery USB stick', pets:p }, w))))))); ok('hello after a gap', S.awayLine(0, '2026-12-27') === '' && [1, 2, 7, 30, 400].every(d => talk('Professor! ' + S.awayLine(d, '2026-12-27'))));
/* Ping never makes anyone feel bad for being away. */
ok('no guilt', ![...S.AWAY.flatMap(a => a[1]), ...S.DIARY_SOLO, ...S.PING_ASKS.flatMap(q => q.a.flatMap(a => a.slice(1)))].some(v => /missed you|lonely|abandon|forgot me|where were you|left me|waited for you|sad/i.test(v)));
/* All page scripts share one set of names, and a clash stops a whole file from loading. */
{ const html = read('index.html'), files = [...html.matchAll(/<script src="([\w.-]+\.js)"><\/script>/g)].map(m => m[1]), inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]), where = {}, clash = [];
  [...files.map(x => [x, read(x)]), ...inline.map((t, i) => ['inline ' + i, t])].forEach(([file, t]) => new Set([...t.matchAll(/^(?:const|let|class|(?:async )?function) +([\w$]+)/gm)].map(m => m[1])).forEach(name => { if (where[name]) clash.push(`${name} in ${where[name]} and ${file}`); where[name] = file; }));
  ok('no name is used by two files: ' + clash.join(', '), files.includes('pingself.js') && !clash.length);
  /* Each script must be both stored for offline use and served from that copy. */
  const sw = read('sw.js'), stored = sw.slice(0, sw.indexOf('];')), served = sw.slice(sw.indexOf('function isShellRequest'), sw.indexOf('.includes(last)')); files.forEach(x => ok('works offline: ' + x, stored.includes(`'./${x}'`) && served.includes(`'${x}'`))); }
console.log(`self checks ${n} | failed ${bad}`); process.exit(bad ? 1 : 0);
