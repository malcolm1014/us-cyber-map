/* The journey: what happens before, during and after a visit. Plan a day and invite someone, look closer once
   you're there, break the ice, keep in touch, and read it all back as your story.
   Everything stays in this browser. An invitation is plain text the player sends themselves, and it never
   holds a location, a person's name or a note. Loaded after conday.js and before backup.js.
   Ids are saved: don't rename them. */
const MOMENT_POINTS = 25, TOUCH_POINTS = 40;

/* Two things to look for, by landmark collection or kind of place. True anywhere of that kind, so they never go stale. */
const LOOKS = {
  code:['Find something here that was meant to stay secret. Who was it hidden from?', 'Look for a word, a number or a pattern that most people walk past.'],
  computing:['Find the oldest thing here. What do we use for that job today?', 'Look for signs of wear. Whose hands did that?'],
  net:['Millions of messages depend on places like this. What on the outside gives it away?', 'Watch the people walking by. How many know what happened here?'],
  signals:['Look up. Find an antenna, a wire or a tower. Who might be on the other end?', 'Stand still and listen for a minute. What do you hear?'],
  vegas:['Count the screens you can see from one spot.', 'Find one thing here that isn’t trying to sell you something.'],
  play:['Which game or toy here would you teach to a friend?', 'Watch someone play. What makes them smile?'],
  space:['Find the smallest part you can see. Someone had to get that exactly right.', 'Stand next to the biggest thing here. How does it make you feel?'],
  coldwar:['Find something ordinary, like a chair or a phone. Who used it, and what were they thinking about?', 'What were people here afraid of? What are we afraid of now?'],
  ideas:['Find a name on a sign. What did that person have to believe before anyone agreed?', 'What’s one question you’d ask the person who started this?'],
  odd:['Somebody decided to make this. What’s your best guess at why?', 'Find the strangest detail, the one you’d never think to photograph.'],
  air:['Watch the travelers. Who stops to look, and who rushes past?', 'Walk all the way around it, if you can. What changes?'],
  wings:['Find where the pilot sat. What could they see from there?', 'Look for a patch, a painted name or a repair. There’s a story in it.'],
  ships:['Find where people slept or ate. Could you live there for a month?', 'Put your hand on a rail, if it’s allowed. How many people held on right there?'],
  science:['Try something twice. What did you change the second time?', 'Find an exhibit that surprises you. Can you explain it to someone else?'],
  giant:['Stand where you feel smallest. What do you notice from there?', 'Look for the seams. How did they put it together?'],
  screen:['Find the angle from the movie or show. What did the camera leave out?', 'Who lives or works here now? What do they think of all the visitors?'],
  cats:['Find a cat, or a sign that one was here.', 'Who looks after this place? What do you think they love about it?'],
  art:['Step close enough to see how it was made. Then step back. What changed?', 'Pick one piece. What would you name it?'],
  con:['Find the person who looks most excited. What are they talking about?', 'Look for something handmade: a badge, a costume, a sign.'],
  meetup:['Who made you feel welcome? What did they do?', 'What does this group laugh about?'],
  hamradio:['Ask what the farthest contact was. Then ask how they did it.', 'Find a piece of gear that someone built by hand.'],
  maker:['Find a project that isn’t finished. What problem is it stuck on?', 'Which tool here would you like to learn first?'],
  school:['Find a poster or a flyer for something you’ve never tried.', 'What would you study here if grades didn’t matter?'],
  library:['Ask what people can borrow besides books.', 'Find a shelf you’d never visit. Take down one book and read a page.'],
  any:['Find one detail that a hurried visitor would miss.', 'What does this place care about? How can you tell?'],
};
const WONDERS = ['Who was here before you? Imagine one of them.', 'What would you ask the person who made this place?', 'What will this place look like in 50 years?', 'What does this remind you of?', 'If you could change one thing here, what would it be?', 'What did you expect? What did you get instead?'];
const SHARES = ['Tell one person about it today, out loud.', 'Think of someone who’d love this place. Tell them so.', 'Ask someone nearby what they like about it.', 'Offer to take a photo for someone else.', 'Thank somebody who works here.', 'Pick the one detail you’ll tell at dinner.'];
const COMPANY = [{ icon:'🧍', name:'Just me' }, { icon:'👫', name:'A friend' }, { icon:'👪', name:'Family' }, { icon:'👋', name:'Someone I just met' }];

const landmarkOf = id => id.startsWith('lm:') ? LANDMARKS.find(l => 'lm:' + l.id === id) : undefined;
const placeOf = id => landmarkOf(id) || byId.get(id);
/* The same place always asks the same three things, so going back feels familiar. */
function promptsFor(id){
  const l = landmarkOf(id), r = byId.get(id), rnd = seeded('look ' + id), from = list => list[Math.floor(rnd() * list.length)];
  return [{ icon:'👀', name:'Look', text:from(LOOKS[l ? l.set : r && r.category] || LOOKS.any) }, { icon:'💭', name:'Wonder', text:from(WONDERS) }, { icon:'🗣️', name:'Share', text:from(SHARES) }];
}

/* One small promise after a good conversation. `days` is a gentle nudge, not a deadline. */
const FOLLOWUPS = [
  { id:'thanks', icon:'🙏', name:'Say thank you', days:2, say:'Hi! It was really good to meet you. Thank you for telling me about ___. It stuck with me.' },
  { id:'send', icon:'🔗', name:'Send them something useful', days:3, say:'Hi! After we talked about ___, I found this and thought of you: ___' },
  { id:'tried', icon:'🔧', name:'Tell them you tried it', days:14, say:'Hi! I tried what you told me about ___. Here’s how it went: ___' },
  { id:'meet', icon:'☕', name:'Meet up again', days:14, say:'Hi! I liked talking with you. I’m going to ___ on ___. Do you want to come?' },
  { id:'intro', icon:'🤝', name:'Introduce them to someone', days:14, say:'Hi! You two should meet. You both care about ___. I’ll let you take it from here.' },
];
const followOf = p => p.next && FOLLOWUPS.find(f => f.id === p.next.what);
const openTouches = () => Q.field.people.filter(p => followOf(p) && !p.next.done).sort((a, b) => a.next.by < b.next.by ? -1 : a.next.by > b.next.by ? 1 : 0);
const touchesDone = () => Q.field.people.filter(p => p.next && p.next.done);
const dayPlus = (ymd, n) => new Date(Date.parse(ymd + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const niceDay = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', timeZone:'UTC' });
const nextSaturday = ymd => dayPlus(ymd, ((6 - new Date(ymd + 'T00:00:00Z').getUTCDay()) + 7) % 7 || 7);

/* Questions that open a conversation. Each has a follow-up, because the second question is where it gets good. */
const ICE = {
  con:{ icon:'🎟️', name:'At a con', cards:[
    ['What are you hoping to see today?', 'What got you interested in that?'], ['Is this your first time here?', 'What should I not miss?'], ['What’s the best talk you’ve seen so far?', 'What will you do with it on Monday?'],
    ['Did you make that badge, or find it?', 'What was the hardest part?'], ['Which village would you send a beginner to?', 'Will you show me where it is?'], ['How did you hear about this con?', 'Who would you bring next year?'] ] },
  club:{ icon:'🛠️', name:'At a club or meetup', cards:[
    ['How long have you been coming here?', 'What made you come back the second time?'], ['What are you working on right now?', 'Where are you stuck?'], ['What do you wish you’d known when you started?', 'How did you find out?'],
    ['Who here should I meet?', 'What do they know a lot about?'], ['What’s the most fun you’ve had with this group?', 'Is something like that coming up?'], ['Does the group need help with anything?', 'Could I do a small part of it?'] ] },
  place:{ icon:'🗿', name:'At a landmark', cards:[
    ['Have you been here before?', 'What changed since then?'], ['Did you come here just for this?', 'What else have you gone out of your way to see?'], ['What do you think it’s for?', 'What makes you say that?'],
    ['Do you live near here?', 'What do visitors always miss?'], ['Would you like me to take your photo?', 'Where are you headed next?'], ['What’s the strangest place you’ve ever visited?', 'Would you go back?'] ] },
  pair:{ icon:'💛', name:'With someone you came with', cards:[
    ['What’s something you’re good at that people don’t notice?', 'Who taught you?'], ['When did you last change your mind about something big?', 'What did it?'], ['What did you love when you were ten?', 'Where did it go?'],
    ['Who helped you when they didn’t have to?', 'Have you told them?'], ['What would you learn if you couldn’t fail?', 'What’s the first small step?'], ['What’s one place we should go together?', 'When?'] ] },
};

/* Links carry a code, because an id like “sphere” would give the answer away. */
const riddleCode = l => seedOf("riddle " + l.id).toString(36);
/* A riddle is the invitation: it says what we're doing without giving the answer away. */
function inviteText(id, on, link){
  const l = landmarkOf(id), r = byId.get(id), day = on ? ` How about ${niceDay(on)}?` : '';
  if (l) return `Want to solve a mystery with me? Here’s the riddle: “${l.clue}” It’s a real place in ${l.city}.${day} Take a guess before we go: ${link}?lm=${riddleCode(l)}`;
  return `Want to go to ${r.name} with me? It’s in ${r.city}.${day} ${r.url || link}`;
}
const linkedLandmark = search => { const id = new URLSearchParams(search).get('lm'); return id ? LANDMARKS.find(l => riddleCode(l) === id) : undefined; };
/* Plans are a place and a day. A plan is kept when that place is stamped on that day. */
const planKept = id => !!Q.field.stamps[id] && Q.field.stamps[id].on === Q.field.plans[id];
const openPlans = () => Object.keys(Q.field.plans).filter(id => placeOf(id) && !Q.field.stamps[id]).sort((a, b) => Q.field.plans[a] < Q.field.plans[b] ? -1 : Q.field.plans[a] > Q.field.plans[b] ? 1 : 0);
/* A riddle stays a riddle until it's solved. */
const planName = id => { const l = landmarkOf(id), r = byId.get(id); return l ? (Q.field.stamps[id] ? l.name : 'Mystery in ' + l.city) : r ? r.name : 'A place no longer on the map'; };

const momentsKept = () => Object.keys(Q.field.moments).filter(id => Q.field.stamps[id]);
const journeyPoints = () => momentsKept().length * MOMENT_POINTS + touchesDone().length * TOUCH_POINTS;

/* Everything worth remembering, newest first. */
function storyLines(){
  const F = Q.field, out = [];
  Object.entries(F.stamps).forEach(([id, s]) => { const m = F.moments[id] || {}, p = placeOf(id); if (p) out.push({ on:s.on, icon:landmarkOf(id) ? '🗿' : p.category === 'con' ? '🎟️' : '📍', text:p.name + (m.with ? `, with ${['', 'a friend', 'family', 'someone new'][m.with]}` : ''), note:m.note || '', id }); });
  F.people.forEach(p => { const k = PEOPLE.find(x => x.id === p.kind); out.push({ on:p.on, icon:k ? k.icon : '💬', text:'Talked with ' + (p.who || (k ? k.name[0].toLowerCase() + k.name.slice(1) : 'someone')), note:p.learned }); if (p.next && p.next.done) out.push({ on:p.next.done, icon:'💛', text:'Kept in touch with ' + (p.who || 'someone you met'), note:'' }); });
  SERIES.forEach(s => { const end = F.cases[s.cases[s.cases.length - 1].id]; if (end) out.push({ on:end, icon:s.icon, text:'Solved ' + s.name, note:'' }); });
  ROLES.forEach(s => Object.keys(s.ends).filter(e => endFound(s, e)).forEach(e => out.push({ on:roleSave().ends[endKey(s, e)], icon:s.icon, text:`Played ${s.name}: ${s.ends[e].name}`, note:'' })));
  return out.sort((a, b) => a.on < b.on ? 1 : a.on > b.on ? -1 : 0);
}
/* What Ping says when you come back. Only one, and never a scolding. */
function journeyHello(today){
  const id = openPlans().find(x => Q.field.plans[x] >= today && Q.field.plans[x] <= dayPlus(today, 2));
  if (id) return `${Q.field.plans[id] === today ? 'Today’s the day' : 'Almost time'}! You planned a trip: ${planName(id)}. Check the hours before you leave.`.slice(0, 210);
  const p = openTouches().find(x => x.next.by <= today);
  return p ? `Remember ${p.who || 'that good conversation'}? You wanted to follow up: ${followOf(p).name.toLowerCase()}. It only takes a minute.` : '';
}

MISSIONS[1].push({ id:'touch', text:'Keep in touch with someone you met', goal:1, n:() => thisWeek(touchesDone().map(p => p.next.done)), can:() => Q.field.people.length > 0 });
MISSIONS[2].push({ id:'moment', text:'Look closer at a place, and write what you noticed', goal:1, n:() => thisWeek(Q.field.moments) });
FIELD_BADGES.push(
  { icon:'👀', name:'Eyes open', how:'Look closer at 5 places', ok:() => momentsKept().length >= 5 },
  { icon:'👫', name:'Better together', how:'Visit a place with someone', ok:() => momentsKept().some(id => Q.field.moments[id].with > 0) },
  { icon:'📆', name:'Made it happen', how:'Plan a day out, then go on that day', ok:() => Object.keys(Q.field.plans).some(planKept) },
  { icon:'💛', name:'Good as your word', how:'Keep in touch with 3 people', ok:() => touchesDone().length >= 3 });

/* ---- Page half ---- */
const siteLink = () => location.origin + location.pathname;
/* Share on a phone, copy on a computer. `out` is the text box to fall back on. */
async function sendText(text, msg, out){
  try { if (navigator.share && isMobile()) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); msg.textContent = 'Copied. Paste it into a message.'; } }
  catch(e){ if (e.name === 'AbortError') return; out.readOnly = false; out.focus(); out.select(); msg.textContent = 'Copy the text above.'; }
}
const lookCard = p => { const d = document.createElement('div'); d.className = 'look'; d.innerHTML = `<span aria-hidden="true">${p.icon}</span><span><b>${esc(p.name)}</b> ${esc(p.text)}</span>`; questBody.appendChild(d); };

/* ---- Look closer ---- */
function showMoment(id){
  const m = Q.field.moments[id] || {}; let company = m.with || 0;
  screen('Look closer', planName(id) + '. Put the phone down for two minutes first. Then come back and write one thing.');
  promptsFor(id).forEach(lookCard);
  const note = field('What did you notice?', 280, 'textarea'), msg = fieldNote('Only you can see this. It goes in your story.'); note.value = m.note || '';
  fieldHead('Who came along?');
  const picks = COMPANY.map((c, i) => miniButton(c.icon + ' ' + c.name, () => { company = i; mark(); })), mark = () => picks.forEach((b, i) => { b.classList.toggle('primary', i === company); b.setAttribute('aria-pressed', i === company); });
  row(...picks); mark();
  row(primary(miniButton(m.note ? 'Save' : `Save · +${MOMENT_POINTS}`, () => {
    const text = note.value.trim(); if (text.length < 10){ msg.className = 'fieldmsg'; msg.textContent = 'Write a few words about what you noticed first.'; note.focus(); return; }
    const got = earn(() => { Q.field.moments[id] = { on:m.on || TODAY_YMD, note:text, ...(company ? { with:company } : {}) }; }); showStamp(id, got, 'Saved to your story.');
  })), miniButton('💛 A question for both of you', () => showIce('pair')), miniButton('Back', () => showStamp(id)));
}
/* Shown under every stamp. */
function offerMoment(id){
  const m = Q.field.moments[id], r = byId.get(id);
  fieldHead('Make it count');
  if (m) fieldNote(`“${m.note}”`, 'fieldlog');
  fieldRow('👀 Look closer', m ? '✓ Edit' : `+${MOMENT_POINTS}`, !!m, () => showMoment(id));
  fieldRow('🧊 Break the ice', 'Say hello', false, () => showIce(!r ? 'place' : r.category === 'con' ? 'con' : 'club'));
  fieldRow('💬 I met someone', 'Write it down', false, showPeople);
}

/* ---- Break the ice ---- */
const iceAt = {};
function showIce(key){
  const deck = ICE[key];
  if (!deck){
    screen('Break the ice', 'Most people are glad when someone else goes first. Pick where you are.');
    Object.entries(ICE).forEach(([k, d]) => fieldRow(d.icon + ' ' + d.name, `${d.cards.length} questions`, false, () => showIce(k)));
    fieldNote('If someone looks busy or gives short answers, smile and let them go. Kids, stay with your grown-up.');
    row(miniButton('Back', openField)); return;
  }
  const order = shuffled(deck.cards, seeded(key + TODAY_YMD)), i = iceAt[key] = (iceAt[key] || 0) % order.length, [first, then] = order[i];
  screen(deck.name, key === 'pair' ? 'Take turns. You both answer.' : 'Say hi, then ask this in your own words.');
  lookCard({ icon:'🧊', name:'Ask:', text:first }); lookCard({ icon:'👂', name:'Listen, then ask:', text:then });
  if (key !== 'pair') fieldNote('Then answer it yourself. A conversation goes both ways.');
  row(primary(miniButton('Another one', () => { iceAt[key]++; showIce(key); })), miniButton('💬 We talked!', showPeople), miniButton('Other places', () => showIce()));
}

/* ---- Keep in touch ---- */
function pickTouch(p, badges = []){
  screen('Don’t let it end here', 'A friendship often starts with the second conversation. Pick one small thing to do next.');
  if (badges.length) showBadges(badges);
  FOLLOWUPS.forEach(f => fieldRow(f.icon + ' ' + f.name, `in ${f.days} days`, false, () => { p.next = { what:f.id, by:dayPlus(TODAY_YMD, f.days) }; saveQuest(); showTouch(p); }));
  row(miniButton('Not this time', showPeople));
}
function showTouch(p){
  const f = followOf(p);
  screen(f.name, `${p.who || 'Someone you met'}, ${niceDay(p.on)}. You learned: ${p.learned}`);
  const text = field('Here’s a start. Make it sound like you.', 600, 'textarea'); text.value = f.say;
  const msg = fieldNote(`I’ll remind you after ${niceDay(p.next.by)}, when you open the game. Kids, ask a grown-up before you message anyone.`); msg.setAttribute('role', 'status');
  row(primary(miniButton('Send or copy it', () => sendText(text.value, msg, text))), miniButton(`✓ I did it · +${TOUCH_POINTS}`, () => { const got = earn(() => { p.next.done = TODAY_YMD; }); showTouches(got); }), miniButton('Change it', () => pickTouch(p)), miniButton('Back', () => showTouches()));
}
function showTouches(badges = []){
  const open = openTouches(), done = touchesDone().length, fresh = Q.field.people.filter(p => !p.next).slice(-5).reverse();
  screen('Keep in touch', done ? `You’ve kept in touch ${plural(done, 'time')}. That’s how strangers turn into friends.` : 'Meeting people is the easy part. This is where it turns into something.');
  if (badges.length) showBadges(badges);
  const who = p => p.who || (PEOPLE.find(k => k.id === p.kind) || { name:'Someone you met' }).name;
  if (open.length){ fieldHead('You said you would'); open.forEach(p => fieldRow(`${followOf(p).icon} ${who(p)}: ${followOf(p).name.toLowerCase()}`, p.next.by <= TODAY_YMD ? 'Good time' : `+${TOUCH_POINTS}`, false, () => showTouch(p))); }
  if (fresh.length){ fieldHead('Say something to'); fresh.forEach(p => fieldRow(who(p), 'Pick one', false, () => pickTouch(p))); }
  if (!open.length && !fresh.length) fieldNote(done ? 'You’re all caught up.' : 'Nobody here yet. Go and meet someone, then write down what you learned.');
  row(primary(miniButton('💬 I met someone', showPeople)), miniButton('Back', openField));
}

/* ---- Plan a day out ---- */
function showOutings(){
  const plans = openPlans(), order = suggestLoc ? landmarkOrder(LANDMARKS) : shuffled(LANDMARKS, seeded('outing ' + weekOf(TODAY_YMD)));
  screen('Plan a day out', 'Pick a place, pick a day, and ask someone to come. It’s much easier to go when somebody’s waiting for you.');
  if (plans.length){ fieldHead('Your plans'); plans.forEach(id => fieldRow(planName(id), Q.field.plans[id] < TODAY_YMD ? 'Pick a new day' : fmtDates({ next:Q.field.plans[id], when:'' }), false, () => showPlan(id))); }
  fieldHead(suggestLoc ? 'Mysteries near you' : 'Mysteries to solve together');
  order.filter(l => !Q.field.stamps['lm:' + l.id]).slice(0, 4).forEach(l => fieldRow('🗿 Mystery in ' + l.city, suggestLoc ? fmtMiles(milesTo(suggestLoc, l)) : 'Plan it', false, () => showPlan('lm:' + l.id)));
  const near = (list, n) => (suggestLoc ? list.map(r => ({ r, d:milesTo(suggestLoc, r) })).filter(o => o.d <= 250).sort((a, b) => a.d - b.d).map(o => o.r) : list).slice(0, n);
  const cons = near(RESOURCES.filter(r => r.category === 'con' && r.next && r.next >= TODAY_YMD && !isVague(r) && !looksInactive(r)).sort((a, b) => a.next < b.next ? -1 : a.next > b.next ? 1 : 0), 3);
  if (cons.length){ fieldHead(suggestLoc ? 'Cons near you' : 'Cons coming up'); cons.forEach(r => fieldRow('🎟️ ' + r.name, fmtDates(r), false, () => showPlan(resourceId(r)))); }
  if (suggestLoc){ const clubs = near(RESOURCES.filter(r => ['meetup', 'maker', 'hamradio'].includes(r.category) && exactPin(r) && !looksInactive(r)), 3); if (clubs.length){ fieldHead('People near you'); clubs.forEach(r => fieldRow('👋 ' + r.name, fmtMiles(milesTo(suggestLoc, r)), false, () => showPlan(resourceId(r)))); } }
  else fieldNote('Turn on your location from the map to see places near you.');
  row(miniButton('🚙 Plan a road trip', showTrips), miniButton('Back', openField));
}
function showPlan(id){
  const l = landmarkOf(id), r = byId.get(id), had = Q.field.plans[id];
  screen(planName(id), l ? '“' + l.clue + '”' : [r.when, 'in ' + r.city].filter(Boolean).join(' · '));
  const open = l && LANDMARK_HOURS[l.id]; if (open) fieldNote(`🕒 ${open[0]} Checked ${HOURS_CHECKED}, so confirm before you go.`);
  const day = field('Which day?', 10); day.type = 'date'; day.min = TODAY_YMD; day.value = had && had >= TODAY_YMD ? had : r && r.next && r.next >= TODAY_YMD ? r.next : nextSaturday(TODAY_YMD);
  const text = field('Your invitation. Change anything you like.', 900, 'textarea'), write = () => { text.value = inviteText(id, day.value, siteLink()); }; write(); day.onchange = write;
  const msg = fieldNote('Send it to someone you know, and meet somewhere public. Going alone is fine too. Kids, bring a grown-up.'); msg.setAttribute('role', 'status');
  const keep = () => { if (!day.value || day.value < TODAY_YMD){ msg.className = 'fieldmsg'; msg.textContent = 'Pick today or a later day.'; day.focus(); return false; } Q.field.plans[id] = day.value; saveQuest(); msg.className = ''; return true; };
  row(primary(miniButton('💌 Invite someone', () => { if (keep()) sendText(text.value, msg, text); })), miniButton('📅 Add to calendar', () => { if (!keep()) return; downloadIcs({ name:l ? 'Solve the mystery in ' + l.city : r.name, next:day.value, when:'', city:l ? l.city : r.city, address:l ? '' : r.address, notes:l ? l.clue : 'Check the website before you go.', url:l ? siteLink() + '?lm=' + riddleCode(l) : r.url }, 'day-out'); msg.textContent = 'Saved. It’s in your plans too.'; }), miniButton('Just save it', () => { if (keep()) showOutings(); }));
  if (l) showNearby(l);
  row(...(had ? [miniButton('Drop this plan', () => { delete Q.field.plans[id]; saveQuest(); showOutings(); })] : []), miniButton('Back', showOutings));
}
/* A friend's link opens the riddle they sent. */
function openInvited(l){
  openQuest(); showLandmark(l);
  if (Q.field.stamps['lm:' + l.id]) return;
  const p = document.createElement('p'); p.className = 'fieldmsg'; p.textContent = 'Someone wants to solve this one with you! Take a guess, then go and find out together.'; questBody.prepend(p);
}

/* ---- My story ---- */
function showStory(){
  const lines = storyLines(), F = Q.field, pics = readPhotos(), states = statesVisited(), places = stampCount(), talks = F.people.length;
  screen('My story', lines.length ? `${plural(places, 'place')} in ${plural(states, 'state')}, and ${plural(talks, 'good conversation')}.` : 'Every place you visit and every person you meet gets a line here. The first page is waiting.');
  let month = '';
  lines.slice(0, 200).forEach(x => {
    const m = new Date(x.on + 'T12:00:00Z').toLocaleDateString('en-US', { month:'long', year:'numeric', timeZone:'UTC' }); if (m !== month) fieldHead(month = m);
    const pic = x.id && pics[x.id], d = document.createElement(x.id ? 'button' : 'div'); d.className = 'storyline'; if (x.id){ d.type = 'button'; d.onclick = () => showStamp(x.id); }
    d.innerHTML = `<span aria-hidden="true">${x.icon}</span><span><b>${esc(x.text)}</b>${x.note ? `<span>“${esc(x.note)}”</span>` : ''}</span>`;
    if (typeof pic === 'string' && pic.startsWith('data:image/jpeg;base64,')){ const i = new Image(); i.src = pic; i.alt = ''; d.appendChild(i); }
    questBody.appendChild(d);
  });
  const msg = fieldNote(lines.length ? 'Your notes and photos stay in this browser. Sharing sends only the totals.' : ''); msg.setAttribute('role', 'status');
  const text = `I’ve been to ${plural(places, 'place')} in ${plural(states, 'state')} and had ${plural(talks, 'good conversation')}, all from one map. Come with me next time? ${siteLink()}`, out = field('', 400, 'textarea'); out.value = text; out.parentNode.hidden = true;
  row(...(lines.length ? [primary(miniButton('Share my totals', () => { sendText(text, msg, { focus(){ out.parentNode.hidden = false; out.focus(); }, select(){ out.select(); } }); }))] : [primary(miniButton('Plan a day out', showOutings))]), miniButton('Back', openField));
  const path = Object.entries(F.stamps).filter(([id]) => placeOf(id)).sort((a, b) => a[1].on < b[1].on ? -1 : 1).map(([id]) => { const p = placeOf(id); return [p.lat, p.lng]; });
  if (path.length){
    path.forEach(p => L.circleMarker(p, { radius:6, color:'#FFC53D', fillColor:'#FFC53D', fillOpacity:.9, interactive:false }).addTo(questLayer));
    if (path.length > 1) L.polyline(path, { color:'#FFC53D', weight:3, opacity:.75, dashArray:'6 8', interactive:false }).addTo(questLayer);
    fitQuest(path, 10);
  }
}
