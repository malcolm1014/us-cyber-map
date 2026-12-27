/* Who Ping is: a temperament, tastes, a quirk, opinions, a diary, and a memory of you.
   Every player's Ping is a little different. It all grows from one number, Q.field.ping.seed, so the same cat comes back each visit.
   Loaded after pingmind.js and before ping3d.js. Rules: Ping may tease, brag and sulk about printers, but never makes anyone
   feel guilty for being away. Anything Ping says about the real world must be true. Speech fits CAT_MAX, captions fit 45. */

/* ---- Temperament: one main trait and one that shows once you're buddies. lean makes routines more or less likely. ---- */
const TEMPERS = {
  bold:{ icon:'🦁', name:'Bold', line:'First through every door. Looks later.', lean:{ hunt:1.7, patrol:1.6, zoom:1.3, loaf:.7 },
    caps:['I fear nothing. Except printers 🦁', 'I’d fight that pin 🥊', 'first one in, as usual 🚪', 'danger? Where? Let me at it 😼'] },
  nosy:{ icon:'🕵️', name:'Nosy', line:'Needs to know what’s in there. All of it.', lean:{ inspect:1.8, patrol:1.5, watch:1.8, box:1.8, nap:.8 },
    caps:['what are you reading? 👀', 'what’s behind that pin? 🕵️', 'who lives in that pin? 📍', 'I have eleven questions 🙋'] },
  silly:{ icon:'🤪', name:'Silly', line:'Has never once been serious. Is seriously good at it.', lean:{ zoom:1.9, tail:2, yarn:1.5, watch:.7 },
    caps:['I forgot how to sit 🤪', 'my foot is a phone. Hello? 📞', 'I named this pin Kevin 📍', 'beep. I’m a robot. Beep 🤖'] },
  cuddly:{ icon:'🧸', name:'Cuddly', line:'Thinks every hand was made for petting.', lean:{ visit:2, loaf:1.3, nap:1.2, hunt:.7 },
    caps:['is that hand busy? 🧸', 'sit with me a minute 💚', 'you’re warm. I can tell 🌡️', 'I saved you a spot 🐾'] },
  grand:{ icon:'👑', name:'Grand', line:'Runs this map. Allows you to use it.', lean:{ wash:1.7, loaf:1.4, watch:1.3, zoom:.6 },
    caps:['you may admire me 👑', 'my map. You may visit 🗺️', 'one does not chase. One allows 🎩', 'I’ll take my fish on a plate 🍽️'] },
};
const TREATS = [
  { id:'fish', icon:'🐟', name:'Fish' }, { id:'shrimp', icon:'🍤', name:'Shrimp' }, { id:'cheese', icon:'🧀', name:'Cheese' }, { id:'chicken', icon:'🍗', name:'Chicken' },
];
const TREAT_SAY = { love:['THIS ONE. This is the one 😻', 'my favorite! You remembered 💚', 'I’d open a port for this 😽'], fine:['good. Not THE one, but good 😋', 'I’ll allow it 🐾', 'nom. What else is there? 👀', 'chef’s kiss 😽'], meh:['I’ll eat it. For you 😐', 'hmm. Bold choice 🤨', 'is this a test? 🧪'] };
/* lift: rarer habits need a bigger push, so you'll notice them. */
const QUIRKS = {
  box:{ name:'Collects boxes', line:'If it’s square, Ping has sat in it.' }, tail:{ name:'Doesn’t trust that tail', line:'It keeps following Ping around.', lift:5 }, yarn:{ name:'Untangles yarn', line:'Badly. It’s worse every time.', lift:3 },
  zoom:{ name:'Runs laps', line:'Nobody has ever found out why.', lift:5 }, wash:{ name:'Washes twice', line:'Once for clean, once for show.' }, watch:{ name:'Stares at nothing', line:'Or at something only cats can see.' },
};
const SPOT_NAMES = { head:'top of the head', chin:'chin', back:'back' };
const SPOT_SAY = ['THAT’S the spot. Don’t move 😻', 'yes. There. Forever 💚', 'how did you know?! 😽'];
const KIND_LOVE = {
  con:['A con! My favorite kind of place 😻', 'Cons! So many bags to sit in 🎒'], meetup:['A meetup! My favorite. All those knees 😻', 'My favorite: people who like people 💚'], ctf:['CTF! I love these. I hid a flag once 🚩', 'My favorite! Puzzles all the way down 😻'],
  maker:['A workshop! My favorite smell is solder 😻', 'My favorite! Things to push off benches 🔧'], school:['A campus! My favorite. So many lawns 😻', 'I love a school. I’d major in naps 🎓'], library:['A library! My favorite. They get me 😻', 'My favorite. Quiet and full of paper 📚'],
  hamradio:['Radio people! My favorite 😻', 'Antennas! I love these ones best 📡'],
};

/* One number in, one whole cat out. */
const selfDice = seed => { let n = (seed * 48271 + 11) % 2147483647 || 1; return () => (n = n * 16807 % 2147483647) / 2147483647; };
function selfFrom(seed){
  const d = selfDice(seed); d(); d(); const one = l => l[Math.floor(d() * l.length)], ts = Object.keys(TEMPERS), main = one(ts), also = one(ts.filter(t => t !== main));
  const treat = one(TREATS).id, meh = one(TREATS.filter(t => t.id !== treat)).id; return { main, also, treat, meh, spot:one(Object.keys(SPOT_NAMES)), kind:one(Object.keys(KIND_LOVE)), quirk:one(Object.keys(QUIRKS)) };
}
/* How much more this cat likes each routine than the next cat does. */
function leanOf(me){ const out = {}; [[me.main, 1], [me.also, .5]].forEach(([t, k]) => Object.entries(TEMPERS[t].lean).forEach(([r, v]) => { out[r] = (out[r] || 1) * (1 + (v - 1) * k); })); out[me.quirk] = (out[me.quirk] || 1) * (QUIRKS[me.quirk].lift || 2); return out; }

/* ---- Things Ping asks you. Ping remembers the answer and brings it up later. ---- */
const PING_ASKS = [
  { id:'drink', ask:'Important question. What do you drink while you work?', a:[['Coffee', 'Ah. That’s why you smell awake.', 'How’s the coffee? I pushed mine off the desk.'], ['Tea', 'Tea people are patient. I like that in a lap.', 'Tea time? I’ll warm the chair.'], ['Water', 'Sensible. I drink from the faucet, like a professional.', 'Drink some water. I’ll supervise the glass.']] },
  { id:'hours', ask:'When does your brain work best?', a:[['Mornings', 'Dawn! Best hunting hour. We’ll get along.', 'You’re a morning person. I tell the birds about you.'], ['Late at night', 'Same. Everything interesting happens at 3 a.m.', 'Night owl, night cat. Good team.'], ['It varies', 'Mine works in bursts too. Then I nap.', 'Is your brain on today? Mine’s warming up.']] },
  { id:'pets', ask:'Be honest. Cats or dogs?', a:[['Cats', 'Correct. I’ll put it in your file.', 'You said cats. I think about that a lot.'], ['Dogs', 'I see. We’ll work on it. You did tell the truth, though.', 'I haven’t forgotten that you said dogs. I’m being very big about it.'], ['Both', 'A diplomat. Every group needs one.', 'You like cats AND dogs. Suspicious, but kind.']] },
  { id:'style', ask:'New gadget on the table. What do you do first?', a:[['Take it apart', 'I knew it. You have screwdriver eyes.', 'Taken anything apart lately? I have. It was a sock.'], ['Read the manual', 'Someone has to! I only sit on them.', 'You read manuals. You’re rarer than a blue catnip mouse.'], ['Press every button', 'Me too. With my whole body.', 'Found any good buttons? I pressed one. We don’t talk about it.']] },
  { id:'crowd', ask:'You walk into a room full of strangers. Then what?', a:[['Say hi to people', 'Brave. I’d follow you in.', 'You say hi to strangers. Take me to the next one.'], ['Find a quiet corner', 'I know the best corners. Under tables, mostly.', 'If a room gets loud, find our corner. I’ll be there.'], ['Look at the gear', 'Gear people always find each other. Works every time.', 'You go for the gear first. I go for the box it came in.']] },
  { id:'snack', ask:'Best snack for a long day at a con?', a:[['Something salty', 'Chips! They come in a crinkly bag. Two gifts in one.', 'Save me the crinkly bag. Just the bag.'], ['Something sweet', 'I can’t even taste sweet. No cat can. Tell me about it?', 'Had something sweet? Tell me what it’s like. Slowly.'], ['A real meal', 'A person with a plan. I’ll have what you’re having.', 'Did you eat a real meal? You told me you’re that sort.']] },
  { id:'learn', ask:'How do you like to learn things?', a:[['By breaking them', 'My method too! Mostly vases.', 'Broken anything useful today?'], ['By reading', 'Read out loud sometime. I’ll sit on the page.', 'What are you reading? I’ll keep it warm.'], ['From people', 'People are the good part. They also have laps.', 'Learned anything from anybody lately? I collect those.']] },
  { id:'goal', ask:'What brought you to my map?', a:[['Curiosity', 'It never hurt this cat.', 'You came here curious. Good. Stay that way.'], ['A career', 'Then talk to people at the small events. They remember you.', 'How’s the career hunt? I’m good at hunting. Ask me.'], ['Finding my people', 'They’re out there. I’ve seen their pins.', 'Found any of your people yet? I count as one.']] },
  { id:'song', ask:'What plays while you concentrate?', a:[['Music', 'I’ll take the bass part. Purrrrr.', 'Put something on. I’ll do the bass.'], ['Silence', 'I can be silent. I choose not to, but I can.', 'Shh. I’m being silent for you. Did you notice?'], ['Rain or static', 'Static! Somewhere in there is a message from Pong.', 'I heard some nice static today and thought of you.']] },
  { id:'fear', ask:'What’s scarier?', a:[['Printers', 'THANK you. Nobody believes me.', 'The printer moved today. I know you’d understand.'], ['Public speaking', 'Picture everyone as cats. We never listen either.', 'If you ever give a talk, I’ll sit in front and blink slowly.'], ['Updates at 4:59', 'You’ve seen things. Sit. Have some fish.', 'No updates today, I hope? I sat on the button to be safe.']] },
];
/* ---- Things you ask Ping. t is for everyone; a trait's own line is added when Ping has that trait. ---- */
const PING_VIEWS = [
  { id:'printer', q:'What’s wrong with printers?', t:'They wake up at night, scream, and eat paper. And nobody calls THEM a wild animal.', bold:'I challenged one to a fight. It jammed. I’m counting that as a win.', cuddly:'I tried hugging one. It was warm. Now I’m confused.' },
  { id:'pong', q:'Tell me about Pong', t:'Best friend. Pigeon. Terrible sense of direction for somebody in the message business. I’d know that coo anywhere.', silly:'We have a secret handshake. It’s mostly flapping.', grand:'I hired Pong personally. There were no other birds at the interview.' },
  { id:'password', q:'What’s your password?', t:'Nice try. It’s long, I don’t use it twice, and a password manager remembers it, because I won’t. You should do that too.', nosy:'What’s yours? No! Don’t tell me. That was the test. You pass.', silly:'It’s just me walking across the keyboard. Fine, it isn’t. Stop asking.' },
  { id:'hacker', q:'Are you a hacker?', t:'I open doors I wasn’t supposed to open, to see how they work. Only my own doors, or ones I’m allowed to. So yes.', bold:'I once got past a baby gate in four seconds.', grand:'I prefer “independent door consultant.”' },
  { id:'job', q:'Do you like this job?', t:'I sit on a map and people bring me fish. Then they go and meet each other for real. That’s the best bit. Don’t tell anyone I said so.', cuddly:'And you’re here. That’s a perk. Put that in writing.', nosy:'And I get to see where everybody goes. Professionally.' },
  { id:'dogs', q:'What do you think of dogs?', t:'Loud. Loyal. They answer every ping, instantly, with everything they have. I respect the uptime.', bold:'I’ve made one sit. I didn’t say anything. I just looked.', silly:'I barked once. We were both surprised.' },
  { id:'ghost', q:'What do you stare at?', t:'The corner. There’s a thing in the corner. It’s gone now. Don’t worry about it.', nosy:'I’ve got notes on the thing. It comes on Tuesdays.', grand:'It bows to me. That’s all you need to know.' },
  { id:'nervous', q:'I’m nervous about going', t:'Everyone is, the first time. Go for twenty minutes, stand near the snacks, ask one person what they’re working on. Then you’re allowed to leave.', bold:'I walk in like I own the place. Nobody’s checked yet.', cuddly:'I’d ride in your bag if I could. Pretend I’m there.' },
  { id:'cloud', q:'Is the cloud real?', t:'It’s somebody else’s computer. A warm one. I’d like to visit.', silly:'I jumped at one once. Went right through. Zero stars.', nosy:'I asked where exactly they keep it. People got quiet.' },
];

/* ---- Teasing: what Ping says when you do the same thing again and again ---- */
const NOTICES = {
  again:['This one again? You like it. Go already!', 'Back here? I think you’re in love 📍', 'I’ve worn a groove looking at this one 👀'],
  lifted:['I have legs, you know. Four 🐾', 'put me down gently. I’m fragile. I’m not 😾', 'am I luggage now? 🧳'],
  spun:['slow down! I’m getting map-sick 🤢', 'whoa. Are we lost? I’m not lost 🧭', 'the whole country, twice? Sure 🌎'],
  boops:['boop limit reached. Kidding. Again 👉', 'that’s my nose. It isn’t a button 👃', 'are you clicking me for points? 🧐'],
};

/* ---- What Ping calls you, from the kinds of places you've found ---- */
const NICKNAMES = { con:'Badge', meetup:'Handshake', ctf:'Flag', maker:'Solder', school:'Professor', library:'Bookmark', youth:'Rocket', gov:'Agent', hamradio:'Antenna', testing:'Pencil', accelerator:'Boss', gadgets:'Gizmo' };
function nickFor(kinds){ const n = {}; kinds.forEach(k => { if (NICKNAMES[k]) n[k] = (n[k] || 0) + 1; }); const top = Object.entries(n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]; return top && top[1] >= 3 ? NICKNAMES[top[0]] : ''; }

/* ---- Ping's diary. Days you played are about you. The other days, Ping had a perfectly good time. ---- */
const DIARY_SOLO = [
  'The printer blinked at me. I blinked back. Neither of us will discuss it.', 'Moved a pin one pixel to the left. Moved it back. Power is a burden.', 'Pong came by with a message. It was for next door. We ate it.', 'Found a sunny spot over Kansas. Followed it to Nevada.',
  'Practiced looking surprised. Very useful at parties.', 'Counted all the pins. Lost count. Counted a nap instead.', 'Chased a packet across three states. It said it was just passing through.', 'New box today. Old box is jealous. I’m handling it.',
  'Wrote a poem. It’s called “Fish.” It goes: Fish.', 'The tail tried something at noon. I won.', 'Held a meeting about dinner. I was the only one there. It passed.', 'Pong got lost on the way out of the room. I drew arrows.',
  'Sat on the warm bit of the map. I think it’s Florida.', 'Learned to say hello in Morse. Got fur in the key.', 'Stared at the corner. The corner looked away first.', 'Took the day off. From what? Don’t be rude.',
];
const dayCount = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5), daysBack = (d, n) => new Date((dayCount(d) - n) * 864e5).toISOString().slice(0, 10);
/* did = { stamps, found, find, puzzle, pets } for that day */
function diaryLine(seed, day, did, nick){
  const who = nick || 'my person', out = [];
  if (did.stamps) out.push(did.stamps === 1 ? `Big day. ${cap1(who)} went to a real place, with weather and everything.` : `${cap1(who)} went to ${did.stamps} real places. I bragged to Pong for an hour.`);
  if (did.found) out.push(did.found === 1 ? `We opened a door together. I went in first, obviously.` : `We opened ${did.found} doors together. My paws are tired.`);
  if (did.puzzle) out.push('Puzzle solved. I helped by sitting on it.');
  if (did.find) out.push(`Gave away ${did.find}. I’ll miss it. No, I won’t.`);
  if (did.pets) out.push(did.pets >= 8 ? 'So much petting that I forgot my own name. It’s Ping.' : 'Got petted. Acted like I didn’t care. Cared a lot.');
  return out.length ? out.slice(0, 2).join(' ') : DIARY_SOLO[(seed + dayCount(day) * 5) % DIARY_SOLO.length];
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---- Saying hello after some time. Never guilt, only news. ---- */
const AWAY = [
  [30, ['You’re back! I grew a whole new coat. Of fur. Want to feel?', 'There you are! I ran the map while you were out. Nothing’s on fire.']], [7, ['Oh, good, you! I’ve got a list of things to show you. It’s mostly boxes.', 'You’re back! Pong and I built a fort. You’re allowed in.']],
  [2, ['Hey, you! I kept your spot warm. Then I kept it for myself. Then I moved.', 'You’re just in time. I was about to do something interesting.']], [1, ['Hello again! I dreamed about fish. You were there. You weren’t a fish.', 'New day! I’ve already napped twice. How about you?']],
];
const awayLine = (days, day) => { const x = AWAY.find(a => days >= a[0]); return x ? x[1][dayCount(day) % x[1].length] : ''; };
/* Something you once told Ping, brought up again. A different one each day. */
function recallLine(told, day){ const l = PING_ASKS.filter(q => q.a[told[q.id]]); return l.length ? (q => q.a[told[q.id]][2])(l[dayCount(day) % l.length]) : ''; }

/* ---- Page half: this player's own Ping ---- */
const pingBook = () => { if (!Q.field.ping.seed) selfWake(); return Q.field.ping; };
let pingAway = 0;
function selfWake(){
  const b = Q.field.ping; if (!b.seed){ b.seed = 1 + Math.floor(Math.random() * 999998); b.born = TODAY_YMD; }
  b.knows = b.knows || {}; b.told = b.told || {}; pingAway = b.seen && b.seen < TODAY_YMD ? dayCount(TODAY_YMD) - dayCount(b.seen) : 0; if (b.seen !== TODAY_YMD){ b.seen = TODAY_YMD; saveQuest(); }
}
/* Restoring a backup or starting over can swap the cat, so look the seed up every time. */
const selfMemo = { seed:0, me:null, lean:null };
function pingMe(){ const b = pingBook(); if (selfMemo.seed !== b.seed){ selfMemo.seed = b.seed; selfMemo.me = selfFrom(b.seed); selfMemo.lean = leanOf(selfMemo.me); } return selfMemo.me; }
const pingLean = () => { pingMe(); return selfMemo.lean; };
const pingKnows = k => !!pingBook().knows[k];
/* Remember something new about Ping. True the first time. */
function pingLearn(k){ const b = pingBook(); if (b.knows[k]) return false; b.knows[k] = TODAY_YMD; saveQuest(); return true; }
const pingNick = () => careTotal() >= 10 ? nickFor(foundRows().map(r => r.category)) : '';
/* A thought in character: the main trait mostly, the second one once you're buddies. */
function selfCaption(last){ const me = pingMe(), t = careTotal() >= 10 && Math.random() < .35 ? me.also : me.main; return pickFrom(TEMPERS[t].caps, last); }

/* Counting repeats, so Ping can tease. Each kind rests for a while after it's been said. */
const noticed = { at:{}, said:{} };
function pingNotice(kind, count, within, act){
  const now = performance.now(), l = noticed.at[kind] = [...(noticed.at[kind] || []).filter(t => now - t < within), now];
  if (l.length < count || now - (noticed.said[kind] || -1e9) < 90000) return ''; noticed.said[kind] = now; noticed.at[kind] = [];
  if (act) pingDo(act, 1.8); const text = pickFrom(NOTICES[kind], cap.last); pingCaption(text, 4); return text;
}
const popupsSeen = {};
/* What Ping says about a place you open: a favorite, one you keep coming back to, or the usual. */
function pingPlaceSay(r){
  const id = resourceId(r), n = popupsSeen[id] = (popupsSeen[id] || 0) + 1, love = r.category === pingMe().kind;
  if (love) pingLearn('kind'); if (n === 3 || n > 3 && n % 4 === 0) return pickFrom(NOTICES.again, cap.last);
  return pickFrom(love ? KIND_LOVE[r.category] : PLACE_THOUGHTS[r.category] || [''], cap.last);
}
/* The favorite spot counts for less patience and gets a real reaction. */
function pingSpotTouched(zone){ if (zone !== pingMe().spot) return false; const first = pingLearn('spot'); if (first || Math.random() < .12) pingCaption(pickFrom(SPOT_SAY, cap.last), 3.5); pet.mind.over = Math.max(0, pet.mind.over - .012); return true; }

function pingFeed(t){
  const me = pingMe(), how = t.id === me.treat ? 'love' : t.id === me.meh ? 'meh' : 'fine'; if (how === 'love') pingLearn('treat'); if (how === 'meh') pingLearn('meh');
  pingDo('munch', 3); pingFloat(t.icon); if (how === 'love') pet.plan = [[PING_DANCES[Math.floor(Math.random() * PING_DANCES.length)], 2.5]]; else if (how === 'meh') pet.plan = [['shake', .7]];
  pingNoise(how === 'love' ? 'mrrp' : 'meow'); pingCaption(pickFrom(TREAT_SAY[how], cap.last), 4); pingCare();
}

/* ---- Page half: talking together ---- */
function showPingTalk(){
  const b = pingBook(), me = pingMe(), next = PING_ASKS.find(q => !(q.id in b.told));
  screen('Talk with Ping', 'Ask something, or answer one of mine. What you tell me stays in this browser.');
  const say = lines => { catSay(lines); questCard.scrollTop = 0; };
  if (next){
    fieldHead('Ping asks'); fieldNote(next.ask);
    row(...next.a.map(([label, reply], i) => miniButton(label, () => { b.told[next.id] = i; saveQuest(); showPingTalk(); say([{ t:reply, mood:'happy' }]); pingDo('happy', 1.6); })));
  } else { fieldHead('Ping asks'); fieldNote('You’ve answered everything. I know you pretty well now.'); }
  fieldHead('You ask');
  PING_VIEWS.forEach(v => questBody.appendChild(qButton('catlesson', `<span>${esc(v.q)}</span>`, () => say([{ t:v.t }, ...[me.main, me.also].filter(t => v[t]).slice(0, 1).map(t => ({ t:v[t], mood:'happy' }))]))));
  const n = Object.keys(b.told).length; row(...(n ? [miniButton('Forget my answers', () => { b.told = {}; saveQuest(); showPingTalk(); })] : []), miniButton('Back', showPing));
}
/* What happened on a day, read from the progress that's already saved. */
function diaryDay(day){
  const F = Q.field, on = o => Object.values(o).filter(v => (v && v.on || v) === day).length, f = FINDS.find(x => F.finds[x.id] === day);
  return { stamps:on(F.stamps), found:on(Q.found), puzzle:!!F.daily[day], find:f ? f.name.charAt(0).toLowerCase() + f.name.slice(1) : '', pets:F.pets[day] || 0 };
}
function showDiary(){
  const b = pingBook(); pingMe(); screen('Ping’s diary', 'Private. Unless you bring fish.'); let n = 0;
  for (let i = 0; i < 10; i++){ const day = daysBack(TODAY_YMD, i); if (i && b.born && day < b.born) break; n++;
    const p = fieldNote('', 'fieldlog'); p.innerHTML = `<b>${i === 0 ? 'Today' : i === 1 ? 'Yesterday' : esc(parseISO(day).toLocaleDateString('en-US', { weekday:'long', month:'short', day:'numeric' }))}</b><br>${esc(diaryLine(b.seed, day, diaryDay(day), pingNick()))}`; }
  if (n < 10) fieldNote('That’s as far back as it goes. Before that, I was a kitten.'); row(miniButton('Back', showPing));
}
/* The part of Ping's page that you fill in by getting to know each other. */
function showWho(){
  const me = pingMe(), buddy = careTotal() >= 10, m = TEMPERS[me.main], a = TEMPERS[me.also], nick = pingNick(), treat = id => TREATS.find(t => t.id === id), kind = CATEGORIES[me.kind];
  fieldHead('What you know about Ping');
  [[`${m.icon} ${m.name}`, m.line], buddy ? [`${a.icon} Also ${a.name.toLowerCase()}`, a.line] : ['❔ Another side', 'Shows once you’re buddies.'],
    pingKnows('spot') ? ['💚 Best spot', cap1(SPOT_NAMES[me.spot]) + '.'] : ['❔ Best spot', 'Try petting different places.'],
    pingKnows('treat') ? [`${treat(me.treat).icon} Favorite treat`, treat(me.treat).name + '.'] : ['❔ Favorite treat', 'Offer a few.'],
    ...(pingKnows('meh') ? [[`${treat(me.meh).icon} Not a fan of`, treat(me.meh).name + '. Eats it to be polite.']] : []),
    pingKnows('kind') ? ['📍 Favorite kind of place', (kind && kind.label || me.kind) + '.'] : ['❔ Favorite kind of place', 'Open some pins and watch.'],
    pingKnows('quirk') ? [`🌀 ${QUIRKS[me.quirk].name}`, QUIRKS[me.quirk].line] : ['❔ Odd habit', 'Keep an eye on Ping.'],
    ...(nick ? [['🏷️ Calls you', nick + '.']] : [])].forEach(([k, v]) => { const p = fieldNote(''); p.innerHTML = `<b>${esc(k)}:</b> ${esc(v)}`; });
}
selfWake();
