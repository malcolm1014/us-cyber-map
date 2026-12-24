/* The daily puzzle: one small puzzle a day, the same for everyone, made from the date.
   Loaded after legends.js (for seeded) and before quest.js. Each kind makes { evidence, ask, answer, hint, why }. */
const DAILY_POINTS = 10, STREAK_POINTS = 50;
const DAILY_WORDS = 'BADGE SOLDER PACKET ROUTER CIPHER SIGNAL KERNEL PYTHON SCRIPT SERVER MODEM ANTENNA FLAMINGO PIGEON LANTERN PUZZLE BINARY BUFFER COFFEE STICKER LAPTOP ROBOT LIBRARY RADIO SWITCH HACKER VILLAGE WHISKERS FIREWALL SANDBOX'.split(' ');
const MORSE = { A:'.-', B:'-...', C:'-.-.', D:'-..', E:'.', F:'..-.', G:'--.', H:'....', I:'..', J:'.---', K:'-.-', L:'.-..', M:'--', N:'-.', O:'---', P:'.--.', Q:'--.-', R:'.-.', S:'...', T:'-', U:'..-', V:'...-', W:'.--', X:'-..-', Y:'-.--', Z:'--..' };
const DAILY_PORTS = [['SSH', 22, 'secure remote login'], ['DNS', 53, 'turning names into addresses'], ['HTTP', 80, 'web pages without encryption'], ['HTTPS', 443, 'encrypted web pages'], ['SMTP', 25, 'sending mail between servers'], ['RDP', 3389, 'Windows remote desktop'], ['FTP', 21, 'old-style file transfer'], ['Telnet', 23, 'remote login with no encryption']];
const DAILY_KINDS = [
  { skill:'Binary', make:r => { const n = 17 + Math.floor(r() * 230); return { evidence:'128  64  32  16   8   4   2   1\n' + n.toString(2).padStart(8, '0').split('').map((b, i) => b.padStart(i ? 4 : 3)).join(''), ask:'What number is this?', answer:String(n), hint:'Add the numbers that have a 1 below them.', why:'Eight of these make a byte, which can count from 0 to 255.' }; } },
  { skill:'Caesar cipher', make:r => { const w = DAILY_WORDS[Math.floor(r() * DAILY_WORDS.length)], k = 1 + Math.floor(r() * 9); return { evidence:[...w].map(c => String.fromCharCode((c.charCodeAt(0) - 65 + k) % 26 + 65)).join(''), ask:`Every letter moved ${k} ${k === 1 ? 'place' : 'places'} forward. What’s the word?`, answer:w, hint:'Count backward through the alphabet. Before A comes Z.', why:'Julius Caesar used this idea. With only 25 shifts to try, a computer breaks it right away.' }; } },
  { skill:'Counting hops', make:r => { const s = [64, 128, 255][Math.floor(r() * 3)], h = 3 + Math.floor(r() * 25); return { evidence:`Sent with     TTL ${s}\nArrived with  TTL ${s - h}`, ask:'How many routers passed this message along?', answer:String(h), hint:'Each router takes 1 away.', why:'TTL means “time to live”. It keeps lost messages from circling forever.' }; } },
  { skill:'Hexadecimal', make:r => { const n = 16 + Math.floor(r() * 239); return { evidence:'0x' + n.toString(16).toUpperCase(), ask:'What is this in everyday numbers?', answer:String(n), hint:'Multiply the first digit by 16, then add the second. A is 10, B is 11, up to F, which is 15.', why:'Two hex digits are exactly one byte, so hex is a short way to write computer data.' }; } },
  { skill:'Morse code', make:r => { const w = DAILY_WORDS[Math.floor(r() * DAILY_WORDS.length)], other = shuffled(Object.keys(MORSE).filter(c => !w.includes(c)), r).slice(0, 3), key = [...new Set(w), ...other].sort(); return { evidence:[...w].map(c => MORSE[c]).join('   ') + '\n\n' + key.map(c => c + ' ' + MORSE[c]).join('\n'), ask:'What’s the word?', answer:w, hint:'Match one letter at a time with the list. A few letters are extras.', why:'Ham radio operators still use Morse code, because it gets through when voices can’t.' }; } },
  { skill:'File permissions', make:r => { const n = 1 + Math.floor(r() * 7), b = (v, c) => n & v ? c : '-'; return { evidence:`r = 4   w = 2   x = 1\n\n${b(4, 'r')}${b(2, 'w')}${b(1, 'x')}`, ask:'Which one digit means these permissions?', answer:String(n), hint:'Add up the letters you can see. A dash counts as 0.', why:'Linux stores permissions as numbers. Give people only what they need.' }; } },
  { skill:'Reading links', make:r => { const real = ['example.com', 'example.org', 'example.net'], own = Math.floor(r() * 3), fake = real[(own + 1 + Math.floor(r() * 2)) % 3], word = ['login', 'badge', 'tickets', 'news'][Math.floor(r() * 4)], style = Math.floor(r() * 3); return { evidence:style === 0 ? `https://${fake}.${word}.${real[own]}/` : style === 1 ? `https://${word}.${real[own]}/${fake}/` : `https://${fake}-${word}.${real[own]}/home`, ask:'Which site does this really go to? Type it like site.com.', answer:real[own], hint:'Find the first single slash. Read the two words just before it.', why:'The end of the name, just before the first single slash, tells you who owns the page. Tricksters put a trusted name somewhere else.' }; } },
  { skill:'Well-known ports', make:r => { const p = DAILY_PORTS[Math.floor(r() * DAILY_PORTS.length)], rest = shuffled(DAILY_PORTS.filter(x => x !== p), r).slice(0, 3); return { evidence:shuffled([p, ...rest], r).map(x => `${String(x[1]).padEnd(6)}${x[0]}`).join('\n'), ask:`Which port number is for ${p[2]}?`, answer:String(p[1]), hint:'The S in SSH and HTTPS stands for “secure”. DNS is the internet’s phone book.', why:`${p[0]} normally uses port ${p[1]}. Knowing the common ports helps you spot what doesn’t belong.` }; } },
  { skill:'Network sizes', make:r => { const n = 24 + Math.floor(r() * 7); return { evidence:`192.0.2.0/${n}\n\n32 bits in an address\n${n} bits name the network`, ask:'How many addresses are in this block?', answer:String(2 ** (32 - n)), hint:`${32 - n} bits are left over. Start at 1 and double it ${32 - n} times.`, why:'Every bit you give back to the network cuts the block in half.' }; } },
  { skill:'Password math', make:r => { const c = [[10, 'numbers'], [26, 'lowercase letters']][Math.floor(r() * 2)], n = c[0] === 10 ? 3 + Math.floor(r() * 4) : 2 + Math.floor(r() * 2); return { evidence:`${n} characters, only ${c[1]}\n${c[0]} choices for each one`, ask:'How many different passwords are possible?', answer:String(c[0] ** n), hint:`Multiply ${c[0]} by itself, using it ${n} times.`, why:'A computer could try all of these in a blink. Longer passwords are much stronger.' }; } },
];
const dailyFor = date => { const k = DAILY_KINDS[dayNumber(date) % DAILY_KINDS.length]; return { skill:k.skill, ...k.make(seeded('daily ' + date)) }; };
const dayBefore = date => { const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
/* The current streak still counts today if you haven't played yet. */
const dailyStreak = () => { let d = Q.field.daily[TODAY_YMD] ? TODAY_YMD : dayBefore(TODAY_YMD), n = 0; while (Q.field.daily[d]){ n++; d = dayBefore(d); } return n; };
/* Every full 7 days in a row pays once. A missed day never takes points away. */
const dailyWeeks = () => { let weeks = 0, run = 0, last = ''; Object.keys(Q.field.daily).sort().forEach(d => { run = last && dayBefore(d) === last ? run + 1 : 1; last = d; if (run % 7 === 0) weeks++; }); return weeks; };
const dailyPoints = () => countOf(Q.field.daily) * DAILY_POINTS + dailyWeeks() * STREAK_POINTS;
FIELD_BADGES.push(
  { icon:'📅', name:'Week streak', how:'Solve the daily puzzle 7 days in a row', ok:() => dailyWeeks() >= 1 },
  { icon:'🧩', name:'Puzzle regular', how:'Solve 30 daily puzzles', ok:() => countOf(Q.field.daily) >= 30 });

/* ---- Page half ---- */
function showDaily(badges = []){
  const p = dailyFor(TODAY_YMD), got = Q.field.daily[TODAY_YMD], streak = dailyStreak();
  screen('Daily puzzle', `${p.skill}. Everyone gets the same one today.`);
  const pre = document.createElement('pre'); pre.className = 'cipher evidence wrap'; pre.tabIndex = 0; pre.setAttribute('aria-label', 'Puzzle'); pre.textContent = p.evidence; questBody.appendChild(pre);
  if (got){
    const d = document.createElement('div'); d.innerHTML = `<div class="qtag">Solved · +${DAILY_POINTS} · ${plural(streak, 'day')} in a row</div>` + badgeHtml(Array.isArray(badges) ? badges : []); questBody.appendChild(d);
    fieldNote(`Answer: ${p.answer}`); fieldNote(p.why); fieldNote(`Come back tomorrow for a new one. Every 7 days in a row earns ${STREAK_POINTS} more points.`);
    row(primary(miniButton('Back', openField))); return;
  }
  const ask = document.createElement('p'); ask.className = 'caseask'; ask.textContent = p.ask; questBody.appendChild(ask);
  const guess = field('Your answer', 30), msg = fieldNote(streak ? `You’re on a ${streak}-day streak.` : ''); msg.setAttribute('role', 'status');
  const go = () => { if (normal(guess.value) !== normal(p.answer)){ msg.className = 'fieldmsg'; msg.textContent = 'Not yet. Take another look.'; return; } showDaily(earn(() => { Q.field.daily[TODAY_YMD] = 1; })); };
  guess.onkeydown = e => { if (e.key === 'Enter') go(); };
  row(primary(miniButton('Check', go)), miniButton('Hint', () => { msg.className = ''; msg.textContent = p.hint; }), miniButton('Back', openField));
}
