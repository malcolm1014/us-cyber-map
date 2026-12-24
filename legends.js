/* Legends: guess-who cards about real people who built computing and hacking. Loaded after story.js
   and before quest.js. Facts come from each person's Wikipedia introduction (checked December 2026).
   Never invent quotes, and keep clues free of the person's name. `see` is a LANDMARKS id. Wrong
   choices come from the same `group`, so each group needs at least four people. */
const LEGEND_POINTS = [30, 20, 10];
const LEGENDS = [
  { id:'lovelace', group:'make', name:'Ada Lovelace', clues:['An English mathematician and writer from the 1800s.', 'Had a famous poet for a father: Lord Byron.', 'Saw that Babbage’s planned machine could do far more than arithmetic.'], about:'Often called the first computer programmer, a century before there were computers to program.' },
  { id:'morse', group:'make', name:'Samuel Morse', see:'morse', clues:['Was a successful portrait painter first.', 'Helped invent a telegraph that needed only one wire.', 'A code of dots and dashes carries this name.'], about:'Helped make the telegraph a business, and Morse code is still used on the radio today.' },
  { id:'turing', group:'code', name:'Alan Turing', clues:['An English mathematician who studied at Cambridge and Princeton.', 'Imagined a simple machine that could compute anything computable.', 'Helped the Allies read messages from the German Enigma machine.'], about:'Widely seen as the father of computer science. A famous test for thinking machines is named after him.' },
  { id:'clarke', group:'code', name:'Joan Clarke', clues:['An English code breaker who also studied coins.', 'Worked at Bletchley Park in World War II.', 'Received an MBE in 1946 for work on Enigma, and never looked for the spotlight.'], about:'One of the key code breakers on the Enigma project.' },
  { id:'esf', group:'code', name:'Elizebeth Smith Friedman', see:'fabyan', clues:['Worked for the U.S. Treasury, Coast Guard, Navy and Army.', 'Read the coded messages of smugglers during Prohibition.', 'Has been called America’s first female cryptanalyst.'], about:'Broke enemy codes in both World Wars, and introduced her husband William to code breaking.' },
  { id:'driscoll', group:'code', name:'Agnes Meyer Driscoll', clues:['An American code breaker in both World Wars.', 'Some people used the nickname “Madame X”.', 'Known as the first lady of naval cryptology.'], about:'A leading U.S. Navy code breaker, also known as “Miss Aggie”.' },
  { id:'lamarr', group:'code', name:'Hedy Lamarr', clues:['Born in Austria, and famous for something other than science.', 'Starred in “Samson and Delilah” in 1949.', 'A Hollywood star who also invented a radio guidance system.'], about:'A film star and an inventor. She worked on radio guidance during World War II.' },
  { id:'shannon', group:'code', name:'Claude Shannon', clues:['An American mathematician, engineer and inventor.', 'Showed how true-or-false logic could run electronic circuits.', 'Called the father of information theory.'], about:'Laid the foundations of the Information Age, and helped start the field of artificial intelligence.' },
  { id:'hopper', group:'space', name:'Grace Hopper', clues:['Earned a Ph.D. in mathematics before joining the Navy.', 'Was one of the first programmers of the Harvard Mark I.', 'A rear admiral whose language FLOW-MATIC shaped COBOL.'], about:'Believed programs should work on any machine, and is often credited with the first compiler.' },
  { id:'johnson', group:'space', name:'Katherine Johnson', see:'yankeeclipper', clues:['Worked for 33 years at NASA and the agency before it.', 'Was a “human computer”, trusted with very hard calculations.', 'Worked out paths and launch windows for Project Mercury.'], about:'Her orbital math was critical to the first U.S. crewed spaceflights.' },
  { id:'vaughan', group:'space', name:'Dorothy Vaughan', see:'yankeeclipper', clues:['Was a schoolteacher before a long career at Langley, in Virginia.', 'Became a supervisor of the West Area Computers in 1949.', 'Learned Fortran alone, then taught it to the whole team.'], about:'The first African American woman to supervise a group of staff at Langley. When machines arrived, she got her team ready.' },
  { id:'easley', group:'space', name:'Annie Easley', clues:['Born in Birmingham, Alabama, and finished high school at the top of the class.', 'Started college studying pharmacy.', 'A computer scientist who worked on NASA’s early rocket technology.'], about:'Built a career at NASA at a time when segregation closed many doors.' },
  { id:'granville', group:'space', name:'Evelyn Boyd Granville', clues:['Graduated from Smith College in 1945.', 'Earned a Ph.D. at Yale in 1949.', 'The second African American woman to earn a math Ph.D. from an American university.'], about:'A mathematician who did pioneering work in computing.' },
  { id:'west', group:'space', name:'Gladys West', clues:['An American mathematician in the Air Force Hall of Fame.', 'Built mathematical models of the exact shape of the Earth.', 'You use this work every time you check in here. It became part of GPS.'], about:'Her models of the Earth were built into GPS. She died in January 2026, at 95.' },
  { id:'hamilton', group:'space', name:'Margaret Hamilton', clues:['Started two software companies in Cambridge, Massachusetts.', 'Came up with the term “software engineering”.', 'Led the team that wrote the Apollo moon missions’ flight software.'], about:'Her team’s code flew to the moon. She died in September 2026, at 90.' },
  { id:'wilkes', group:'space', name:'Mary Allen Wilkes', clues:['Later became a lawyer.', 'Designed logic and wrote programs in the early days of computing.', 'Known for work on the LINC, which many call the first personal computer.'], about:'A programmer and logic designer on the LINC computer.' },
  { id:'lawson', group:'make', name:'Jerry Lawson', clues:['One of the first African American computer engineers in Silicon Valley.', 'Founded a game company called Video-Soft.', 'Led the team that made game cartridges you could swap.'], about:'Called the father of the game cartridge, for his work on the Fairchild Channel F.' },
  { id:'ritchie', group:'make', name:'Dennis Ritchie', clues:['An American computer scientist who often worked with Ken Thompson.', 'Helped create the Unix operating system.', 'Created the C programming language.'], about:'Unix and C shaped most of the software you use today.' },
  { id:'tomlinson', group:'net', name:'Ray Tomlinson', clues:['An American programmer who worked on the ARPANET.', 'In 1971, made it possible to send notes between different computers.', 'Picked the @ sign for email addresses.'], about:'Wrote the first program that sent email from one computer to another.' },
  { id:'feinler', group:'net', name:'Elizabeth “Jake” Feinler', clues:['Ran an information center in California from 1972 to 1989.', 'This team kept the early internet’s directory of names.', 'We have .com, .org and .gov because of this group.'], about:'Led the team that created WHOIS and the names at the end of web addresses.' },
  { id:'cerf', group:'net', name:'Vint Cerf', clues:['Has won the Turing Award and the Presidential Medal of Freedom.', 'Worked closely with Robert Kahn.', 'Co-developed TCP/IP, the rules every internet message follows.'], about:'One of the people called “the fathers of the internet”.' },
  { id:'postel', group:'net', name:'Jon Postel', clues:['An American computer scientist who cared a lot about standards.', 'Edited the RFCs, the documents that explain how the internet works.', 'Ran the office that hands out internet numbers, IANA, until 1998.'], about:'Quietly kept the internet organized for years.' },
  { id:'diffie', group:'code', name:'Whitfield Diffie', clues:['An American cryptographer and mathematician.', 'Co-wrote a 1976 paper called “New Directions in Cryptography”.', 'With Martin Hellman, found a way to agree on a secret key in public.'], about:'Diffie–Hellman key exchange helped make private messages between strangers possible.' },
  { id:'wozniak', group:'make', name:'Steve Wozniak', clues:['An engineer who helped start the personal computer revolution.', 'Was the main designer of a computer that came out in 1977.', 'Co-founded Apple with Steve Jobs.'], about:'“Woz” built the Apple I and was the main designer of the Apple II.' },
  { id:'dean', group:'make', name:'Mark Dean', clues:['An American inventor and engineer, born in 1957.', 'Holds three of the nine original patents for a famous 1981 computer.', 'Became the first African American IBM Fellow in 1995.'], about:'Helped create the IBM PC, and led a team that built a one-gigahertz chip.' },
  { id:'perlman', group:'net', name:'Radia Perlman', clues:['Did famous work at Digital Equipment Corporation.', 'Found ways for networks to organize themselves.', 'Invented the Spanning Tree Protocol.'], about:'Her work keeps network messages from going around in circles.' },
  { id:'bernerslee', group:'net', name:'Tim Berners-Lee', clues:['An English computer scientist who has taught at Oxford and MIT.', 'Suggested a system for managing information in March 1989.', 'Invented the World Wide Web.'], about:'Made the first web browser and web server, plus HTML and the URL.' },
  { id:'torvalds', group:'make', name:'Linus Torvalds', clues:['A software engineer born in Finland in 1969.', 'Made Git, the tool programmers use to share code.', 'Started the Linux kernel in 1991.'], about:'Linux runs phones, servers and supercomputers, and anyone can read its code.' },
  { id:'stoll', group:'hack', name:'Clifford Stoll', clues:['An astronomer who ended up catching a hacker.', 'Followed the trail while working at a lab in Berkeley in 1986.', 'Wrote “The Cuckoo’s Egg” about the chase.'], about:'His investigation led to the capture of the hacker Markus Hess.' },
  { id:'mudge', group:'hack', name:'Peiter “Mudge” Zatko', clues:['Was a member of the Cult of the Dead Cow.', 'The best-known member of the hacker group L0pht.', 'Did early work on buffer overflows, and is known by one short nickname.'], about:'Helped teach the world about software flaws, then went to work at DARPA.' },
  { id:'moss', group:'hack', name:'Jeff Moss', clues:['An American hacker and security expert.', 'Goes by the name Dark Tangent.', 'Founded both DEF CON and Black Hat.'], about:'Started the two big conferences that fill Las Vegas with hackers every summer.' },
  { id:'kaminsky', group:'hack', name:'Dan Kaminsky', clues:['A security researcher known for talks at Black Hat.', 'Was trusted to help guard the keys to the internet’s address book.', 'Found a serious flaw in DNS, the system that turns names into addresses.'], about:'The New York Times called him an “internet security savior”. He died in 2021, at 42.' },
];
const legendPoints = () => LEGENDS.reduce((n, l) => n + ((Q.field.legends[l.id] || {}).pts || 0), 0), legendsMet = () => LEGENDS.filter(l => Q.field.legends[l.id]).length;
/* Small steady numbers from text, so choices and cards are the same on every visit. */
const seedOf = text => { let h = 2166136261; for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const seeded = text => { let s = seedOf(text); return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffled = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const legendChoices = l => { const rnd = seeded('legend ' + l.id); return shuffled([l, ...shuffled(LEGENDS.filter(x => x !== l && x.group === l.group), rnd).slice(0, 3)], rnd); };
FIELD_BADGES.push(
  { icon:'🧑‍🏫', name:'Legend keeper', how:'Meet 8 legends', ok:() => legendsMet() >= 8 },
  { icon:'🏛️', name:'Hall of fame', how:'Meet every legend', ok:() => legendsMet() === LEGENDS.length });

/* ---- Page half ---- */
function showLegends(){
  screen('Legends', 'Real people who built this world. Guess who it is from the clues. Fewer clues, more points.');
  const left = LEGENDS.filter(l => !Q.field.legends[l.id]), met = LEGENDS.filter(l => Q.field.legends[l.id]);
  if (left.length) row(primary(miniButton(met.length ? 'Next mystery person' : 'Start', () => showLegend(left[seedOf(TODAY_YMD + met.length) % left.length]))));
  if (met.length){ fieldHead(`You’ve met ${met.length} of ${LEGENDS.length}`); met.forEach(l => fieldRow(l.name, '+' + Q.field.legends[l.id].pts, true, () => showLegend(l))); }
  row(miniButton('Back', openField));
}
function showLegend(l, badges = []){
  const got = Q.field.legends[l.id];
  screen(got ? l.name : 'Who is it?', '');
  if (got){
    const d = document.createElement('div'); d.innerHTML = `<div class="qtag">Met ${esc(got.on)} · +${got.pts}</div>` + badgeHtml(badges); questBody.appendChild(d);
    fieldNote(l.about); fieldHead('The clues'); l.clues.forEach(c => fieldNote(c));
    const place = LANDMARKS.find(x => x.id === l.see); if (place){ fieldHead('Walk in their footsteps'); fieldRow('Mystery in ' + place.city, Q.field.stamps['lm:' + place.id] ? '✓ Found' : '+100', !!Q.field.stamps['lm:' + place.id], () => showLandmark(place)); }
    row(primary(miniButton('More legends', showLegends)), miniButton('Back', openField)); return;
  }
  /* Clues already shown stay shown, so leaving and coming back doesn't win extra points. */
  const seen = () => Math.min(Q.field.hints[l.id] || 1, 3), list = document.createElement('ol'); list.className = 'clues'; questBody.appendChild(list);
  const msg = fieldNote(''); msg.setAttribute('role', 'status');
  const more = miniButton('Another clue', () => { reveal(); msg.className = ''; msg.textContent = 'New clue added.'; });
  const draw = () => { list.innerHTML = l.clues.slice(0, seen()).map(c => `<li>${esc(c)}</li>`).join(''); more.hidden = seen() === 3; };
  const reveal = () => { Q.field.hints[l.id] = Math.min(seen() + 1, 3); saveQuest(); draw(); };
  legendChoices(l).forEach(o => { const b = qButton('qopt casepick', `<span>${esc(o.name)}</span>`, () => {
    if (o === l){ const e = earn(() => { Q.field.legends[l.id] = { on:TODAY_YMD, pts:LEGEND_POINTS[seen() - 1] }; delete Q.field.hints[l.id]; }); showLegend(l, e); return; }
    b.disabled = true; msg.className = 'fieldmsg'; msg.textContent = seen() < 3 ? 'Not this time. Here’s another clue.' : 'Not this time. Try again.'; if (seen() < 3) reveal();
  }); questBody.appendChild(b); });
  row(more, miniButton('Back', showLegends)); draw();
}
