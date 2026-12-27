/* Ping in 3D: a small WebGL cat who lives on the page, follows what you do and reacts to it.
   No library: every part is a ball, cone, ring or box, placed by buildPing() from a pose (a set of numbers).
   Moods, routines, breathing, blinks and ear flicks come from pingmind.js.
   Loaded after quest.js and before greet.js. If WebGL isn't available, the flat Ping stays instead. */

/* ---- Ping's closet ---- */
const OUTFITS = [
  { id:'bow', icon:'🎀', name:'Bow tie', how:'Yours from the start', ok:() => true },
  { id:'party', icon:'🥳', name:'Party hat', how:'Check in somewhere', ok:() => stampCount() >= 1 },
  { id:'phones', icon:'🎧', name:'Headphones', how:'Solve 3 daily puzzles', ok:() => countOf(Q.field.daily) >= 3 },
  { id:'shades', icon:'🕶️', name:'Sunglasses', how:'Open a con card', ok:() => conCards().length >= 1 },
  { id:'sleuth', icon:'🕵️', name:'Detective hat', how:'Solve 3 cases', ok:() => casesSolved() >= 3 },
  { id:'antenna', icon:'📡', name:'Antenna', how:'Find a Lost Signal clue', ok:() => cluesSolved() >= 1 },
  { id:'explorer', icon:'🤠', name:'Explorer hat', how:'Find 5 landmarks', ok:() => landmarkCount() >= 5 },
  { id:'grad', icon:'🎓', name:'Graduation cap', how:'Finish a career path, or log a degree', ok:() => PATHS.some(pathDone) || countOf(Q.field.degrees) >= 1 },
  { id:'hardhat', icon:'👷', name:'Hard hat', how:'Finish a road trip', ok:() => tripsDone() >= 1 },
  { id:'crown', icon:'👑', name:'Crown', how:'Reach the level Legend', ok:() => points() >= 6000 },
];
const wearing = () => { const o = OUTFITS.find(x => x.id === Q.field.wear); return o && o.ok() ? o.id : ''; };

/* ---- Small 3D math. Matrices are 16 numbers, column by column. ---- */
const m4 = {
  mul(a, b){ const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  move:(x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  rx(a){ const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  ry(a){ const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  rz(a){ const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  size:(x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  all:(...list) => list.reduce(m4.mul),
  view(fov, near, far){ const f = 1 / Math.tan(fov / 2); return [f, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]; },
};
/* A frame whose y axis points from a to b, for legs, whiskers and tails. */
function along(a, b){
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...d) || 1e-6, y = d.map(v => v / n), up = Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1];
  let x = [y[1] * up[2] - y[2] * up[1], y[2] * up[0] - y[0] * up[2], y[0] * up[1] - y[1] * up[0]]; const k = Math.hypot(...x); x = x.map(v => v / k);
  const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  return { m:[...x, 0, ...y, 0, ...z, 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1], n };
}

/* ---- Poses. u and v lift the front and back paws. Every pose starts from sitting still, then changes what it needs. t is seconds. ---- */
const SIT = { turn:.24, x:0, y:0, tip:.95, hip:.34, roll:0, squash:1, yaw:0, nod:0, tilt:0, arms:0, a1:0, a2:0, o1:0, o2:0, f1:0, f2:0, h1:0, h2:0, tail:1.1, curl:.8, wag:0, eye:1, smile:0, mouth:0, ears:0, k1:0, u1:0, u2:0, v1:0, v2:0 };
const wave = (t, speed, size, shift = 0) => Math.sin(t * speed + shift) * size;
const PING_POSES = {
  sit:t => ({ tail:-1.15, curl:.7, wag:1.85 + wave(t, 1.3, .1), squash:1 + wave(t, 2, .012), yaw:wave(t, .5, .12) }),
  happy:t => ({ tail:.8, curl:.4, wag:wave(t, 9, 1.5), smile:1, tilt:wave(t, 5, .14), y:Math.abs(wave(t, 6, .06)) }),
  talk:t => ({ tail:.75, curl:.5, wag:1.1 + wave(t, 5, .5), mouth:.35 + wave(t, 13, .35), tilt:wave(t, 2.3, .12), nod:wave(t, 4, .07), arms:.8, a1:.5 + wave(t, 4, .5), o1:.25, a2:.1 }),
  look:t => ({ yaw:wave(t, 1.6, .85), tail:-1.15, curl:.7, wag:1.8 + wave(t, 2.2, .2), ears:wave(t, 1.6, .15), nod:-.08 }),
  /* A real cat walk has four beats: back left, front left, back right, front right. */
  walk:t => { const s = i => Math.sin(t * 9 - i * Math.PI / 2), up = i => Math.max(0, Math.cos(t * 9 - i * Math.PI / 2)) * .1; return { tip:.05, hip:.56, h1:s(0) * .62, f1:s(1) * .6, h2:s(2) * .62, f2:s(3) * .6, v1:up(0), u1:up(1), v2:up(2), u2:up(3), y:Math.abs(wave(t, 9, .018)), nod:wave(t, 18, .03), tail:.9, curl:.55, wag:wave(t, 4.5, .3), roll:wave(t, 9, .025) }; },
  strut:t => ({ ...PING_POSES.walk(t), tail:1.6, curl:.12, wag:wave(t, 6, .16), nod:-.08, ears:.12 }),
  stalk:t => ({ ...PING_POSES.walk(t), tip:-.04, hip:.38, y:0, nod:-.05, ears:.22, eye:1.15, tail:-.05, curl:.12, wag:wave(t, 3, .22), roll:0 }),
  run:t => ({ tip:.1 + wave(t, 15, .13), hip:.56, f1:wave(t, 15, .95), f2:wave(t, 15, .95, .5), h1:-wave(t, 15, .95), h2:-wave(t, 15, .95, .5), y:Math.abs(wave(t, 7.5, .16)), tail:.6, curl:.1, wag:wave(t, 9, .3), ears:-.25, smile:.6 }),
  jump:t => { const k = Math.min(t / .75, 1), air = Math.sin(k * Math.PI); return { tip:.5, hip:.5, y:air * .42, squash:k > 0 && k < 1 ? 1 + air * .12 : .93, arms:air, a1:1.6, a2:1.6, o1:.4, o2:.4, h1:-air, h2:-air, tail:1.6, curl:.1, smile:1 }; },
  spin:t => ({ tip:1.3, hip:.42, turn:t * 8, arms:1, a1:1.7, a2:1.7, o1:.9, o2:.9, tail:.7, curl:.1, wag:.5, smile:1, y:Math.abs(wave(t, 8, .1)) }),
  sway:t => ({ tip:1.35, hip:.42, x:wave(t, 6, .16), roll:wave(t, 6, .16), tilt:-wave(t, 6, .25), arms:1, a1:1.5 + wave(t, 6, .9), a2:1.5 - wave(t, 6, .9), o1:.5, o2:.5, h1:wave(t, 6, .3), h2:-wave(t, 6, .3), tail:.9, wag:-wave(t, 6, 1), smile:1, y:Math.abs(wave(t, 6, .07)) }),
  hop:t => ({ tip:1.3, hip:.42, y:Math.abs(wave(t, 7, .3)), squash:.94 + Math.abs(wave(t, 7, .12)), arms:1, a1:2.7, a2:2.7, o1:.5 + wave(t, 14, .2), o2:.5 - wave(t, 14, .2), tail:1.2, wag:wave(t, 14, .7), smile:1, mouth:.4 }),
  groove:t => ({ tip:1.35, hip:.4, turn:wave(t, 3, .7), nod:wave(t, 12, .16), arms:1, a1:Math.sin(t * 3) > 0 ? 2.6 : .3, a2:Math.sin(t * 3) > 0 ? .3 : 2.6, o1:.7, o2:.7, x:wave(t, 3, .1), h1:wave(t, 12, .2), h2:-wave(t, 12, .2), wag:wave(t, 12, .8), smile:1 }),
  wave:t => ({ arms:1, a1:2.5, o1:.45 + wave(t, 11, .4), a2:.1, tilt:.14, smile:1, tail:.8, curl:.4, wag:wave(t, 8, 1.4), mouth:.3 }),
  oops:t => ({ ears:-.7, nod:.25, tilt:wave(t, 7, .16), yaw:wave(t, 7, .3), tail:.2, curl:-.2, wag:wave(t, 2, .15), squash:.96 }),
  wow:t => ({ ears:.3, eye:1.25, mouth:1, y:t < .3 ? wave(t, 10, .2) : 0, tail:1.7, curl:0, wag:wave(t, 30, .06), arms:.5, a1:.8, a2:.8, o1:.4, o2:.4, squash:1.04 }),
  held:t => ({ tip:1.45, hip:.6, arms:1, a1:2.1 + wave(t, 6, .2), a2:2.1 - wave(t, 6, .2), o1:.8, o2:.8, h1:wave(t, 6, .4), h2:-wave(t, 6, .4), tail:-.4, curl:.3, wag:wave(t, 5, .7), eye:1.15, roll:wave(t, 3, .08), y:.1 }),
  stretch:t => { const k = Math.sin(Math.min(t / 2, 1) * Math.PI); return { tip:.06 - k * .42, hip:.56, f1:k * 1.1, f2:k * 1.1, tail:1.6, curl:.3, wag:wave(t, 4, .3), eye:1 - k, mouth:k * .8, nod:-k * .4 }; },
  groom:t => ({ arms:.9, a1:2 + wave(t, 7, .25), o1:-.25, a2:.1, tilt:.3, nod:.3 + wave(t, 7, .1), eye:.1, tail:-1.15, curl:.7, wag:-1.8 + wave(t, 2, .12) }),
  sleep:t => ({ tip:.02, hip:.24, squash:.97 + wave(t, 1.6, .035), nod:.35, tilt:.2, f1:.5, f2:.5, tail:-1.15, curl:.7, wag:1.95 + wave(t, 1.6, .03), eye:0, ears:-.2 }),
  /* Real cat habits */
  stare:t => ({ tip:.8, nod:-.03, ears:.28, eye:1.2, tail:-1.15, curl:.7, wag:1.7 + wave(t, 2.2, .2) * (Math.sin(t * .9) > 0 ? 1 : .2) }),
  perk:t => ({ ears:.3, eye:1.1, tilt:.2 * Math.min(1, t * 4), nod:-.06, tail:-1.15, curl:.7, wag:1.8 + wave(t, 3, .15) }),
  wiggle:t => ({ tip:-.12, hip:.42, roll:wave(t, 15, .05), x:wave(t, 15, .025), v1:Math.max(0, wave(t, 15, .05)), v2:Math.max(0, -wave(t, 15, .05)), nod:.02, ears:.25, eye:1.25, tail:.05, curl:.15, wag:wave(t, 9, .45) }),
  sniff:t => ({ tip:-.08, hip:.52, nod:.42 + wave(t, 11, .035), yaw:wave(t, 1.3, .22), ears:.12, tail:.7, curl:.5, wag:wave(t, 2, .3) }),
  circle:t => ({ tip:.02, hip:.46, turn:.24 + t * 3.6, h1:wave(t, 9, .4), h2:-wave(t, 9, .4), f1:-wave(t, 9, .4), f2:wave(t, 9, .4), nod:.25, yaw:.35, tail:.6, curl:.7, wag:.8 }),
  shake:t => ({ tilt:wave(t, 38, .3), yaw:wave(t, 38, .12), roll:wave(t, 38, .03), eye:.05, ears:wave(t, 38, .3), tail:.8, curl:.4, wag:1 }),
  wash:t => ({ arms:.92, a1:2.25 + wave(t, 5, .35), o1:-.2 + wave(t, 5, .1), a2:.1, tilt:.18 + wave(t, 5, .08), nod:.12 + wave(t, 5, .16), eye:.08, ears:-.12, tail:-1.15, curl:.7, wag:1.8 }),
  /* Being petted */
  lean:t => ({ smile:.75, eye:.55, tilt:.34 + wave(t, 1.7, .1), nod:-.16 + wave(t, 1.7, .05), roll:-.07, x:.03, ears:-.06, tail:1, curl:.4, wag:.9 + wave(t, 1.9, .4), arms:.35, a1:.6 + wave(t, 4.4, .25), a2:.6 - wave(t, 4.4, .25) }),
  arch:t => ({ tip:-.2 + wave(t, 1.8, .04), hip:.63, tail:1.65, curl:.1, wag:wave(t, 5, .12), eye:.5, smile:.6, nod:.08, v1:wave(t, 4, .015) + .015, v2:.015 - wave(t, 4, .015) }),
  guard:t => ({ tip:.7, arms:.75, a1:1.2 + wave(t, 6, .25), a2:.5, nod:.3, ears:-.12, eye:1.1, tail:.4, curl:.3, wag:wave(t, 5, .8) }),
  enough:t => ({ tip:.75, yaw:-.55, ears:-.4, eye:.8, tail:.2, curl:.2, wag:wave(t, 9, 1), nod:-.05 }),
  loaf:t => ({ tip:.02, hip:.25, f1:-1.1, f2:-1.1, squash:1 + wave(t, 1.8, .02), eye:.6, smile:.4, tail:-1.15, curl:.7, wag:1.85 + wave(t, 1.8, .05), turn:.5 }),
  knead:t => ({ tip:.5, hip:.3, arms:.75, a1:.75 + wave(t, 5, .45), a2:.75 - wave(t, 5, .45), eye:.3, nod:.12, tail:.8, curl:.5, wag:1 + wave(t, 2.5, .3), roll:wave(t, 5, .025) }),
  blink:t => ({ eye:Math.max(0, Math.min(1, Math.abs((t % 3) - 1.5) * 1.6 - .5)), nod:.08, tilt:.08, tail:-1.15, curl:.7, wag:1.85 + wave(t, 1.6, .1) }),
  pounce:t => t < .3 ? { tip:-.12, hip:.45, roll:wave(t, 34, .07), eye:1.2, tail:.3, wag:wave(t, 20, .5), ears:.2 } : { tip:-.1 + Math.min(1, (t - .3) * 3) * .1, hip:.46, y:Math.sin(Math.min(1, (t - .3) / .45) * Math.PI) * .45, arms:.8, a1:1.5, a2:1.5, h1:-.9, h2:-.9, tail:1.2, curl:.1, eye:1.2, ears:.2 },
  chase:t => ({ tip:.06, hip:.5, turn:-t * 6.5, yaw:-.8, f1:wave(t, 16, .8), f2:-wave(t, 16, .8), h1:-wave(t, 16, .8), h2:wave(t, 16, .8), tail:.35, curl:.4, wag:1.3 }),
  scratch:t => ({ tilt:.42, roll:-.1, h1:1.5 + wave(t, 32, .22), k1:.55 + wave(t, 32, .06), eye:.1, ears:-.2, tail:.5, curl:.3, wag:-1.1 }),
  belly:t => ({ tip:1.35, hip:.4, x:.78, y:.46, roll:1.42 + wave(t, 2.4, .06), arms:1, a1:.9 + wave(t, 5, .3), a2:.9 - wave(t, 5, .3), o1:.4, o2:.4, h1:.5 + wave(t, 3, .3), h2:.5 - wave(t, 3, .3), smile:1, tail:.9, curl:.3, wag:wave(t, 4, .7), turn:.12 }),
  yawn:t => { const k = Math.sin(Math.min(t / 1.9, 1) * Math.PI); return { mouth:k * 1.5, eye:1 - k, nod:-k * .35, ears:-k * .4, tail:-1.15, curl:.7, wag:1.85 }; },
  purr:t => ({ smile:1, squash:1 + wave(t, 50, .008) + wave(t, 2, .015), arms:.7, a1:.7 + wave(t, 4.5, .35), a2:.7 - wave(t, 4.5, .35), tilt:wave(t, 1.6, .12), tail:1, curl:.4, wag:.9 + wave(t, 2.4, .5) }),
  bump:t => { const k = Math.abs(Math.sin(t * 2.4)); return { tip:.7, turn:.05, nod:.2 + k * .55, tilt:wave(t, 2.4, .35), smile:1, tail:1.5, curl:.4, wag:wave(t, 3, .4), y:k * .04 }; },
  munch:t => ({ tip:.35, hip:.42, nod:.5 + wave(t, 9, .1), mouth:.4 + wave(t, 18, .35), eye:.6, tail:.8, curl:.4, wag:1 + wave(t, 7, .5) }),
  gift:t => ({ arms:1, a1:1.25 + wave(t, 2, .05), a2:1.25 + wave(t, 2, .05), o1:-.18, o2:-.18, turn:0, tail:1.1, curl:.5, wag:wave(t, 7, 1.2), ears:.15, y:Math.abs(wave(t, 3.5, .04)), eye:1.1 }),
  box:t => ({ hip:.3, turn:0, y:.05, yaw:wave(t, 1.2, .6), ears:wave(t, 2.4, .1), eye:1.1, tail:1.5, curl:.2, wag:wave(t, 3, .5) }),
  bat:t => ({ arms:.9, a1:1.1 + wave(t, 7, .7), a2:.15, o1:-.1, yaw:-.15, nod:.3, turn:0, eye:1.15, tail:.75, curl:.4, wag:1.1 + wave(t, 6, .5) }),
  peek:t => ({ yaw:wave(t, 1.1, .5), ears:wave(t, 3, .08), eye:1.1, tilt:wave(t, 1.1, .1) }),
};
/* Things Ping holds, sits in or plays with, by pose */
const PING_PROPS = { gift:'gift', box:'box', bat:'yarn', munch:'fish' };
const PING_DANCES = ['sway', 'hop', 'groove', 'spin'];
const poseAt = (name, t) => ({ ...SIT, ...(PING_POSES[name] || PING_POSES.sit)(t) });

/* ---- Turn a pose into parts: { s:shape, m:frame, k:[size x, y, z], c:color, g:glow } ---- */
const PING_COLORS = { fur:[.43, .5, .63], dark:[.2, .24, .33], pale:[.84, .86, .9], pink:[.95, .62, .69], eye:[.24, .92, .57], black:[.03, .05, .08], white:[1, 1, 1], gold:[1, .77, .24], green:[.2, .8, .5], red:[.92, .26, .3], brown:[.55, .37, .22], navy:[.13, .16, .3], orange:[1, .52, .15] };
/* Where a knee or elbow goes, for a leg from a to b with two bones. way is 1 for a knee, -1 for an elbow. */
function bend(a, b, l1, l2, way){
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.max(.02, Math.hypot(dx, dy, dz)), k = Math.min(1, (l1 * l1 - l2 * l2 + d * d) / (2 * d * d)), far = Math.sqrt(Math.max(0, l1 * l1 - (k * d) ** 2)), n = Math.hypot(dy, dz) || 1;
  return [a[0] + dx * k, a[1] + dy * k + way * far * dz / n, a[2] + dz * k - way * far * dy / n];
}
const STILL_LIFE = { lid:1, br:0, e1:0, e2:0, gx:0, gy:0, pupil:.35, w1:0, w2:0, dream:0, idle:0 };
const pingRoot = p => m4.all(m4.move(p.x, p.y, 0), m4.ry(p.turn), m4.rz(p.roll), m4.size(1, p.squash, 1));
const pingBones = p => { const H = [0, p.hip, -.34], S = [0, p.hip + .78 * Math.sin(p.tip), -.34 + .78 * Math.cos(p.tip)]; return { H, S, head:[S[0], S[1] + .35, S[2] + .21] }; };
/* f:[pattern, grain] marks fur. Patterns: 0 plain, 1 back stripes, 2 leg and tail bands, 3 face. Grain: 0 lies along z, 1 along y. e marks an eye. */
function buildPing(p, wear, prop, life = STILL_LIFE){
  const C = PING_COLORS, out = [], L = life, add = (s, m, k, c, g = 0, f = null, e = null) => out.push({ s, m, k, c, g, f, e }), ball = (m, at, k, c, g) => add('ball', m4.mul(m, m4.move(...at)), k, c, g), fur = (m, at, k, c, pat = 0) => add('ball', m4.mul(m, m4.move(...at)), k, c, 0, [pat, 0]);
  const limb = (m, a, b, r, c, g) => { const f = along(a, b); add('ball', m4.mul(m, f.m), [r, f.n / 2 + r * .6, r], c, g); }, furLimb = (m, a, b, r, c, pat = 0) => { const f = along(a, b); add('ball', m4.mul(m, f.m), [r, f.n / 2 + r * .55, r], c, 0, [pat, 1]); };
  const root = pingRoot(p), { H, S, head:at0 } = pingBones(p), mid = [0, (H[1] + S[1]) / 2, (H[2] + S[2]) / 2], air = 1 / (1 + p.y * 2.2), b = L.br * .012;
  /* The shadow stays on the floor and shrinks when Ping jumps. */
  out.push({ s:'ball', m:m4.all(m4.move(p.x * .6, .012, .02), m4.ry(p.turn)), k:[.52 * air, .004, .66 * air], c:C.black, g:0, shade:.5 * air });
  /* Ribs, rump, chest and shoulders. The ribs breathe. */
  const body = m4.all(root, m4.move(...mid), m4.rx(-p.tip));
  fur(body, [0, 0, .02], [.3 + b, .295 + b, .52], C.fur, 1); fur(body, [0, .0, -.27], [.325, .32, .33], C.fur, 1); fur(body, [0, -.03, .3], [.27 + b, .28 + b, .26], C.fur, 1); fur(body, [0, -.12, .33], [.19, .21, .24], C.pale);
  /* Back legs: thigh, shin, foot */
  [[-1, p.h1, p.v1], [1, p.h2, p.v2]].forEach(([s, a, up]) => {
    const hip = [s * .17, H[1] + .03, H[2] + .02], foot = [s * .2, .06 + up + (s < 0 ? p.k1 : 0) + Math.max(0, L.dream) * .2, H[2] + .14 + Math.sin(a) * .34], knee = bend(hip, [foot[0], foot[1] + .1, foot[2] - .07], .29, .27, 1); knee[1] = Math.max(.13, knee[1]);
    furLimb(root, hip, knee, .175, C.fur, 2); furLimb(root, knee, [foot[0], foot[1] + .06, foot[2] - .07], .085, C.fur, 2); fur(root, [foot[0], foot[1], foot[2] + .06], [.085, .062, .16], C.pale); [-1, 0, 1].forEach(i => ball(root, [foot[0] + i * .046, foot[1] - .008, foot[2] + .2 - Math.abs(i) * .02], [.031, .036, .042], C.pale));
  });
  /* Front legs. arms blends a leg from standing on it to waving it. */
  [[-1, p.f1, p.a1, p.o1, p.u1], [1, p.f2, p.a2, p.o2, p.u2]].forEach(([s, f, a, o, up]) => {
    const from = [s * .15, S[1] - .1, S[2]], stand = [s * .13, .06 + up + Math.max(0, L.dream * s) * .2, S[2] + .08 + Math.sin(f) * .34], r = .5, hi = [from[0] + s * Math.sin(o) * r, from[1] - Math.cos(a) * r * Math.cos(o), from[2] + .12 + Math.sin(a) * r * .75];
    const to = stand.map((v, i) => v + (hi[i] - v) * p.arms), reach = Math.max(.31, Math.hypot(...to.map((v, i) => v - from[i])) / 2 + .012), elbow = bend(from, to, reach, reach, -1);
    furLimb(root, from, elbow, .115, C.fur, 2); furLimb(root, elbow, to, .078, C.fur, 2); fur(root, [to[0], to[1], to[2] + .035], [.085, .07, .11], C.pale); [-1, 0, 1].forEach(i => ball(root, [to[0] + i * .044, to[1] - .008, to[2] + .13 - Math.abs(i) * .018], [.03, .036, .04], C.pale));
  });
  /* Tail: a chain that curls and wags more toward the tip, and trails behind when Ping turns */
  /* A low tail (flat) lies on the floor and curls around the feet. */
  let last = [0, p.hip + .1, H[2] - .24];
  for (let i = 0; i < 12; i++){ const k = i / 11, up = p.tail + p.curl * k * 1.6, side = p.wag * (.35 + k) + L.w1 * k + L.w2 * k * k * .7, len = .1, flat = Math.min(1, Math.max(0, -p.tail)), swing = Math.sin(side) * (1 + (Math.cos(up) - 1) * flat), at = [last[0] + swing * len, Math.max(.07, last[1] + Math.sin(up) * (Math.cos(side) + (1 - Math.cos(side)) * flat) * len), last[2] - Math.cos(up) * Math.cos(side) * len]; furLimb(root, last, at, .078 - k * .018, i > 10 ? C.pale : i % 3 === 2 ? C.dark : C.fur); last = at; }
  /* Neck, collar and tag */
  furLimb(root, [0, S[1] - .06, S[2] - .02], [0, at0[1] - .1, at0[2] - .06], .205, C.fur, 0);
  const neck = m4.all(root, m4.move(S[0], S[1] + .07, S[2] + .07), m4.rx(.22 - p.tip * .25)); add('ring', neck, [.235, .2, .235], C.green, .25); ball(neck, [0, -.06, .26], [.055, .055, .028], C.gold, .3);
  /* Head: skull, cheeks, muzzle, chin and nose */
  const head = m4.all(root, m4.move(...at0), m4.ry(p.yaw + L.idle * .07), m4.rx(p.nod + L.br * .012 + L.idle * .02), m4.rz(p.tilt + L.idle * .03), m4.size(.84, .84, .84));
  fur(head, [0, .02, -.02], [.46, .4, .41], C.fur, 3); [-1, 1].forEach(s => fur(head, [s * .24, -.13, .1], [.22, .2, .26], C.fur, 0)); fur(head, [0, .0, .3], [.125, .18, .21], C.fur, 0);
  [-1, 1].forEach(s => fur(head, [s * .08, -.155, .43], [.115, .088, .14], C.pale)); fur(head, [0, -.235 - p.mouth * .045, .38], [.1, .065, .12], C.pale);
  ball(head, [0, -.075, .55], [.05, .03, .028], C.pink); ball(head, [0, -.1, .55], [.024, .026, .022], C.pink); limb(head, [0, -.12, .565], [0, -.165, .568], .007, C.dark); [-1, 1].forEach(s => limb(head, [0, -.17, .568], [s * .07, -.205 + p.smile * .02, .54], .008, C.dark));
  if (p.mouth > .04) ball(head, [0, -.215 - p.mouth * .02, .49], [.055, .016 + p.mouth * .055, .05], C.red);
  [[-1, L.e1], [1, L.e2]].forEach(([s, flick]) => {
    const e = p.ears + flick, ear = m4.all(head, m4.move(s * .27, .27, -.02), m4.ry(s * (.22 - Math.min(0, e) * 1.1)), m4.rz(-s * (.3 - e * .55)), m4.rx(e < 0 ? e * .5 : 0)); add('cone', ear, [.185, .37, .11], C.fur, 0, [0, 1]); add('cone', m4.mul(ear, m4.move(0, .01, .05)), [.115, .27, .075], C.pink);
    /* Whiskers swing forward when something is interesting. */
    [0, 1, 2].forEach(i => limb(head, [s * .15, -.13 - i * .035, .52], [s * (.6 - i * .03), -.06 - i * .09 + L.br * .008, .34 + p.ears * .3], .0055, C.white));
    add('ball', m4.all(head, m4.move(s * .185, .06, .345), m4.ry(s * .3), m4.rz(s * .1)), [.118, .115, .1], C.eye, p.smile, null, [L.gx, L.gy, L.pupil, Math.max(0, p.eye * L.lid * (1 - p.smile * .9))]);
  });
  /* Outfits */
  const top = m4.mul(head, m4.move(0, .4, -.02));
  if (wear === 'bow') [-1, 1].forEach(s => add('cone', m4.all(neck, m4.move(s * .23, -.09, .37), m4.rz(s * Math.PI / 2)), [.13, .23, .07], C.red, .15));
  if (wear === 'party'){ add('cone', top, [.2, .46, .2], C.gold, .1); ball(top, [0, .46, 0], [.07, .07, .07], C.pink, .3); add('ring', m4.mul(top, m4.move(0, .12, 0)), [.15, .1, .15], C.red); }
  if (wear === 'phones'){ for (let i = 0; i < 10; i++){ const a = i / 10 * Math.PI, b = (i + 1) / 10 * Math.PI, q = v => [Math.cos(v) * .55, Math.sin(v) * .53, .06]; limb(head, q(a), q(b), .045, C.orange); } [-1, 1].forEach(s => { ball(head, [s * .53, 0, -.02], [.09, .16, .16], C.green, .2); }); }
  if (wear === 'shades'){ [-1, 1].forEach(s => { add('box', m4.all(head, m4.move(s * .2, .05, .455), m4.ry(s * .22)), [.155, .095, .03], C.black); limb(head, [s * .35, .07, .42], [s * .52, .07, .02], .018, C.black); }); limb(head, [-.06, .08, .48], [.06, .08, .48], .018, C.black); }
  if (wear === 'sleuth'){ ball(top, [0, .06, 0], [.33, .2, .33], C.brown); ball(top, [0, .02, .26], [.2, .035, .2], C.brown); ball(top, [0, .02, -.26], [.2, .035, .2], C.brown); ball(top, [0, .26, 0], [.05, .04, .05], C.dark); }
  if (wear === 'antenna'){ limb(top, [0, 0, 0], [0, .42, 0], .018, C.pale); ball(top, [0, .45, 0], [.06, .06, .06], C.red, .8); add('ring', m4.mul(top, m4.move(0, .3, 0)), [.11, .08, .11], C.gold, .2); }
  if (wear === 'explorer'){ ball(top, [0, .02, 0], [.5, .035, .46], C.brown); ball(top, [0, .14, 0], [.27, .2, .27], C.brown); add('ring', m4.mul(top, m4.move(0, .07, 0)), [.26, .2, .26], C.gold); }
  if (wear === 'grad'){ ball(top, [0, .04, 0], [.29, .13, .29], C.navy); add('box', m4.all(top, m4.move(0, .2, 0), m4.rx(.3), m4.ry(.6)), [.36, .025, .36], C.navy, .25); limb(top, [0, .24, 0], [.34, .15, .26], .018, C.gold); limb(top, [.34, .15, .26], [.36, -.1, .28], .032, C.gold, .2); }
  if (wear === 'hardhat'){ ball(top, [0, .03, 0], [.38, .25, .38], C.gold, .1); ball(top, [0, .01, .1], [.4, .035, .42], C.gold, .1); limb(top, [0, .24, .22], [0, .24, -.22], .04, C.orange); }
  if (wear === 'crown'){ add('ring', m4.mul(top, m4.move(0, .06, 0)), [.25, .45, .25], C.gold, .25); for (let i = 0; i < 7; i++){ const a = i / 7 * Math.PI * 2; add('cone', m4.mul(top, m4.move(Math.sin(a) * .25, .08, Math.cos(a) * .25)), [.06, .2, .06], C.gold, .25); ball(top, [Math.sin(a) * .25, .3, Math.cos(a) * .25], [.03, .03, .03], i % 2 ? C.red : C.green, .5); } }
  /* Props */
  const put = (...at) => m4.mul(root, m4.move(...at));
  if (prop === 'gift'){ const g = put(0, S[1] - .22, S[2] + .66); add('box', g, [.23, .2, .2], C.red, .1); add('box', g, [.05, .205, .205], C.gold, .2); add('box', g, [.235, .045, .205], C.gold, .2); [-1, 1].forEach(s => add('cone', m4.all(g, m4.move(s * .14, .25, 0), m4.rz(s * Math.PI / 2)), [.08, .15, .05], C.gold, .2)); }
  if (prop === 'box'){ const card = [.76, .57, .36], dark = [.6, .43, .26]; add('box', put(0, .22, .42), [.62, .22, .025], card); add('box', put(0, .22, -.62), [.62, .22, .025], dark); [-1, 1].forEach(s => { add('box', put(s * .62, .22, -.1), [.025, .22, .52], dark); add('box', m4.mul(put(s * .74, .42, -.1), m4.rz(-s * .5)), [.14, .015, .5], card); }); add('box', put(0, .24, .447), [.1, .06, .004], C.dark); }
  if (prop === 'yarn'){ const g = m4.all(put(-.36 + Math.sin(p.a1 * 2) * .08, .2, .72), m4.rz(p.a1 * 2)); add('ball', g, [.2, .2, .2], C.pink); [0, .8, 1.6, 2.4].forEach(a => add('ring', m4.all(g, m4.rx(a), m4.rz(a)), [.175, .175, .175], C.red)); }
  if (prop === 'fish'){ const g = put(.02, .1, .78); add('ball', g, [.2, .085, .09], C.orange); add('cone', m4.all(g, m4.move(.31, 0, 0), m4.rz(Math.PI / 2)), [.09, .15, .04], C.orange); ball(g, [-.13, .03, .075], [.018, .018, .018], C.black); }
  return out;
}

/* The camera, and where parts of Ping land on the picture (0 to 1), so a hand knows what it is stroking. */
const PING_VIEW = m4.all(m4.view(.52, 1, 20), m4.move(0, 0, -6.2), m4.rx(.1), m4.move(0, -1.12, 0));
function pingSpots(p){
  const { H, S, head } = pingBones(p), m = m4.mul(PING_VIEW, pingRoot(p)), at = (x, y, z) => { const v = [0, 1, 3].map(r => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]); return [v[0] / v[2] * .5 + .5, .5 - v[1] / v[2] * .5]; };
  return { head:at(head[0], head[1] + .24, head[2]), chin:at(head[0], head[1] - .2, head[2] + .25), back:at(0, (H[1] + S[1]) / 2 + .2, (H[2] + S[2]) / 2 - .12), belly:at(0, (H[1] + S[1]) / 2 - .2, (H[2] + S[2]) / 2 + .16), tail:at(0, H[1] + .1, H[2] - .42) };
}

/* ---- Shapes: points and directions for a ball, cone, ring and box of size 1 ---- */
function pingShape(kind){
  const v = [], f = [], grid = (rows, cols, at) => { for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) v.push(...at(i / rows, j / cols)); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++){ const a = i * (cols + 1) + j, b = a + cols + 1; f.push(a, a + 1, b, b, a + 1, b + 1); } }, T = Math.PI * 2;
  if (kind === 'ball') grid(14, 22, (i, j) => { const a = i * Math.PI, b = j * T, n = [Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)]; return [...n, ...n]; });
  if (kind === 'cone') grid(6, 18, (i, j) => { const b = j * T, r = i ** .85; return [Math.sin(b) * r, 1 - i, Math.cos(b) * r, Math.sin(b) * .85, .5, Math.cos(b) * .85]; });
  if (kind === 'ring') grid(8, 26, (i, j) => { const a = i * T, b = j * T, r = 1 + Math.cos(a) * .16; return [Math.sin(b) * r, Math.sin(a) * .16, Math.cos(b) * r, Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a)]; });
  if (kind === 'box') [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].forEach(([ax, s]) => { const b = v.length / 6; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q]) => { const c = [0, 0, 0], n = [0, 0, 0]; c[ax] = s; c[(ax + 1) % 3] = p; c[(ax + 2) % 3] = q; n[ax] = s; v.push(...c, ...n); }); f.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  return { v:new Float32Array(v), f:new Uint16Array(f) };
}

/* ---- Page half: drawing ---- */
/* Fur is the same shape drawn a few more times, each a little bigger, keeping only the tips of random hairs.
   A.x: 0 plain, 1 fur, 2 eye, 3 shadow. A.y pattern. A.z grain. A.w how far up the hair, 0 to 1. */
const PING_VERTEX = 'attribute vec3 p,n;uniform mat4 V,M;uniform vec3 K;uniform float H;varying vec3 N,W,L,B;void main(){vec3 q=p*K+normalize(n/K)*H*min(.05,min(K.x,K.y)*.4);vec4 w=M*vec4(q,1.);W=w.xyz;N=mat3(M)*(n/K);L=p;B=p*K;gl_Position=V*w;}';
const PING_PAINT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 N,W,L,B;uniform vec3 C;uniform float G,Q;uniform vec4 A,E;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float soft(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){
  if(A.x>2.5){float a=G*smoothstep(1.,.15,length(L.xz));gl_FragColor=vec4(0.,0.,0.,a);return;}
  vec3 n=normalize(N),l=normalize(vec3(-.45,.8,.75)),e=normalize(vec3(0.,1.4,6.2)-W),c=C;float gloss=.22,tight=42.,rim=.75;
  if(A.x>1.5){
    vec2 g=L.xy-vec2(E.x,-E.y)*.3;float r=length(g),w=mix(.1,.62,E.z),slit=length(g/vec2(w,max(.66,w)));
    c=mix(vec3(.72,.86,.3),C*.82,smoothstep(.15,.8,r));c*=.86+.22*soft(vec3(atan(g.y,g.x)*9.,r*3.,1.));c*=1.-.65*smoothstep(.72,.95,r);
    c=mix(vec3(.02,.03,.05),c,smoothstep(.86,1.06,slit));
    float x=L.x*L.x,rest=mix(-.12+.3*x,.24-.75*x,G)*(1.-min(E.w,1.)),top=rest+E.w*(.92-.62*x),low=rest-E.w*(.74-.5*x);c*=1.-.45*smoothstep(top-.45,top,L.y);
    c+=smoothstep(.2,.1,length(L.xy-vec2(-.26,.34)))*.95+smoothstep(.12,.05,length(L.xy-vec2(.28,-.3)))*.25;
    float shut=max(L.y-top,low-L.y);vec3 lid=vec3(.36,.42,.53)*(.75+.4*max(dot(n,l),0.));
    c=mix(c,vec3(.05,.06,.09),smoothstep(-.05,.02,shut));c=mix(c,lid,smoothstep(.1,.2,shut));gl_FragColor=vec4(c,1.);return;
  }
  if(A.x>.5){
    vec3 grain=A.z>.5?vec3(1.,.22,1.):vec3(1.,1.,.22);float hair=smoothstep(.18,.82,soft((B+3.)*Q*grain)),wide=soft((B+3.)*7.);
    if(A.w>0.&&hair<A.w*.92+.06)discard;
    float mark=0.;
    if(A.y>.5&&A.y<1.5)mark=smoothstep(.15,.75,sin(B.z*25.+wide*3.6))*smoothstep(-.25,.45,L.y)+smoothstep(.16,.04,abs(L.x))*smoothstep(.5,.9,L.y);
    if(A.y>1.5&&A.y<2.5)mark=smoothstep(.3,.8,sin(B.y*30.+wide*3.))*.75;
    if(A.y>2.5){mark=smoothstep(.25,.7,cos(L.x*17.+wide*.9))*smoothstep(.42,.62,L.y)*smoothstep(-.35,.2,L.z);mark+=smoothstep(.35,.8,sin(L.y*17.+abs(L.x)*7.+wide))*smoothstep(.66,.86,abs(L.x))*.8;}
    c=mix(c,c*vec3(.42,.44,.5),clamp(mark,0.,1.)*.8);
    if(A.y>.5)c=mix(c,vec3(.72,.75,.8),smoothstep(-.35,-.95,L.y)*.5);
    c*=.84+.2*hair+.16*wide;c*=.82+.26*A.w;gloss=.05;tight=12.;rim=.95;
  }
  float d=dot(n,l),s=smoothstep(-.4,.85,d);c*=mix(vec3(.4,.42,.56),vec3(1.16,1.1,1.02),s);
  c*=.72+.28*smoothstep(-.02,.5,W.y+n.y*.18);
  c+=pow(max(dot(n,normalize(l+e)),0.),tight)*gloss;c+=pow(1.-max(dot(n,e),0.),3.)*vec3(.2,.42,.4)*rim;
  gl_FragColor=vec4(mix(c,C*1.08,G),1.);
}`;
/* Slower devices get thinner fur, so Ping always moves smoothly. */
const pingFur = { shells:4, gap:16, slow:0 };
function pingPace(gap){ pingFur.gap += (Math.min(gap, 80) - pingFur.gap) * .08; pingFur.slow = pingFur.gap > 42 ? pingFur.slow + 1 : 0; if (pingFur.slow > 45 && pingFur.shells > 2){ pingFur.shells--; pingFur.slow = 0; pingFur.gap = 16; } }
function pingPainter(canvas){
  const gl = canvas.getContext('webgl', { alpha:true, antialias:true, premultipliedAlpha:true, powerPreference:'low-power' }); if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, PING_VERTEX)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, PING_PAINT)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  const u = Object.fromEntries(['V', 'M', 'K', 'C', 'G', 'H', 'Q', 'A', 'E'].map(k => [k, gl.getUniformLocation(prog, k)])), ap = gl.getAttribLocation(prog, 'p'), an = gl.getAttribLocation(prog, 'n'), shapes = {};
  ['ball', 'cone', 'ring', 'box'].forEach(k => { const s = pingShape(k), vb = gl.createBuffer(), fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, s.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.f, gl.STATIC_DRAW); shapes[k] = { vb, fb, n:s.f.length }; });
  gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(an); gl.uniformMatrix4fv(u.V, false, PING_VIEW);
  return parts => {
    const shells = pingFur.shells;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.Q, Math.min(90, canvas.width / 6.6)); let now = '';
    const order = q => q.shade ? 0 : { ball:1, cone:2, ring:3, box:4 }[q.s];
    [...parts].sort((a, b) => order(a) - order(b)).forEach(q => { const s = shapes[q.s];
      if (q.s !== now){ now = q.s; gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.fb); gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 24, 12); }
      const mode = q.shade ? 3 : q.e ? 2 : q.f ? 1 : 0, pat = q.f ? q.f[0] : 0, grain = q.f ? q.f[1] : 0;
      gl.uniformMatrix4fv(u.M, false, q.m); gl.uniform3fv(u.K, q.k); gl.uniform3fv(u.C, q.c); gl.uniform1f(u.G, q.shade || q.g); gl.uniform1f(u.H, 0); gl.uniform4f(u.A, mode, pat, grain, 0); if (q.e) gl.uniform4fv(u.E, q.e);
      if (q.shade){ gl.enable(gl.BLEND); gl.depthMask(false); } gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_SHORT, 0); if (q.shade){ gl.disable(gl.BLEND); gl.depthMask(true); }
      if (q.f) for (let i = 1; i <= shells; i++){ const h = i / shells; gl.uniform1f(u.H, h); gl.uniform4f(u.A, 1, pat, grain, h); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_SHORT, 0); }
    });
  };
}

/* ---- Page half: where Ping goes and what Ping does ---- */
const pet = { on:false, x:0, y:0, act:'', since:0, until:0, spot:{ x:.72, y:.86 }, pose:{ ...SIT }, v:0, turn:SIT.turn, turnV:0, yaw:0, yawV:0, nod:0, nodV:0, from:null, mixAt:0, stride:0, gait:'', plan:[], excite:0, petAt:-1e9, careAt:-1e9, rub:0, mind:newMind(new Date().getHours()), life:newLife(), look:null, touched:performance.now(), next:4000, place:'', text:'', held:false, said:'', saidAt:-1e9 };
let pingBox, pingHit, pingSayEl, pingDraw;
const pingFeet = .84;   // how far down the picture the floor is
/* Do something for a while, such as pingDo('sway', 4). Called from the game when good things happen. */
function pingDo(act, secs = 2.2){ if (!pet.on || pet.held) return; const now = performance.now(); pet.plan = []; pet.gait = ''; pet.act = act; pet.since = now; pet.until = now + secs * 1000; pet.touched = now; pet.next = pet.until + 5000; }
const pingDance = secs => pingDo(PING_DANCES[Math.floor(Math.random() * PING_DANCES.length)], secs || 4.5);
const pingSharp = () => Math.min(Math.max(devicePixelRatio || 1, 1.5), 2);   // fur needs a few extra dots on plain screens
/* Bigger and sharper while handing over a reward. */
function pingBig(on){ if (!pingBox) return; pingBox.classList.toggle('big', on); const cv = pingBox.querySelector('canvas'), px = Math.round((on ? 230 : isMobile() ? 140 : 180) * pingSharp()); cv.width = cv.height = px; }
function pingFloat(icon){ if (!pet.on || catPrefersStill()) return; for (let i = 0; i < 4; i++){ const s = document.createElement('span'); s.className = 'pingfloat'; s.textContent = icon; s.style.left = 30 + i * 14 + '%'; s.style.animationDelay = i * .13 + 's'; pingBox.appendChild(s); setTimeout(() => s.remove(), 1900); } }
function pingSay(text, buttons = [], ms = 4500){
  pingSayEl.innerHTML = ''; const p = document.createElement('p'); p.textContent = text; pingSayEl.appendChild(p);
  if (buttons.length){ const d = document.createElement('div'); d.className = 'btnrow'; d.append(...buttons); pingSayEl.appendChild(d); }
  pingSayEl.hidden = false; pet.hushAt = wait => { clearTimeout(pet.hush); pet.hush = setTimeout(() => { pingSayEl.hidden = true; }, wait); }; pet.hushAt(buttons.length ? 9000 : ms);
}
const PING_PURRS = ['Purrr.', 'That’s the spot.', 'Boop!', 'I was just about to do that.', 'Again!', 'You have good hands.', 'Where to next?', 'I like this map. I’m on it.'];
function pingMenu(){
  const shut = fn => () => { pingSayEl.hidden = true; fn(); };
  pingPet(); const tease = pingNotice('boops', 6, 12000), nick = pingNick(), told = Math.random() < .35 && recallLine(pingBook().told, TODAY_YMD), gift = giftCard ? null : dailyFind(), again = fn => () => { fn(); pet.hushAt(9000); };
  pingSay(gift ? `I found you something! ${gift.icon} ${gift.name}. ${gift.say}` : tease || told || (nick && Math.random() < .3 ? `Hi, ${nick}!` : PING_PURRS[Math.floor(Math.random() * PING_PURRS.length)]), [...(catPrefersStill() ? [] : [miniButton('🔴 Play', pingPlay)]), miniButton('🐟 Treat', again(pingTreat)), miniButton('📍 Fetch', shut(() => { openQuest(); showFetch(); })), miniButton('📖 Learn', shut(() => { openQuest(); showCoach(); })), miniButton('💬 Talk', shut(() => { openQuest(); showPingTalk(); })), miniButton('🐾 More', shut(() => { openQuest(); showPing(); }))]);
}
const pingRect = el => { if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
const pingFree = () => { const small = isMobile(), W = innerWidth, H = innerHeight, bar = small && (pingRect(document.getElementById('credit-badge')) || pingRect(document.getElementById('mobileTabs'))); return small ? { l:46, r:W - 46, t:H * .34, b:(bar ? bar.top : H) - 8 } : { l:Math.min(document.getElementById('panel').getBoundingClientRect().right + 70, W - 200), r:W - 70, t:H * .34, b:H - 46 }; };
/* Where a place on the map is on the screen. */
const pingScreen = at => { const p = map.latLngToContainerPoint(at), b = map.getContainer().getBoundingClientRect(); return { x:p.x + b.left, y:p.y + b.top }; };
/* Sit beside a pin for a while, with a ring around it. travel lets the map catch up first. */
function pingPin(r, ms){ pingUnpin(); const at = L.latLng(r._jlat, r._jlng), ring = L.circleMarker(at, { radius:17, color:'#3EE08F', weight:3, fill:false, interactive:false }).addTo(map), a = pet.anchor = { at, ring, until:performance.now() + ms, travel:true }; pet.plan = []; setTimeout(() => { a.travel = false; }, 2500); }
function pingUnpin(){ const a = pet.anchor; if (!a) return; pet.anchor = null; if (a.ring) a.ring.remove(); pingStay(); }
/* Decide where Ping belongs right now, most important place first. */
function pingWhere(){
  const slot = giftCard && pingRect(giftCard.querySelector('.giftcat')); if (slot) return { place:'gift', x:slot.left + slot.width / 2, y:slot.bottom - 4 };
  if (pet.toy) return { place:'toy', x:pet.toy.x, y:pet.toy.y };
  const small = isMobile(), W = innerWidth, H = innerHeight, card = pingRect(questCard), face = card && pingRect(questBody.querySelector('.catface'));
  if (face && face.bottom > card.top + 60 && face.bottom <= card.bottom + 4) return { place:'talk', x:face.left + face.width / 2, y:face.bottom - 2 };
  if (small && document.body.classList.contains('mobile-list-active')){ const bar = pingRect(document.getElementById('mobileTabs')); return { place:'peek', x:W * .8, y:(bar ? bar.top : H) + 40 }; }
  const pin = questOn && pingRect(document.querySelector('.catpin'));
  if (pin && pin.left > 20 && pin.right < W - 10 && pin.top > 70 && pin.bottom < H - 30 && !(card && pin.right > card.left && pin.left < card.right && pin.bottom > card.top && pin.top < card.bottom) && (small || pin.left > document.getElementById('panel').getBoundingClientRect().right)) return { place:'pin', x:pin.left + pin.width / 2, y:pin.bottom };
  const pop = pingRect(document.querySelector('.leaflet-popup'));
  if (small){ const on = pop || card || pingRect(document.getElementById('nearCard')) || pingRect(document.getElementById('linkCard')) || (document.getElementById('locBanner').classList.contains('visible') && pingRect(document.getElementById('locBanner'))); if (on && on.top > 90) return { place:'edge', x:on.left + Math.min(56, on.width * .2), y:on.top + 5 }; }
  else {
    if (pop){ const f = pingFree(), left = pop.left - 56 > f.l; return { place:'popup', x:left ? pop.left - 52 : pop.right + 52, y:Math.min(Math.max(pop.bottom - 10, 130), H - 30), look:left ? .8 : -.8 }; }
    if (card) return { place:'beside', x:Math.max(card.left - 62, pingFree().l), y:Math.min(card.bottom, H - 40), look:.6 };
  }
  /* Sitting by a pin: stay with it when the map moves, as long as it's in view. */
  if (pet.anchor){ const p = pingScreen(pet.anchor.at), a = pingFree(); if (pet.anchor.until < performance.now() && !pet.moving || !pet.anchor.travel && (p.x < a.l - 40 || p.x > a.r + 20 || p.y < 60 || p.y > a.b + 10)) pingUnpin(); else return { place:'map', x:clamp(p.x + (isMobile() ? 50 : 66), a.l, a.r), y:clamp(p.y + 10, 100, a.b) }; }
  const f = pingFree(), x = f.l + (f.r - f.l) * pet.spot.x, y = f.t + (f.b - f.t) * pet.spot.y, box = pingRect(document.querySelector('.maptools-ctl'));
  /* Stand on top of the map buttons, never in front of them. */
  return { place:'map', x, y:box && x > box.left - 34 && y > box.top ? box.top + 4 : y };
}
function pingMove(dx, dy){ pet.spot.x = Math.min(1, Math.max(0, pet.spot.x + dx)); pet.spot.y = Math.min(1, Math.max(0, pet.spot.y + dy)); }
/* Take the next step of whatever Ping is up to, or think of something new. */
function pingPlan(now, place){
  if (pet.zoom) return; const m = pet.mind, map0 = place === 'map';
  /* Nobody around for a minute: a proper nap, which also saves battery. */
  if (now - pet.touched > 60000 && !pet.nap){ pet.nap = true; pet.plan = [['yawn', 1.9], ['circle', 2.4], ['sleep', Infinity]]; }
  if (!pet.plan.length){
    if (now < pet.next) return;
    const r = pet.excite > .6 && m.play > .4 && m.energy > .3 ? { name:'hunt', steps:ROUTINES.hunt.steps(Math.random) } : nextRoutine(m, careTotal(), Math.random, pingLean()); if (r.name === pingMe().quirk) pingLearn('quirk'); m.last = r.name; pet.plan = r.steps; pet.next = now + 1e9;
    if (Math.random() < .08) pingCaption(hourThought(new Date().getHours()), 4);
  }
  const [act, a, how] = pet.plan.shift(); if (!pet.plan.length) pet.next = now + 2500 + Math.random() * 6500 + (act === 'go' || act === 'sleep' ? 0 : a * 1000);
  if (act === 'go'){ if (map0){ pingGo(a, now); pet.gait = how; } return; }
  if (act === 'zoom'){ if (map0){ pet.zoom = now + a * 1000; pingCaptionFor('zoom', true); } return; }
  pet.act = act; pet.since = now; pet.until = now + a * 1000; pingCaptionFor(act);
}
function pingGo(where, now){
  if (pet.anchor){ if (now < pet.anchor.until) return; pingUnpin(); } if (where === 'pin'){ if (pingToPin()) return; where = 'far'; }
  const f = pingFree(), put = (x, y) => { pet.spot = { x:clamp((x - f.l) / (f.r - f.l)), y:clamp((y - f.t) / (f.b - f.t)) }; }, seen = pet.look && now - pet.look.at < 6000;
  if (where === 'person' && pet.look && now - pet.look.at < 60000) put(pet.look.x + (pet.x < pet.look.x ? -60 : 60), pet.look.y + 50);
  else if (where === 'prey' && seen) put(pet.x + clamp(pet.look.x - pet.x, -260, 260) * .8, pet.y + clamp(pet.look.y + 40 - pet.y, -200, 200) * .8);
  else if (where === 'prey') pingMove(Math.random() * .3 - .15, Math.random() * .2 - .1);
  else pingMove(Math.random() * .9 - .45, Math.random() * .6 - .3);
}
/* Stop right here. */
function pingStay(){ const f = pingFree(); pet.spot = { x:clamp((pet.x - f.l) / (f.r - f.l)), y:clamp((pet.y - f.t) / (f.b - f.t)) }; }
/* A hand on Ping. Stroke with a finger, or rub with the mouse; no need to press. */
const TOUCH_SAY = { lean:'purr', arch:'arch', belly:'belly', guard:'guard', enough:'enough' };
function pingStroke(e, moved){
  if (!pet.on || pet.held || pet.moving || catPrefersStill() || pet.toy || giftCard) return; pet.rub += moved; const now = performance.now(); if (pet.rub < 70 || now - pet.petAt < 250) return; pet.rub = 0;
  const box = pingBox.getBoundingClientRect(), zone = touchZone(pingSpots(pet.pose), (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height), did = touchStep(pet.mind, zone, careTotal());
  if (pet.act === 'enough' && now < pet.until) return; pet.petAt = now;
  if (pet.act === did){ pet.until = now + 1800; pet.touched = now; } else pingDo(did, did === 'enough' ? 1.5 : 1.8);
  if (did === 'enough' || did === 'guard' || !pingSpotTouched(zone)) pingCaptionFor(TOUCH_SAY[did], did === 'enough');
  if (did === 'enough'){ pingHushSound(); if (pet.place === 'map'){ pet.plan = [['go', 'far', 'walk'], ['groom', 3]]; pet.next = now + 9000; } return; }
  if (did !== 'guard'){ pingNoise('purr'); if (now - pet.careAt > 6000){ pet.careAt = now; pingFloat('💚'); pingCare(); } }
}
const POSE_SPEED = { pounce:.1, jump:.1, shake:.12, wow:.12, oops:.18, enough:.2, held:.18, run:.22, sleep:1.1, loaf:.8, yawn:.5, belly:.6 }, WATCHING = { sit:1, stare:1, perk:1, wiggle:.6, loaf:.5, enough:0 };
const turnTo = (from, to) => ((to - from + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
function pingFrame(now){
  if (!pet.on) return; requestAnimationFrame(pingFrame);
  const still = catPrefersStill(), gap = now - (pet.last || now - 1000), busy = pet.moving || pet.held || pet.act && pet.act !== 'sleep' || pet.place === 'talk' || now - pet.mixAt < 900;
  if (document.hidden || gap < (still ? 200 : busy ? 14 : pet.act === 'sleep' ? 60 : 30)) return; pet.last = now; if (busy && pet.wasBusy) pingPace(gap); pet.wasBusy = busy;
  const dt = Math.min(gap / 1000, .1), to = pet.held ? { place:'held', x:pet.hx, y:pet.hy } : pingWhere(), size = pingBox.offsetWidth;
  if (to.place !== pet.place){ document.body.classList.toggle('ping-talk', false); if (to.place !== 'map'){ pet.plan = []; pet.gait = ''; if (pet.act === 'sleep') pet.act = ''; } pet.next = Math.min(pet.next, now + 4000); pet.place = to.place; }
  /* Zoomies: a few laps for no reason at all. */
  if (pet.zoom){ if (now > pet.zoom || to.place !== 'map') pet.zoom = 0; else if (!pet.moving) pet.spot = { x:pet.spot.x > .5 ? .05 : .95, y:Math.random() }; }
  /* Walk or run there, with weight: speed up, slow down, and turn before setting off. Jump straight there when motion is turned off. */
  const dx = to.x - pet.x, dy = to.y - pet.y, d = Math.hypot(dx, dy), near = pet.moving ? 3 : to.place === 'map' ? 14 : 60; let speed = 0;
  if (still || pet.held || d <= near){ pet.x = to.x; pet.y = to.y; if (pet.moving) pet.gait = ''; pet.moving = false; pet.v = 0; }
  else {
    const top = pet.zoom ? 620 : to.place === 'toy' ? 330 : to.place !== 'map' ? 300 : pet.gait === 'stalk' ? 46 : pet.gait === 'strut' ? 95 : pet.gait === 'walk' ? 105 : Math.max(130, d * 1.8), ahead = Math.max(.2, Math.cos(turnTo(pet.turn, SIT.turn + Math.atan2(dx, Math.max(Math.abs(dx) * .25, dy))))), aim = Math.min(top, Math.max(26, d * 3.2)) * ahead;
    pet.v += (aim - pet.v) * (1 - Math.exp(-dt * (aim > pet.v ? 5 : 12))); const step = Math.min(d, pet.v * dt); pet.x += dx / d * step; pet.y += dy / d * step; pet.moving = true; speed = step / dt;
    pet.fast = !pet.gait && (pet.zoom || to.place === 'toy' || d > 170 || pet.fast && d > 40); pet.stride += step / (pet.fast ? 330 : pet.gait === 'stalk' ? 95 : 125);
  }
  if (pet.act && now > pet.until) pet.act = '';
  if (pet.act === 'sleep' && pet.moving) pet.act = '';
  const there = !pet.moving; document.body.classList.toggle('ping-talk', there && to.place === 'talk'); document.body.classList.toggle('ping-pin', to.place === 'pin');
  if (to.place === 'talk'){ const words = questBody.querySelector('.catmsg p'); if (words && words.textContent !== pet.text){ pet.text = words.textContent; pet.talkUntil = now + Math.min(4200, 900 + pet.text.length * 22); if (!pet.act || pet.act === 'sleep') pet.act = ''; } }
  mindStep(pet.mind, dt, { hour:new Date().getHours(), act:pet.act, fast:pet.moving && pet.fast, touched:now - pet.petAt < 1500 });
  if (!still && there && !pet.act && !pet.held && !['talk', 'peek', 'gift', 'toy'].includes(to.place)) pingPlan(now, to.place);
  /* Choose a pose, then blend into it from wherever the body is now */
  const name = pet.held ? 'held' : pet.moving ? pet.gait || (pet.fast ? 'run' : 'walk') : to.place === 'peek' ? 'peek' : pet.act || (to.place === 'talk' && now < pet.talkUntil ? 'talk' : to.place === 'talk' && /!/.test(pet.text) ? 'happy' : 'sit');
  if (name !== pet.name){ if (name === 'held' || !pet.act) pet.since = now; pet.name = name; pet.from = { ...pet.pose }; pet.mixAt = now; }
  const want = poseAt(name, still ? .4 : pet.moving ? pet.stride : (now - pet.since) / 1000), k0 = still ? 1 : clamp((now - pet.mixAt) / 1000 / (POSE_SPEED[name] || .4)), mix = k0 * k0 * (3 - 2 * k0);
  if (pet.moving) want.turn += Math.atan2(dx, Math.max(Math.abs(dx) * .25, dy)); else if (to.look && name === 'sit') want.turn += to.look * .6;
  /* Watch the pointer: eyes first, then the head. */
  pet.excite *= Math.exp(-dt * .7); const heed = there && to.place !== 'talk' && pet.look && now - pet.look.at < 4000 ? WATCHING[name] || 0 : 0; let lx = 0, ly = 0;
  if (heed){ lx = clamp((pet.look.x - pet.x) / 260, -1, 1) * heed; ly = clamp((pet.look.y - (pet.y - size * .5)) / 420, -.45, .4) * heed; }
  if (still){ pet.yaw = lx; pet.nod = ly; pet.turn = want.turn; } else { [pet.yaw, pet.yawV] = glide(pet.yaw, pet.yawV, lx, 9, dt); [pet.nod, pet.nodV] = glide(pet.nod, pet.nodV, ly, 9, dt); [pet.turn, pet.turnV] = glide(pet.turn, pet.turnV, pet.turn + turnTo(pet.turn, want.turn), name === 'spin' || name === 'chase' ? 24 : 10, dt); }
  Object.keys(want).forEach(k => { const a = pet.from ? pet.from[k] : want[k]; pet.pose[k] = a + (want[k] - a) * mix; }); pet.pose.turn = pet.turn;
  const live = still ? STILL_LIFE : lifeStep(pet.life, dt, { asleep:name === 'sleep', speed, turning:pet.turnV, excite:Math.max(pet.excite, ['stare', 'stalk', 'wiggle', 'pounce', 'bat', 'wow'].includes(name) ? .9 : 0), light:getTileTheme() === 'light', look:heed ? [(lx - pet.yaw) * 1.6 + lx * .35, (ly - pet.nod) * 2 + ly * .5] : null });
  pingDraw(buildPing({ ...pet.pose, yaw:clamp(pet.pose.yaw + pet.yaw, -1.1, 1.1), nod:clamp(pet.pose.nod + pet.nod, -.6, .7) }, wearing(), PING_PROPS[name], live)); pingCapPlace(now, size);
  pingBox.style.transform = `translate(${(pet.x - size / 2).toFixed(1)}px, ${(pet.y - size * pingFeet).toFixed(1)}px)`;
  if (!pingSayEl.hidden){ const w = pingSayEl.offsetWidth, h = pingSayEl.offsetHeight, up = pet.y - size * .62 - h; pingSayEl.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, pet.x - w / 2)))}px, ${Math.round(up > 8 ? up : Math.min(pet.y + 10, innerHeight - h - 70))}px)`; }
}
function pingShow(on){ if (on) delete Q.cat.said.no3d; else Q.cat.said.no3d = 1; saveQuest(); if (on) pingStart(); else pingStop(); }
function pingStop(){ pet.on = false; document.body.classList.remove('ping3d', 'ping-talk', 'ping-pin'); capEl.hidden = true; if (pingBox) pingBox.hidden = pingSayEl.hidden = true; }
function pingStart(){
  if (pet.on) return true; if (!pingBox && !pingMake()) return false;
  pet.on = true; pingBox.hidden = false; document.body.classList.add('ping3d'); const w = pingWhere(); pet.x = w.x; pet.y = w.y; pet.last = 0; pet.touched = performance.now(); pet.next = pet.touched + 5000; requestAnimationFrame(pingFrame); return true;
}
function pingMake(){
  const box = document.createElement('div'), cv = document.createElement('canvas'); box.id = 'ping3d'; cv.setAttribute('aria-hidden', 'true'); cv.width = cv.height = Math.round((isMobile() ? 140 : 180) * pingSharp());
  try { pingDraw = pingPainter(cv); } catch(e){ pingDraw = null; } if (!pingDraw) return false;
  pingBox = box; pingHit = document.createElement('button'); pingHit.type = 'button'; pingHit.id = 'pingHit'; pingHit.setAttribute('aria-label', 'Ping the cat. Press to play.'); box.append(cv, pingHit);
  pingSayEl = document.createElement('div'); pingSayEl.id = 'pingSay'; pingSayEl.setAttribute('role', 'status'); pingSayEl.hidden = true; document.body.append(box, pingSayEl);
  cv.addEventListener('webglcontextlost', () => { pingStop(); box.remove(); pingSayEl.remove(); pingBox = null; });
  /* Tap to play, stroke to pet, or drag right off the spot to pick Ping up and carry. */
  let from = null, moved = false, stroked = false, lastAt = null;
  pingHit.onpointerdown = e => { from = [e.clientX, e.clientY]; moved = stroked = false; lastAt = null; pingHit.setPointerCapture(e.pointerId); };
  /* Ping stops when a hand comes near. */
  pingHit.onpointerenter = () => { if (pet.place === 'map' && pet.moving && !pet.zoom && !pet.anchor){ pingStay(); pingDo('perk', 1.8); } };
  pingHit.onpointerleave = () => { lastAt = null; };
  pingHit.onpointermove = e => { const step = lastAt ? Math.hypot(e.clientX - lastAt[0], e.clientY - lastAt[1]) : 0; lastAt = [e.clientX, e.clientY]; if (!moved){ if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9) stroked = true; pingStroke(e, step); } if (!from) return; if (!moved && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > pingBox.offsetWidth * .3){ moved = true; pingUnpin(); pet.held = true; pet.act = ''; pet.plan = []; pingHushSound(); pingSayEl.hidden = true; if (!pingNotice('lifted', 4, 60000)) pingCaptionFor('held', true); } if (moved){ pet.hx = e.clientX; pet.hy = e.clientY + pingBox.offsetWidth * .5; pet.touched = performance.now(); } };
  const drop = () => { from = null; if (!pet.held) return; pet.held = false; pingStay(); pingDo('jump', .75); pingCaptionFor('jump', true); };
  pingHit.onpointerup = drop; pingHit.onpointercancel = drop;
  pingHit.onclick = () => { if (moved || stroked){ moved = stroked = false; return; } const face = pet.place === 'talk' && questBody.querySelector('.catface'); if (face) face.click(); else pingMenu(); };
  return true;
}
/* ---- Reacting to the page. Set up once. ---- */
function pingListen(){
  /* A sleeping cat hears you: an ear turns. Come close and Ping wakes up. */
  const seen = e => {
    const now = performance.now(), had = pet.look; pet.touched = now;
    if (e.clientX){ if (had && now - had.at < 200) pet.excite = Math.min(1, pet.excite + Math.hypot(e.clientX - had.x, e.clientY - had.y) / 3500); pet.look = { x:e.clientX, y:e.clientY, at:now }; }
    if (pet.nap){ pet.nap = false; pet.plan = []; if (pet.act === 'sleep') pet.until = Math.min(pet.until, now + 7000 + Math.random() * 7000); }
    if (pet.act !== 'sleep') return; if (e.type === 'pointerdown') pet.life.flickAt = 0;
    if (e.clientX && Math.hypot(e.clientX - pet.x, e.clientY - pet.y + 50) < 130){ pingDo('yawn', 1.9); pet.plan = [['stretch', 2.4]]; }
  };
  ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(k => addEventListener(k, seen, { passive:true }));
  /* On a computer, come over when someone uses the side panel. */
  document.getElementById('panel').addEventListener('pointerdown', e => { if (isMobile() || !pet.on) return; const f = pingFree(); pet.spot = { x:.02, y:Math.min(1, Math.max(0, (e.clientY - f.t) / (f.b - f.t))) }; });
  let zoom = map.getZoom(), center = map.getCenter();
  /* Run the way the map is going, however it was moved. */
  map.on('move', () => { const c = map.getCenter(); if (map.getZoom() !== zoom){ center = c; return; } const a = map.latLngToContainerPoint(center), b = map.latLngToContainerPoint(c); const cap = v => Math.max(-.4, Math.min(.4, v)); pingMove(cap((b.x - a.x) / innerWidth * .9), cap((b.y - a.y) / innerHeight * .6)); center = c; });
  map.on('zoomend', () => { const z = map.getZoom(); if (pet.on && !pet.moving && pet.place !== 'talk' && z !== zoom) z > zoom ? pingDo('jump', .75) : pingDo('wow', 1.1); zoom = z; pingNotice('spun', 9, 9000, 'wow'); });
  map.on('moveend', () => { center = map.getCenter(); setTimeout(pingTour, 500); });
  map.on('popupopen', e => { const r = e.popup._data || e.popup._source && e.popup._source._data, say = r && pingPlaceSay(r), love = r && r.category === pingMe().kind; pingSayEl.hidden = true; if (pet.place !== 'talk') setTimeout(() => { pingDo(love ? 'happy' : 'perk', 2.6); if (say) pingCaption(say, 4.5); }, 700); });
  /* A wrong answer gets a sorry face. */
  new MutationObserver(list => { if (list.some(m => m.target.classList && m.target.classList.contains('fieldmsg'))) { pingDo('oops', 1.6); pingCaptionFor('oops', true); } }).observe(questBody, { subtree:true, attributes:true, attributeFilter:['class'] });
}
/* Name the state the map is showing, now and then. */
function pingTour(){
  const now = performance.now(); if (!pet.on || Q.cat.quiet || pet.place !== 'map' || document.querySelector('.leaflet-popup') || map.getZoom() < 6 || now - pet.saidAt < 20000 || !pingSayEl.hidden) return;
  const c = map.getCenter(); let best = null, d = 60; RESOURCES.forEach(r => { if (Math.abs(r.lat - c.lat) < 1){ const m = milesTo(c, r); if (m < d){ d = m; best = r; } } });
  if (!best || best.st === pet.said) return; pet.said = best.st; pet.saidAt = now;
  const here = RESOURCES.filter(r => r.st === best.st), hunt = LANDMARKS.filter(l => l.city.endsWith(best.st) && !Q.field.stamps['lm:' + l.id]).length;
  pingDo('wave', 2.2); pingSay(`${stateName(best.st)}! I know ${plural(here.length, 'place')} here${hunt ? `, and ${plural(hunt, 'landmark')} you haven’t found` : ''}.`);
}
function showCloset(badges){
  const now = wearing(), open = OUTFITS.filter(o => o.ok()).length;
  screen('Ping’s closet', `${open} of ${OUTFITS.length} outfits unlocked. Play to earn more.`);
  if (!pet.on) fieldNote('Outfits show on 3D Ping.');
  if (!pet.on) row(primary(miniButton('Bring out 3D Ping', () => { pingShow(true); showCloset(); if (!pet.on) fieldNote('This browser can’t draw 3D Ping.'); })));
  OUTFITS.forEach(o => { const ok = o.ok(), b = qButton('qopt', `<span class="qi" aria-hidden="true">${ok ? o.icon : '🔒'}</span><span><b>${esc(o.name)}</b><span>${ok ? now === o.id ? 'Wearing it. Tap to take it off.' : 'Tap to wear' : esc(o.how)}</span></span>`, () => { Q.field.wear = now === o.id ? '' : o.id; saveQuest(); pingDance(3); const at = questCard.scrollTop; showCloset(); questCard.scrollTop = at; }); b.disabled = !ok; b.setAttribute('aria-pressed', now === o.id); questBody.appendChild(b); });
  row(miniButton('Dance', () => pingDance(6)), miniButton('Back', openField));
}
pingListen();
if (!Q.cat.said.no3d) pingStart();
