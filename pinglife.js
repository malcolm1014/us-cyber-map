/* Ping's cat life: friendship, treasures, captions, the purr, treats and games, and handing over rewards.
   Loaded before quest.js, because it adds badges. The drawing lives in ping3d.js.
   Friendship only grows. Ping never gets sad because someone was away. */

/* ---- Friendship. Every pet, treat or game adds one, up to 10 a day. ---- */
const CARE_DAILY = 10;
const BONDS = [
  { at:0, name:'New friend', line:'Ping is getting used to you.' },
  { at:10, name:'Buddy', line:'Ping slow-blinks at you now. It’s how cats show trust. Try it back.' },
  { at:40, name:'Good friend', line:'Ping kneads near you, and might show you the belly. It’s a trap. A nice one.' },
  { at:100, name:'Best friend', line:'Ping bumps heads with you. You smell like home now.' },
  { at:250, name:'Family', line:'Ping would share the good cardboard box with you.' },
];
const careTotal = () => Object.values(Q.field.pets).reduce((n, v) => n + v, 0);
const bondFor = n => [...BONDS].reverse().find(b => n >= b.at), nextBond = n => BONDS.find(b => n < b.at);

/* ---- Treasures. Ping brings one a day, and one with every big reward. Facts come from Wikipedia. ---- */
const FINDS = [
  { id:'mouse', icon:'🖱️', name:'A mouse', fact:'Doug Engelbart showed the first one steering a computer to the public in 1968.', say:'Finally caught one.' },
  { id:'floppy', icon:'💾', name:'A floppy disk', fact:'It’s a thin, bendy magnetic disk in a square shell. It held files before USB drives did.', say:'It’s the save button!' },
  { id:'card', icon:'🗂️', name:'A punched card', fact:'Holes in stiff paper stored data. Early ones ran weaving looms.', say:'I added a few holes. You’re welcome.' },
  { id:'clip', icon:'📎', name:'A paper clip', fact:'Most are the Gem type, a design from the 1890s or earlier.', say:'Very battable.' },
  { id:'coupler', icon:'☎️', name:'An acoustic coupler', fact:'You rested a phone on it, and your computer talked through the handset in sound.', say:'It screams. I respect that.' },
  { id:'led', icon:'💡', name:'An LED', fact:'Electrons drop into holes in the chip and give off light.', say:'I sat on it. It still works.' },
  { id:'keycap', icon:'⌨️', name:'A lost key', fact:'The QWERTY layout goes back to a typewriter sold from 1874.', say:'Your keyboard is comfy.' },
  { id:'token', icon:'🪙', name:'A telephone token', fact:'Some pay phones took special tokens in place of coins.', say:'One call. Make it count.' },
  { id:'tube', icon:'🔆', name:'A vacuum tube', fact:'It controls electric current in a glass bulb with the air taken out.', say:'Warm. Good for naps.' },
  { id:'crystal', icon:'💎', name:'A radio crystal', fact:'A crystal radio needs no battery. The radio wave itself powers the sound.', say:'Shiny and useful, like me.' },
  { id:'qsl', icon:'📮', name:'A QSL card', fact:'Radio operators mail these to confirm that they heard each other.', say:'Somebody far away said hi.' },
  { id:'duck', icon:'🦆', name:'A rubber duck', fact:'Programmers explain their code to one, out loud, to find their own mistakes.', say:'It listens better than I do.' },
  { id:'usb', icon:'🔌', name:'A mystery USB stick', fact:'USB flash drives went on sale in late 2000. Never plug in one you found.', say:'Don’t plug it in! I only wanted to see if you would.' },
  { id:'pin', icon:'🔑', name:'A lock pin', fact:'In a pin tumbler lock, the right key lines up every spring-loaded pin.', say:'Click. Best sound there is.' },
  { id:'core', icon:'🧿', name:'A memory core', fact:'Tiny magnetic rings held one bit each. Computers used them from about 1955 to 1975.', say:'It remembers one thing. Me too, and it’s dinner.' },
  { id:'bead', icon:'🧮', name:'An abacus bead', fact:'People have done math with sliding beads since ancient times.', say:'It rolled. I had to.' },
  { id:'telegraph', icon:'📟', name:'A telegraph key', fact:'Tap it short for a dot and long for a dash.', say:'Tap tap. I’m texting.' },
  { id:'rom', icon:'🕹️', name:'A game cartridge', fact:'The game lived on a chip inside, so it was ready almost at once.', say:'I beat level one by sleeping on it.' },
  { id:'cassette', icon:'📼', name:'A cassette', fact:'Lou Ottens and his team at Philips introduced it in 1963.', say:'There’s string inside! So much string.' },
  { id:'qr', icon:'🔳', name:'A QR code', fact:'Masahiro Hara invented it in 1994 to label car parts.', say:'I checked where it goes first. So should you.' },
  { id:'breadboard', icon:'🍞', name:'A breadboard', fact:'You can build a circuit on it without solder, then take it apart again.', say:'Not bread. I checked twice.' },
  { id:'solder', icon:'🧵', name:'A bit of solder', fact:'It’s a metal that melts easily and joins other metals as it cools.', say:'Don’t lick it. Don’t ask how I know.' },
  { id:'rope', icon:'🪢', name:'Rope memory', fact:'The Apollo Guidance Computer kept its programs in memory woven from wire.', say:'String that went to the moon.' },
  { id:'flag', icon:'🏴‍☠️', name:'A pirate flag', fact:'The skull and crossbones flew on pirate ships in the 1710s.', say:'Captain Ping, at your service.' },
  { id:'fortune', icon:'🥠', name:'A fortune cookie', fact:'They’re served in Chinese restaurants in the United States, but they aren’t from China.', say:'Mine says: “Feed the cat.”' },
  { id:'cylinder', icon:'🎼', name:'A wax cylinder', fact:'Before flat records, people bought music on cylinders like this.', say:'It’s round, so I pushed it off the shelf.' },
  { id:'cd', icon:'💿', name:'A compact disc', fact:'CDs first went on sale in Japan in October 1982.', say:'The light it throws on the wall is alive. I’m sure of it.' },
  { id:'captcha', icon:'🤖', name:'A CAPTCHA', fact:'The name was coined in 2003. It’s a test to tell people and computers apart.', say:'I’m not a robot. I’m a cat. There was no box for that.' },
  { id:'raspberry', icon:'🍓', name:'A Raspberry Pi', fact:'This tiny computer was made to help teach computer science in schools.', say:'Small, warm and always on. Perfect seat.' },
  { id:'gap', icon:'🦴', name:'A very old fossil', fact:'North America once went millions of years with almost no cat-like animals. It’s called the cat gap.', say:'Terrible time. Nobody to knock things over.' },
];
const findsGot = () => FINDS.filter(f => Q.field.finds[f.id]);
/* The next treasure is picked by day, so it feels like Ping's choice and tests can repeat it. */
const nextFind = () => { const left = FINDS.filter(f => !Q.field.finds[f.id]); return left.length ? left[(new Date(TODAY_YMD + 'T12:00:00').getDate() * 7 + findsGot().length) % left.length] : null; };
FIELD_BADGES.push(
  { icon:'😺', name:'Cat person', how:'Become Ping’s buddy', ok:() => careTotal() >= 10 },
  { icon:'😻', name:'Chosen by a cat', how:'Become Ping’s best friend', ok:() => careTotal() >= 100 },
  { icon:'🧺', name:'Treasure shelf', how:'Get 10 treasures from Ping', ok:() => findsGot().length >= 10 });

/* ---- Captions: what Ping is doing or thinking ---- */
const CAPTIONS = {
  sit:['supervising 🐾', 'being decorative ✨', 'watching the pins 📍', 'thinking about fish 🐟', 'guarding this exact spot 🛡️'],
  look:['heard a packet 👂', 'what was that? 👀', 'counting pins 📍', 'saw a ghost. It’s fine 👻', 'scanning for snacks 📡'],
  groom:['important licking 👅', 'must look sharp for the con 🎩', 'washing one paw. Only one 🐾', 'personal firmware update 🧼'],
  stretch:['big streeetch 🧘', 'rebooting 🔄', 'yoga. I invented it 🐈'],
  happy:['tail status: up 😸', 'good day, good map 💚', 'wiggle wiggle 🎉'],
  sway:['this is my song 🎶', 'dance like nobody’s logging 🕺'], hop:['boing 🐇', 'can’t stop, won’t stop 🎵'], groove:['feeling the bass 🎧', 'moves by Ping 💃'], spin:['wheee 🌀'],
  loaf:['cat.loaf 🍞', 'fully loaded bread 🥖', 'paws: hidden 🙈', 'loafing in progress ⏳'],
  knead:['making biscuits 🥐', 'pressing all the keys ⌨️', 'biscuit factory open 🏭'],
  blink:['slow blink. It means I trust you 💚', 'blink back 😌'],
  pounce:['target acquired 🎯', 'got it! …Got what? 😼', 'caught a bug. Reported it responsibly 🐛'],
  chase:['who IS that back there? 🌀', 'the tail started it 😾'],
  scratch:['itch. Itch. ITCH 🐾', 'debugging my ear 👂'],
  belly:['belly out. It’s a trap 😹', 'you may look 👀'],
  yawn:['yaaawn 🥱', 'loading… 💤'],
  box:['if it fits, I sits 📦', 'sandboxed 📦', 'my new office 📦'],
  bat:['yarn 1, Ping 0 🧶', 'untangling the network 🧶'],
  zoom:['ZOOMIES 💨', '3 a.m. energy ⚡', 'packets at full speed 💨'],
  sleep:['dreaming of DEF CON 💤', 'sleep mode 🌙', 'do not disturb 😴'],
  purr:['purrrrrr 💚', 'motor running 😻', '25 purrs a second 🎵'],
  bump:['bonk! That’s love 💚', 'you’re mine now 🐾'],
  held:['I can see my house from here! 🗺️', 'up! Up! 🙀', 'this is fine 😳'],
  jump:['nailed it 😼', 'cats always land 🐾'],
  oops:['oh no 🙀', 'I didn’t see that 🙈', 'try again. I believe in you 😿'],
  wow:['ooooh 😮', 'zooming out… whoa 🌎'],
  gift:['for you 🎁'],
  stare:['shh. Something moved 👀', 'I see it 🎯', 'locked on 🔭'],
  wiggle:['wiggle… wiggle… 🐾', 'calculating the jump 📐'],
  sniff:['sniff sniff 👃', 'new smell. Logging it 📝', 'who was here? 🕵️'],
  circle:['round, round, down 🌀', 'finding the right spot 🛏️'],
  shake:['brrrt 💫'],
  wash:['behind the ears, too 🧼', 'face day 🫧'],
  perk:['oh? 👂', 'what have we here? 👀'],
  strut:['coming to see you 💚', 'tail up means hello 🐈'],
  stalk:['nobody can see me 🥷', 'sneaking 🤫'],
  arch:['right there, down the back 💚', 'going up! 🛗'],
  guard:['belly is for close friends 🐾', 'that’s the trap part 😼'],
  enough:['that’s plenty, thanks 🐾', 'okay, all petted out 😌'],
};
/* What Ping thinks of each kind of place. */
const PLACE_THOUGHTS = {
  con:['A con! So many laps to sit on 🎪', 'I’d go for the badge. And the snacks 🎟️'], meetup:['Friendly people. I can tell 🤝', 'Say hi first. It works for cats, too 👋'], ctf:['Capture the flag? I capture socks 🚩', 'Puzzles! My ears went up 🧩'],
  maker:['I smell solder and good ideas 🔧', 'So many things to knock off a bench 🛠️'], school:['Learning is just hunting with your brain 🎓', 'I’d sit in the front row. On the desk 📚'], library:['Quiet, warm and full of books. A perfect nap 📚', 'Free tools and a library card? Yes 🪪'],
  youth:['Kittens welcome! 🐱', 'Start small. I did 🐾'], gov:['Very serious place. I’ll wear the tie 👔', 'Big antennas, I hope 📡'], hamradio:['CQ, CQ, this is Ping 📻', 'Antennas! May I climb one? 📡'],
  testing:['You’ve got this. I’d hold your pencil ✏️', 'Breathe in, then do the easy ones first 📝'], accelerator:['Pitch: a smaller box, for cats 🚀', 'Big ideas, tiny snacks 💼'], gadgets:['Buttons! Lights! Boxes! 🔩', 'I’m only here for the packaging 📦'],
};
const HOUR_THOUGHTS = [[0, 'You’re up late. Cats approve 🌙'], [5, 'Dawn. Best hunting hour 🌅'], [9, 'Good morning! I’ve been up for ages ☀️'], [12, 'Is it lunch? I vote lunch 🐟'], [14, 'This sunny spot is taken ☀️'], [17, 'Dusk! I’m wide awake 🌆'], [21, 'One more pin, then bed 🌙']];
const hourThought = h => [...HOUR_THOUGHTS].reverse().find(x => h >= x[0])[1];
const pickFrom = (list, last) => { const l = list.length > 1 ? list.filter(x => x !== last) : list; return l[Math.floor(Math.random() * l.length)]; };
const PING_BIO = [
  ['Job', 'Map cat. Unpaid, except in fish.'], ['Named after', 'The little message that asks, “Are you there?”'], ['Best friend', 'Pong, a pigeon who gets lost a lot'],
  ['Loves', 'Cardboard boxes, antennas, red dots and people who ask questions'], ['Afraid of', 'The vacuum. Also printers. Everyone should be'], ['Motto', 'Be curious. Be kind. Then nap.'],
];

/* ---- Sounds, made from numbers. A real purr is about 25 beats a second. ---- */
function purrWave(rate, secs){
  const out = new Float32Array(Math.floor(rate * secs)), beat = 25; let noise = 0, seed = 7;
  for (let i = 0; i < out.length; i++){
    const t = i / rate, breath = (t % 1.5) / 1.5, inward = breath > .55, k = inward ? (breath - .55) / .45 : breath / .55, swell = Math.sin(k * Math.PI) ** .6 * (inward ? .6 : 1);
    const at = (t * (inward ? beat * .92 : beat)) % 1; seed = (seed * 16807) % 2147483647; noise += ((seed / 2147483647) * 2 - 1 - noise) * .16;
    const hit = Math.exp(-at * 7); out[i] = hit * swell * (Math.sin(t * 2 * Math.PI * 150) * .3 + Math.sin(t * 2 * Math.PI * 310) * .16 + noise * .9) * Math.min(1, t * 6, (secs - t) * 4) * .8;
  }
  return out;
}
/* The little “mrrp?” cats say when they bring you something. */
function mrrpWave(rate){
  const secs = .34, out = new Float32Array(Math.floor(rate * secs)); let turn = 0;
  for (let i = 0; i < out.length; i++){ const k = i / out.length; turn += (360 + 420 * k * k) / rate * 2 * Math.PI; out[i] = (Math.sin(turn) * .6 + Math.sin(turn * 2) * .25 + Math.sin(turn * 3) * .1) * Math.sin(k * Math.PI) * (.65 + .35 * Math.sin(k * secs * 2 * Math.PI * 27)) * .5; }
  return out;
}

/* ---- Rewards: compare before and after, and list what's new ---- */
const progressNow = () => ({ pts:points(), level:levelFor(points())[1], wear:OUTFITS.filter(o => o.ok()).map(o => o.id), sets:setsDone(), trips:TRIPS.filter(tripDone).map(t => t.id), bond:bondFor(careTotal()).name });
function rewardsFor(was, now, badges){
  const items = [], fresh = k => now[k].filter(x => !was[k].includes(x));
  if (now.pts > was.pts && now.level !== was.level) items.push({ icon:'⬆️', name:`New level: ${now.level}`, line:'People will want to know how you did it.' });
  badges.forEach(b => items.push({ icon:b.icon, name:b.name, line:`Badge. ${b.how}.` }));
  fresh('sets').forEach(k => items.push({ icon:LANDMARK_SETS[k].icon, name:LANDMARK_SETS[k].name, line:`Collection finished. +${SET_POINTS} points.` }));
  fresh('trips').forEach(k => { const t = TRIPS.find(x => x.id === k); items.push({ icon:t.icon, name:t.name, line:`Road trip finished. +${TRIP_POINTS} points.` }); });
  if (now.bond !== was.bond) items.push({ icon:'💚', name:now.bond, line:BONDS.find(b => b.name === now.bond).line });
  fresh('wear').forEach(k => { const o = OUTFITS.find(x => x.id === k); items.push({ icon:o.icon, name:o.name, line:'New in Ping’s closet.', wear:k }); });
  return { pts:Math.max(0, now.pts - was.pts), items };
}

/* ---- Page half: sound ---- */
const pingSound = { ctx:null, waves:{}, now:null };
function pingNoise(kind){
  if (Q.cat.said.nosound || document.hidden || navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const ctx = pingSound.ctx = pingSound.ctx || new A(); if (ctx.state === 'suspended') ctx.resume();
    if (kind === 'purr' && pingSound.now) return;
    const wave = pingSound.waves[kind] = pingSound.waves[kind] || ({ purr:r => purrWave(r, 3), mrrp:mrrpWave, meow:meowWave })[kind](ctx.sampleRate), buf = ctx.createBuffer(1, wave.length, ctx.sampleRate); buf.copyToChannel(wave, 0);
    const src = ctx.createBufferSource(), vol = ctx.createGain(); vol.gain.value = kind === 'purr' ? .5 : .16; src.buffer = buf; src.connect(vol).connect(ctx.destination); src.start();
    if (kind === 'purr'){ pingSound.now = src; src.onended = () => { pingSound.now = null; }; if (navigator.vibrate && !catPrefersStill()) navigator.vibrate(Array(16).fill([22, 38]).flat()); }
  } catch(e){}
}
const pingHushSound = () => { if (pingSound.now) try { pingSound.now.stop(); } catch(e){} pingSound.now = null; if (navigator.vibrate) navigator.vibrate(0); };

/* ---- Page half: captions ---- */
const capEl = document.createElement('div'); capEl.id = 'pingCap'; capEl.hidden = true; capEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(capEl);
const cap = { until:0, next:0, last:'' };
function pingCaption(text, secs = 3){ if (!pet.on || Q.cat.quiet || !text) return; const now = performance.now(); capEl.textContent = cap.last = text; capEl.hidden = false; cap.until = now + secs * 1000; cap.next = now + 9000; }
/* Say what a new pose means, but not every single time. */
function pingCaptionFor(act, sure){ const list = CAPTIONS[act]; if (list && (sure || performance.now() > cap.next)) pingCaption(!sure && Math.random() < .35 ? selfCaption(cap.last) : pickFrom(list, cap.last)); }
function pingCapPlace(now, size){
  if (capEl.hidden) return; if (now > cap.until || pet.place === 'talk' || !pingSayEl.hidden){ capEl.hidden = true; return; }
  const w = capEl.offsetWidth, h = capEl.offsetHeight, tools = pingRect(document.querySelector('.maptools-ctl')), base = tools && pet.x + w / 2 > tools.left - 6 ? tools.top : innerHeight - (isMobile() ? 66 : 6), under = pet.y + 4 + h < base && pet.place !== 'edge' && pet.place !== 'peek' && pet.place !== 'gift', y = under ? pet.y + 4 : pet.y - size * .68 - h;
  capEl.style.transform = `translate(${Math.round(Math.max(6, Math.min(innerWidth - w - 6, pet.x - w / 2)))}px, ${Math.round(Math.max(6, y))}px)`;
}

/* ---- Page half: looking after Ping ---- */
const careLeft = () => CARE_DAILY - (Q.field.pets[TODAY_YMD] || 0);
function pingCare(){ if (careLeft() > 0) earn(() => { Q.field.pets[TODAY_YMD] = (Q.field.pets[TODAY_YMD] || 0) + 1; }); }
/* The first hello of the day comes with a treasure. */
function dailyFind(){
  if (Object.values(Q.field.finds).includes(TODAY_YMD)) return null; const f = nextFind(); if (!f) return null;
  earn(() => { Q.field.finds[f.id] = TODAY_YMD; }); return f;
}
function pingPet(){ pingDo(careTotal() >= 100 && Math.random() < .5 ? 'bump' : careTotal() >= 40 && Math.random() < .4 ? 'belly' : 'purr', 3.2); pingFloat('💚'); pingNoise('purr'); pingCare(); }
/* Without a choice, Ping gets the favorite once you know it, and otherwise a surprise. */
function pingTreat(){ const me = pingMe(); pingFeed(pingKnows('treat') ? TREATS.find(t => t.id === me.treat) : TREATS[Math.floor(Math.random() * TREATS.length)]); }

/* ---- Page half: the red dot ---- */
function pingPlay(){
  if (!pet.on || catPrefersStill()) return; pingSayEl.hidden = true; if (questOn) closeQuest(); map.closePopup();
  const lay = document.createElement('div'); lay.id = 'pingPlay'; lay.innerHTML = '<div class="playbar"><b>Red dot!</b><span>Move it around. Ping can’t resist.</span></div><i class="reddot"></i>';
  const dot = lay.querySelector('.reddot'), words = lay.querySelector('span'), stop = miniButton('Done', () => end()); lay.querySelector('.playbar').append(stop); document.body.appendChild(lay); stop.focus({ preventScroll:true });
  const spot = () => { const f = pingFree(); return { x:f.l + Math.random() * (f.r - f.l), y:f.t + Math.random() * (f.b - f.t) }; }, t0 = performance.now(); let own = 0, catches = 0, hold = 0;
  const put = p => { pet.toy = p; dot.style.transform = `translate(${p.x}px, ${p.y}px)`; };
  put(spot()); lay.onpointermove = lay.onpointerdown = e => { if (e.target.closest('button')) return; own = performance.now(); put({ x:e.clientX, y:Math.max(90, e.clientY) }); };
  const tick = setInterval(() => {
    const now = performance.now(); if (!pet.on || now - t0 > 25000) return end();
    if (now > hold && Math.hypot(pet.x - pet.toy.x, pet.y - pet.toy.y) < 16){ hold = now + 900; catches++; pingDo('pounce', .85); words.textContent = `Caught it ${catches === 1 ? 'once' : catches + ' times'}!`; if (catches % 3 === 0) pingCaptionFor('pounce', true); }
    if (now - own > 2200 && now > hold - 500 && Math.hypot(pet.x - pet.toy.x, pet.y - pet.toy.y) < 24) put(spot());
  }, 60);
  const key = e => { if (e.key === 'Escape'){ e.stopPropagation(); end(); } }; addEventListener('keydown', key, true);
  function end(){ clearInterval(tick); removeEventListener('keydown', key, true); lay.remove(); pet.toy = null; const f = pingFree(); pet.spot = { x:Math.min(1, Math.max(0, (pet.x - f.l) / (f.r - f.l))), y:Math.min(1, Math.max(0, (pet.y - f.t) / (f.b - f.t))) }; if (catches){ pingPet(); pingCaption(`I caught it ${catches === 1 ? 'once' : catches + ' times'} 😼`, 4); } }
}

/* ---- Page half: Ping brings the reward ---- */
const PROUD = ['I’m proud of you. Don’t tell the other cats.', 'Purrrr. I knew you could do it.', 'You did all this? With only two paws?', 'This calls for a dance. And maybe fish.', 'I told everyone. By everyone, I mean Pong.'];
let giftCard = null, giftItems = [];
function pingReward(was, badges){
  const now = progressNow(), r = rewardsFor(was, now, badges); if (!r.pts && !r.items.length) return;
  if (Q.cat.quiet) return;
  if (!r.items.length){ if (r.pts){ pingDo('purr', 2.4); pingNoise('purr'); pingFloat('💚'); pingCaption(`+${r.pts}! ${pickFrom(CAPTIONS.purr)}`); } return; }
  giftItems.push(...r.items); if (giftCard) return;
  setTimeout(() => { if (!giftCard && giftItems.length) openGift(); }, 500);
}
function openGift(){
  const back = document.activeElement, still = catPrefersStill(), f = nextFind(); giftCard = document.createElement('div'); giftCard.id = 'pingGift'; giftCard.setAttribute('role', 'dialog'); giftCard.setAttribute('aria-modal', 'true'); giftCard.setAttribute('aria-labelledby', 'giftTitle');
  giftCard.innerHTML = `<div class="giftbox"><div class="giftcat">${catSvg('happy')}</div><h2 id="giftTitle" tabindex="-1">Ping brought you something</h2><p class="giftline">Mrrp? I carried it all the way here. In my mouth. You’re welcome.</p><ul class="giftlist"></ul><div class="btnrow"></div></div>`;
  const list = giftCard.querySelector('ul'), line = giftCard.querySelector('.giftline'), btns = giftCard.querySelector('.btnrow');
  const shut = () => { if (!giftCard) return; giftCard.remove(); giftCard = null; giftItems = []; document.body.classList.remove('ping-gift'); removeEventListener('keydown', keys, true); pingBig(false); if (pet.on) pingDo('happy', 1.5); const h = document.getElementById('questTitle'); if (questOn && h) h.focus({ preventScroll:true }); else if (back && back.isConnected) back.focus({ preventScroll:true }); };
  const keys = e => { if (e.key === 'Escape'){ e.stopPropagation(); shut(); } else if (e.key === 'Tab'){ const all = [...giftCard.querySelectorAll('button')], i = all.indexOf(document.activeElement); e.preventDefault(); all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus(); } };
  const open = miniButton('🎁 Open it', () => {
    const items = giftItems.slice(), outfit = items.find(x => x.wear);
    if (f){ Q.field.finds[f.id] = Q.field.finds[f.id] || TODAY_YMD; saveQuest(); }
    items.forEach((x, i) => { const li = document.createElement('li'); li.style.animationDelay = i * .12 + 's'; li.innerHTML = `<span aria-hidden="true">${x.icon}</span><div><b>${esc(x.name)}</b><small>${esc(x.line)}</small></div>`; list.appendChild(li); });
    if (f){ const li = document.createElement('li'); li.className = 'treasure'; li.style.animationDelay = items.length * .12 + 's'; li.innerHTML = `<span aria-hidden="true">${f.icon}</span><div><b>And a treasure: ${esc(f.name.replace(/^A/, 'a').replace(/^R/, 'r'))}</b><small>${esc(f.fact)} <em>“${esc(f.say)}”</em></small></div>`; list.appendChild(li); }
    giftCard.classList.add('opened'); document.getElementById('giftTitle').textContent = items.length === 1 ? 'Look what you earned!' : `Look! ${items.length} things you earned`; line.textContent = pickFrom(PROUD);
    btns.innerHTML = ''; if (outfit) btns.append(miniButton(`${outfit.icon} Put it on`, e => { Q.field.wear = outfit.wear; saveQuest(); pingDance(3); e.currentTarget.textContent = 'Looking good!'; e.currentTarget.disabled = true; btns.lastChild.focus(); }));
    const ok = miniButton('Thank you, Ping', shut); ok.classList.add('primary'); btns.append(ok); document.getElementById('giftTitle').focus({ preventScroll:true });
    pingNoise('purr'); pingDo(PING_DANCES[Math.floor(Math.random() * 3)], 3.5); setTimeout(() => { if (giftCard) pingDo('purr', 6); }, 3600);
    if (!still) for (let i = 0; i < 26; i++){ const s = document.createElement('i'); s.className = 'confetti'; s.textContent = ['🎉', '💚', '⭐', '🐾', '🐟', '✨'][i % 6]; s.style.left = (i * 37) % 100 + '%'; s.style.animationDelay = (i * 7 % 11) * .1 + 's'; giftCard.appendChild(s); setTimeout(() => s.remove(), 3600); }
  });
  open.classList.add('primary'); btns.append(open); document.body.appendChild(giftCard); document.body.classList.add('ping-gift'); addEventListener('keydown', keys, true); pingBig(true); pingNoise('mrrp'); pingDo('gift', 600); open.focus({ preventScroll:true });
}

/* ---- Page half: Ping's own page ---- */
function showPing(){
  const n = careTotal(), b = bondFor(n), nx = nextBond(n), today = dailyFind();
  screen('All about Ping', `${b.name}. ${b.line}`);
  const bar = document.createElement('div'); bar.className = 'bondbar'; bar.innerHTML = `<i style="width:${nx ? Math.round((n - b.at) / (nx.at - b.at) * 100) : 100}%"></i>`; questBody.appendChild(bar);
  fieldNote(nx ? `${nx.at - n} more to ${nx.name}. Petting, treats and games each count, up to ${CARE_DAILY} a day.` : 'You’re family. There’s nothing higher.');
  if (pet.on) fieldNote(`Right now: ${moodWord(pet.mind)}. Stroke Ping’s cheeks, chin or back with a finger or the mouse. The belly takes trust. Drag Ping away to pick up.`);
  if (today) fieldNote(`Ping found you something today: ${today.icon} ${today.name}. “${today.say}”`);
  if (pet.on) row(primary(miniButton('💚 Pet', () => { pingPet(); refresh(); })), ...(catPrefersStill() ? [] : [miniButton('🔴 Play', pingPlay)]), miniButton('💃 Dance', () => { pingDance(5); pingFloat('🎵'); }));
  else row(primary(miniButton('Bring out 3D Ping', () => { pingShow(true); showPing(); })));
  row(primary(miniButton('❓ Ask me anything', () => showAsk())), miniButton('💬 Talk', showPingTalk), miniButton('📓 Diary', showDiary), miniButton('📍 Fetch', showFetch), miniButton('📖 Learn', showCoach));
  if (pet.on){ fieldHead('Offer a treat'); row(...TREATS.map(t => miniButton(`${t.icon} ${t.name}`, () => { pingFeed(t); refresh(); }))); }
  showWho();
  const refresh = () => { const top = questCard.scrollTop; if (!giftCard) showPing(); questCard.scrollTop = top; };
  fieldHead(`Treasures: ${findsGot().length} of ${FINDS.length}`); fieldNote('Ping brings one a day, and one with every big reward. Tap one to learn about it.');
  const shelf = document.createElement('div'), about = document.createElement('p'); shelf.className = 'shelf'; about.className = 'fieldlog'; about.setAttribute('role', 'status'); about.hidden = true;
  FINDS.forEach(f => { const got = Q.field.finds[f.id], t = document.createElement('button'); t.type = 'button'; t.textContent = got ? f.icon : '·'; t.disabled = !got; t.setAttribute('aria-label', got ? f.name : 'Not found yet'); t.onclick = () => { about.hidden = false; about.textContent = `${f.icon} ${f.name}. ${f.fact} Ping says: “${f.say}”`; }; shelf.appendChild(t); }); questBody.append(shelf, about);
  fieldHead('About me'); PING_BIO.forEach(([k, v]) => { const p = fieldNote(''); p.innerHTML = `<b>${esc(k)}:</b> ${esc(v)}`; });
  fieldHead('Settings'); row(miniButton(Q.cat.said.nosound ? '🔈 Turn sound on' : '🔇 Turn sound off', () => { if (Q.cat.said.nosound) delete Q.cat.said.nosound; else { Q.cat.said.nosound = 1; pingHushSound(); } saveQuest(); showPing(); if (!Q.cat.said.nosound) pingNoise('mrrp'); }), miniButton('🎩 Closet', () => showCloset()), ...(pet.on ? [miniButton('Hide 3D Ping', () => { pingShow(false); showPing(); })] : []), miniButton('Ask Ping', askPing), miniButton('Back', openField));
}
