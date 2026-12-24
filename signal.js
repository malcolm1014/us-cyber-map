/* The second mystery of the real-world game: The Lost Signal. Six clues wait at real places, in any
   order. Each takes one GPS check-in: a landmark from the right collections, or a local stand-in for
   players who can't travel. Loaded after story.js and before quest.js. */
const CLUE_POINTS = 40, CLUE_LANDMARK_BONUS = 60, SIGNAL_POINTS = 200;
/* Every answer is a two-digit number. In order they are a real latitude and longitude. */
const CLUES = [
  { id:'static', n:'34', icon:'📻', title:'Static on the radio', sets:['signals'], cats:['hamradio'], place:'a “Signals in the air” landmark, or a ham radio club',
    look:'What here carries a message without a wire?',
    story:'An old radio crackles. Under the noise you hear long and short beeps, sent in groups of eight. Ping writes them down as ones and zeros.',
    evidence:'128  64  32  16   8   4   2   1\n  0   0   1   0   0   0   1   0', ask:'Add the numbers that have a 1 below them.', hint:'Only two of them do: 32 and 2.', skill:'Binary numbers',
    why:'Computers write every number this way. Eight ones and zeros make a byte, and a byte can count from 0 to 255.' },
  { id:'letter', n:'67', icon:'🖥️', title:'The first machine', sets:['computing', 'net'], cats:['maker'], place:'a “Great machines” or “How we got online” landmark, or a makerspace',
    look:'What is the oldest machine you can find here?',
    story:'A feather is stuck in a keyboard, pointing at one key: C, for carrier pigeon.',
    evidence:'Letter:   A   B   C\nNumber:  65  66   ?', ask:'What number does a computer store for a capital C?', hint:'Keep counting.', skill:'How text becomes numbers',
    why:'This is ASCII. Capital A is 65, and the letters count up from there. Every message you send becomes numbers first.' },
  { id:'hops', n:'40', icon:'🚀', title:'The long way around', sets:['space', 'coldwar', 'air', 'wings', 'ships'], cats:['school'], place:'a landmark about planes, ships, space or war (that includes airports), or a school',
    look:'What is the farthest anything from here has traveled?',
    story:'Pong always counted his stops. Internet messages do too. Each one starts with a number called TTL, and every router that passes it along takes 1 away.',
    evidence:'Sent with     TTL 64\nArrived with  TTL 24', ask:'How many routers passed it along?', hint:'Take the smaller number away from the bigger one.', skill:'How packets travel',
    why:'TTL stands for “time to live”. If it runs out, the packet is thrown away, so lost messages can’t circle forever. Lost pigeons are harder.' },
  { id:'locker', n:'86', icon:'🗝️', title:'The spy’s locker', sets:['code', 'vegas'], cats:['meetup', 'con'], place:'a “Codes and spies” or “Hacker summer camp” landmark, a meetup, or a con that’s on',
    look:'What here was once a secret?',
    story:'A locker has a tag that says 0x56. The 0x means the number is in base 16.',
    evidence:'0x56\n\n5 sixteens  +  6 ones', ask:'What is it in everyday numbers?', hint:'5 times 16 is 80.', skill:'Hexadecimal numbers',
    why:'One pair of hex digits is exactly one byte. That’s why hex shows up in colors, network cards and malware reports.' },
  { id:'note', n:'04', icon:'📚', title:'The read-only note', sets:['ideas', 'science'], cats:['library'], place:'a “Big ideas” or “Please touch” landmark, or a library',
    look:'What here would you want to read twice?',
    story:'You find Pong’s note on a shared computer. Anyone may read it. Nobody may change it or run it. Linux gives each permission a number.',
    evidence:'read    = 4\nwrite   = 2\nrun     = 1\n\nPong’s note:  r--', ask:'Which number means read only?', hint:'Add up only what’s allowed.', skill:'File permissions',
    why:'Add the numbers for what’s allowed: 4 is read, 6 is read and write, 7 is everything. Give people only what they need, and nothing extra.' },
  { id:'lock', n:'36', icon:'🦩', title:'The weird little lock', sets:['odd', 'play', 'giant', 'screen', 'art', 'cats'], cats:['meetup', 'maker', 'library'], place:'a landmark that’s weird, giant, handmade, from a movie, or full of games or cats, or any meetup, makerspace or library',
    look:'What here would make a stranger ask “why?”',
    story:'A tiny lock guards the last feather. Each dial can show any letter from A to Z, or any number from 0 to 9.',
    evidence:'A–Z  =  26 choices\n0–9  =  10 choices', ask:'How many choices does each dial have?', hint:'Add them together.', skill:'Why long passwords win',
    why:'Two dials give 1,296 combinations. Eight give about 2.8 trillion. Each extra character multiplies the work, which is why longer beats trickier.' },
];
const SIGNAL_END = { place:'unclaimed', answers:['unclaimed baggage', 'unclaimed baggage center', 'scottsboro', 'scottsboro al', 'scottsboro alabama'] };
const clueOf = id => Q.field.signal[id] || {}, clueSolved = c => !!clueOf(c.id).solved, cluesSolved = () => CLUES.filter(clueSolved).length;
const signalDone = () => !!clueOf('end').solved;
const clueByLandmark = c => clueSolved(c) && String(clueOf(c.id).at).startsWith('lm:');
/* A check-in opens one clue, so six clues usually mean six places. */
/* Where nothing that fits is within REMOTE_MILES (Hawaii, Alaska, the high plains), any place counts. */
const REMOTE_MILES = 75, remoteSeen = new Map();
const clueLocal = (c, r) => c.cats.includes(r.category) && r.category !== 'con' && exactPin(r) && !looksInactive(r);
/* The latitude check is quick and skips most of the map. One degree is about 69 miles. */
const within = (a, b) => Math.abs(a.lat - b.lat) * 68 <= REMOTE_MILES && milesTo(a, b) <= REMOTE_MILES;
const isRemote = (c, spot) => !LANDMARKS.some(l => c.sets.includes(l.set) && within(spot, l)) && !RESOURCES.some(r => c.cats.includes(r.category) && within(spot, r) && clueLocal(c, r));
const remoteAt = (c, id, spot) => { const k = c.id + '|' + id; if (!remoteSeen.has(k)) remoteSeen.set(k, isRemote(c, spot)); return remoteSeen.get(k); };
const stampFits = (c, id) => { const l = id.startsWith('lm:') && LANDMARKS.find(x => 'lm:' + x.id === id), r = byId.get(id); return l ? c.sets.includes(l.set) || remoteAt(c, id, l) : !!r && (c.cats.includes(r.category) || remoteAt(c, id, r)); };
const usedStamps = () => CLUES.map(x => clueOf(x.id).at).filter(Boolean);
/* The exception: a used place can open another clue when no unused place within REMOTE_MILES fits it. */
const spotOf = id => id.startsWith('lm:') ? LANDMARKS.find(x => 'lm:' + x.id === id) : byId.get(id);
function canReuse(c, id, used = usedStamps()){
  const spot = spotOf(id); if (!spot || !stampFits(c, id)) return false;
  const free = x => !used.includes(x) && stampFits(c, x);
  return !LANDMARKS.some(l => within(spot, l) && free('lm:' + l.id)) && !RESOURCES.some(r => r.category !== 'con' && within(spot, r) && exactPin(r) && !looksInactive(r) && free(resourceId(r)));
}
const usableStamps = c => { const used = usedStamps(); return Object.keys(Q.field.stamps).filter(id => used.includes(id) ? canReuse(c, id, used) : stampFits(c, id)).sort((a, b) => b.startsWith('lm:') - a.startsWith('lm:')); };
const signalSpot = () => { const n = CLUES.map(c => c.n); return { lat:+`${n[0]}.${n[1]}${n[2]}`, lng:-`${n[3]}.${n[4]}${n[5]}` }; };
function signalPoints(){ return CLUES.filter(clueSolved).reduce((n, c) => n + CLUE_POINTS + (clueByLandmark(c) ? CLUE_LANDMARK_BONUS : 0), 0) + (signalDone() ? SIGNAL_POINTS : 0); }
function clueNear(c, from){
  const anywhere = isRemote(c, from);
  const lm = LANDMARKS.filter(l => (c.sets.includes(l.set) || (anywhere && within(from, l) && stampFits(c, 'lm:' + l.id))) && !Q.field.stamps['lm:' + l.id]).map(l => ({ l, d:milesTo(from, l) })).sort((a, b) => a.d - b.d).slice(0, 3);
  const local = RESOURCES.filter(r => (clueLocal(c, r) || (anywhere && r.category !== 'con' && within(from, r) && exactPin(r) && !looksInactive(r) && stampFits(c, resourceId(r)))) && !Q.field.stamps[resourceId(r)]).map(r => ({ r, d:milesTo(from, r) })).sort((a, b) => a.d - b.d).slice(0, 4);
  return { lm, local, anywhere };
}
FIELD_BADGES.push(
  { icon:'🪶', name:'Feather finder', how:'Solve a clue in The Lost Signal', ok:() => cluesSolved() >= 1 },
  { icon:'🕊️', name:'Signal found', how:'Find out where Pong went', ok:signalDone },
  { icon:'🚗', name:'Feather road trip', how:'Solve all six Lost Signal clues at six different landmarks', ok:() => CLUES.every(clueByLandmark) && new Set(usedStamps()).size === CLUES.length },
  { icon:'🧳', name:'Lost and found', how:'Finish The Lost Signal, then go to where Pong was', ok:() => signalDone() && !!Q.field.stamps['lm:' + SIGNAL_END.place] });

/* ---- Page half ---- */
function showSignal(){
  screen('The Lost Signal', 'Pong the carrier pigeon is missing. Six clues wait at real places. Go in any order, and take as long as you like.');
  CLUES.forEach(c => { const got = clueSolved(c), at = clueOf(c.id).at; fieldRow(`${c.icon} ${c.title}`, got ? '🪶 ' + c.n : at ? 'Open' : usableStamps(c).length ? 'Ready' : 'Go there', got, () => showClue(c)); });
  const open = cluesSolved() === CLUES.length;
  const end = fieldRow('🕊️ Where is Pong?', signalDone() ? '✓ Found' : open ? `+${SIGNAL_POINTS}` : `🔒 ${plural(CLUES.length - cluesSolved(), 'clue')} to go`, signalDone(), showSignalEnd); end.disabled = !open;
  fieldNote(`Each clue is worth ${CLUE_POINTS} points, or ${CLUE_POINTS + CLUE_LANDMARK_BONUS} if you find it at a landmark. No landmark nearby? Local places work too.`);
  row(miniButton('Back', openField));
  catOnce('signal');
}
function showClue(c, badges = []){
  const at = clueOf(c.id).at;
  if (!at){ showClueSearch(c); return; }
  screen(c.title, c.story);
  const pre = document.createElement('pre'); pre.className = 'cipher evidence'; pre.tabIndex = 0; pre.setAttribute('aria-label', 'Clue'); pre.textContent = c.evidence; questBody.appendChild(pre);
  if (clueSolved(c)){
    const d = document.createElement('div'); d.innerHTML = `<div class="qtag">🪶 Feather found · ${esc(c.skill)} · your number is ${c.n}</div>` + badgeHtml(badges); questBody.appendChild(d);
    fieldNote(c.why); fieldNote('Found at ' + stampName(at) + '.');
    const note = field('Look around. ' + c.look + ' (optional)', 280, 'textarea'); note.value = clueOf(c.id).note || '';
    note.onchange = () => { Q.field.signal[c.id].note = note.value.trim(); saveQuest(); };
    row(primary(miniButton(cluesSolved() === CLUES.length ? 'Find Pong' : 'All clues', () => cluesSolved() === CLUES.length && !signalDone() ? showSignalEnd() : showSignal())), miniButton('Back', showSignal));
    return;
  }
  const ask = document.createElement('p'); ask.className = 'caseask'; ask.textContent = c.ask; questBody.appendChild(ask);
  const guess = field('Your answer', 12), msg = fieldNote(''); guess.inputMode = 'numeric'; msg.setAttribute('role', 'status');
  const go = () => {
    if (!/^\d{1,4}$/.test(guess.value.trim()) || +guess.value !== +c.n){ msg.className = 'fieldmsg'; msg.textContent = 'Not yet. Look at the clue again.'; return; }
    showClue(c, earn(() => { Q.field.signal[c.id].solved = TODAY_YMD; }));
  };
  guess.onkeydown = e => { if (e.key === 'Enter') go(); };
  row(primary(miniButton('Check', go)), miniButton('Hint', () => { msg.className = ''; msg.textContent = c.hint; }), miniButton('All clues', showSignal));
}
/* The clue stays sealed until a fitting check-in is spent on it. */
function showClueSearch(c, from = suggestLoc, note = ''){
  screen(c.title, `This clue is hidden at ${c.place}.`);
  const ready = usableStamps(c);
  if (ready.length){
    fieldHead('You’ve been somewhere that fits'); fieldNote('Each check-in opens one clue. It can open another only if nowhere else within 75 miles fits.');
    ready.slice(0, 5).forEach(id => fieldRow(stampName(id), id.startsWith('lm:') ? '★ Landmark' : 'Open clue', false, () => { Q.field.signal[c.id] = { at:id }; saveQuest(); showClue(c); }));
  }
  if (from){
    const near = clueNear(c, from);
    if (near.anywhere) fieldNote(`The usual places for this clue are more than ${REMOTE_MILES} miles from you, so other kinds of places can stand in. Any place listed here works.`);
    if (near.lm.length){ fieldHead('Closest landmarks'); near.lm.forEach(o => fieldRow('Mystery in ' + o.l.city, fmtMiles(o.d), false, () => showLandmark(o.l))); }
    if (near.local.length){ fieldHead('Closest local places'); near.local.forEach(o => questBody.appendChild(stopButton(o.r, fmtMiles(o.d)))); fieldNote('Check opening hours or meeting times before you go.'); }
  } else fieldNote('Tap “What’s close to me?” to see places nearby. Your location isn’t saved or sent to us.');
  const msg = fieldNote(note, note ? 'fieldmsg' : ''); msg.setAttribute('role', 'status');
  row(primary(miniButton('📍 I’m here, check in', checkIn)), miniButton('What’s close to me?', () => {
    if (!navigator.geolocation){ msg.className = 'fieldmsg'; msg.textContent = 'This browser can’t share a location.'; return; }
    msg.className = ''; msg.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(p => { if (questOn && msg.isConnected) showClueSearch(c, { lat:p.coords.latitude, lng:p.coords.longitude }); },
      () => { if (msg.isConnected){ msg.className = 'fieldmsg'; msg.textContent = 'I couldn’t find you. Check that location is allowed for this site.'; } }, { timeout:20000, maximumAge:300000 });
  }), miniButton('All clues', showSignal));
}
/* Shown after a check-in that could open a clue. */
function offerClue(id){
  if (signalDone()) return;
  const used = usedStamps().includes(id), fits = CLUES.filter(c => !clueOf(c.id).at && (used ? canReuse(c, id) : stampFits(c, id))); if (!fits.length) return;
  fieldHead('There’s a feather here'); fits.forEach(c => fieldRow(`${c.icon} ${c.title}`, 'Open clue', false, () => { Q.field.signal[c.id] = { at:id }; saveQuest(); showClue(c); }));
}
function showSignalEnd(badges = []){
  if (cluesSolved() < CLUES.length){ showSignal(); return; }
  screen('Where is Pong?', 'Six numbers, in order. Ping stares at them, then at the map. They aren’t a code. They’re a place.');
  const n = CLUES.map(c => c.n), pre = document.createElement('pre'); pre.className = 'cipher evidence'; pre.textContent = `${n.join('  ')}\n\n${n[0]}.${n[1]}${n[2]} north\n${n[3]}.${n[4]}${n[5]} west`; questBody.appendChild(pre);
  if (signalDone()){
    const l = LANDMARKS.find(x => x.id === SIGNAL_END.place), d = document.createElement('div');
    d.innerHTML = '<div class="qtag">🕊️ Pong is found!</div>' + badgeHtml(Array.isArray(badges) ? badges : []); questBody.appendChild(d);
    fieldNote(`He fell asleep in a suitcase, and nobody claimed it. It ended up at ${l.name} in ${l.city}, where lost luggage goes.`);
    fieldNote('His message was still tied to his leg. It said: “You were never lost. You were just early. Bring a friend next time.”');
    if (!Q.field.stamps['lm:' + l.id]) fieldNote('If you’re ever near Scottsboro, check in there for one last badge.');
    row(primary(miniButton('See my badge', showBadge)), miniButton('Show me the place', () => showLandmark(l)), miniButton('Back', showSignal));
    drawLandmarks([l]); fitQuest([[l.lat, l.lng]], 12); return;
  }
  const guess = field('What place is there?', 60), msg = fieldNote(''); msg.setAttribute('role', 'status');
  const go = () => {
    if (!SIGNAL_END.answers.some(a => normal(a) === normal(guess.value))){ msg.className = 'fieldmsg'; msg.textContent = 'Not there. Look up the numbers on a map.'; return; }
    const got = earn(() => { Q.field.signal.end = { solved:TODAY_YMD }; }); showSignalEnd(got);
  };
  guess.onkeydown = e => { if (e.key === 'Enter') go(); };
  row(primary(miniButton('Check', go)), miniButton('Hint', () => { msg.className = ''; msg.textContent = `Type ${n[0]}.${n[1]}${n[2]}, -${n[3]}.${n[4]}${n[5]} into any map app. One of this game’s landmarks is right there. It’s in Alabama.`; }), miniButton('All clues', showSignal));
}
