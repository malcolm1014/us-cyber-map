/* Learning with Ping: short study cards that come back just before you'd forget them.
   Loaded before quest.js, because it adds badges. Progress is Q.field.study: { card:{ b:times right in a row, on:the next day to see it } }.
   Rules for cards: basic, settled facts only (nothing with a price or a version that changes), one clearly right answer,
   two clearly wrong ones, and a "why" worth reading. The first answer in a is always the right one; the page shuffles them. */
const STUDY_SETS = {
  basics:{ icon:'🧱', name:'First principles', go:'beginner', near:'Beginner-friendly places' }, network:{ icon:'🌐', name:'Networks', go:'club', near:'Student security clubs' },
  crypto:{ icon:'🔐', name:'Codes and keys', go:'ctf', near:'CTFs, where codes get broken' }, attack:{ icon:'🎣', name:'How attacks work', go:'topic:redteam', near:'Red team places' },
  defend:{ icon:'🛡️', name:'Defense', go:'topic:blueteam', near:'Blue team places' }, trace:{ icon:'🔎', name:'Following the trail', go:'topic:forensics', near:'Forensics places' },
};
const STUDY_CARDS = [
  { id:'cia', set:'basics', q:'In security, what does CIA stand for?', a:['Confidentiality, integrity, availability', 'Control, inspection, access', 'Certificates, identity, audits'], why:'Keep it secret, keep it correct, keep it running. Nearly every security goal is one of the three.' },
  { id:'integrity', set:'basics', q:'Someone quietly changes a grade in a database. What was broken?', a:['Integrity', 'Availability', 'Confidentiality'], why:'Integrity means the data is still what it should be. Nobody had to read or delete anything to break it.' },
  { id:'leastpriv', set:'basics', q:'What is least privilege?', a:['Giving each person only the access they need', 'Giving new staff no computer for a week', 'Sharing one admin account to save time'], why:'If an account is stolen, the thief gets only what it could reach. I have access to one shelf. It’s for the best.' },
  { id:'authn', set:'basics', q:'Authentication asks “Who are you?” What does authorization ask?', a:['What are you allowed to do?', 'When did you log in?', 'What is your password?'], why:'First you prove who you are, then the system decides what you may touch. People mix these up all the time.' },
  { id:'mfa', set:'basics', q:'Which one is real multi-factor authentication?', a:['A password and a security key', 'Two different passwords', 'A password and a PIN you memorized'], why:'The factors must be different kinds: something you know, have or are. Two things you know are still one kind.' },
  { id:'layers', set:'basics', q:'What does defense in depth mean?', a:['Several layers, so one failure isn’t the end', 'One very strong firewall at the front', 'Keeping the servers in a deep basement'], why:'Every lock fails someday. Layers mean a thief has to beat all of them.' },
  { id:'riskword', set:'basics', q:'A server is missing a patch. What do you call the missing patch?', a:['A vulnerability', 'A threat', 'An exploit'], why:'The weakness is the vulnerability. A threat might use it, and an exploit is how.' },
  { id:'zeroday', set:'basics', q:'What makes a hole a zero-day?', a:['The maker has had no time to fix it', 'It works for less than a day', 'It costs nothing to use'], why:'The people who could fix it have had zero days to do it.' },
  { id:'https', set:'network', q:'Which port does HTTPS normally use?', a:['443', '80', '22'], why:'443 is HTTPS, 80 is plain HTTP and 22 is SSH. These three come up everywhere.' },
  { id:'ssh', set:'network', q:'Which port does SSH normally use?', a:['22', '23', '3389'], why:'22 is SSH, which is encrypted. 23 is Telnet, which isn’t. 3389 is Windows Remote Desktop.' },
  { id:'dns', set:'network', q:'What does DNS do?', a:['Turns names into addresses', 'Encrypts web pages', 'Blocks bad websites'], why:'You type a name, and DNS finds the number to call. It’s the phone book of the internet.' },
  { id:'ping', set:'network', q:'Which protocol does the ping command use?', a:['ICMP', 'FTP', 'SMTP'], why:'It sends an echo request and waits for an echo reply. Finally, a question about me.' },
  { id:'tcp', set:'network', q:'What is the TCP three-way handshake?', a:['SYN, SYN-ACK, ACK', 'ACK, SYN, FIN', 'HELLO, OK, GO'], why:'“Can we talk?” “Yes, can we?” “Yes.” Then the data flows.' },
  { id:'udp', set:'network', q:'How does UDP differ from TCP?', a:['It sends without checking that things arrive', 'It encrypts everything that it sends', 'It only works over a Wi-Fi network'], why:'UDP skips the handshake, which makes it quick. Good for calls and games, where late is worse than lost.' },
  { id:'private', set:'network', q:'Which address is private, for use inside a local network?', a:['192.168.1.20', '8.8.8.8', '1.1.1.1'], why:'Addresses starting with 10, 192.168 and 172.16 to 172.31 are private. The open internet doesn’t route them.' },
  { id:'dhcp', set:'network', q:'What does DHCP do?', a:['Gives devices an IP address automatically', 'Checks new files for viruses', 'Stores passwords for each device'], why:'Join a network and DHCP hands you an address. Without it, somebody usually has to set each one by hand.' },
  { id:'firewall', set:'network', q:'What does a firewall do?', a:['Allows or blocks traffic by rules', 'Makes backups of files', 'Cools down the servers'], why:'A good starting rule is to block everything, then allow only what you need. Cat doors work the same way.' },
  { id:'segment', set:'network', q:'Why split a network into segments?', a:['So a break-in can’t spread as easily', 'To make the internet faster at home', 'To avoid needing passwords'], why:'If the smart fish tank gets hacked, it shouldn’t be able to reach payroll.' },
  { id:'hash', set:'crypto', q:'How is hashing different from encryption?', a:['A hash isn’t meant to be reversed', 'A hash needs two keys', 'A hash is just slower encryption'], why:'Encryption hides something so you can get it back. A hash makes a fingerprint, so you can check it.' },
  { id:'salt', set:'crypto', q:'Why add a salt before hashing a password?', a:['So equal passwords get different hashes', 'So the password can be recovered', 'So logging in is faster'], why:'Without salt, one precomputed table could crack everyone at once. I also support salt on fish.' },
  { id:'publickey', set:'crypto', q:'You want to send Pong a secret with public key encryption. Which key do you lock it with?', a:['Pong’s public key', 'Pong’s private key', 'Your own private key'], why:'Anyone may lock with the public key. Only Pong’s private key opens it, so Pong should never hand that over.' },
  { id:'signature', set:'crypto', q:'What does a valid digital signature show?', a:['Who signed it, and that it hasn’t changed', 'That nobody else has read it', 'That the message is true'], why:'Signing uses the private key, and anyone can check it with the public one. It proves the signer, not the facts.' },
  { id:'symmetric', set:'crypto', q:'What is symmetric encryption?', a:['The same key locks and unlocks', 'Two people encrypt at once', 'Encrypting a file twice'], why:'It’s fast, and AES is the famous one. The hard part is getting the key to the other person safely.' },
  { id:'base64', set:'crypto', q:'Is Base64 a kind of encryption?', a:['No, anyone can decode it', 'Yes, and it’s very strong', 'Yes, but only with a password'], why:'It only rewrites data as plain characters. No key, no secret. Lots of beginners’ CTF flags hide this way.' },
  { id:'padlock', set:'crypto', q:'A site shows HTTPS. What does that tell you?', a:['Your connection to it is encrypted', 'The site is honest', 'The site has no viruses'], why:'Scam sites use HTTPS too. It protects the trip, not the destination.' },
  { id:'phish', set:'attack', q:'What is spear phishing?', a:['Phishing aimed at one person or group', 'Phishing by phone call', 'Phishing that needs malware'], why:'It uses real details about you, so it feels right. By phone, it’s vishing. By text, smishing. None are actual fish. I checked.' },
  { id:'sqli', set:'attack', q:'What is the best defense against SQL injection?', a:['Parameterized queries', 'A longer password', 'Hiding the login page'], why:'They keep what a user types as data, so it never gets to act as a command.' },
  { id:'xss', set:'attack', q:'In cross-site scripting (XSS), where does the attacker’s script run?', a:['In the victim’s browser', 'In the database', 'On the victim’s router'], why:'The site passes along the script, and the visitor’s browser trusts it. Encoding output for the page helps stop it.' },
  { id:'ransom', set:'attack', q:'What helps most when ransomware locks your files?', a:['A tested backup kept offline', 'A second antivirus program', 'A newer, faster computer'], why:'Ransomware goes looking for backups it can reach. An offline one is out of reach. Tested means you know it works.' },
  { id:'stuffing', set:'attack', q:'What is credential stuffing?', a:['Trying leaked passwords on other sites', 'Guessing every possible password', 'Putting too many people in one account'], why:'It works because people reuse passwords. Use a different one everywhere, and a password manager to remember them.' },
  { id:'ddos', set:'attack', q:'Which part of security does a DDoS attack hit?', a:['Availability', 'Integrity', 'Confidentiality'], why:'Lots of machines flood a service until real visitors can’t get in. Nothing is stolen, but nothing works.' },
  { id:'tailgate', set:'attack', q:'What is tailgating?', a:['Following someone through a locked door', 'Reading over someone’s shoulder', 'Digging through the trash'], why:'If the person in front knows and lets them in, many people call it piggybacking. I do both. Nobody has ever asked for my badge.' },
  { id:'worm', set:'attack', q:'What can a worm do that a classic virus can’t?', a:['Spread by itself', 'Delete files', 'Infect Windows'], why:'A virus needs someone to run the infected file. A worm copies itself across the network with no help.' },
  { id:'pingood', set:'attack', q:'What must you have before testing someone else’s system?', a:['Their clear permission, with limits written down', 'A good reason, explained to them afterward', 'A certification that is still valid'], why:'Permission is the line between a tester and a criminal. Written scope protects you both.' },
  { id:'ids', set:'defend', q:'How does an IPS differ from an IDS?', a:['It can block, not just warn', 'It only works on phones', 'It’s an older word for the same thing'], why:'D is for detection, P is for prevention. One meows, the other closes the door.' },
  { id:'siem', set:'defend', q:'What is a SIEM for?', a:['Collecting logs in one place and raising alerts', 'Writing security policies for new staff', 'Encrypting laptops before they travel'], why:'One odd login means little. The same odd login on forty machines means a lot, and that’s much easier to see when logs sit together.' },
  { id:'patch', set:'defend', q:'You have 500 vulnerabilities. Which do you fix first?', a:['Ones attackers already use, on systems that matter', 'The ones with the scariest names in the news', 'Always the oldest ones, whatever they are on'], why:'CISA publishes a list of vulnerabilities known to be exploited. It’s a great place to start.' },
  { id:'fpositive', set:'defend', q:'An alert fires, but nothing bad happened. What is it?', a:['A false positive', 'A false negative', 'A true negative'], why:'A false negative is worse: something bad happened and nobody was told. Too many false alarms cause those, too.' },
  { id:'zerotrust', set:'defend', q:'What is the idea behind zero trust?', a:['Check every request, even from inside', 'Never give new people an account', 'Block the internet during work'], why:'Being inside the building isn’t proof of anything. I’m inside the building, and look at me.' },
  { id:'backup', set:'defend', q:'What is the 3-2-1 backup rule?', a:['3 copies, 2 kinds of storage, 1 off site', '3 passwords, 2 users, 1 admin', '3 backups a day for 21 days'], why:'One fire, flood or cat can’t reach all three.' },
  { id:'honeypot', set:'defend', q:'What is a honeypot?', a:['A decoy system meant to attract attackers', 'A shared list of team passwords', 'A power supply for emergencies'], why:'Nobody has a good reason to touch it, so any visitor is interesting.' },
  { id:'steps', set:'trace', q:'You find a break-in. After you identify it, what usually comes next?', a:['Contain it', 'Write the lessons learned', 'Restore everything right away'], why:'Stop the spread, then remove the cause, then recover, then learn. Restore too soon and they walk back in.' },
  { id:'volatile', set:'trace', q:'Which evidence disappears first?', a:['What’s in memory (RAM)', 'Files on the hard drive', 'Last week’s backup'], why:'RAM is lost when the power goes, so investigators collect the most fragile evidence first.' },
  { id:'custody', set:'trace', q:'What is a chain of custody?', a:['A record of who handled the evidence, and when', 'A lock for server racks', 'The order that machines restart'], why:'If you can’t show who had it, a court may not trust it. My paw prints are on everything, which is a problem.' },
  { id:'hashimage', set:'trace', q:'Why do investigators hash a copy of a drive?', a:['To prove the copy matches the original', 'To make the copy smaller', 'To hide it from the suspect'], why:'With a strong hash, a match means the data matches. Change one bit and the hash comes out completely different.' },
  { id:'metadata', set:'trace', q:'What can a photo’s metadata reveal?', a:['When it was taken, and sometimes where', 'Who will look at it next', 'The owner’s password'], why:'Cameras and phones can store the time, the model and even the location. Look before you share.' },
  { id:'utc', set:'trace', q:'Why do teams write logs in UTC?', a:['So times from different places line up', 'Because it’s encrypted', 'Because it uses less space'], why:'One attack can cross many time zones. With one clock, the story reads in order.' },
  { id:'ioc', set:'trace', q:'What is an indicator of compromise?', a:['A clue that a system was broken into', 'A score for password strength', 'A type of firewall'], why:'It might be a bad address, a strange file or an odd login. Share them, and other teams can check for the same guest.' },
];
/* Where each card was checked, December 2026. A new card needs an entry here. */
const STUDY_SOURCES = {
  cia:'https://csrc.nist.gov/glossary/term/cia',
  integrity:'https://csrc.nist.gov/glossary/term/integrity',
  leastpriv:'https://csrc.nist.gov/glossary/term/least_privilege',
  authn:'https://csrc.nist.gov/glossary/term/authorization',
  mfa:'https://csrc.nist.gov/glossary/term/multi_factor_authentication',
  layers:'https://csrc.nist.gov/glossary/term/defense_in_depth',
  riskword:'https://csrc.nist.gov/glossary/term/vulnerability',
  zeroday:'https://en.wikipedia.org/wiki/Zero-day_vulnerability',
  https:'https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml',
  ssh:'https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml',
  dns:'https://www.rfc-editor.org/rfc/rfc1034',
  ping:'https://www.rfc-editor.org/rfc/rfc792',
  tcp:'https://www.rfc-editor.org/rfc/rfc9293',
  udp:'https://www.rfc-editor.org/rfc/rfc768',
  private:'https://www.rfc-editor.org/rfc/rfc1918',
  dhcp:'https://www.rfc-editor.org/rfc/rfc2131',
  firewall:'https://csrc.nist.gov/glossary/term/deny_by_default',
  segment:'https://www.cisa.gov/stopransomware/ransomware-guide',
  hash:'https://csrc.nist.gov/glossary/term/cryptographic_hash_function',
  salt:'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html',
  publickey:'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-175Br1.pdf',
  signature:'https://csrc.nist.gov/glossary/term/digital_signature',
  symmetric:'https://csrc.nist.gov/glossary/term/symmetric_key_algorithm',
  base64:'https://www.rfc-editor.org/rfc/rfc4648',
  padlock:'https://www.digicert.com/blog/how-to-identify-fraudulent-websites',
  phish:'https://www.nist.gov/itl/smallbusinesscyber/training/glossary',
  sqli:'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html',
  xss:'https://owasp.org/www-community/attacks/xss/',
  ransom:'https://www.cisa.gov/stopransomware/ransomware-guide',
  stuffing:'https://owasp.org/www-community/attacks/Credential_stuffing',
  ddos:'https://csrc.nist.gov/glossary/term/distributed_denial_of_service',
  tailgate:'https://en.wikipedia.org/wiki/Piggybacking_(security)',
  worm:'https://csrc.nist.gov/glossary/term/worm',
  pingood:'https://csrc.nist.gov/glossary/term/rules_of_engagement',
  ids:'https://nvlpubs.nist.gov/nistpubs/legacy/sp/nistspecialpublication800-94.pdf',
  siem:'https://www.cisa.gov/audiences/state-local-tribal-and-territorial-government/secure-us-sltt/use-logging-government-systems',
  patch:'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
  fpositive:'https://nvlpubs.nist.gov/nistpubs/legacy/sp/nistspecialpublication800-94.pdf',
  zerotrust:'https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-207.pdf',
  backup:'https://www.cisa.gov/audiences/small-and-medium-businesses/secure-your-business/back-up-business-data',
  honeypot:'https://csrc.nist.gov/glossary/term/honeypot',
  steps:'https://nvlpubs.nist.gov/nistpubs/specialpublications/nist.sp.800-61r3.pdf',
  volatile:'https://www.rfc-editor.org/rfc/rfc3227',
  custody:'https://csrc.nist.gov/glossary/term/chain_of_custody',
  hashimage:'https://nvlpubs.nist.gov/nistpubs/legacy/sp/nistspecialpublication800-86.pdf',
  metadata:'https://www.in.gov/cybersecurity/blog/posts/whats-in-a-picture-lots-and-lots-of-data',
  utc:'https://graylog.org/post/time-zones-a-loggers-worst-nightmare/',
  ioc:'https://csrc.nist.gov/glossary/term/indicator_of_compromise',
};
/* Days to wait after 1, 2, 3... right answers in a row. A miss comes back tomorrow. */
const STUDY_WAIT = [1, 1, 3, 7, 16, 35], STUDY_TOP = 5, STUDY_ROUND = 5;
const studyDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const studyGot = () => STUDY_CARDS.filter(c => (Q.field.study[c.id] || {}).b >= 1), studyKnown = () => STUDY_CARDS.filter(c => (Q.field.study[c.id] || {}).b >= 3);
const studyDue = (set, day = TODAY_YMD) => STUDY_CARDS.filter(c => (!set || c.set === set) && Q.field.study[c.id] && Q.field.study[c.id].on <= day).sort((a, b) => Q.field.study[a.id].on < Q.field.study[b.id].on ? -1 : 1);
/* What to ask now: up to three that are due, so repeats never crowd out new ones, then new ones. */
const studyRound = (set, rnd = Math.random) => { const fresh = STUDY_CARDS.filter(c => (!set || c.set === set) && !Q.field.study[c.id]).map(c => [rnd(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const due = studyDue(set), keep = Math.max(3, STUDY_ROUND - fresh.length); return [...due.slice(0, keep), ...fresh, ...due.slice(keep)].slice(0, STUDY_ROUND); };
function studyMark(id, right){ const b = right ? Math.min(STUDY_TOP, ((Q.field.study[id] || {}).b || 0) + 1) : 0; return Q.field.study[id] = { b, on:studyDay(TODAY_YMD, STUDY_WAIT[b]) }; }
const STUDY_YES = ['Yes! I knew you knew.', 'Correct. Have a fish.', 'Right! I barely helped.', 'Yes. You’re getting scary good.', 'Correct! My ears went up.'];
const STUDY_NO = ['Not quite. I guessed that too, once.', 'Close! We’ll see this one again tomorrow.', 'Nope, and that’s how it sticks.', 'Not this time. I’ll bring it back.'];
FIELD_BADGES.push(
  { icon:'📖', name:'Study buddy', how:'Get 10 of Ping’s study cards right', ok:() => studyGot().length >= 10 },
  { icon:'🧠', name:'It stuck', how:'Get 20 study cards right 3 times in a row', ok:() => studyKnown().length >= 20 });

/* ---- Page half ---- */
function showStudy(set){
  const list = studyRound(set); let i = 0, right = 0; const st = set && STUDY_SETS[set];
  if (!list.length){ screen('All caught up', 'Nothing is due. Cards come back just before you’d forget them.'); row(miniButton('Back', showCoach)); return; }
  const next = () => i < list.length ? card(list[i]) : done();
  function card(c){
    const s = STUDY_SETS[c.set]; screen(c.q, `${s.icon} ${s.name} · ${i + 1} of ${list.length}`);
    const box = document.createElement('div'); questBody.appendChild(box);
    c.a.map((t, k) => [Math.random(), t, k]).sort((a, b) => a[0] - b[0]).forEach(([, t, k]) => box.appendChild(qButton('qopt studyopt', `<span><b>${esc(t)}</b></span>`, () => answer(c, k))));
    row(miniButton('Stop here', showCoach));
  }
  function answer(c, k){
    const ok = k === 0; if (ok) right++; i++; screen(ok ? 'Right!' : 'Not quite', c.q); fieldNote(`${ok ? '✓' : 'The answer:'} ${c.a[0]}`, 'fieldlog'); earn(() => studyMark(c.id, ok));
    const from = document.createElement('a'); from.href = STUDY_SOURCES[c.id]; from.target = '_blank'; from.rel = 'noopener'; from.style.color = 'var(--accent)'; from.textContent = `Source: ${new URL(from.href).hostname.replace(/^www\./, '')} ↗`; fieldNote('').appendChild(from);
    row(primary(miniButton(i < list.length ? 'Next card' : 'Finish', next))); catSay([{ t:`${pickFrom(ok ? STUDY_YES : STUDY_NO)} ${c.why}`, mood:ok ? 'happy' : '' }]); pingDo(ok ? 'happy' : 'look', 1.6);
  }
  function done(){
    screen(`${right} of ${list.length} right`, right === list.length ? 'A clean sweep. I’m telling Pong.' : 'The ones you missed come back tomorrow. That’s the trick to remembering.');
    const s = st || STUDY_SETS[list[list.length - 1].set]; fieldNote('Now see it for real.'); row(primary(miniButton(`📍 ${s.near}`, () => pingFetch(s.go))), ...(studyRound(set).length ? [miniButton('5 more', () => showStudy(set))] : []), miniButton('Back', showCoach)); if (right === list.length) pingDance(3);
  }
  next();
}
