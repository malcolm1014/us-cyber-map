/* Con cards: a 3 by 3 card of things to do at a convention. A card opens when you check in at a con
   while it's on. Loaded after legends.js (for seeded) and before quest.js. Ids are saved: don't rename them. */
const SQUARE_POINTS = 10, LINE_POINTS = 50, FULL_POINTS = 100;
const SQUARES = [
  { id:'talk', icon:'🎤', text:'Watch a talk about something new to you' }, { id:'village', icon:'🏕️', text:'Visit a village or hands-on area' },
  { id:'hello', icon:'👋', text:'Say hello to someone standing alone' }, { id:'ask', icon:'🙋', text:'Ask a speaker a question after a talk' },
  { id:'thanks', icon:'🙏', text:'Thank a volunteer' }, { id:'water', icon:'💧', text:'Drink water and eat a real meal' },
  { id:'hands', icon:'🔧', text:'Try something with your hands' }, { id:'sticker', icon:'🏷️', text:'Trade or give away a sticker' },
  { id:'rules', icon:'📋', text:'Read the code of conduct' }, { id:'note', icon:'📝', text:'Write down one thing you learned' },
  { id:'far', icon:'🗺️', text:'Meet someone from another state' }, { id:'ctf', icon:'🚩', text:'Watch or join a contest' },
  { id:'quiet', icon:'🌙', text:'Take a quiet break' }, { id:'way', icon:'🧭', text:'Help someone find their way' },
  { id:'built', icon:'🤖', text:'See something a person built' }, { id:'next', icon:'📅', text:'Ask someone which con they like best' },
  { id:'safe', icon:'🔒', text:'Turn off Wi-Fi and Bluetooth when you don’t need them' }, { id:'again', icon:'💬', text:'Message someone you met, to say it was nice' },
];
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const cardFor = id => shuffled(SQUARES, seeded('card ' + id)).slice(0, 9);
const ticks = id => { const c = Q.field.cards[id] || {}; return cardFor(id).map(s => !!c[s.id]); };
const cardLines = id => { const t = ticks(id); return LINES.filter(l => l.every(i => t[i])).length; };
const cardPoints = id => { const n = ticks(id).filter(Boolean).length; return n * SQUARE_POINTS + (cardLines(id) ? LINE_POINTS : 0) + (n === 9 ? FULL_POINTS : 0); };
/* Only cards for cons with a real GPS check-in count. */
const conCards = () => Object.keys(Q.field.stamps).filter(id => (byId.get(id) || {}).category === 'con');
const cardsPoints = () => conCards().reduce((n, id) => n + cardPoints(id), 0);
FIELD_BADGES.push(
  { icon:'🎟️', name:'Three in a row', how:'Finish a line on a con card', ok:() => conCards().some(id => cardLines(id) >= 1) },
  { icon:'🎪', name:'Did it all', how:'Fill a whole con card', ok:() => conCards().some(id => ticks(id).every(Boolean)) });

/* ---- Page half ---- */
function showConDay(){
  screen('Con day', 'Check in at a con while it’s on to open its card. Each card has nine things worth doing.');
  const mine = conCards(); if (mine.length){ fieldHead('Your cards'); mine.forEach(id => fieldRow(byId.get(id).name, `${ticks(id).filter(Boolean).length} of 9`, ticks(id).every(Boolean), () => showConCard(id))); }
  const cons = RESOURCES.filter(r => r.category === 'con' && r.next && !isPast(r) && !isVague(r) && !looksInactive(r)), on = cons.filter(r => isOngoing(r) && !mine.includes(resourceId(r)));
  const line = r => fmtDates(r) + ' · in ' + r.city + (suggestLoc ? ' · ' + fmtMiles(milesTo(suggestLoc, r)) : '');
  if (on.length){ fieldHead('On right now'); on.slice(0, 5).forEach(r => questBody.appendChild(stopButton(r, line(r)))); }
  const soon = cons.filter(r => !isOngoing(r)).filter(r => !suggestLoc || milesTo(suggestLoc, r) <= 250).sort((a, b) => a.next < b.next ? -1 : a.next > b.next ? 1 : 0).slice(0, 4);
  if (soon.length){ fieldHead(suggestLoc ? 'Next ones near you' : 'Coming up'); soon.forEach(r => questBody.appendChild(stopButton(r, line(r)))); }
  fieldHead('Before you go');
  fieldNote('Update your phone. Pack water, a snack, a charger and comfortable shoes. Pick two talks, and leave the rest of the day open for people.');
  row(primary(miniButton('📍 I’m at a con', checkIn)), miniButton('Ask Ping for tips', askPing), miniButton('Back', openField));
}
function showConCard(id, badges = [], at = -1){
  const c = byId.get(id), t = ticks(id), full = t.every(Boolean);
  screen(c.name, full ? 'You did it all. Now go tell someone about it.' : `Tap a square when you’ve done it. Three in a row earns ${LINE_POINTS} extra.`);
  if (badges.length) showBadges(badges);
  const grid = document.createElement('div'); grid.className = 'concard'; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Con card, 3 by 3');
  cardFor(id).forEach((s, i) => { const b = qButton('consq' + (t[i] ? ' got' : ''), `<span aria-hidden="true">${s.icon}</span><span>${esc(s.text)}</span>`, () => {
    const e = earn(() => { const k = Q.field.cards[id] = Q.field.cards[id] || {}; if (k[s.id]) delete k[s.id]; else k[s.id] = TODAY_YMD; }); showConCard(id, e, i);
  }); b.setAttribute('aria-pressed', t[i]); grid.appendChild(b); });
  questBody.appendChild(grid); if (at >= 0) grid.children[at].focus({ preventScroll:true });
  fieldNote(`${cardPoints(id)} points from this card. It runs on trust, so play fair.`);
  row(miniButton('All con cards', showConDay), miniButton('Back', openField));
}
