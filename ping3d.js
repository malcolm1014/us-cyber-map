/* Ping in 3D: a small WebGL cat who lives on the page, follows what you do and reacts to it.
   No library: every part is a ball, cone, ring or box, placed by buildPing() from a pose (a set of numbers).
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

/* ---- Poses. Every pose starts from sitting still, then changes what it needs. t is seconds. ---- */
const SIT = { turn:.24, x:0, y:0, tip:.95, hip:.34, roll:0, squash:1, yaw:0, nod:0, tilt:0, arms:0, a1:0, a2:0, o1:0, o2:0, f1:0, f2:0, h1:0, h2:0, tail:1.1, curl:.8, wag:0, eye:1, smile:0, mouth:0, ears:0, k1:0 };
const wave = (t, speed, size, shift = 0) => Math.sin(t * speed + shift) * size;
const PING_POSES = {
  sit:t => ({ tail:.75, curl:.5, wag:1.15 + wave(t, 2.6, .42), squash:1 + wave(t, 2, .012), yaw:wave(t, .5, .12) }),
  happy:t => ({ tail:.8, curl:.4, wag:wave(t, 9, 1.5), smile:1, tilt:wave(t, 5, .14), y:Math.abs(wave(t, 6, .06)) }),
  talk:t => ({ tail:.75, curl:.5, wag:1.1 + wave(t, 5, .5), mouth:.35 + wave(t, 13, .35), tilt:wave(t, 2.3, .12), nod:wave(t, 4, .07), arms:.8, a1:.5 + wave(t, 4, .5), o1:.25, a2:.1 }),
  look:t => ({ yaw:wave(t, 1.6, .85), tail:.8, curl:.4, wag:1 + wave(t, 3, .5), ears:wave(t, 1.6, .15), nod:-.08 }),
  walk:t => ({ tip:.06, hip:.56, f1:wave(t, 9, .6), f2:-wave(t, 9, .6), h1:-wave(t, 9, .6), h2:wave(t, 9, .6), y:Math.abs(wave(t, 9, .05)), tail:1.5, curl:.35, wag:wave(t, 4.5, .55), roll:wave(t, 9, .04) }),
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
  groom:t => ({ arms:.9, a1:2 + wave(t, 7, .25), o1:-.25, a2:.1, tilt:.3, nod:.3 + wave(t, 7, .1), eye:.1, tail:.7, curl:.5, wag:-1.1 + wave(t, 2, .3) }),
  sleep:t => ({ tip:.02, hip:.24, squash:.97 + wave(t, 1.6, .035), nod:.35, tilt:.2, f1:.5, f2:.5, tail:.1, curl:1.5, wag:.9 + wave(t, 1.6, .05), eye:0, ears:-.2 }),
  /* Real cat habits */
  loaf:t => ({ tip:.02, hip:.25, f1:-1.1, f2:-1.1, squash:1 + wave(t, 1.8, .02), eye:.45, tail:.1, curl:1.3, wag:1 + wave(t, 1.8, .1), turn:.5 }),
  knead:t => ({ tip:.5, hip:.3, arms:.75, a1:.75 + wave(t, 5, .45), a2:.75 - wave(t, 5, .45), eye:.3, nod:.12, tail:.8, curl:.5, wag:1 + wave(t, 2.5, .3), roll:wave(t, 5, .025) }),
  blink:t => ({ eye:Math.max(0, Math.min(1, Math.abs((t % 3) - 1.5) * 1.6 - .5)), nod:.08, tilt:.08, tail:.75, curl:.5, wag:1.1 + wave(t, 1.6, .2) }),
  pounce:t => t < .3 ? { tip:-.12, hip:.45, roll:wave(t, 34, .07), eye:1.2, tail:.3, wag:wave(t, 20, .5), ears:.2 } : { tip:-.1 + Math.min(1, (t - .3) * 3) * .1, hip:.46, y:Math.sin(Math.min(1, (t - .3) / .45) * Math.PI) * .45, arms:.8, a1:1.5, a2:1.5, h1:-.9, h2:-.9, tail:1.2, curl:.1, eye:1.2, ears:.2 },
  chase:t => ({ tip:.06, hip:.5, turn:-t * 6.5, yaw:-.8, f1:wave(t, 16, .8), f2:-wave(t, 16, .8), h1:-wave(t, 16, .8), h2:wave(t, 16, .8), tail:.35, curl:.4, wag:1.3 }),
  scratch:t => ({ tilt:.42, roll:-.1, h1:1.5 + wave(t, 32, .22), k1:.55 + wave(t, 32, .06), eye:.1, ears:-.2, tail:.5, curl:.3, wag:-1.1 }),
  belly:t => ({ tip:1.35, hip:.4, x:.78, y:.46, roll:1.42 + wave(t, 2.4, .06), arms:1, a1:.9 + wave(t, 5, .3), a2:.9 - wave(t, 5, .3), o1:.4, o2:.4, h1:.5 + wave(t, 3, .3), h2:.5 - wave(t, 3, .3), smile:1, tail:.9, curl:.3, wag:wave(t, 4, .7), turn:.12 }),
  yawn:t => { const k = Math.sin(Math.min(t / 1.9, 1) * Math.PI); return { mouth:k * 1.5, eye:1 - k, nod:-k * .35, ears:-k * .4, tail:.75, curl:.5, wag:1.1 }; },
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
const PING_COLORS = { fur:[.47, .56, .74], dark:[.27, .33, .47], pale:[.85, .89, .96], pink:[.95, .62, .69], eye:[.24, .92, .57], black:[.03, .05, .08], white:[1, 1, 1], gold:[1, .77, .24], green:[.2, .8, .5], red:[.92, .26, .3], brown:[.55, .37, .22], navy:[.13, .16, .3], orange:[1, .52, .15] };
function buildPing(p, wear, prop){
  const C = PING_COLORS, out = [], add = (s, m, k, c, g = 0) => out.push({ s, m, k, c, g }), ball = (m, at, k, c, g) => add('ball', m4.mul(m, m4.move(...at)), k, c, g);
  const limb = (m, a, b, r, c, g) => { const f = along(a, b); add('ball', m4.mul(m, f.m), [r, f.n / 2 + r * .6, r], c, g); };
  const root = m4.all(m4.move(p.x, p.y, 0), m4.ry(p.turn), m4.rz(p.roll), m4.size(1, p.squash, 1));
  const H = [0, p.hip, -.3], S = [0, p.hip + .72 * Math.sin(p.tip), -.3 + .72 * Math.cos(p.tip)], mid = [0, (H[1] + S[1]) / 2, (H[2] + S[2]) / 2];
  /* Body, chest and back stripes */
  const body = m4.all(root, m4.move(...mid), m4.rx(-p.tip));
  ball(body, [0, 0, 0], [.35, .33, .56], C.fur); ball(body, [0, .03, -.24], [.385, .37, .38], C.fur); ball(body, [0, -.13, .2], [.25, .23, .36], C.pale);
  [-.3, -.08, .14].forEach(z => ball(body, [0, .13, z], [.3 - Math.abs(z) * .2, .235, .035], C.dark));
  /* Back legs, then front legs. arms blends a front leg from standing on it to waving it. */
  [[-1, p.h1], [1, p.h2]].forEach(([s, a]) => { const foot = [s * .25, Math.max(.07, .07 + Math.max(0, Math.cos(a * 2) - 1) * -.05) + (s < 0 ? p.k1 : 0), H[2] + .16 + Math.sin(a) * .34]; limb(root, [s * .21, p.hip * .85, H[2] + .02], foot, .13, C.fur); ball(root, [foot[0], foot[1], foot[2] + .07], [.12, .085, .17], C.pale); });
  [[-1, p.f1, p.a1, p.o1], [1, p.f2, p.a2, p.o2]].forEach(([s, f, a, o]) => {
    const from = [s * .19, S[1] - .1, S[2] + .02], stand = [s * .17, .07 + Math.max(0, Math.sin(f * 1.5)) * .05, S[2] + .12 + Math.sin(f) * .36], r = .5, air = [from[0] + s * Math.sin(o) * r, from[1] - Math.cos(a) * r * Math.cos(o), from[2] + .12 + Math.sin(a) * r * .75];
    const to = stand.map((v, i) => v + (air[i] - v) * p.arms); limb(root, from, to, .105, C.fur); ball(root, [to[0], to[1], to[2] + .04], [.115, .1, .135], C.pale);
  });
  /* Tail: a chain that curls and wags more toward the tip */
  let at = [0, p.hip + .08, H[2] - .24], last = at;
  for (let i = 0; i < 9; i++){ const k = i / 8, up = p.tail + p.curl * k * 1.6, side = p.wag * (.35 + k), len = .125; at = [last[0] + Math.sin(side) * len, Math.max(.07, last[1] + Math.sin(up) * Math.cos(side) * len), last[2] - Math.cos(up) * Math.cos(side) * len]; limb(root, last, at, .088 - k * .018, i > 6 ? C.pale : i % 3 === 1 ? C.dark : C.fur); last = at; }
  /* Collar and tag */
  const neck = m4.all(root, m4.move(S[0], S[1] + .06, S[2] + .06), m4.rx(-p.tip * .25)); add('ring', neck, [.27, .27, .27], C.green, .25); ball(neck, [0, -.05, .3], [.07, .07, .035], C.gold, .3);
  /* Head */
  const head = m4.all(root, m4.move(S[0], S[1] + .4, S[2] + .16), m4.ry(p.yaw), m4.rx(p.nod), m4.rz(p.tilt));
  ball(head, [0, 0, 0], [.52, .45, .44], C.fur); ball(head, [-.12, -.16, .34], [.155, .115, .13], C.pale); ball(head, [.12, -.16, .34], [.155, .115, .13], C.pale); ball(head, [0, -.09, .465], [.052, .036, .03], C.pink);
  [-.13, 0, .13].forEach(x => limb(head, [x, .43 - Math.abs(x) * .3, .12], [x * .8, .27, .375], .024, C.dark));
  if (p.mouth > .04) ball(head, [0, -.25, .4], [.065, .02 + p.mouth * .075, .05], C.red);
  [-1, 1].forEach(s => {
    const ear = m4.all(head, m4.move(s * .3, .3, .02), m4.rz(-s * (.32 - p.ears * .8)), m4.rx(p.ears < 0 ? p.ears * .5 : 0)); add('cone', ear, [.19, .38, .12], C.fur); add('cone', m4.mul(ear, m4.move(0, .02, .055)), [.115, .26, .08], C.pink);
    [0, 1].forEach(i => limb(head, [s * .22, -.14 - i * .05, .4], [s * .62, -.08 - i * .13, .38], .009, C.pale));
    /* Eyes: open, or a smiling arc */
    if (p.smile > .5 || p.eye < .12){ const d = p.smile > .5 ? 1 : -1; for (let i = 0; i < 6; i++){ const a = .35 + i * .488, b = a + .488, spot = q => [s * .2 + Math.cos(q) * .1, .03 + d * Math.sin(q) * .075, .405 - Math.abs(Math.cos(q) * s + .3) * .035]; limb(head, spot(a), spot(b), .021, C.black); } }
    else { ball(head, [s * .2, .045, .345], [.125, .14 * p.eye, .095], C.eye, .55); ball(head, [s * .195, .045, .42], [.042, .105 * p.eye, .03], C.black); ball(head, [s * .195 + .035, .1, .445], [.022, .022 * Math.min(1, p.eye), .012], C.white, 1); }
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
const PING_VERTEX = 'attribute vec3 p,n;uniform mat4 V,M;uniform vec3 K;varying vec3 N,W;void main(){vec4 w=M*vec4(p*K,1.);W=w.xyz;N=mat3(M)*(n/K);gl_Position=V*w;}';
const PING_PAINT = 'precision mediump float;varying vec3 N,W;uniform vec3 C;uniform float G;void main(){vec3 n=normalize(N),l=normalize(vec3(-.45,.8,.75)),e=normalize(vec3(0.,1.4,6.2)-W);float d=dot(n,l),s=smoothstep(-.35,.75,d);vec3 c=C*mix(vec3(.42,.44,.62),vec3(1.12,1.08,1.02),s);c+=pow(max(dot(n,normalize(l+e)),0.),42.)*.22;c+=pow(1.-max(dot(n,e),0.),3.)*vec3(.2,.5,.42)*.75;gl_FragColor=vec4(mix(c,C*1.08,G),1.);}';
function pingPainter(canvas){
  const gl = canvas.getContext('webgl', { alpha:true, antialias:true, premultipliedAlpha:true, powerPreference:'low-power' }); if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, PING_VERTEX)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, PING_PAINT)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  const u = Object.fromEntries(['V', 'M', 'K', 'C', 'G'].map(k => [k, gl.getUniformLocation(prog, k)])), ap = gl.getAttribLocation(prog, 'p'), an = gl.getAttribLocation(prog, 'n'), shapes = {};
  ['ball', 'cone', 'ring', 'box'].forEach(k => { const s = pingShape(k), vb = gl.createBuffer(), fb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, s.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.f, gl.STATIC_DRAW); shapes[k] = { vb, fb, n:s.f.length }; });
  gl.enableVertexAttribArray(ap); gl.enableVertexAttribArray(an);
  const view = m4.all(m4.view(.52, 1, 20), m4.move(0, 0, -6.2), m4.rx(.1), m4.move(0, -1.12, 0)); gl.uniformMatrix4fv(u.V, false, view);
  return parts => {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); let now = '';
    [...parts].sort((a, b) => a.s < b.s ? -1 : a.s > b.s ? 1 : 0).forEach(q => { const s = shapes[q.s];
      if (q.s !== now){ now = q.s; gl.bindBuffer(gl.ARRAY_BUFFER, s.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, s.fb); gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(an, 3, gl.FLOAT, false, 24, 12); }
      gl.uniformMatrix4fv(u.M, false, q.m); gl.uniform3fv(u.K, q.k); gl.uniform3fv(u.C, q.c); gl.uniform1f(u.G, q.g); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_SHORT, 0); });
  };
}

/* ---- Page half: where Ping goes and what Ping does ---- */
const pet = { on:false, x:0, y:0, act:'', since:0, until:0, spot:{ x:.72, y:.86 }, pose:{ ...SIT }, face:0, look:null, touched:performance.now(), next:4000, place:'', text:'', held:false, said:'', saidAt:-1e9 };
let pingBox, pingHit, pingSayEl, pingDraw;
const pingFeet = .84;   // how far down the picture the floor is
/* Do something for a while, such as pingDo('sway', 4). Called from the game when good things happen. */
function pingDo(act, secs = 2.2){ if (!pet.on || pet.held) return; const now = performance.now(); pet.act = act; pet.since = now; pet.until = now + secs * 1000; pet.touched = now; pet.next = pet.until + 5000; }
const pingDance = secs => pingDo(PING_DANCES[Math.floor(Math.random() * PING_DANCES.length)], secs || 4.5);
/* Bigger and sharper while handing over a reward. */
function pingBig(on){ if (!pingBox) return; pingBox.classList.toggle('big', on); const cv = pingBox.querySelector('canvas'), px = Math.round((on ? 230 : isMobile() ? 140 : 180) * Math.min(devicePixelRatio || 1, 2)); cv.width = cv.height = px; }
function pingFloat(icon){ if (!pet.on || catPrefersStill()) return; for (let i = 0; i < 4; i++){ const s = document.createElement('span'); s.className = 'pingfloat'; s.textContent = icon; s.style.left = 30 + i * 14 + '%'; s.style.animationDelay = i * .13 + 's'; pingBox.appendChild(s); setTimeout(() => s.remove(), 1900); } }
function pingSay(text, buttons = [], ms = 4500){
  pingSayEl.innerHTML = ''; const p = document.createElement('p'); p.textContent = text; pingSayEl.appendChild(p);
  if (buttons.length){ const d = document.createElement('div'); d.className = 'btnrow'; d.append(...buttons); pingSayEl.appendChild(d); }
  pingSayEl.hidden = false; pet.hushAt = wait => { clearTimeout(pet.hush); pet.hush = setTimeout(() => { pingSayEl.hidden = true; }, wait); }; pet.hushAt(buttons.length ? 9000 : ms);
}
const PING_PURRS = ['Purrr.', 'That’s the spot.', 'Boop!', 'I was just about to do that.', 'Again!', 'You have good hands.', 'Where to next?', 'I like this map. I’m on it.'];
function pingMenu(){
  const shut = fn => () => { pingSayEl.hidden = true; fn(); };
  pingPet(); const gift = giftCard ? null : dailyFind(), again = fn => () => { fn(); pet.hushAt(9000); };
  pingSay(gift ? `I found you something! ${gift.icon} ${gift.name}. ${gift.say}` : PING_PURRS[Math.floor(Math.random() * PING_PURRS.length)], [...(catPrefersStill() ? [] : [miniButton('🔴 Play', pingPlay)]), miniButton('🐟 Treat', again(pingTreat)), miniButton('💃 Dance', again(() => { pingDance(5); pingFloat('🎵'); })), miniButton('🐾 More', shut(() => { openQuest(); showPing(); }))]);
}
const pingRect = el => { if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? r : null; };
const pingFree = () => { const small = isMobile(), W = innerWidth, H = innerHeight, bar = small && (pingRect(document.getElementById('credit-badge')) || pingRect(document.getElementById('mobileTabs'))); return small ? { l:46, r:W - 46, t:H * .34, b:(bar ? bar.top : H) - 8 } : { l:Math.min(document.getElementById('panel').getBoundingClientRect().right + 70, W - 200), r:W - 70, t:H * .34, b:H - 46 }; };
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
  const f = pingFree(), x = f.l + (f.r - f.l) * pet.spot.x, y = f.t + (f.b - f.t) * pet.spot.y, box = pingRect(document.querySelector('.maptools-ctl'));
  /* Stand on top of the map buttons, never in front of them. */
  return { place:'map', x, y:box && x > box.left - 34 && y > box.top ? box.top + 4 : y };
}
function pingMove(dx, dy){ pet.spot.x = Math.min(1, Math.max(0, pet.spot.x + dx)); pet.spot.y = Math.min(1, Math.max(0, pet.spot.y + dy)); }
/* Things to do when nothing is going on. */
function pingIdle(now){
  if (now - pet.touched > 60000){ pet.act = 'sleep'; pet.since = now; pet.until = Infinity; pingCaptionFor('sleep', true); return; }
  const keep = pet.touched, pickOne = Math.random(); pet.next = now + 5000 + Math.random() * 6000;
  if (pet.place === 'map' && pickOne < .06){ pet.zoom = now + 4200; pingCaptionFor('zoom', true); }
  else if (pet.place === 'map' && pickOne < .3) pingMove(Math.random() * .7 - .35, Math.random() * .5 - .25);
  else { const [a, s] = pickFrom([['look', 3.5], ['groom', 3], ['stretch', 2], ['happy', 2], ['loaf', 9], ['yawn', 2], ['scratch', 1.8], ['chase', 2.2], ['pounce', .8], ['bat', 4], ['box', 8], [PING_DANCES[Math.floor(Math.random() * 3)], 4], ...(careTotal() >= 10 ? [['blink', 6]] : []), ...(careTotal() >= 40 ? [['knead', 4], ['belly', 4]] : [])]); const next = pet.next; pingDo(a, s); if (Math.random() < .15) pingCaption(hourThought(new Date().getHours()), 4); else pingCaptionFor(a); pet.next = Math.max(next, pet.until + 4000); }
  pet.touched = keep;
}
function pingFrame(now){
  if (!pet.on) return; requestAnimationFrame(pingFrame);
  const still = catPrefersStill(), gap = now - (pet.last || now - 1000), busy = pet.moving || pet.held || pet.act && pet.act !== 'sleep' || pet.place === 'talk';
  if (document.hidden || gap < (still ? 200 : busy ? 14 : pet.act === 'sleep' ? 90 : 30)) return; pet.last = now;
  const dt = Math.min(gap / 1000, .1), to = pet.held ? { place:'held', x:pet.hx, y:pet.hy } : pingWhere(), size = pingBox.offsetWidth;
  if (to.place !== pet.place){ document.body.classList.toggle('ping-talk', false); if (pet.act === 'sleep' && to.place !== 'map') pet.act = ''; pet.place = to.place; }
  /* Zoomies: a few laps for no reason at all. */
  if (pet.zoom){ if (now > pet.zoom || to.place !== 'map') pet.zoom = 0; else if (!pet.moving) pet.spot = { x:pet.spot.x > .5 ? .05 : .95, y:Math.random() }; }
  /* Walk or run there. Jump straight there when motion is turned off. */
  const dx = to.x - pet.x, dy = to.y - pet.y, d = Math.hypot(dx, dy), near = pet.moving ? 3 : to.place === 'map' ? 14 : 60;
  if (still || pet.held || d <= near){ pet.x = to.x; pet.y = to.y; pet.moving = false; }
  else { const step = Math.min(d, Math.max(pet.zoom ? 620 : to.place === 'toy' ? 330 : to.place === 'map' ? 130 : 260, d * 2.4) * dt); pet.x += dx / d * step; pet.y += dy / d * step; pet.moving = true; pet.fast = pet.zoom || to.place === 'toy' || d > 170 || pet.fast && d > 40; }
  if (pet.act && now > pet.until) pet.act = '';
  if (pet.act === 'sleep' && pet.moving) pet.act = '';
  const there = !pet.moving; document.body.classList.toggle('ping-talk', there && to.place === 'talk'); document.body.classList.toggle('ping-pin', to.place === 'pin');
  if (to.place === 'talk'){ const words = questBody.querySelector('.catmsg p'); if (words && words.textContent !== pet.text){ pet.text = words.textContent; pet.talkUntil = now + Math.min(4200, 900 + pet.text.length * 22); if (!pet.act || pet.act === 'sleep') pet.act = ''; } }
  if (!still && there && !pet.act && !pet.held && !['talk', 'peek', 'gift', 'toy'].includes(to.place) && now > pet.next) pingIdle(now);
  /* Choose a pose, then ease into it */
  const name = pet.held ? 'held' : pet.moving ? pet.fast ? 'run' : 'walk' : to.place === 'peek' ? 'peek' : pet.act || (to.place === 'talk' && now < pet.talkUntil ? 'talk' : to.place === 'talk' && /!/.test(pet.text) ? 'happy' : 'sit');
  if (name !== pet.name){ if (name === 'walk' || name === 'run' || name === 'held' || !pet.act) pet.since = now; pet.name = name; }
  const want = poseAt(name, still ? .4 : (now - pet.since) / 1000), ease = still ? 1 : 1 - Math.exp(-dt * (pet.moving || pet.act ? 20 : 11));
  if (pet.moving) want.turn += Math.atan2(dx, Math.max(Math.abs(dx) * .25, dy));
  else if (name === 'sit' || name === 'talk' || name === 'peek'){ if (to.look && name === 'sit') want.turn += to.look * .6; if (pet.look && now - pet.look.at < 4000 && to.place !== 'talk'){ want.yaw = Math.max(-1, Math.min(1, (pet.look.x - pet.x) / 260)); want.nod = Math.max(-.45, Math.min(.4, (pet.look.y - (pet.y - size * .4)) / 420)); } }
  if (!still && want.eye === 1 && now % 4300 < 130) want.eye = .05;   // blink
  Object.keys(want).forEach(k => { let v = want[k] - pet.pose[k]; if (k === 'turn') v = ((v + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; pet.pose[k] += v * (k === 'eye' ? 1 : ease); });
  pingDraw(buildPing(pet.pose, wearing(), PING_PROPS[name])); pingCapPlace(now, size);
  pingBox.style.transform = `translate(${Math.round(pet.x - size / 2)}px, ${Math.round(pet.y - size * pingFeet)}px)`;
  if (!pingSayEl.hidden){ const w = pingSayEl.offsetWidth, h = pingSayEl.offsetHeight, up = pet.y - size * .62 - h; pingSayEl.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, pet.x - w / 2)))}px, ${Math.round(up > 8 ? up : Math.min(pet.y + 10, innerHeight - h - 70))}px)`; }
}
function pingShow(on){ if (on) delete Q.cat.said.no3d; else Q.cat.said.no3d = 1; saveQuest(); if (on) pingStart(); else pingStop(); }
function pingStop(){ pet.on = false; document.body.classList.remove('ping3d', 'ping-talk', 'ping-pin'); capEl.hidden = true; if (pingBox) pingBox.hidden = pingSayEl.hidden = true; }
function pingStart(){
  if (pet.on) return true; if (!pingBox && !pingMake()) return false;
  pet.on = true; pingBox.hidden = false; document.body.classList.add('ping3d'); const w = pingWhere(); pet.x = w.x; pet.y = w.y; pet.last = 0; pet.touched = performance.now(); pet.next = pet.touched + 5000; requestAnimationFrame(pingFrame); return true;
}
function pingMake(){
  const box = document.createElement('div'), cv = document.createElement('canvas'); box.id = 'ping3d'; cv.setAttribute('aria-hidden', 'true'); cv.width = cv.height = Math.round((isMobile() ? 140 : 180) * Math.min(devicePixelRatio || 1, 2));
  try { pingDraw = pingPainter(cv); } catch(e){ pingDraw = null; } if (!pingDraw) return false;
  pingBox = box; pingHit = document.createElement('button'); pingHit.type = 'button'; pingHit.id = 'pingHit'; pingHit.setAttribute('aria-label', 'Ping the cat. Press to play.'); box.append(cv, pingHit);
  pingSayEl = document.createElement('div'); pingSayEl.id = 'pingSay'; pingSayEl.setAttribute('role', 'status'); pingSayEl.hidden = true; document.body.append(box, pingSayEl);
  cv.addEventListener('webglcontextlost', () => { pingStop(); box.remove(); pingSayEl.remove(); pingBox = null; });
  /* Tap to play, or pick Ping up and carry. */
  let from = null, moved = false;
  pingHit.onpointerdown = e => { from = [e.clientX, e.clientY]; moved = false; pingHit.setPointerCapture(e.pointerId); };
  pingHit.onpointermove = e => { if (!from) return; if (!moved && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9){ moved = true; pet.held = true; pet.act = ''; pingSayEl.hidden = true; pingCaptionFor('held', true); } if (moved){ pet.hx = e.clientX; pet.hy = e.clientY + pingBox.offsetWidth * .5; pet.touched = performance.now(); } };
  const drop = () => { from = null; if (!pet.held) return; pet.held = false; const f = pingFree(); pet.spot = { x:Math.min(1, Math.max(0, (pet.x - f.l) / (f.r - f.l))), y:Math.min(1, Math.max(0, (pet.y - f.t) / (f.b - f.t))) }; pingDo('jump', .75); pingCaptionFor('jump', true); };
  pingHit.onpointerup = drop; pingHit.onpointercancel = drop;
  pingHit.onclick = () => { if (moved){ moved = false; return; } const face = pet.place === 'talk' && questBody.querySelector('.catface'); if (face) face.click(); else pingMenu(); };
  return true;
}
/* ---- Reacting to the page. Set up once. ---- */
function pingListen(){
  const seen = e => { const was = pet.act === 'sleep'; pet.touched = performance.now(); if (e.clientX) pet.look = { x:e.clientX, y:e.clientY, at:pet.touched }; if (was) pingDo('stretch', 2); };
  ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(k => addEventListener(k, seen, { passive:true }));
  /* On a computer, come over when someone uses the side panel. */
  document.getElementById('panel').addEventListener('pointerdown', e => { if (isMobile() || !pet.on) return; const f = pingFree(); pet.spot = { x:.02, y:Math.min(1, Math.max(0, (e.clientY - f.t) / (f.b - f.t))) }; });
  let zoom = map.getZoom(), center = map.getCenter();
  /* Run the way the map is going, however it was moved. */
  map.on('move', () => { const c = map.getCenter(); if (map.getZoom() !== zoom){ center = c; return; } const a = map.latLngToContainerPoint(center), b = map.latLngToContainerPoint(c); const cap = v => Math.max(-.4, Math.min(.4, v)); pingMove(cap((b.x - a.x) / innerWidth * .9), cap((b.y - a.y) / innerHeight * .6)); center = c; });
  map.on('zoomend', () => { const z = map.getZoom(); if (pet.on && !pet.moving && pet.place !== 'talk' && z !== zoom) z > zoom ? pingDo('jump', .75) : pingDo('wow', 1.1); zoom = z; });
  map.on('moveend', () => { center = map.getCenter(); setTimeout(pingTour, 500); });
  map.on('popupopen', e => { const r = e.popup._data || e.popup._source && e.popup._source._data, say = r && PLACE_THOUGHTS[r.category]; pingSayEl.hidden = true; if (pet.place !== 'talk') setTimeout(() => { pingDo('wave', 1.8); if (say) pingCaption(pickFrom(say, cap.last), 4.5); }, 700); });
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
