/* The story half of the real-world game: Ping's mystery, career paths and the electronic badge.
   Loaded after field.js and before quest.js. Evidence is invented, and uses only names and
   addresses reserved for examples (example.com, 203.0.113.x), so nothing here points at a real target. */
const CASE_POINTS = 40, FINALE_POINTS = 150, PATH_POINTS = 200;
/* Each case teaches one real skill. `pick` is the right option; `answer` is typed and ignores case and spaces. */
const CASES = [
  { id:'mail', letter:'B', title:'The urgent email', skill:'Spotting phishing',
    story:'It’s the night before a hacker con. The golden badge is missing, and everyone got this email.',
    evidence:'From: Con Staff <staff@examp1e.com>\nSubject: URGENT!! Badge problem\n\nYour badge is locked. Sign in within\n10 minutes or lose your ticket.\n\nThe real con uses: example.com',
    ask:'What gives it away first?', options:['The sender’s address isn’t quite right', 'It has a subject line', 'It arrived at night'], pick:0,
    why:'The address uses the number 1 where the letter l should be. Rushing you is the other big clue. When a message hurries you, slow down and go to the site yourself.' },
  { id:'link', letter:'E', title:'Three links', skill:'Reading a web address',
    story:'The email had three links. Only one really goes to the con’s site, example.com.',
    evidence:'A  https://example.com.badge.example.net/\nB  https://badge.example.com/login\nC  https://example.net/example.com/login',
    ask:'Which one is real?', options:['A', 'B', 'C'], pick:1,
    why:'Look at the part just before the first single slash, and read it from the right. B ends in example.com. A and C both belong to example.net.' },
  { id:'log', letter:'C', title:'The door left open', skill:'Reading a log',
    story:'Someone signed in to the badge room computer. Here’s its log.',
    evidence:'21:02:11 FAIL admin     203.0.113.77\n21:02:14 FAIL root      203.0.113.77\n21:02:19 FAIL staff     203.0.113.77\n21:02:25 OK   volunteer 203.0.113.77\n21:40:03 OK   staff     192.0.2.10',
    ask:'Which account did the guesser get into?', answer:'volunteer',
    hint:'Follow one address down the page. When does FAIL turn into OK?',
    why:'One address tried four names in 14 seconds, and the fourth worked. Many failures and then a success is a pattern defenders look for every day.' },
  { id:'pass', letter:'U', title:'The sticky note', skill:'Strong passwords',
    story:'The volunteer account’s password was on a sticky note: “ping123”. I’m flattered, but no. The team needs a new one.',
    evidence:'A  P@ssw0rd2027!\nB  Fluffy2019\nC  velvet-anchor-noodle-comet-47',
    ask:'Which is hardest to guess?', options:['A', 'B', 'C'], pick:2,
    why:'Length and randomness win. Guessing tools already know tricks like @ for a. Now that C has been shown to the whole world, never use it. Let a password manager make yours, and turn on two-step sign-in.' },
  { id:'port', letter:'R', title:'What’s listening?', skill:'Reading a port scan',
    story:'The organizers own this computer and asked for a scan, so we have permission. That matters.',
    evidence:'PORT     STATE  SERVICE\n22/tcp   open   ssh\n23/tcp   open   telnet\n443/tcp  open   https',
    ask:'Which service sends passwords with no encryption?', answer:'telnet',
    hint:'Two of these names have an s for “secure”.',
    why:'Telnet sends everything as plain text, so anyone on the network could read it. SSH replaced it. Only scan computers you own or have permission to test.' },
  { id:'hash', letter:'I', title:'The changed file', skill:'Checking file fingerprints',
    story:'Three files were on the computer. A fingerprint, called a hash, changes if even one letter of a file changes.',
    evidence:'PUBLISHED FINGERPRINTS\nschedule  a279b9a0aa04560109d15ca5\nfirmware  1027487697fba07ec83112b3\nmap       84ad90502054d480a6b2dfea\n\nWHAT WE FOUND\nschedule  a279b9a0aa04560109d15ca5\nfirmware  943277d23e26ce01d25bd8cc\nmap       84ad90502054d480a6b2dfea',
    ask:'Which file was changed?', answer:'firmware',
    hint:'You only need to compare the first few characters.',
    why:'The firmware’s fingerprint doesn’t match. That’s why projects publish hashes: you can check a download before you trust it.' },
  { id:'photo', letter:'O', title:'The photo that talked', skill:'Hidden data in photos',
    story:'Someone posted a selfie with the golden badge. The picture is blurry, but the file kept its hidden data.',
    evidence:'Camera     Phone\nDate       2027:08:05 09:14:22\nLatitude   27.98004 N\nLongitude  82.53482 W\nNote       big pink bird!!',
    ask:'Which city’s airport was it taken in?', answer:'tampa',
    hint:'It’s one of the landmarks in this game. She has very long legs.',
    why:'Photos can carry the exact place they were taken. Phones let you turn that off, and it’s worth doing before you post. This game removes it from your check-in photos.' },
  { id:'time', letter:'U', title:'Whose clock?', skill:'Time zones in logs',
    story:'The suspect says they were at dinner in Las Vegas at 7:15 PM on August 6. The door log uses UTC.',
    evidence:'2027-08-07 02:15 UTC  badge room OPENED\n\nLas Vegas in August = UTC minus 7 hours',
    ask:'When did the door open in Las Vegas?', options:['2:15 AM on August 7', '7:15 PM on August 6', '9:15 AM on August 7'], pick:1,
    why:'02:15 minus 7 hours is 7:15 PM the day before. That’s exactly dinner time, so the story needs checking. Investigators always write down which clock they mean.' },
  { id:'ethics', letter:'S', title:'The unlocked drawer', skill:'Doing the right thing',
    story:'While looking around, you notice the con’s website shows every guest’s phone number by mistake. Nobody else has noticed.',
    evidence:'example.com/guests  →  names and phone numbers\nexample.com/security →  “Report problems here”',
    ask:'What do you do?', options:['Download it all as proof', 'Post it online so they fix it fast', 'Stop looking, and report it privately'], pick:2,
    why:'Take only what you need to explain the problem, tell the owner, and give them time to fix it. That’s how good hackers build trust.' },
  { id:'finale', title:'Who took the golden badge?', skill:'Putting it all together',
    story:'Nine cases, nine letters. Put them in order and you get two words. The second word is the key to this Vigenère cipher.',
    evidence:'VBV KON LQIB QH ZGT U EID',
    ask:'What does it say?', answer:'THE CAT TOOK IT FOR A NAP',
    hint:'The two words are BE and CURIOUS. For each letter of the message, count back by the matching letter of the key: A is 0, B is 1, C is 2.',
    why:'It was warm. It was shiny. I sat on it. Case closed! And you read logs, links, hashes and hidden data to catch me. Those are real skills. I’m so proud I could purr.' },
];
const caseDone = id => !!Q.field.cases[id];
const casesSolved = () => CASES.filter(c => caseDone(c.id)).length;
const nextCase = () => CASES.find(c => !caseDone(c.id));
const caseRight = (c, reply) => c.options ? reply === c.pick : normal(reply) === normal(c.answer);

/* Career paths: goals that already count elsewhere, put in an order that builds a person.
   Steps tick themselves. go names the screen that helps with the step. */
const hasCert = (...ids) => ids.some(c => Q.field.certs[c]), talked = (...kinds) => Q.field.people.some(p => kinds.includes(p.kind));
const learnedAll = (...ids) => ids.every(id => Q.cat.learned[id]), cracked = (...ids) => ids.every(id => Q.field.solved[id]);
const stampedKind = (...cats) => cats.some(c => stampedOf(c) >= 1);
const PATHS = [
  { id:'defender', icon:'🛡️', name:'Defender', line:'Watch the network. Catch the break-in.', steps:[
    { text:'Solve “The urgent email” and “The door left open”', go:'cases', ok:() => caseDone('mail') && caseDone('log') },
    { text:'Learn Ping’s lesson on social engineering', go:'ping', ok:() => learnedAll('social') },
    { text:'Check in at a meetup', go:'checkin', ok:() => stampedKind('meetup') },
    { text:'Talk with someone who hires', go:'people', ok:() => talked('hiring') },
    { text:'Earn CC, Security+, SSCP or CySA+', go:'skills', ok:() => hasCert('cc', 'securityplus', 'sscp', 'cysaplus') } ] },
  { id:'ethical', icon:'🗝️', name:'Ethical hacker', line:'Break things, with permission, to make them safer.', steps:[
    { text:'Learn “The one big rule” and “If you find a bug”', go:'ping', ok:() => learnedAll('permission', 'disclose') },
    { text:'Solve “What’s listening?” and “The unlocked drawer”', go:'cases', ok:() => caseDone('port') && caseDone('ethics') },
    { text:'Crack Base sixteen and Not really encrypted', go:'ciphers', ok:() => cracked('hex', 'base64') },
    { text:'Talk with a CTF player', go:'people', ok:() => talked('player') },
    { text:'Earn PenTest+, CEH, GPEN or OSCP', go:'skills', ok:() => hasCert('pentestplus', 'ceh', 'gpen', 'oscp') } ] },
  { id:'detective', icon:'🔎', name:'Digital detective', line:'Every file tells a story.', steps:[
    { text:'Solve “The changed file”, “The photo that talked” and “Whose clock?”', go:'cases', ok:() => ['hash', 'photo', 'time'].every(caseDone) },
    { text:'Crack 5 ciphers', go:'ciphers', ok:() => CIPHERS.filter(c => Q.field.solved[c.id]).length >= 5 },
    { text:'Find a landmark in “Codes and spies”', go:'landmarks', ok:() => setFound('code') >= 1 },
    { text:'Talk with a speaker after their talk', go:'people', ok:() => talked('speaker') },
    { text:'Earn GCFE, GCFA, CHFI or EnCE', go:'skills', ok:() => hasCert('gcfe', 'gcfa', 'chfi', 'ence') } ] },
  { id:'signals', icon:'📡', name:'Signal chaser', line:'The air is full of messages.', steps:[
    { text:'Crack Dots and dashes and Radio voices', go:'ciphers', ok:() => cracked('morse', 'nato') },
    { text:'Learn Ping’s lesson on ham radio', go:'ping', ok:() => learnedAll('ham') },
    { text:'Check in at a ham radio club', go:'checkin', ok:() => stampedKind('hamradio') },
    { text:'Find a landmark in “Signals in the air”', go:'landmarks', ok:() => setFound('signals') >= 1 },
    { text:'Talk with someone who built a tool you use', go:'people', ok:() => talked('builder') } ] },
  { id:'scholar', icon:'🎓', name:'Scholar', line:'Study it, then add to it.', steps:[
    { text:'Learn “Campus clubs” and “Paying for school”', go:'ping', ok:() => learnedAll('club', 'cae') },
    { text:'Check in at a school', go:'checkin', ok:() => stampedKind('school') },
    { text:'Talk with a teacher or professor', go:'people', ok:() => talked('teacher') },
    { text:'Find a landmark in “Great machines” or “Big ideas”', go:'landmarks', ok:() => setFound('computing') + setFound('ideas') >= 1 },
    { text:'Earn a college certificate or degree', go:'skills', ok:() => countOf(Q.field.degrees) >= 1 } ] },
  { id:'builder', icon:'🤝', name:'Community builder', line:'Hold the door open for the next person.', steps:[
    { text:'Learn “Your first meetup”, “Look after each other” and “Volunteer”', go:'ping', ok:() => learnedAll('listen', 'conduct', 'volunteer') },
    { text:'Check in at a con while it’s on', go:'checkin', ok:() => stampedKind('con') },
    { text:'Talk with an organizer or volunteer', go:'people', ok:() => talked('organizer') },
    { text:'Help 2 people who are newer than you', go:'people', ok:() => Q.field.people.filter(p => p.kind === 'newer').length >= 2 },
    { text:'Add a friend to your scoreboard', go:'board', ok:() => Q.field.friends.length >= 1 } ] },
];
const stepsDone = p => p.steps.filter(s => s.ok()).length, pathDone = p => stepsDone(p) === p.steps.length;
function storyPoints(){
  return { cases:CASES.filter(c => caseDone(c.id)).reduce((n, c) => n + (c.id === 'finale' ? FINALE_POINTS : CASE_POINTS), 0), paths:PATHS.filter(pathDone).length * PATH_POINTS };
}
FIELD_BADGES.push(
  { icon:'🕵️', name:'On the case', how:'Solve your first case', ok:() => casesSolved() >= 1 },
  { icon:'🏅', name:'The golden badge', how:'Find out who took the golden badge', ok:() => caseDone('finale') },
  ...PATHS.map(p => ({ icon:p.icon, name:p.name, how:'Finish the ' + p.name + ' path', ok:() => pathDone(p) })));

/* ---- Page half ---- */
const STORY_GO = { cases:() => showCases(), ping:() => askPing(), checkin:() => checkIn(), people:() => showPeople(), skills:() => showSkills(), ciphers:() => showCiphers(), landmarks:() => showLandmarks(), board:() => showBoard() };
function showCases(){
  screen('The missing badge', 'A mystery in ten cases. Each one teaches a skill that real investigators use. You can play it all from the couch.');
  const next = nextCase();
  CASES.forEach((c, i) => { const got = caseDone(c.id), pts = c.id === 'finale' ? FINALE_POINTS : CASE_POINTS;
    const b = fieldRow(`${i + 1}. ${got || c === next ? c.title : 'Sealed'}`, got ? '✓ ' + (c.letter || 'Closed') : c === next ? `+${pts}` : '🔒', got, () => showCase(c)); b.disabled = !got && c !== next; });
  row(miniButton('Back', openField));
}
function showCase(c, badges = []){
  const got = caseDone(c.id), i = CASES.indexOf(c);
  screen(c.title, c.story);
  const pre = document.createElement('pre'); pre.className = 'cipher evidence'; pre.tabIndex = 0; pre.setAttribute('aria-label', 'Evidence'); pre.textContent = c.evidence; questBody.appendChild(pre);
  if (c.id === 'finale' && !got) fieldNote('Your letters: ' + CASES.map(x => x.letter).filter(Boolean).join(' '));
  if (got){
    const d = document.createElement('div'); d.innerHTML = `<div class="qtag">Case closed · ${esc(c.skill)}${c.letter ? ` · your letter is ${c.letter}` : ''}</div>` + badgeHtml(badges); questBody.appendChild(d);
    fieldNote('Answer: ' + (c.options ? c.options[c.pick] : c.answer)); fieldNote(c.why);
    const after = CASES[i + 1];
    row(...(after ? [primary(miniButton('Next case', () => showCase(after)))] : [primary(miniButton('See my badge', showBadge))]), miniButton('All cases', showCases));
    return;
  }
  const ask = document.createElement('p'); ask.className = 'caseask'; ask.textContent = c.ask; questBody.appendChild(ask);
  const close = () => { const b = earn(() => { Q.field.cases[c.id] = TODAY_YMD; }); showCase(c, b); };
  if (c.options){
    c.options.forEach((o, n) => { const b = qButton('qopt casepick', `<span>${esc(o)}</span>`, () => { if (caseRight(c, n)) close(); else { b.disabled = true; say('Not that one. Look at the evidence again.'); } }); questBody.appendChild(b); });
  }
  const guess = c.options ? null : field('Your answer', 60), msg = fieldNote(''); msg.setAttribute('role', 'status');
  const say = (t, cls = 'fieldmsg') => { msg.className = cls; msg.textContent = t; };
  const go = () => { if (caseRight(c, guess.value)) close(); else say('Not yet. Look at the evidence again.'); };
  if (guess) guess.onkeydown = e => { if (e.key === 'Enter') go(); };
  row(...(guess ? [primary(miniButton('Check', go))] : []), ...(c.hint ? [miniButton('Hint', () => say(c.hint, ''))] : []), miniButton('All cases', showCases));
}

function showPaths(){
  screen('Career paths', `Pick a direction, or walk them all. Finish a path for ${PATH_POINTS} points. Steps you’ve already done count.`);
  PATHS.forEach(p => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${p.icon}</span><span><b>${esc(p.name)}</b><span>${esc(p.line)} ${pathDone(p) ? '★ Finished' : `${stepsDone(p)} of ${p.steps.length} steps`}</span></span>`, () => showPath(p))));
  row(miniButton('Back', openField));
}
function showPath(p){
  screen(p.name, p.line);
  p.steps.forEach(s => { const got = s.ok(); fieldRow(s.text, got ? '✓ Done' : 'Go', got, STORY_GO[s.go]); });
  if (pathDone(p)) fieldNote(`Path finished, +${PATH_POINTS}! Now help someone else start it.`);
  else fieldNote('These steps are a good start, not the whole job. Ask people who do this work what they’d add.');
  row(primary(miniButton('All paths', showPaths)), miniButton('Back', openField));
}

/* ---- The electronic badge ----
   One light per badge in the game. It shows a nickname and totals only. */
const BOARD_COLORS = ['#12382B', '#123A4A', '#2B2A5C', '#4A2150', '#5A2A22', '#4A3B12', '#1C1C22'];
let badgeCat = null;
function drawBadge(cv, tick){
  const x = cv.getContext('2d'), W = 720, H = 1000, lv = LEVELS.indexOf(levelFor(points())), won = BADGES.map(b => b.ok(foundRows()));
  x.clearRect(0, 0, W, H);
  x.fillStyle = BOARD_COLORS[lv] || BOARD_COLORS[0]; x.beginPath(); x.roundRect(10, 10, W - 20, H - 20, 56); x.fill();
  x.lineWidth = 6; x.strokeStyle = '#FFC53D'; x.stroke();
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.roundRect(290, 40, 140, 34, 17); x.fill(); x.globalCompositeOperation = 'source-over';
  x.beginPath(); x.roundRect(290, 40, 140, 34, 17); x.lineWidth = 5; x.strokeStyle = '#FFC53D'; x.stroke();
  x.fillStyle = '#070B12'; x.beginPath(); x.arc(360, 270, 160, 0, 7); x.fill(); x.lineWidth = 5; x.stroke();
  if (badgeCat && badgeCat.complete && badgeCat.naturalWidth) x.drawImage(badgeCat, 240, 145, 240, 240);
  const font = getComputedStyle(document.body).fontFamily, text = (t, y, size, color, weight = 700) => { x.textAlign = 'center'; x.fillStyle = color; let s = size; do { x.font = `${weight} ${s}px ${font}`; s -= 2; } while (x.measureText(t).width > 620 && s > 14); x.fillText(t, 360, y); };
  text(Q.field.name || 'Your nickname', 500, 64, '#FFFFFF'); text(LEVELS[lv][1], 552, 36, '#FFC53D');
  text(`${points()} points · ${plural(stampCount(), 'check-in')} · ${won.filter(Boolean).length} of ${BADGES.length} badges`, 598, 27, '#E8EDF5', 500);
  const rows = 4, cols = Math.ceil(BADGES.length / rows), gx = 616 / cols, gy = 66, hue = ['#3EE08F', '#4CC9F0', '#FF6B9D', '#FFC53D', '#B79CFF'];
  const at = i => { const line = Math.floor(i / cols), n = Math.min(cols, BADGES.length - line * cols); return [360 + (i % cols - (n - 1) / 2) * gx, 690 + line * gy]; };
  /* Copper traces wire each row of lights together. */
  x.lineWidth = 3; x.strokeStyle = 'rgba(255,197,61,.35)';
  for (let l = 0; l < rows; l++){ const a = at(l * cols), z = at(Math.min(BADGES.length, (l + 1) * cols) - 1); x.beginPath(); x.moveTo(44, a[1] - 26); x.lineTo(44, a[1]); x.lineTo(z[0], z[1]); x.stroke(); }
  x.beginPath(); x.moveTo(44, 664); x.lineTo(44, 690 + (rows - 1) * gy); x.stroke();
  won.forEach((on, i) => {
    const [cx, cy] = at(i), c = hue[i % hue.length], bright = on && (tick < 0 || (i * 7 + tick) % 9 !== 0);
    x.beginPath(); x.arc(cx, cy, 15, 0, 7); x.fillStyle = on ? c : '#0B111B'; x.globalAlpha = on && !bright ? .55 : 1;
    if (bright){ x.shadowColor = c; x.shadowBlur = 24; } x.fill(); x.shadowBlur = 0; x.globalAlpha = 1;
    x.lineWidth = 2.5; x.strokeStyle = on ? '#FFFFFF' : 'rgba(255,255,255,.3)'; x.stroke();
  });
  text('US Cyber Resource Map', 950, 26, '#E8EDF5', 600);
}
function showBadge(){
  const F = Q.field, earned = BADGES.filter(b => b.ok(foundRows())).length;
  screen('Your electronic badge', 'Every badge you earn turns on a light. The board changes color when you level up.');
  const cv = document.createElement('canvas'); cv.width = 720; cv.height = 1000; cv.className = 'ebadge'; cv.setAttribute('role', 'img');
  const label = () => cv.setAttribute('aria-label', `Electronic badge for ${F.name || 'you'}: ${levelFor(points())[1]}, ${points()} points, ${earned} of ${BADGES.length} lights on`);
  label(); questBody.appendChild(cv);
  const still = catPrefersStill(); let tick = still ? -1 : 0; const draw = () => drawBadge(cv, tick);
  if (!badgeCat){ badgeCat = new Image(); badgeCat.onload = () => { badgeCat.ready = 1; }; badgeCat.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(catSvg('happy').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" ')); }
  badgeCat.addEventListener('load', () => { if (cv.isConnected) draw(); }, { once:true });
  draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (cv.isConnected) draw(); });
  if (!still){ const t = setInterval(() => { if (!cv.isConnected){ clearInterval(t); return; } if (document.hidden || !questOn) return; tick++; draw(); }, 700); }
  const name = field('Nickname on the badge (skip your real name)', 24); name.value = F.name;
  name.oninput = () => { F.name = name.value.trim(); draw(); label(); }; name.onchange = saveQuest;
  const msg = fieldNote(''); msg.setAttribute('role', 'status');
  row(primary(miniButton('Save or share the picture', () => {
    saveQuest(); drawBadge(cv, -1);
    cv.toBlob(async blob => {
      if (!blob){ msg.className = 'fieldmsg'; msg.textContent = 'This browser couldn’t make the picture. A screenshot works too.'; return; }
      const file = new File([blob], 'my-hacker-badge.png', { type:'image/png' });
      if (isMobile() && navigator.canShare && navigator.canShare({ files:[file] })){ try { await navigator.share({ files:[file] }); return; } catch(e){ if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); msg.textContent = 'Saved to your downloads.';
    }, 'image/png');
  })), miniButton('How to light more', showLogbook), miniButton('Back', openField));
}
