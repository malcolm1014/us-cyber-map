/* ============ PING, THE QUEST CAT ============
   Ping walks players through quest mode in click-through message boxes and
   teaches how the hacker community works: its history, its manners, and the
   real cons and groups near wherever the player is standing.
   Loaded before quest.js, which calls catSay(). The top half is plain data and
   text with no page access, so scripts/play-quests.js can test it.
   Rules for lessons: only things that are true and checkable, two or three
   short messages each, no more than CAT_MAX characters per message. */
const CAT_MAX = 210;
const CAT_SETS = { people:'Who’s who', manners:'Con manners', safe:'Stay out of trouble', join:'Getting involved' };
const isCon = r => r.category === 'con';
const about = (r, re) => re.test(r.name + ' ' + (r.notes || ''));
/* on(r): the kind of place that brings the lesson up. First match not yet learned wins. */
const CAT_LESSONS = [
  { id:'dcgroups', set:'people', title:'DEF CON groups', on:r => r.category === 'meetup' && /^DC\d|^DEFCON \d|DEF CON Group|^DCG/.test(r.name), say:[
    'This is a DEF CON group: a local club linked to the big con in Las Vegas. Most are named DC plus a phone area code, so the number often tells you where they are.',
    'New faces are normal here. Say hi, say what you’re curious about, and ask what people are working on. That’s the whole initiation.'] },
  { id:'2600', set:'people', title:'2600 meetings', on:r => /2600|\bHOPE\b/.test(r.name), say:[
    '2600 is a hacker magazine, in print since 1984. It’s named after a 2600 Hz tone that once let people control phone lines.',
    'Its meetings are usually on the first Friday of the month, somewhere public. There’s no fee, no sign-up, and nobody is excluded.'] },
  { id:'defcon', set:'people', title:'DEF CON', on:r => isCon(r) && /^DEF CON/.test(r.name), say:[
    'DEF CON started in Las Vegas in 1993. Jeff Moss, known as The Dark Tangent, planned it as a goodbye party for a friend. People asked for another, and it never stopped.',
    'The staff are called goons. If you’re lost, or something feels wrong, find a goon.',
    'Much of it happens in villages: rooms about one topic each, like locks, radio or cars. Pick two a day and don’t try to see everything.'] },
  { id:'bsides', set:'people', title:'BSides', on:r => isCon(r) && /b-?sides/i.test(r.name), say:[
    'BSides began in 2009, when talks that Black Hat had no room for were given in a rented house in Las Vegas instead. Think of the B-side of a record.',
    'Now local volunteers run them all over the world. Many are small, and cheap or free. I think they make great first cons.'] },
  { id:'owasp', set:'people', title:'OWASP chapters', on:r => /OWASP/.test(r.name), say:[
    'OWASP is a nonprofit about building safer software. Its best-known list is the OWASP Top 10, the most serious kinds of web app risk.',
    'You don’t have to be a member to come to a chapter meeting. If you write code, or want to, start here.'] },
  { id:'wicys', set:'people', title:'Groups that hold the door open', on:r => /WiCyS|women|girls|black|latin|hispanic|blind|veteran/i.test(r.name), say:[
    'Some groups exist because not everyone felt welcome in the room. WiCyS, Women in CyberSecurity, is a well-known one.',
    'Many welcome allies too. Read the group’s own page first, and go to listen.'] },
  { id:'ham', set:'people', title:'Ham radio', on:r => r.category === 'hamradio', say:[
    'Ham radio operators were taking gear apart long before computers, and the two crowds still overlap. DEF CON has even held license exams on site.',
    'In the US anyone may listen, but you need a license to transmit on the ham bands. The first one, Technician, is a 35-question test.',
    'Good manners on the air: listen before you talk, and give your call sign. “73” means best regards.'] },
  { id:'maker', set:'people', title:'Hackerspaces', on:r => r.category === 'maker', say:[
    'A makerspace or hackerspace is a shared workshop. Members split the rent and the tools, and some hold an open night for visitors. Check before you go.',
    'House rules: ask before you touch a project, get trained before you use a big machine, and leave the bench cleaner than you found it.'] },
  { id:'library', set:'join', title:'Start at the library', on:r => r.category === 'library', say:[
    'Never skip the library. Lots of them run 3D printers or teach classes, some lend tools, and a card is usually free if you live nearby.',
    'It’s also a quiet place to study for a certification. I nap there. Nobody minds.'] },
  { id:'club', set:'join', title:'Campus clubs', on:r => r.category === 'school' && !!r.clubUrl, say:[
    'This school has a student security club. You don’t need to be good yet. Clubs exist to teach people who aren’t.',
    'Not a student there? Ask first. Some clubs welcome visitors and some can’t. Times change every term, so check the club’s page.'] },
  { id:'cae', set:'join', title:'Paying for school', on:r => r.category === 'school', say:[
    'See “CAE” on a school? It stands for Center of Academic Excellence, a mark for schools whose cyber programs meet standards set by the NSA.',
    'Ask about CyberAICorps Scholarship for Service. It was called CyberCorps until 2026. It can pay for a degree, for US citizens and permanent residents.',
    'The deal: you work in government afterward for at least as long as you were funded. If you don’t, you may have to pay it back. Read the terms first.'] },
  { id:'ctf', set:'join', title:'Capture the flag', on:r => r.category === 'ctf' || (r.topics || []).includes('ctf'), say:[
    'Capture the flag, or CTF, is a hacking game. You solve puzzles to find hidden bits of text called flags, and each one scores points.',
    'Jeopardy style means picking puzzles off a board. Attack-defense means guarding your own server while you go after everyone else’s.',
    'New to it? picoCTF is free and made for beginners. Sitting with a team and solving nothing still counts as a good day.'] },
  { id:'ctfrules', set:'manners', title:'CTF manners', on:r => r.category === 'ctf' || (r.topics || []).includes('ctf'), say:[
    'Attack the puzzles, never the scoreboard, the network or other players, unless the rules say you can.',
    'Don’t share flags or answers while the game is running. When it ends, publish how you solved it, if the rules allow. Those write-ups are how everyone learns.'] },
  { id:'certs', set:'join', title:'Certifications', on:r => r.category === 'testing', say:[
    'Certifications open doors, mostly for first jobs. CompTIA Security+ is a common starting point.',
    'Skip any site selling real exam questions. It’s cheating, and it can cost you the certification. Ask a local group who has a study circle.'] },
  { id:'locks', set:'manners', title:'Lockpicking', on:r => (r.topics || []).includes('physical') || about(r, /lock ?pick/i), say:[
    'Many cons have a table of practice locks. Sit down and someone will teach you. Lots of people open their first one within minutes.',
    'The rule everyone follows: only pick locks you own, or have permission to pick. And never practice on a lock that’s in use, even your own front door.'] },
  { id:'social', set:'safe', title:'Social engineering', on:r => (r.topics || []).includes('socialengineering'), say:[
    'Social engineering is hacking people: getting someone to hand over a password or hold a door. Some cons turn it into a contest, with strict rules.',
    'The defense is simple and a bit awkward: slow down, and check through a number or address you already trust.'] },
  { id:'speak', set:'join', title:'Give a talk', on:r => isCon(r) && !!r.cfpUrl && (!r.cfpDeadline || r.cfpDeadline >= TODAY_YMD), say:[
    'CFP means call for papers, but really it’s a call for talks. You send in an idea, and volunteers choose.',
    '“Here’s how I got it wrong” makes a fine first talk. Practice it at a local meetup. Look for “CFP open” on this map to see who’s taking ideas.'] },
  { id:'firstcon', set:'manners', title:'Your first con', on:isCon, say:[
    'First con? Remember 3-2-1. Every day: at least three hours of sleep, two meals and one shower. Your neighbors care most about the one.',
    'The best part is often the hallway track: the talks between the talks. Leave gaps in your schedule for it.',
    'Come alone if you have to. “What brought you here?” works on everybody.'] },
  { id:'photos', set:'manners', title:'Photos and names', on:isCon, say:[
    'Ask before you take a photo with people in it. Plenty of folks here keep work, home and hobby apart, and a photo can join them up.',
    'Lots of people use a handle, a nickname they chose. Use it. Don’t push for a real name or an employer.'] },
  { id:'conduct', set:'manners', title:'Look after each other', on:isCon, say:[
    'Most cons publish a code of conduct. Read it before you go. The short version: no means no, and nobody has to explain why.',
    'If something goes wrong for you or someone near you, tell staff. It’s their job, and you aren’t making a fuss.'] },
  { id:'devices', set:'safe', title:'Your phone at a con', on:isCon, say:[
    'Before a con: install updates, back up, and turn off Wi-Fi and Bluetooth when you aren’t using them.',
    'DEF CON has a Wall of Sheep. It shows logins that people sent over the network without encryption. It’s a lesson, not a prize. Don’t be the sheep.'] },
  { id:'volunteer', set:'join', title:'Volunteer', on:isCon, say:[
    'Short on money, or shy? Volunteer. Many cons give helpers a free ticket, and handing out badges is the easiest way to meet everybody.',
    'Email the organizers a couple of months ahead, and ask what helpers get. Some give the ticket free, and some pay you back for it.'] },
  { id:'word', set:'people', title:'The word “hacker”', on:r => r.category === 'meetup' || r.category === 'youth', say:[
    'About the word: at MIT around 1960, a “hack” was a clever bit of engineering. People here still mean it that way.',
    'A hacker is someone who can’t leave a thing alone until they know how it works. Like me with a closed door.'] },
  { id:'permission', set:'safe', title:'The one big rule', on:() => true, say:[
    'One rule matters more than the rest: permission. Only test systems you own, or that the owner has clearly said you may test.',
    'In the US, getting into a computer without permission can be a federal crime, even if you break nothing and only wanted to look.',
    'Want to practice for real? CTFs, home labs and bug bounty programs give you legal targets. Stay inside what they list.'] },
  { id:'disclose', set:'safe', title:'If you find a bug', on:() => true, say:[
    'Say you find a real security hole. Stop there. Don’t dig through the data, and don’t share any you saw. Write down what you did.',
    'Tell the owner privately, and give them time to fix it before you say anything in public. That’s called coordinated disclosure.',
    'Look for a “report a vulnerability” page or a security.txt file. No reply? CERT/CC takes reports at kb.cert.org, though it can’t answer them all. Someone at your local group may have been through it, too.'] },
  { id:'listen', set:'manners', title:'Your first meetup', on:() => true, say:[
    'First meetup? Get there a little early, when it’s quiet. Tell whoever’s setting up that you’re new.',
    'Nobody expects you to know everything. “I don’t know, show me” is the most respected sentence in the room.'] },
];
const lessonById = new Map(CAT_LESSONS.map(l => [l.id, l]));
const lessonsLearned = () => CAT_LESSONS.filter(l => Q.cat.learned[l.id]);
/* The next lesson this place brings up, or null once they are all learned. */
const lessonFor = r => CAT_LESSONS.find(l => !Q.cat.learned[l.id] && l.on(r)) || null;
/* A lesson as message lines; the last line carries the id, so reading to the end is what counts. */
/* Where each lesson was checked, December 2026. Lessons without a link are friendly advice, not facts. */
const LESSON_SOURCES = {
  'dcgroups':'https://buttondown.com/dcgroups/archive/def-con-groups-update-area-code-naming/',
  'defcon':'https://en.wikipedia.org/wiki/DEF_CON',
  'bsides':'https://en.wikipedia.org/wiki/Security_BSides',
  'owasp':'https://owasp.org/about/',
  'wicys':'https://www.wicys.org/about/',
  'ham':'https://www.arrl.org/getting-licensed',
  'maker':'https://en.wikipedia.org/wiki/Hackerspace',
  'library':'https://americanlibrariesmagazine.org/2025/03/03/green-lending',
  'cae':'https://www.nsf.gov/edu/updates/nsf-launches-ai-cybersecurity-education-solicitation',
  'ctf':'https://ctftime.org/ctf-wtf/',
  'ctfrules':'https://ctf.uscybergames.com/rules',
  'certs':'https://www.comptia.org/en-us/resources/test-policies/unauthorized-training-materials/',
  'locks':'https://en.wikipedia.org/wiki/Locksport',
  'social':'https://www.se.community/',
  'firstcon':'https://www.csoonline.com/article/2124194/security-industry-3-tips-to-get-the-most-out-of-black-hat-defcon.html',
  'photos':'https://defcon.org/html/defcon-21/dc-21-press.html',
  'devices':'https://www.wallofsheep.com/pages/wall-of-sheep',
  'volunteer':'https://bsidessf.org/a/2023/volunteer',
  'word':'https://en.wikipedia.org/wiki/Hacker',
  'permission':'https://www.law.cornell.edu/uscode/text/18/1030',
  'disclose':'https://www.cisa.gov/vulnerability-disclosure-policy-template',
  '2600':'https://www.2600.com/meetings/guidelines.html',
};
/* Put the link for one lesson at the top of the page. */
function lessonSource(id){
  document.getElementById('lessonsrc')?.remove(); const url = LESSON_SOURCES[id]; if (!url) return;
  const p = document.createElement('p'), a = document.createElement('a'); p.id = 'lessonsrc'; a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.style.color = 'var(--accent)'; a.textContent = `Source: ${new URL(url).hostname.replace(/^www\./, '')} ↗`; p.appendChild(a); questBody.prepend(p);
}
const lessonLines = l => l.say.map((t, i) => i === l.say.length - 1 ? { t, lesson:l.id } : { t });

/* What is really around a point: the next con, the closest regular meetup and the closest club night. */
const upcomingCons = () => RESOURCES.filter(r => isCon(r) && r.next && !isPast(r) && !isVague(r));
function localScene(from, skip){
  const hide = new Set(skip || []), by = (a, b) => a.d - b.d;
  const near = (list, max) => list.filter(r => !hide.has(r)).map(r => ({ r, d:milesTo(from, r) })).filter(o => o.d <= max).sort(by);
  const cons = near(upcomingCons(), 250), soon = cons.filter(o => o.d <= 120).sort((a, b) => a.r.next.localeCompare(b.r.next));
  const meets = near(RESOURCES.filter(r => r.category === 'meetup' && !isVague(r) && !looksInactive(r)
    && /\b(mon|tues|wednes|thurs|fri|satur|sun)day/i.test(r.when || '') && r.when.length < 90), 90);
  return { con:soon[0] || cons[0] || null, more:soon.length > 1 ? soon[1] : null, meet:meets[0] || null };
}
const milesAway = d => d < 5 ? 'right nearby' : `about ${Math.round(d)} miles away`;
/* City names such as "FL" or "Cleveland/Akron, OH" read badly mid-sentence, so keep the plain ones. */
const cityOf = r => /^[^/(]+, [A-Z]{2}$/.test(r.city) ? r.city : stateName(r.st);
function localLines(from, skip){
  const s = localScene(from, skip), out = [];
  if (s.con) out.push({ t:`Closest con I can smell: ${s.con.r.name} in ${cityOf(s.con.r)}, ${fmtDates(s.con.r)}. That’s ${milesAway(s.con.d)}.`, place:s.con.r });
  if (s.more) out.push({ t:`Then there’s ${s.more.r.name}, ${fmtDates(s.more.r)}, ${milesAway(s.more.d)}. Two cons, one season. Not bad.`, place:s.more.r });
  if (s.meet) out.push({ t:`Can’t wait for a con? ${s.meet.r.name} is ${milesAway(s.meet.d)}. The map says: ${s.meet.r.when.replace(/\.$/, '')}. Check their page before you go.`, place:s.meet.r });
  if (!out.length) out.push({ t:'It’s quiet around here: no dated con within 250 miles and no regular meetup within 90. Somebody has to start one. Online CTFs work from anywhere, too.' });
  return out.map(o => o.t.length > CAT_MAX ? { ...o, t:o.t.slice(0, o.t.lastIndexOf(' ', CAT_MAX - 1)) + '…' } : o);
}
/* Said the first time a run crosses into a state. */
function stateLine(r){
  const cons = upcomingCons().filter(x => x.st === r.st).length, meets = RESOURCES.filter(x => x.st === r.st && x.category === 'meetup').length;
  const bits = [cons && plural(cons, 'con') + ' with a date set', meets && plural(meets, 'local group')].filter(Boolean);
  return { t:`New ground: ${stateName(r.st)}. ` + (bits.length ? `This map knows ${bits.join(' and ')} here.` : 'Not much on the map here yet, so anything you find counts.') };
}
const CAT_QUIPS = {
  con:'Another con. Drink some water, wear the badge, talk to a stranger.', meetup:'Local groups are where most people really start.', school:'Campus. Good vending machines. I’ve checked.',
  maker:'I am not allowed near the laser cutter any more.', library:'Quiet, warm, free. Ten out of ten.', ctf:'Flags! I only knock them off tables.', hamradio:'CQ, CQ, this is a cat.',
  testing:'Sharp pencils. Well, sharp claws.' };
/* What Ping says when a door opens: a new state, then one lesson, or a quip once the lessons run out. */
function doorLines(r, newState){
  const l = lessonFor(r), out = newState ? [stateLine(r)] : [];
  return out.concat(l ? lessonLines(l) : [{ t:CAT_QUIPS[r.category] || 'Never been in this one. Sniff around.' }]);
}
const CAT_TALK = {
  welcome:[
    { t:'Hey. Down here. I’m Ping, and I’m a cat, and I know every door on this map.' },
    { t:'Here’s the game. You pick a quest, then choose between three doors. Behind each door is a real place: a con, a club, a campus, a workshop.' },
    { t:'I’ll come with you. When we find something, I’ll tell you how this community works and how to walk in like you belong. You do, by the way.' },
    { t:'Tap my messages to keep going, or skip me if you’re in a hurry. Pick a quest!' } ],
  style:[{ t:'What do you like doing? There’s no wrong answer. It only changes which doors I sniff out for you.' }],
  place:[{ t:'Where are we starting? Somewhere near home is best. Then you can go to these places for real.' }],
  doors:[
    { t:'Three doors. Each one shows what kind of place it is, how far away, and one clue. Names stay hidden until you open it.' },
    { t:'“Your style” leans toward what you like. “Wild card” is far away and probably strange. I always pick the wild card.' } ],
  field:[
    { t:'You want to go outside? Me too. This part of the game happens in the real world.' },
    { t:'Go to a real place and check in. Landmarks hide behind riddles, and each one belongs to a collection. Finish the collection for a big bonus.' },
    { t:'No trip planned? Solve my missing badge mystery, crack a cipher, or go talk to someone. That counts. Most of this community is just people talking.' },
    { t:'My rules: stay on public ground, ask before taking someone’s photo, and never play while driving. I’m a cat, so I nap in the back.' } ],
  signal:[
    { t:'I have a friend named Pong. He’s a carrier pigeon. We used to send messages back and forth. You can guess how that got its name.', mood:'happy' },
    { t:'He left with one last message and never landed. I found six places he might have stopped. He drops feathers when he’s nervous.' },
    { t:'Go to a place that fits, check in, and solve what he left there. Any order. Bring a friend, and tell someone where you’re going.' } ],
  finish:[
    { t:'We made it! Those were all real places, and you can walk into most of them.' },
    { t:'So here’s your real quest: pick one, put a date on the calendar, and go once. Nobody feels ready. Go anyway.' } ],
};

/* ---- Page half: drawing Ping and the message box ---- */
const catPrefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function catSvg(mood){
  const eyes = mood === 'happy'
    ? '<path d="M19 34q5-6 10 0M35 34q5-6 10 0" fill="none" stroke="#3EE08F" stroke-width="2.6" stroke-linecap="round"/>'
    : '<g class="cat-eyes"><ellipse cx="24" cy="33" rx="5.4" ry="6" fill="#3EE08F"/><ellipse cx="40" cy="33" rx="5.4" ry="6" fill="#3EE08F"/><ellipse cx="24" cy="33" rx="1.7" ry="4.6" fill="#070B12"/><ellipse cx="40" cy="33" rx="1.7" ry="4.6" fill="#070B12"/></g>';
  return `<svg class="cat" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M10 27 11 6l14 10a26 26 0 0 1 14 0L53 6l1 21a21 21 0 0 1 2 9c0 12-10 19-24 19S8 48 8 36a21 21 0 0 1 2-9z" fill="#6E7F9B"/>
    <path d="M14.5 20 15 12l7 5zM49.5 20 49 12l-7 5z" fill="#E9A8B4"/>
    <path d="M32 16v7M26 17l1.5 5M38 17l-1.5 5" stroke="#4A5872" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="32" cy="45" rx="10" ry="7" fill="#C9D3E2"/>${eyes}
    <path d="M29.5 40h5L32 43z" fill="#E9A8B4"/><path class="cat-mouth" d="M32 43v2q-3 3-5.5 1M32 45q3 3 5.5 1" fill="none" stroke="#2A3548" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M19 43 7 41M19 46 8 48M45 43l12-2M45 46l11 2" stroke="#C9D3E2" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M17 54q15 7 30 0" fill="none" stroke="#3EE08F" stroke-width="3.4" stroke-linecap="round"/><circle cx="32" cy="59" r="3.6" fill="#FFC53D"/></svg>`;
}
/* Shows lines one at a time at the top of the quest card.
   opts.hold hides the rest of the card until the talk is over (or skipped);
   opts.then runs at the end. */
function catSay(lines, opts){
  const o = opts || {}, old = questBody.querySelector('.catbox');
  if (old) old.remove();
  if (!lines.length) return;
  const box = document.createElement('div'); box.className = 'catbox'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Messages from Ping the cat');
  box.innerHTML = `<div class="catface"></div><div class="catmsg"><b>Ping</b><p aria-live="polite"></p></div><div class="catnav"><span class="catcount"></span></div>`;
  const face = box.querySelector('.catface'), text = box.querySelector('p'), nav = box.querySelector('.catnav'), count = box.querySelector('.catcount');
  const list = lines.slice(); let i = 0;
  const finish = () => { questBody.classList.remove('cat-hold'); box.remove(); if (o.then) o.then(); };
  const back = miniButton('Back', () => { if (i){ i--; show(); } });
  const look = miniButton('Show me', () => { if (list[i].place) openResource(list[i].place); });
  const skip = miniButton('Skip', () => { finish(); document.getElementById('questTitle').focus({ preventScroll:true }); });
  const next = miniButton('Next', () => {
    const l = list[i];
    if (l.lesson && !Q.cat.learned[l.lesson]) list.splice(i + 1, 0, ...learnLesson(l.lesson));
    if (i === list.length - 1){ finish(); document.getElementById('questTitle').focus({ preventScroll:true }); return; }
    i++; show();
  });
  next.classList.add('primary');
  nav.append(look, back, skip, next);
  function show(){
    const l = list[i], last = i === list.length - 1;
    face.innerHTML = catSvg(l.mood || (last ? 'happy' : ''));
    text.textContent = l.t;
    count.textContent = list.length > 1 ? `${i + 1} of ${list.length}` : '';
    back.hidden = !i; skip.hidden = last; look.hidden = !l.place;
    next.textContent = last ? 'Got it' : 'Next';
    if (!catPrefersStill()){ box.classList.remove('talk'); void box.offsetWidth; box.classList.add('talk'); }
  }
  /* The whole message box is a target too, for thumbs. The Next button covers the keyboard. */
  box.querySelector('.catmsg').onclick = () => next.click();
  face.onclick = () => next.click();
  questBody.prepend(box);
  questBody.classList.toggle('cat-hold', !!o.hold);
  show();
}
/* Marks a lesson learned and returns any extra lines, such as a new badge. */
function learnLesson(id){
  const had = BADGES.filter(b => b.ok(foundRows()));
  Q.cat.learned[id] = TODAY_YMD; saveQuest(); renderLogbook();
  document.getElementById('questScore').textContent = scoreLine();
  return BADGES.filter(b => b.ok(foundRows()) && !had.includes(b)).map(b => ({ t:`${b.icon} You earned a badge: ${b.name}. I helped.`, mood:'happy' }));
}
/* Lines said once per browser, such as how doors work. */
function catOnce(key, opts){
  if (Q.cat.quiet || Q.cat.said[key]) return false;
  Q.cat.said[key] = 1; saveQuest(); catSay(CAT_TALK[key], opts); return true;
}
/* Ask Ping: every lesson, what is nearby, and the rules again. */
function askPing(){
  const run = Q.run && Q.run.from ? Q.run : null, back = () => run ? showStep() : pickQuest();
  const here = run && run.stops.length ? byId.get(run.stops[run.stops.length - 1]) : run ? run.from : suggestLoc;
  screen('Ping’s lessons', `${lessonsLearned().length} of ${CAT_LESSONS.length} lessons learned. Each new one is worth ${LESSON_POINTS} points.`);
  const top = [primary(miniButton('❓ Ask in your own words', () => showAsk()))];
  if (here) top.push(miniButton('What’s near here?', () => { catSay(localLines(here, [here])); questCard.scrollTop = 0; }));
  top.push(miniButton('How do I play?', () => { catSay([...CAT_TALK.welcome.slice(1, 3), ...CAT_TALK.doors]); questCard.scrollTop = 0; }),
    miniButton('Tour the map', () => greet(true)), ...(Q.cat.said.no3d ? [miniButton('Bring back 3D Ping', () => { pingShow(true); askPing(); })] : []), ...(Q.cat.said.nohello ? [miniButton('Greet me again', () => { delete Q.cat.said.nohello; saveQuest(); askPing(); })] : []),
    miniButton(Q.cat.quiet ? 'Let Ping talk' : 'Hush, Ping', () => { Q.cat.quiet = !Q.cat.quiet; saveQuest(); askPing(); }), miniButton('Back to the quest', back));
  row(...top);
  Object.keys(CAT_SETS).forEach(set => {
    const h = document.createElement('h3'); h.className = 'cathead'; h.textContent = CAT_SETS[set]; questBody.appendChild(h);
    CAT_LESSONS.filter(l => l.set === set).forEach(l => {
      const got = !!Q.cat.learned[l.id];
      questBody.appendChild(qButton('catlesson' + (got ? ' got' : ''), `<span>${esc(l.title)}</span><span>${got ? '✓ Learned' : 'New'}</span>`, () => { catSay(lessonLines(l), { then:() => { if (!got){ askPing(); lessonSource(l.id); } } }); lessonSource(l.id); questCard.scrollTop = 0; }));
    });
  });
}
