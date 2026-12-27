/* Ping's mind and body language: moods, routines, touch, and the small movements that never stop.
   Everything here is numbers in, numbers out, so tests can live through whole days in a second.
   Loaded before ping3d.js, which draws the result. Nothing here is saved: a cat wakes up new each visit.
   Ping can be sleepy, playful or done with being petted, but never sad or hurt because of you. */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/* Cats are busiest at dawn and dusk, and nap in between. 0 = drowsy, 1 = wide awake. */
const dayPulse = h => clamp(.3 + .7 * Math.exp(-(((h - 6.5) / 2.2) ** 2)) + .7 * Math.exp(-(((h - 19) / 2.8) ** 2)));

/* ---- Mood. Each is 0 to 1. ---- */
const newMind = (hour, rnd = Math.random) => ({ energy:clamp(.4 + .45 * dayPulse(hour) + rnd() * .15), play:.35 + rnd() * .4, social:.4 + rnd() * .4, over:0, dirty:rnd() * .5, last:'' });
const HUNTING = ['stare', 'wiggle', 'pounce', 'bat', 'chase'], RESTING = ['sleep', 'loaf'];
function mindStep(m, dt, now){
  const pulse = dayPulse(now.hour), asleep = now.act === 'sleep';
  m.energy = clamp(m.energy + dt * (asleep ? 1 / 80 : now.fast ? -1 / 45 : now.act === 'loaf' ? 1 / 400 : -1 / (260 + 500 * pulse)));
  m.play = clamp(m.play + dt * (now.fast || HUNTING.includes(now.act) ? -1 / 20 : (.3 + pulse) / 420));
  m.social = clamp(m.social + dt * (now.touched ? -1 / 40 : 1 / 180));
  m.over = clamp(m.over - dt / 9, 0, 2);
  m.dirty = clamp(m.dirty + dt * (now.act === 'groom' || now.act === 'wash' ? -1 / 9 : 1 / 200));
  return m;
}
const moodWord = m => m.over > .6 ? 'Needs a little space' : m.energy < .3 ? 'Sleepy' : m.play > .7 && m.energy > .45 ? 'Ready to hunt' : m.social > .75 ? 'Wants company' : m.energy > .75 ? 'Wide awake' : 'Calm';

/* ---- Routines. A cat does things in order: stare, creep, wiggle, pounce. A step is [pose, seconds], or ['go', where, how]. ---- */
const span = (rnd, a, b) => a + rnd() * (b - a);
const ROUTINES = {
  nap:{ want:m => 3.2 * (1 - m.energy) ** 2, steps:r => [['yawn', 1.9], ['circle', 2.4], ['loaf', span(r, 4, 8)], ['sleep', span(r, 25, 50)], ['stretch', 2.4], ['yawn', 1.9], ['groom', 3]] },
  wash:{ want:m => .3 + m.dirty * 1.6, steps:r => [['groom', span(r, 2.5, 4)], ['wash', span(r, 2.5, 4)], ['groom', 2], ['wash', 3], ['shake', .7]] },
  hunt:{ want:m => 2.4 * m.play * m.energy, steps:r => [['stare', span(r, 1.2, 2.4)], ['go', 'prey', 'stalk'], ['wiggle', span(r, .9, 1.7)], ['pounce', .85], ['sniff', 1.8], ...(r() < .5 ? [['shake', .7]] : [['groom', 2.5]])] },
  patrol:{ want:m => .4 + m.energy * .8, steps:r => [['look', 2.2], ['go', 'far', 'walk'], ['sniff', span(r, 1.5, 2.6)], ...(r() < .6 ? [['go', 'far', 'walk'], ['look', 2.5]] : [])] },
  watch:{ want:() => .8, steps:r => [['stare', span(r, 2, 4)], ['look', 3], ...(r() < .4 ? [['yawn', 1.9]] : [])] },
  loaf:{ want:m => 1.3 - m.energy, steps:r => [['loaf', span(r, 9, 18)], ['stretch', 2.4]] },
  visit:{ want:(m, care) => m.social * (care >= 10 ? 1.3 : .5), steps:(r, care) => [['go', 'person', 'strut'], [care >= 100 ? 'bump' : 'blink', 3.5], ...(care >= 40 ? [['knead', 5]] : [['look', 2]])] },
  inspect:{ want:m => .5 + m.energy * .7, steps:() => [['go', 'pin', 'walk'], ['sniff', 2], ['look', 2]] },
  zoom:{ want:m => m.play > .5 && m.energy > .5 ? .8 : 0, steps:() => [['stare', .9], ['zoom', 4.2], ['look', 1.5], ['groom', 3]] },
  yarn:{ want:m => m.play * .6, steps:r => [['bat', span(r, 3.5, 6)], ['pounce', .85], ['bat', 3]] },
  box:{ want:() => .3, steps:r => [['sniff', 1.4], ['box', span(r, 7, 14)]] },
  tail:{ want:m => m.play * m.energy * .45, steps:() => [['look', 1.2], ['chase', 2.4], ['shake', .7], ['groom', 2.5]] },
  itch:{ want:() => .25, steps:() => [['scratch', 2], ['shake', .7]] },
};
/* Pick what a cat in this mood would do, never the same thing twice in a row. lean is this cat's own taste, from pingself.js. */
function nextRoutine(m, care, rnd = Math.random, lean = {}){
  const all = Object.entries(ROUTINES).filter(([k]) => k !== m.last).map(([k, x]) => [k, Math.max(0, x.want(m, care)) * (lean[k] || 1)]); let n = rnd() * all.reduce((t, x) => t + x[1], 0);
  const pick = (all.find(x => (n -= x[1]) <= 0) || all[all.length - 1])[0]; m.last = pick; return { name:pick, steps:ROUTINES[pick].steps(rnd, care) };
}

/* ---- Touch. Most cats love the cheeks, chin and head. Belly and tail are a matter of trust. ---- */
const TOUCH = {
  head:{ pose:'lean', cost:.025 }, chin:{ pose:'lean', cost:.018 }, back:{ pose:'arch', cost:.04 }, tail:{ pose:'arch', cost:.09 }, belly:{ pose:'belly', cost:.2 },
};
/* One stroke. Returns the pose, or 'enough' when Ping has had plenty. Friends get more patience. */
function touchStep(m, zone, care){
  const t = TOUCH[zone] || TOUCH.back, trust = care >= 100 ? 2.6 : care >= 40 ? 1.9 : care >= 10 ? 1.4 : 1;
  m.over += t.cost / trust; m.social = clamp(m.social - .02);
  if (m.over >= 1){ m.over = .7; return 'enough'; }
  return zone === 'belly' && care < 40 ? 'guard' : t.pose;
}
/* Which part is under the finger. spots are places on the picture, from pingSpots(). The tail only counts when
   the hand is clearly on it, because it hides behind the back when Ping faces you. */
const touchZone = (spots, x, y) => Object.entries(spots).map(([k, s]) => [k, Math.hypot(s[0] - x, s[1] - y) + (k === 'tail' ? .09 : 0)]).sort((a, b) => a[1] - b[1])[0][0];

/* ---- Moving with weight. A spring that never overshoots: speeds up, slows down, stops. ---- */
function glide(x, v, to, w, dt){ const e = Math.exp(-w * dt), d = x - to, k = (v + w * d) * dt; return [to + (d + k) * e, (v - w * k) * e]; }
/* One that does overshoot, for tails. */
function sway(x, v, to, w, damp, dt){ const n = Math.max(1, Math.ceil(dt / .016)), h = dt / n; for (let i = 0; i < n; i++){ v += (w * w * (to - x) - 2 * damp * w * v) * h; x += v * h; } return [x, v]; }

/* ---- The small things a living body never stops doing ---- */
const newLife = () => ({ t:0, breath:0, puff:0, blinkAt:1.5, blink:9, flickAt:2, e1:0, e2:0, eyeAt:0, gx:0, gy:0, tx:0, ty:0, pupil:.4, w1:0, v1:0, w2:0, v2:0, twitchAt:6, twitch:0, drift:0 });
function lifeStep(s, dt, now, rnd = Math.random){
  s.t += dt; const asleep = !!now.asleep;
  /* Breathing: slow asleep, quick after a run, then it settles. */
  s.puff = clamp(s.puff + (now.speed > 200 ? dt * .35 : -dt * .09)); s.breath += dt * Math.PI * 2 * (asleep ? .3 : .45 + s.puff * 1.3);
  /* Blinks come at odd times, and sometimes in twos. */
  s.blink += dt; if (s.t > s.blinkAt){ s.blink = 0; s.blinkAt = s.t + (rnd() < .18 ? .32 : span(rnd, 2.2, 8)); }
  const lid = s.blink < .07 ? 1 - s.blink / .07 : s.blink < .22 ? (s.blink - .07) / .15 : 1;
  /* Each ear flicks by itself. */
  if (s.t > s.flickAt){ s[rnd() < .5 ? 'e1' : 'e2'] = -span(rnd, .3, .7); s.flickAt = s.t + (rnd() < .3 ? .16 : span(rnd, 1.5, asleep ? 9 : 6)); }
  const fade = Math.exp(-dt * 13); s.e1 *= fade; s.e2 *= fade;
  /* Eyes jump from thing to thing. They get there before the head does. */
  if (now.look){ s.tx = now.look[0]; s.ty = now.look[1]; } else if (s.t > s.eyeAt){ s.eyeAt = s.t + span(rnd, .5, 2.8); const c = rnd() < .4; s.tx = c ? 0 : span(rnd, -.8, .8); s.ty = c ? 0 : span(rnd, -.4, .4); }
  const snap = 1 - Math.exp(-dt * 32); s.gx += (clamp(s.tx, -1, 1) - s.gx) * snap; s.gy += (clamp(s.ty, -1, 1) - s.gy) * snap;
  /* Pupils: thin in bright light, wide in the dark and when something is exciting. */
  const open = clamp((now.light ? .12 : .42) + (now.excite || 0) * .55 + Math.sin(s.t * 1.7) * .03); s.pupil += (open - s.pupil) * (1 - Math.exp(-dt * (open > s.pupil ? 6 : 2.5)));
  /* The tail follows the body late, and its tip later still. */
  [s.w1, s.v1] = sway(s.w1, s.v1, clamp(-(now.turning || 0) * .16, -1.1, 1.1), 7, .35, dt); [s.w2, s.v2] = sway(s.w2, s.v2, s.w1 * 1.3, 9, .3, dt);
  /* Dreams: paws and whiskers twitch in short bursts. */
  if (s.t > s.twitchAt){ s.twitchAt = s.t + span(rnd, 5, 13); s.twitch = asleep ? span(rnd, .5, 1.3) : 0; } s.twitch = Math.max(0, s.twitch - dt);
  const dream = asleep && s.twitch ? Math.sin(s.t * 42) * .16 : 0;
  return { lid, br:Math.sin(s.breath), e1:s.e1, e2:s.e2, gx:s.gx, gy:s.gy, pupil:s.pupil, w1:s.w1, w2:s.w2, dream, idle:Math.sin(s.t * .37) * .5 + Math.sin(s.t * .83 + 1) * .3 + Math.sin(s.t * .19 + 2) * .4 };
}

/* ---- A short meow: the mouth opens and closes, so the vowel slides from “ee” to “ow”. ---- */
function meowWave(rate){
  const secs = .62, out = new Float32Array(Math.floor(rate * secs)); let turn = 0;
  for (let i = 0; i < out.length; i++){
    const k = i / out.length, f = 430 + 260 * Math.sin(Math.min(1, k * 1.5) * Math.PI * .5) - 330 * Math.max(0, k - .45), vowel = 900 + 1300 * Math.sin(k * Math.PI) ** 2; turn += f / rate * 2 * Math.PI; let v = 0;
    for (let h = 1; h <= 7; h++){ const hz = f * h; if (hz > rate * .45) break; v += Math.sin(turn * h) * (.25 / h + Math.exp(-(((hz - vowel) / 520) ** 2)) * .55); }
    out[i] = v * Math.min(1, k * 9) * Math.sin(Math.min(1, (1 - k) * 2.2) * Math.PI / 2) * .5;
  }
  return out;
}
