/* Checks roleplay.js by playing every story every possible way, with each strength, looking at nothing or at everything. */
const fs = require('fs'), path = require('path'), vm = require('vm'), t = fs.readFileSync(path.join(__dirname, '..', 'roleplay.js'), 'utf8');
const c = { Q:{ field:{ role:{ name:'', strength:'', ends:{}, habits:{} } } }, FIELD_BADGES:[] };
vm.runInNewContext(t.slice(0, t.indexOf('/* ---- Page half')) + ';globalThis.G = { ROLES, HABITS, CAST, MOODS, moodOf, newPlay, pickOpen, playPick, topHabit, endKey, rolePoints, endsTotal };', c); const G = c.G, role = c.Q.field.role;
let n = 0, bad = 0; const ok = (what, yes) => { n++; if (!yes){ bad++; console.log('FAIL', what); } };
const words = (v, max) => typeof v === 'string' && v.trim().length > 3 && v.length <= max && !/['"]|undefined|null|  /.test(v), places = to => Array.isArray(to) ? to.map(x => Array.isArray(x) ? x[1] : x) : [to];
const keys = new Set(), sizes = [];
for (const s of G.ROLES){
  const scenes = Object.entries(s.scenes), ends = Object.keys(s.ends), looks = new Set(scenes.flatMap(([, x]) => (x.look || []).map(l => l.id)));
  ok(s.id + ' basics', /^[a-z]+$/.test(s.id) && words(s.name, 40) && words(s.part, 60) && words(s.line, 110) && words(s.learn, 180) && /^https:\/\//.test(s.src) && s.scenes[s.start]);
  ok(s.id + ' has one best ending', ends.filter(e => s.ends[e].rank === 'best').length === 1); ends.forEach(e => { const k = G.endKey(s, e); ok('ending ' + k, !keys.has(k) && /^[a-z]+-[a-z]+$/.test(k) && !s.scenes[e] && ['best', 'good', 'rough'].includes(s.ends[e].rank) && words(s.ends[e].name, 40) && words(s.ends[e].text, 300)); keys.add(k); });
  scenes.forEach(([id, x]) => {
    ok(`${s.id}/${id} text`, words(x.says, 300) && (x.who === '' || G.CAST[x.who])); ok(`${s.id}/${id} always leaves two choices`, x.picks.filter(p => !p.need).length >= 2);
    (x.look || []).forEach(l => ok(`${s.id}/${id} look ${l.id}`, words(l.name, 40) && words(l.text, 230) && l.icon));
    x.picks.forEach((p, i) => ok(`${s.id}/${id} pick ${i + 1}: ${p.say}`, words(p.say, 130) && words(p.why, 150) && G.HABITS[p.t] && places(p.to).every(z => s.scenes[z] || s.ends[z]) && (!p.need || looks.has(p.need) || p.need.startsWith('me:') && G.HABITS[p.need.slice(3)])));
    (x.look || []).forEach(l => ok(`${s.id} look ids are used once: ${l.id}`, scenes.flatMap(([, z]) => z.look || []).filter(z => z.id === l.id).length === 1));
  });
  /* Every route */
  const visited = new Set(), everSaid = new Set(); let routes = 0, longest = 0;
  for (const strength of Object.keys(G.HABITS)) for (const looking of [false, true]){
    const hit = new Set(), walk = (at, mood, seen, depth) => {
      if (depth > 12){ ok(`${s.id} goes round in circles at ${at}`, false); return; }
      visited.add(at); const now = looking ? { ...seen, ...Object.fromEntries((s.scenes[at].look || []).map(l => [l.id, 1])) } : seen;
      s.scenes[at].picks.forEach(p => { const play = { ...G.newPlay(s), at, mood, seen:now, log:[] }; if (!G.pickOpen(p, play, strength)) return; everSaid.add(p); const end = G.playPick(play, p);
        if (end){ hit.add(end); routes++; longest = Math.max(longest, depth + 1); } else if (!s.scenes[play.at]) ok(`${s.id}/${at} leads nowhere`, false); else walk(play.at, play.mood, now, depth + 1); });
    };
    walk(s.start, G.newPlay(s).mood, {}, 0);
    const best = ends.find(e => s.ends[e].rank === 'best'); if (looking) ok(`${s.id}: a ${strength} player can find every ending (missing: ${ends.filter(e => !hit.has(e))})`, hit.size === ends.length); else ok(`${s.id}: the best ending rewards looking, or is fair without it`, hit.size >= ends.length - 1 && [...hit].every(e => ends.includes(e)) && (hit.has(best) || looks.size > 0));
  }
  ok(s.id + ' uses every scene', visited.size === scenes.length); scenes.forEach(([id, x]) => x.picks.forEach(p => ok(`${s.id}/${id} can be said: ${p.say}`, everSaid.has(p))));
  sizes.push(`${s.id} ${scenes.length} scenes, ${ends.length} endings, ${routes} routes, up to ${longest} choices`);
}
ok('every strength matters', Object.keys(G.HABITS).every(h => G.ROLES.some(s => Object.values(s.scenes).some(x => x.picks.some(p => p.need === 'me:' + h))))); ok('every mood has a face', [-20, 0, 2, 4, 6, 20].every(m => G.moodOf(m)));
ok('no habit at first', G.topHabit() === ''); role.habits = { kind:5, calm:2 }; ok('a few choices say nothing yet', G.topHabit() === ''); role.habits = { kind:9, calm:9 }; ok('a tie says nothing', G.topHabit() === ''); role.habits = { kind:9, calm:4 }; ok('a habit shows', G.topHabit() === 'kind');
ok('badges start locked', c.FIELD_BADGES.length === 4 && c.FIELD_BADGES.every(b => !b.ok()) && G.rolePoints() === 0); keys.forEach(k => { role.ends[k] = '2027-01-01'; }); ok('badges can be earned', c.FIELD_BADGES.every(b => b.ok()) && G.endsTotal() === keys.size);
console.log(sizes.join('\n')); console.log(`roleplay checks ${n} | failed ${bad}`); process.exit(bad ? 1 : 0);
