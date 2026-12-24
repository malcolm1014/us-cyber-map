/* Field game: real-world check-ins, a career path, people, ciphers and a scoreboard.
   Everything is stored in this browser. Location is read only when the player taps
   the check-in button, compared on the device, and never saved or sent anywhere.
   Loaded before quest.js, which owns Q (saved progress), BADGES and the quest card. */

/* Landmarks must be real, open to the public (or visible from a public street) and
   safe to stop at. No places where phones are banned, and no roadside stops.
   radius is in miles: generous indoors and at airports, where GPS drifts. */
const LANDMARKS = [
  { id:'phoebe', name:'Phoebe the Flamingo', city:'Tampa, FL', lat:27.98004, lng:-82.53482, radius:.5, clue:'She dips her head underwater, but you stay dry. Her name beat 65,000 contest entries.', about:'Matthew Mazzotta’s giant flamingo, officially called “HOME”, in the main terminal of Tampa International Airport.', tip:'In the main terminal, so you don’t need to be flying.' },
  { id:'leap', name:'Leap, the red rabbit', city:'Sacramento, CA', lat:38.692042, lng:-121.5914701, radius:.5, clue:'Ten thousand pounds, bright red, and frozen mid-jump toward a suitcase.', about:'Lawrence Argent’s 56-foot red rabbit hangs in Terminal B at Sacramento International Airport.', tip:'Look up on the way to baggage claim in Terminal B.' },
  { id:'sphere', name:'Sphere', city:'Las Vegas, NV', lat:36.12111, lng:-115.16194, radius:.4, clue:'The desert’s biggest round screen. It opened in 2023, and hackers fly past it every summer.', about:'The giant round arena east of the Las Vegas Strip, whose whole outside is a screen.', tip:'You can see it from the sidewalk. No ticket needed.' },
  { id:'lava', name:'The lava lamp wall', city:'San Francisco, CA', lat:37.78035, lng:-122.39061, radius:.2, clue:'Groovy blobs help keep secrets here. Randomness never looked so warm.', about:'Cloudflare films a wall of lava lamps in its lobby and uses the picture as one source of randomness for encryption.', tip:'It’s a working office. Check in from the sidewalk, and ask politely before going in.' },
  { id:'cryptomuseum', name:'National Cryptologic Museum', city:'Annapolis Junction, MD', lat:39.11492, lng:-76.77471, radius:.25, clue:'A former motel that now keeps the nation’s old secrets, right beside the people who keep the new ones.', about:'The NSA’s public museum of code making and code breaking. It’s in a former motel.', tip:'Check opening hours first, and ask staff before taking photos. Stay on the museum’s side.' },
  { id:'spymuseum', name:'International Spy Museum', city:'Washington, DC', lat:38.88396, lng:-77.02554, radius:.2, clue:'Spies usually hide their tools. This place sells tickets to see them.', about:'A museum of espionage history and tradecraft at L’Enfant Plaza.', tip:'Tickets are needed inside. The outside counts too.' },
  { id:'cyrillic', name:'Cyrillic Projector', city:'Charlotte, NC', lat:35.306, lng:-80.7295, radius:.25, clue:'A bronze cylinder full of letters. It kept its secret until 2003.', about:'Jim Sanborn, who made the CIA’s Kryptos, also made this coded sculpture. It stands between the Friday and Fretwell buildings at UNC Charlotte.', tip:'It’s outdoors on campus.' },
  { id:'eniac', name:'ENIAC', city:'Philadelphia, PA', lat:39.95240, lng:-75.19049, radius:.2, clue:'The first of its kind, finished in 1945. Four of its forty panels still live where it was born.', about:'Part of the first programmable, electronic, general-purpose digital computer, on the ground floor of Penn’s Moore School Building.', tip:'It’s a working school building. Go during the day, and be quiet around classes.' },
  { id:'hpgarage', name:'The HP Garage', city:'Palo Alto, CA', lat:37.44302, lng:-122.15464, radius:.15, clue:'Two friends, one small garage, and the start of a very large company.', about:'Hewlett-Packard was founded in this garage at 367 Addison Avenue.', tip:'It’s private and in a neighborhood. Look from the sidewalk only.' },
  { id:'chm', name:'Computer History Museum', city:'Mountain View, CA', lat:37.41437, lng:-122.07682, radius:.25, clue:'Silicon Valley’s attic, where old machines go to be admired.', about:'Stories and machines from the whole history of computing.', tip:'Check opening hours before you go.' },
  { id:'archive', name:'Internet Archive', city:'San Francisco, CA', lat:37.78232, lng:-122.47161, radius:.2, clue:'The web forgets. This building doesn’t.', about:'The nonprofit library, founded in 1996, that keeps copies of websites, books, software and music.', tip:'The outside counts. Check its site for public events.' },
  { id:'bellworks', name:'Bell Works', city:'Holmdel, NJ', lat:40.36508, lng:-74.16749, radius:.5, clue:'Phone company scientists worked in this glass giant. Its water tower looks like a tiny part that changed the world.', about:'The former Bell Labs in Holmdel. Many people say its three-legged water tower looks like a transistor.', tip:'The building is open to the public.' },
  { id:'mitmuseum', name:'MIT Museum', city:'Cambridge, MA', lat:42.36212, lng:-71.08666, radius:.2, clue:'Robots, holograms and big ideas, at the school that gave “hack” a playful meaning.', about:'MIT’s museum of technology, robotics, holography and art.', tip:'Check opening hours before you go.' },
  { id:'mimms', name:'Mimms Museum of Technology and Art', city:'Roswell, GA', lat:34.03849, lng:-84.34039, radius:.25, clue:'It opened as the moon landing turned fifty, and it’s full of machines that came after.', about:'Formerly the Computer Museum of America.', tip:'Check opening hours before you go.' },
  { id:'systemsource', name:'System Source Computer Museum', city:'Hunt Valley, MD', lat:39.48596, lng:-76.66324, radius:.25, clue:'Thousands of ways to compute, from ancient to modern, and many still run.', about:'More than 5,000 objects are on display here, and many of the machines still work.', tip:'Contact them before you go.' },
  { id:'acrm', name:'American Computer & Robotics Museum', city:'Bozeman, MT', lat:45.65935, lng:-111.05497, radius:.25, clue:'Big sky country keeps a home for thinking machines.', about:'A museum about computing, communications, artificial intelligence and robotics.', tip:'Check opening hours before you go.' },
  { id:'connections', name:'Connections Museum', city:'Seattle, WA', lat:47.54056, lng:-122.32361, radius:.25, clue:'Before the internet, this is what a network sounded like: click, clack, ring.', about:'A museum of telephone equipment inside a phone company building.', tip:'Check opening hours before you go.' },
  { id:'troll', name:'Fremont Troll', city:'Seattle, WA', lat:47.65096, lng:-122.34728, radius:.15, clue:'Don’t feed him. He’s the only one of his kind you should visit under a bridge.', about:'A giant sculpture under a bridge. Online trolls are much smaller in person.', tip:'It’s outdoors and free. Watch for cars.' },
  { id:'bean', name:'Cloud Gate, “The Bean”', city:'Chicago, IL', lat:41.8827, lng:-87.62333, radius:.2, clue:'The one mirror where a whole city takes its selfie.', about:'Anish Kapoor’s mirror-like sculpture in Millennium Park.', tip:'It’s outdoors and free.' },
  { id:'strong', name:'The Strong National Museum of Play', city:'Rochester, NY', lat:43.1525, lng:-77.60167, radius:.25, clue:'A serious museum about not being serious.', about:'A museum about the history of play, including games and toys.', tip:'Tickets are needed inside. The outside counts too.' },
  { id:'rocket', name:'U.S. Space & Rocket Center', city:'Huntsville, AL', lat:34.71139, lng:-86.65417, radius:.4, clue:'Rockets sleep here in Alabama.', about:'Rockets and artifacts of the U.S. space program.', tip:'Tickets are needed inside. The outside counts too.' },
  { id:'houston', name:'Space Center Houston', city:'Houston, TX', lat:29.55188, lng:-95.09834, radius:.4, clue:'Every astronaut with a problem calls this city.', about:'The official visitor center of NASA’s Johnson Space Center.', tip:'Tickets are needed inside. The outside counts too.' },
  { id:'titan', name:'Titan Missile Museum', city:'Sahuarita, AZ', lat:31.90306, lng:-110.99861, radius:.4, clue:'The best-protected computer room in the desert, now open for tours.', about:'A former Titan II missile site from the Cold War, now a museum.', tip:'Check tour times before you go.' },
  { id:'griffith', name:'Griffith Observatory', city:'Los Angeles, CA', lat:34.11833, lng:-118.30033, radius:.3, clue:'Look up at the stars, or down at the city of them.', about:'An observatory on Mount Hollywood that looks out over Los Angeles.', tip:'Parking fills up. Go early.' },
];

/* Career path. Self-reported, so the scoreboard keeps it apart from GPS check-ins. */
const DEGREES = [
  { id:'cert', name:'College certificate', pts:200 }, { id:'assoc', name:'Associate degree', pts:400 },
  { id:'bach', name:'Bachelor’s degree', pts:800 }, { id:'mast', name:'Master’s degree', pts:1200 }, { id:'doc', name:'Doctorate', pts:2000 },
];
const certPoints = level => /Intermediate/i.test(level) ? 250 : /Advanced|Professional/i.test(level) ? 400 : 150;

const PEOPLE = [
  { id:'known', icon:'🌟', name:'Someone well known in security', pts:75, tip:'A keynote speaker, an author, a famous researcher. Say hello, keep it short, and ask one real question.' },
  { id:'speaker', icon:'🎤', name:'A speaker, after their talk', pts:50, tip:'Tell them one thing you’ll try because of the talk.' },
  { id:'builder', icon:'🛠️', name:'Someone who built a tool you use', pts:50, tip:'Thank them first. Then ask what they’d build next.' },
  { id:'organizer', icon:'📣', name:'An organizer or volunteer', pts:40, tip:'Ask how you can help next time.' },
  { id:'player', icon:'🚩', name:'A CTF player', pts:40, tip:'Ask which challenge taught them the most.' },
  { id:'teacher', icon:'🎓', name:'A teacher or professor', pts:40, tip:'Ask what they wish students asked more often.' },
  { id:'hiring', icon:'💼', name:'Someone who hires', pts:40, tip:'Ask what makes a beginner stand out.' },
  { id:'newer', icon:'🌱', name:'Someone newer than you', pts:50, tip:'Show them around. Someone did it for you, or should have.' },
];

/* Stamps (GPS check-ins) unlock harder ciphers. Answers ignore case, spaces and punctuation. */
const CIPHERS = [
  { id:'caesar', need:0, name:'The shifted note', text:'PHHW PH DW WKH IODPLQJR', hint:'Julius Caesar moved every letter three places forward. Move them back.', answer:'MEET ME AT THE FLAMINGO', learn:'This is a Caesar cipher. There are only 25 shifts to try, so it’s easy to break.' },
  { id:'binary', need:0, name:'Ones and zeros', text:'01001000 01000001 01000011 01001011', hint:'Each group of eight is one letter. 01000001 is A.', answer:'HACK', learn:'Computers store letters as numbers. This table of numbers is called ASCII.' },
  { id:'hex', need:1, name:'Base sixteen', text:'44 45 46 20 43 4F 4E', hint:'Each pair is one character, counted in base 16. 41 is A, and 20 is a space.', answer:'DEF CON', learn:'Hexadecimal is a shorter way to write binary. You’ll see it all over security work.' },
  { id:'morse', need:2, name:'Dots and dashes', text:'-... .- -.. --. .', hint:'Ham radio operators still use this code.', answer:'BADGE', learn:'Morse code still gets through when voices can’t.' },
  { id:'base64', need:3, name:'Not really encrypted', text:'QmUga2luZA==', hint:'The = signs at the end give it away. It’s an encoding, and it has the number 64 in its name.', answer:'BE KIND', learn:'Base64 hides nothing. Anyone can decode it, so never use it to protect a secret.' },
  { id:'vigenere', need:5, name:'The cat’s key', text:'LZVZT QG JDEA', hint:'A Vigenère cipher. The key is the cat’s name.', answer:'WRITE IT DOWN', learn:'Each letter of the key gives a different shift, which makes it harder to break than Caesar.' },
];

const LEVELS = [[0, 'Newcomer'], [250, 'Regular'], [750, 'Explorer'], [1500, 'Builder'], [3000, 'Mentor'], [6000, 'Legend']];
const levelFor = pts => LEVELS.filter(l => pts >= l[0]).pop();
const nextLevel = pts => LEVELS.find(l => pts < l[0]);

const PHOTO_POINTS = 50, CIPHER_POINTS = 50;
const checkinPoints = r => r.category === 'con' ? 150 : r.category === 'school' ? 75 : 50;
const cleanField = f => {
  const o = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, x = o(f);
  return { stamps:o(x.stamps), certs:o(x.certs), degrees:o(x.degrees), solved:o(x.solved), people:Array.isArray(x.people) ? x.people : [], friends:Array.isArray(x.friends) ? x.friends : [], name:String(x.name || '').slice(0, 24) };
};
const stampCount = () => Object.keys(Q.field.stamps).length;
const landmarkCount = () => LANDMARKS.filter(l => Q.field.stamps['lm:' + l.id]).length;
const stampedOf = cat => Object.keys(Q.field.stamps).filter(id => (byId.get(id) || {}).category === cat).length;
const countOf = o => Object.keys(o).length;
function fieldPoints(){
  const F = Q.field, sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
  const places = sum(Object.keys(F.stamps), id => {
    const base = id.startsWith('lm:') ? (LANDMARKS.some(l => 'lm:' + l.id === id) ? 100 : 0) : byId.get(id) ? checkinPoints(byId.get(id)) : 0;
    return base && base + (F.stamps[id].photo ? PHOTO_POINTS : 0);
  });
  const skills = sum(Object.keys(F.certs).filter(c => CERT_INFO[c]), c => certPoints(CERT_INFO[c].level)) + sum(DEGREES.filter(d => F.degrees[d.id]), d => d.pts);
  const people = sum(F.people, p => (PEOPLE.find(x => x.id === p.kind) || { pts:0 }).pts);
  const puzzles = CIPHERS.filter(c => F.solved[c.id]).length * CIPHER_POINTS;
  return { places, skills, people, puzzles, total:places + skills + people + puzzles };
}
const FIELD_BADGES = [
  { icon:'📍', name:'On the map', how:'Check in anywhere with GPS', ok:() => stampCount() >= 1 },
  { icon:'🦩', name:'Flamingo spotter', how:'Check in with Phoebe in Tampa', ok:() => !!Q.field.stamps['lm:phoebe'] },
  { icon:'🐇', name:'Down the rabbit hole', how:'Check in with Leap in Sacramento', ok:() => !!Q.field.stamps['lm:leap'] },
  { icon:'🗿', name:'Landmark hunter', how:'Check in at 5 landmarks', ok:() => landmarkCount() >= 5 },
  { icon:'📸', name:'Got the shot', how:'Add photos to 5 check-ins', ok:() => Object.values(Q.field.stamps).filter(s => s.photo).length >= 5 },
  { icon:'🎟️', name:'I was there', how:'Check in at a con while it’s on', ok:() => stampedOf('con') >= 1 },
  { icon:'🏫', name:'On campus', how:'Check in at 3 schools', ok:() => stampedOf('school') >= 3 },
  { icon:'📜', name:'Certified', how:'Add your first certification', ok:() => countOf(Q.field.certs) >= 1 },
  { icon:'🧑‍🎓', name:'Graduate', how:'Add a degree', ok:() => countOf(Q.field.degrees) >= 1 },
  { icon:'💬', name:'Good conversation', how:'Log your first conversation', ok:() => Q.field.people.length >= 1 },
  { icon:'🌟', name:'Met a legend', how:'Talk with someone well known', ok:() => Q.field.people.some(p => p.kind === 'known') },
  { icon:'🫂', name:'Whole community', how:'Talk with all 8 kinds of people', ok:() => PEOPLE.every(k => Q.field.people.some(p => p.kind === k.id)) },
  { icon:'🔓', name:'Code breaker', how:'Solve every cipher', ok:() => CIPHERS.every(c => Q.field.solved[c.id]) },
];

const MILE = 1609.34;
const placeRadius = r => r.category === 'con' ? 1.5 : r.category === 'school' ? .75 : .25;
/* What can be stamped from this spot. A con counts only while it's running. */
function inRange(pos){
  const slack = Math.min(pos.accuracy / MILE, .3), hit = [];
  LANDMARKS.forEach(l => { const d = milesTo(pos, l); if (d <= l.radius + slack) hit.push({ id:'lm:' + l.id, lm:l, d }); });
  RESOURCES.forEach(r => {
    if (isVague(r) || (r.category === 'con' && !isOngoing(r))) return;
    const d = milesTo(pos, r);
    if (d <= placeRadius(r) + slack) hit.push({ id:resourceId(r), r, d });
  });
  return hit.sort((a, b) => !!b.lm - !!a.lm || a.d - b.d);
}
const normal = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

/* Score cards are plain text a player chooses to share. They carry a nickname and
   totals only: no places, people, photos or dates. */
function makeCard(name, total){
  const p = fieldPoints(), json = JSON.stringify([1, name, total, p.places, stampCount(), BADGES.filter(b => b.ok(foundRows())).length]);
  return 'PING1.' + btoa(String.fromCharCode(...new TextEncoder().encode(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function readCard(text){
  const m = String(text).match(/PING1\.([A-Za-z0-9_-]{8,400})/);
  if (!m) return null;
  try {
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    const num = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
    if (!Array.isArray(a) || a[0] !== 1 || typeof a[1] !== 'string' || !a[1].trim() || !num(a[2], 1e7) || !num(a[3], 1e7) || !num(a[4], 1e5) || !num(a[5], 1e3)) return null;
    return { name:a[1].trim().slice(0, 24), total:a[2], places:a[3], stamps:a[4], badges:a[5] };
  } catch(e){ return null; }
}

/* ---- Page half ---- */
const PHOTO_KEY = 'uscm_photos';
const readPhotos = () => { try { return JSON.parse(localStorage.getItem(PHOTO_KEY) || '{}') || {}; } catch(e){ return {}; } };
function writePhotos(p){ try { localStorage.setItem(PHOTO_KEY, JSON.stringify(p)); return true; } catch(e){ return false; } }
const wipePhotos = () => { try { localStorage.removeItem(PHOTO_KEY); } catch(e){ /* nothing stored */ } };

const fieldNote = (text, cls) => { const p = document.createElement('p'); p.textContent = text; if (cls) p.className = cls; questBody.appendChild(p); return p; };
const fieldHead = text => { const h = document.createElement('h3'); h.className = 'cathead'; h.textContent = text; questBody.appendChild(h); };
const fieldRow = (left, right, got, fn) => { const b = qButton('catlesson' + (got ? ' got' : ''), `<span>${esc(left)}</span><span>${esc(right)}</span>`, fn); questBody.appendChild(b); return b; };
const primary = b => { b.classList.add('primary'); return b; };
/* Run a change, save it, and return the badges it earned. */
function earn(change){
  const before = BADGES.filter(b => b.ok(foundRows())); change(); saveQuest(); renderLogbook();
  return BADGES.filter(b => b.ok(foundRows()) && !before.includes(b));
}
const badgeHtml = list => list.map(b => `<div class="qbadge"><span aria-hidden="true">${b.icon}</span> Badge earned: <b>${esc(b.name)}</b></div>`).join('');
function showBadges(list){ const d = document.createElement('div'); d.innerHTML = badgeHtml(list); questBody.appendChild(d); }

function openField(){
  if (!questOn){ openQuest(); }
  questLayer.clearLayers();
  const pts = points(), lv = levelFor(pts), nx = nextLevel(pts), F = Q.field;
  screen('Real-world game', `Level: ${lv[1]}.${nx ? ` ${nx[0] - pts} points to ${nx[1]}.` : ' Top level!'} Go places, meet people and build your skills.`);
  row(primary(miniButton('📍 Check in where I am', checkIn)));
  const opt = (icon, name, line, fn) => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${icon}</span><span><b>${esc(name)}</b><span>${esc(line)}</span></span>`, fn));
  opt('🗿', 'Landmark hunt', `${landmarkCount()} of ${LANDMARKS.length} found. Solve the riddle, then go there.`, showLandmarks);
  opt('💬', 'People', `${plural(F.people.length, 'conversation')} logged. Learn from the community.`, showPeople);
  opt('📜', 'Certs and degrees', `${countOf(F.certs) + countOf(F.degrees)} earned. Your real skills count.`, showSkills);
  opt('🔐', 'Ciphers', `${countOf(F.solved)} of ${CIPHERS.length} solved. Check-ins unlock more.`, showCiphers);
  opt('🏆', 'Scoreboard', `${pts} points. Compare with friends.`, showBoard);
  row(miniButton('Badges and log', showLogbook), miniButton('Back to quests', pickQuest));
}

/* ---- Check-in ---- */
function checkIn(){
  screen('Check in', 'Finding you. Your phone may ask for permission.');
  fieldNote('Your location is compared on this device. It isn’t saved or sent to us.');
  row(miniButton('Back', openField));
  const mine = questBody.firstChild, live = () => questOn && questBody.contains(mine);
  const fail = text => { if (!live()) return; screen('Check in', text); row(primary(miniButton('Try again', checkIn)), miniButton('Back', openField)); };
  if (!navigator.geolocation){ fail('This browser can’t share a location, so check-ins won’t work here.'); return; }
  navigator.geolocation.getCurrentPosition(p => {
    if (!live()) return;
    const pos = { lat:p.coords.latitude, lng:p.coords.longitude, accuracy:p.coords.accuracy };
    if (pos.accuracy > 1600){ fail('Your location is too fuzzy right now. Turn on precise location, step outside or near a window, and try again.'); return; }
    showInRange(pos);
  }, e => fail(e.code === 1 ? 'Location is turned off for this site. Allow it in your browser settings, then try again.' : 'I couldn’t find you. Step outside or near a window and try again.'),
  { enableHighAccuracy:true, timeout:20000, maximumAge:0 });
}
function showInRange(pos){
  const hits = inRange(pos), fresh = hits.filter(h => !Q.field.stamps[h.id]), done = hits.length - fresh.length;
  screen('Check in', fresh.length ? 'You’re close enough to stamp these:' : done ? 'You’ve already stamped everything here. Nice work.' : 'Nothing to stamp right here.');
  fresh.slice(0, 12).forEach(h => fieldRow(h.lm ? h.lm.name : h.r.name, '+' + (h.lm ? 100 : checkinPoints(h.r)), false, () => {
    const got = earn(() => { Q.field.stamps[h.id] = { on:TODAY_YMD }; }); showStamp(h.id, got);
  }));
  if (!fresh.length){
    const next = LANDMARKS.filter(l => !Q.field.stamps['lm:' + l.id]).map(l => ({ l, d:milesTo(pos, l) })).sort((a, b) => a.d - b.d)[0];
    if (next) fieldNote(`The nearest landmark you haven’t found is ${fmtMiles(next.d)} away, in ${next.l.city}.`);
    fieldNote('Cons can only be stamped while they’re running.');
  }
  row(miniButton('Check again', checkIn), miniButton('Back', openField));
}
const stampName = id => { const l = LANDMARKS.find(x => 'lm:' + x.id === id), r = byId.get(id); return l ? l.name : r ? r.name : 'A place no longer on the map'; };
function showStamp(id, badges = [], message = ''){
  const s = Q.field.stamps[id], l = LANDMARKS.find(x => 'lm:' + x.id === id), r = byId.get(id), pic = readPhotos()[id];
  screen(stampName(id), '');
  const d = document.createElement('div');
  d.innerHTML = `<div class="qtag">Stamped ${esc(s.on)} · +${(l ? 100 : r ? checkinPoints(r) : 0) + (s.photo ? PHOTO_POINTS : 0)}</div>` + badgeHtml(badges);
  if (typeof pic === 'string' && pic.startsWith('data:image/jpeg;base64,')){ const i = new Image(); i.src = pic; i.className = 'stampshot'; i.alt = 'Your photo of ' + stampName(id); d.appendChild(i); }
  questBody.appendChild(d);
  if (l) fieldNote(l.about);
  if (message) fieldNote(message, 'fieldmsg');
  if (!s.photo) fieldNote(`Add a photo for ${PHOTO_POINTS} more points. A small copy stays in this browser and isn’t uploaded. Ask before photographing people, and follow the place’s photo rules.`);
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.setAttribute('capture', 'environment'); input.hidden = true;
  input.onchange = () => { if (input.files[0]) savePhoto(id, input.files[0]); };
  questBody.appendChild(input);
  const shot = miniButton(s.photo ? 'Replace photo' : '📸 Take a photo', () => input.click()); if (!s.photo) primary(shot);
  row(shot, miniButton('Check in again', checkIn), miniButton('Back', openField));
}
/* Redrawing on a canvas shrinks the picture and drops its hidden data, such as GPS tags. */
async function savePhoto(id, file){
  try {
    const url = URL.createObjectURL(file), img = new Image();
    try { img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
    const k = Math.min(1, 360 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const all = readPhotos(); all[id] = c.toDataURL('image/jpeg', .72);
    if (!writePhotos(all)){ showStamp(id, [], 'This browser has no room left for photos, so it wasn’t saved.'); return; }
    showStamp(id, earn(() => { Q.field.stamps[id].photo = 1; }));
  } catch(e){ showStamp(id, [], 'That picture couldn’t be opened. Try another one.'); }
}

/* ---- Landmarks ---- */
function drawLandmarks(){
  questLayer.clearLayers();
  LANDMARKS.forEach(l => { const got = Q.field.stamps['lm:' + l.id];
    L.marker([l.lat, l.lng], { icon:L.divIcon({ className:'', iconSize:[30, 30], iconAnchor:[15, 15], html:`<div class="lmpin${got ? ' got' : ''}">${got ? '★' : '?'}</div>` }), zIndexOffset:1300, alt:got ? l.name : 'Mystery landmark in ' + l.city, title:got ? l.name : 'Mystery landmark' }).on('click', () => showLandmark(l)).addTo(questLayer); });
}
function showLandmarks(){
  screen('Landmark hunt', 'Each riddle points to a real place. Go there and check in for 100 points, plus 50 for a photo.');
  fieldNote('Stay on public ground, go during open hours, and bring a grown-up if you’re a kid. Never play while driving.');
  LANDMARKS.slice().sort((a, b) => suggestLoc ? milesTo(suggestLoc, a) - milesTo(suggestLoc, b) : a.city.localeCompare(b.city)).forEach(l => { const got = !!Q.field.stamps['lm:' + l.id]; fieldRow(got ? l.name : 'Mystery in ' + l.city, got ? '★ Found' : '100 pts', got, () => showLandmark(l)); });
  row(miniButton('Back', openField));
  drawLandmarks(); fitQuest(LANDMARKS.map(l => [l.lat, l.lng]), 5);
}
function showLandmark(l){
  if (Q.field.stamps['lm:' + l.id]){ showStamp('lm:' + l.id); return; }
  screen('Mystery in ' + l.city, '“' + l.clue + '”');
  const tell = miniButton('Give me the answer', () => { tell.remove(); const a = document.createElement('div'); a.innerHTML = `<div class="qtag">${esc(l.name)}</div><p>${esc(l.about)}</p><p>${esc(l.tip)}</p>`; questBody.insertBefore(a, buttons); });
  const buttons = row(primary(miniButton('📍 I’m here', checkIn)), tell, miniButton('All landmarks', showLandmarks));
  drawLandmarks(); fitQuest([[l.lat, l.lng]], 12);
}

/* ---- People ---- */
function showPeople(){
  const list = Q.field.people;
  screen('People', 'The best part of this community is who you meet. Have a real conversation, then write down what you learned.');
  PEOPLE.forEach(k => { const n = list.filter(p => p.kind === k.id).length; fieldRow(k.icon + ' ' + k.name, (n ? `✓ ${n} · ` : '') + `+${k.pts}`, n > 0, () => logPerson(k)); });
  if (list.length){
    fieldHead('Your notes');
    list.slice().reverse().forEach(p => {
      const k = PEOPLE.find(x => x.id === p.kind), n = fieldNote(`${p.on} · ${p.who || (k ? k.name : 'Someone')}: ${p.learned} `, 'fieldlog');
      const x = miniButton('Delete', () => { list.splice(list.indexOf(p), 1); saveQuest(); renderLogbook(); showPeople(); }); x.setAttribute('aria-label', 'Delete this note'); n.appendChild(x);
    });
  }
  row(miniButton('Back', openField));
}
function field(label, max, tag = 'input'){
  const w = document.createElement('label'), i = document.createElement(tag); w.className = 'qstate'; w.textContent = label; i.maxLength = max; i.autocomplete = 'off'; w.appendChild(i); questBody.appendChild(w); return i;
}
function logPerson(k){
  screen(k.name, k.tip);
  const who = field('Who was it? (optional)', 60), learned = field('What did you learn?', 280, 'textarea'), msg = fieldNote('Notes stay in this browser. They’re never part of your score card.');
  row(primary(miniButton(`Save · +${k.pts}`, () => {
    if (learned.value.trim().length < 10){ msg.textContent = 'Write a few words about what you learned first.'; msg.className = 'fieldmsg'; learned.focus(); return; }
    const got = earn(() => { Q.field.people.push({ kind:k.id, who:who.value.trim(), learned:learned.value.trim(), on:TODAY_YMD }); });
    showPeople(); showBadges(got);
  })), miniButton('Back', showPeople));
}

/* ---- Certs and degrees ---- */
function showSkills(){
  const F = Q.field, flip = (set, id) => { const top = questCard.scrollTop, got = earn(() => { if (set[id]) delete set[id]; else set[id] = TODAY_YMD; }); showSkills(); questCard.scrollTop = top; if (got.length){ const d = document.createElement('div'); d.innerHTML = badgeHtml(got); questBody.prepend(d); questCard.scrollTop = 0; } };
  screen('Certs and degrees', 'Tap what you’ve really earned. This part runs on honor.');
  const item = (set, id, name, pts) => fieldRow(name, (set[id] ? '✓ ' : '+') + pts, !!set[id], () => flip(set, id)).setAttribute('aria-pressed', String(!!set[id]));
  fieldHead('Degrees'); DEGREES.forEach(d => item(F.degrees, d.id, d.name, d.pts));
  CERT_GROUPS.forEach(g => { fieldHead(g.label); g.keys.forEach(c => item(F.certs, c, CERTS[c], certPoints(CERT_INFO[c].level))); });
  row(miniButton('Back', openField));
}

/* ---- Ciphers ---- */
function showCiphers(){
  screen('Ciphers', 'Secret messages, from easy to tricky. Check in at real places to unlock more.');
  CIPHERS.forEach(c => { const got = !!Q.field.solved[c.id], open = got || stampCount() >= c.need;
    const b = fieldRow(c.name, got ? '✓ Solved' : open ? `+${CIPHER_POINTS}` : `🔒 ${plural(c.need, 'check-in')}`, got, () => showCipher(c)); b.disabled = !open; });
  row(miniButton('Back', openField));
}
function showCipher(c){
  const got = !!Q.field.solved[c.id];
  screen(c.name, '');
  const code = document.createElement('div'); code.className = 'cipher'; code.textContent = c.text; questBody.appendChild(code);
  if (got){ fieldNote('Answer: ' + c.answer); fieldNote(c.learn); row(miniButton('Back', showCiphers)); return; }
  const guess = field('What does it say?', 60), msg = fieldNote(''); msg.setAttribute('role', 'status');
  const go = () => {
    if (normal(guess.value) !== normal(c.answer)){ msg.className = 'fieldmsg'; msg.textContent = 'Not yet. Try again, or take a hint.'; return; }
    const badges = earn(() => { Q.field.solved[c.id] = TODAY_YMD; }); showCipher(c); showBadges(badges);
  };
  guess.onkeydown = e => { if (e.key === 'Enter') go(); };
  row(primary(miniButton('Check', go)), miniButton('Hint', () => { msg.className = ''; msg.textContent = c.hint; }), miniButton('Back', showCiphers));
}

/* ---- Scoreboard ---- */
function showBoard(){
  const F = Q.field, p = fieldPoints(), total = points();
  screen('Scoreboard', '');
  const rows = [{ name:F.name || 'You', total, places:p.places, stamps:stampCount(), badges:BADGES.filter(b => b.ok(foundRows())).length, me:1 }, ...F.friends].sort((a, b) => b.total - a.total);
  const d = document.createElement('div');
  d.innerHTML = `<table class="board"><thead><tr><th>Player</th><th>Level</th><th>Check-ins</th><th>Points</th></tr></thead><tbody>${rows.map(r => `<tr${r.me ? ' class="me"' : ''}><td>${esc(r.name)}</td><td>${esc(levelFor(r.total)[1])}</td><td>${Number(r.stamps)}</td><td>${Number(r.total)}</td></tr>`).join('')}</tbody></table>`;
  questBody.appendChild(d);
  fieldNote(`Yours: ${p.places} from places, ${p.skills} from certs and degrees, ${p.people} from people, ${p.puzzles} from ciphers, ${total - p.total} from quests.`);
  fieldHead('Play with friends');
  fieldNote('Send a friend your score card, and paste theirs here. It holds your nickname, points, and check-in and badge counts. Scores run on trust, so play fair.');
  const name = field('Your nickname (skip your real name)', 24); name.value = F.name;
  const msg = fieldNote(''); msg.setAttribute('role', 'status');
  const out = document.createElement('textarea'); out.readOnly = true; out.hidden = true; out.className = 'cardtext'; out.setAttribute('aria-label', 'Your score card');
  row(primary(miniButton('Share my score card', async () => {
    F.name = name.value.trim(); if (!F.name){ msg.className = 'fieldmsg'; msg.textContent = 'Pick a nickname first.'; name.focus(); return; }
    saveQuest();
    const text = `${F.name} has ${total} points on the US Cyber Resource Map. Add me to your scoreboard: ${makeCard(F.name, total)}`;
    try { if (navigator.share && isMobile()) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); msg.className = ''; msg.textContent = 'Copied. Paste it to a friend.'; } }
    catch(e){ if (e.name === 'AbortError') return; out.value = text; out.hidden = false; out.focus(); out.select(); msg.textContent = 'Copy the text below.'; }
  })));
  questBody.appendChild(out);
  const paste = field('Paste a friend’s score card', 600), said = fieldNote(''); said.setAttribute('role', 'status');
  row(miniButton('Add friend', () => {
    const c = readCard(paste.value); if (!c){ said.className = 'fieldmsg'; said.textContent = 'That doesn’t look like a score card. Copy the whole message.'; return; }
    F.friends = [...F.friends.filter(f => f.name !== c.name), c].slice(-50); saveQuest(); showBoard();
  }), ...(F.friends.length ? [miniButton('Clear friends', () => { F.friends = []; saveQuest(); showBoard(); })] : []), miniButton('Back', openField));
}
