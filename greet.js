/* Ping's hello: a tour of the map and the game on the first visit, and a short hello after that.
   It opens by itself when the map does, unless the link was made to show one place, trail or game.
   Loaded last, after quest.js. Every message must fit CAT_MAX. */
const tourLines = small => [
  { t:`Hi, I’m Ping! Welcome to the map. It has ${RESOURCES.length.toLocaleString('en-US')} places and events for people who are curious about hacking and cybersecurity.`, mood:'happy' },
  { t:'Each pin is a real place or event: a con, a school, a meetup, a workshop. Tap one for details. A circle with a number is a group of pins. Tap it to zoom in.' },
  { t:small ? 'Colors show the kind of place. Tap List at the bottom to search, or to pick what you see. In there, Explore has events by month and groups that go together.'
    : 'Colors show the kind of place. Use the side panel to search, or to pick what you see. Its Explore tab has events by month and groups that go together.' },
  { t:'I live here, so I’ll follow you around. Stroke me for a purr, or tap me to ask, study or fetch. Too much cat? Tap me, then More, and you can turn off my sound or hide me.', mood:'happy' },
  { t:'It’s also a game! Tap Play and choose a quest. You’ll open mystery doors, and there’s a real place behind each one. You can do that from your couch.' },
  { t:'Then take it outside, and bring a friend. Check in at landmarks, cons and schools to earn points and badges. There’s also a daily puzzle, six mysteries, and a pretend computer to try.' },
  { t:'Two tips. Dates and places change, so check the website before you travel. And your points stay in this browser, so make a backup code now and then.' },
  { t:'That’s the tour! You don’t need any experience. You belong here. What should we do first?', mood:'happy' } ];
/* A con starting soon, to give returning visitors something new. */
const nextCon = () => RESOURCES.filter(r => r.category === 'con' && r.next && r.next > TODAY_YMD && !isVague(r) && !looksInactive(r)).sort((a, b) => a.next < b.next ? -1 : a.next > b.next ? 1 : 0)[0];
function helloLines(){
  const n = dailyStreak(), solved = !!Q.field.daily[TODAY_YMD], con = nextCon();
  const first = Q.run && Q.run.from && Q.run.stops.length ? 'Welcome back! Your quest is right where you left it.' : solved ? `Welcome back! Today’s puzzle is solved. That’s ${plural(n, 'day')} in a row.` : n ? `Welcome back! Solve today’s puzzle to keep your ${n}-day streak going.` : 'Welcome back! There’s a new puzzle today, if you want a quick one.';
  const lines = [{ t:first, mood:'happy' }], soon = con && `Coming up: ${con.name} in ${con.city}, ${fmtDates(con)}.`;
  const hey = awayLine(pingAway, TODAY_YMD), nick = pingNick(), told = recallLine(pingBook().told, TODAY_YMD);
  if (hey) lines.unshift({ t:(nick ? `${nick}! ` : '') + hey, mood:'happy' }); if (told && pingAway) lines.push({ t:told });
  const next = journeyHello(TODAY_YMD); if (next) lines.splice(1, 0, { t:next });
  const mine = savedSoon(); if (mine) lines.splice(1, 0, { t:savedLine(mine), place:mine });
  if (soon && soon.length <= CAT_MAX && mine !== con) lines.push({ t:soon, place:con });
  return lines;
}
const greetable = search => !Q.cat.quiet && !Q.cat.said.nohello && !['pin', 'trail', 'net', 'play', 'lm'].some(k => new URLSearchParams(search).has(k));

/* ---- Page half ---- */
function greet(tour){
  const go = fn => () => { closeQuest(); if (fn) fn(); };
  questOn = true; questCard.hidden = false; document.body.classList.add('quest-on', 'greeting');
  if (isMobile()) setMobileView('map');
  screen(tour ? 'Welcome to the map' : 'Hello again', '');
  if (tour && !points()) document.getElementById('questScore').textContent = '';
  const opt = (icon, name, line, fn) => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${icon}</span><span><b>${esc(name)}</b><span>${esc(line)}</span></span>`, fn));
  opt('▶', 'Play the game', Q.run && Q.run.from ? 'Pick up your quest where you left off.' : 'Quests, landmarks and badges.', openQuest);
  if (!Q.field.daily[TODAY_YMD]) opt('🧩', 'Today’s puzzle', 'It takes a minute.', () => { openQuest(); showDaily(); });
  if (navigator.geolocation) opt('◎', 'Show what’s near me', 'Uses your location, if you say yes.', go(() => {
    if (suggestLoc){ if (!isMobile()) setPanelTab('explore'); return; }
    locBannerEl.classList.add('visible'); document.getElementById('lbYes').click();
  }));
  opt('❓', 'Ask Ping a question', 'About places, events, or how to start.', () => { openQuest(); showAsk(); });
  opt('◈', 'Look around the map', 'I’ll be under Play if you need me.', go());
  row(...(tour ? [] : [miniButton('Take the tour', () => greet(true))]), miniButton('Don’t greet me', go(() => { Q.cat.said.nohello = 1; saveQuest(); })));
  if (tour){ Q.cat.said.tour = 1; Q.cat.said.welcome = 1; saveQuest(); }
  catSay(tour ? tourLines(isMobile()) : helloLines(), { hold:true });   // keep the card small, so the map shows
}
if (greetable(OPENED_WITH)){
  greet(!Q.cat.said.tour);
  document.activeElement.blur();   // it opened by itself, so leave the keyboard at the top of the page
}
/* An invitation from a friend opens the riddle they picked. */
{ const l = linkedLandmark(OPENED_WITH); if (l) openInvited(l); }
