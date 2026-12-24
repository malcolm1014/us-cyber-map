/* Road trips for the real-world game: landmarks in driving order. Loaded after landmarks.js and
   before quest.js. Stops are LANDMARKS ids; keep each next stop within a day's drive. */
const TRIP_POINTS = 150;
const TRIPS = [
  { id:'strip', icon:'🎰', name:'Summer camp warm-up', line:'See Las Vegas before the talks start.', stops:['lasair', 'vegassign', 'highroller', 'sphere', 'mob', 'fremont'] },
  { id:'silicon', icon:'💾', name:'How the valley got its name', line:'From one garage to a museum full of machines.', stops:['hpgarage', 'shockley', 'chm', 'techsj'] },
  { id:'wires', icon:'🏙️', name:'The wires of New York', line:'Buildings the internet runs through, and one with no windows.', stops:['hudson60', 'thomas33', 'momath', 'intrepid', 'movingimage'] },
  { id:'signalsma', icon:'🏮', name:'Messages of Massachusetts', line:'Lanterns, holograms and a cable under the sea.', stops:['oldnorth', 'mos', 'mitmuseum', 'frenchcable'] },
  { id:'capital', icon:'🕶️', name:'Secrets around the capital', line:'Words, spies, codes and very old computers.', stops:['planetword', 'spymuseum', 'cryptomuseum', 'systemsource'] },
  { id:'r66', icon:'🛣️', name:'Weird Route 66', line:'A smiling whale, a sideways parking lot and rockets in between.', stops:['bluewhale', 'smok', 'stafford', 'cadillac'] },
  { id:'ohio', icon:'👩‍🚀', name:'Ohio, home of astronauts', line:'Small towns that sent people to space.', stops:['ralphie', 'glenn', 'cosi', 'armstrong', 'usaf'] },
  { id:'gulf', icon:'🚀', name:'Rocket road', line:'Follow the moon rockets from Alabama to Texas.', stops:['rocket', 'mcwane', 'infinity', 'wwii', 'houston'] },
  { id:'plains', icon:'🌽', name:'Missiles and corn', line:'Across the plains, from a strange tower to a corn palace.', stops:['devils', 'sdair', 'minuteman', 'cornpalace'] },
  { id:'desert', icon:'🌵', name:'Desert secrets', line:'A missile, a sealed world, a crater and the stars.', stops:['titan', 'pima', 'biosphere', 'meteor', 'lowell'] },
  { id:'sunshine', icon:'🧜', name:'Mermaids to moonshots', line:'Across Florida, from a spring full of mermaids to the launch pads.', stops:['weeki', 'mosi', 'phoebe', 'dali', 'orlandosci', 'ponce', 'kennedy'] },
  { id:'queens', icon:'🌐', name:'The whole world in a day', line:'A steel planet, real rockets and a subway station that never moves.', stops:['unisphere', 'nysci', 'movingimage', 'transit'] },
  { id:'ocean', icon:'🐛', name:'Battleships and bugs', line:'A big ship, a bigger bug and some very old computers.', stops:['cove', 'bluebug', 'rwpark', 'ricm'] },
  { id:'bigsky', icon:'🐄', name:'Big things, big sky', line:'The Dakotas think large.', stops:['sue', 'dignity', 'walldrug', 'sdair'] },
  { id:'delta', icon:'🐸', name:'Frogs and blues', line:'Up the Mississippi Delta, from Kermit’s creek to Memphis.', stops:['kermit', 'bbking', 'civilrights', 'sun'] },
  { id:'bayplay', icon:'🕹️', name:'Free play by the bay', line:'Pinball, old arcade machines and video games you can touch.', stops:['mecanique', 'made', 'pacpinball', 'hornet'] },
  { id:'wisconsin', icon:'🧀', name:'Wisconsin did what?', line:'A giant telescope, mustard, a scrap metal spaceship and a very strange house.', stops:['yerkes', 'mustard', 'forevertron', 'rock'] },
  { id:'northwest', icon:'🌲', name:'Goonies to sparks', line:'Up the Northwest, from a movie jail to a troll.', stops:['goonies', 'kontrol', 'omsi', 'connections', 'troll', 'spark'] },
];
const tripStops = t => t.stops.map(id => LANDMARKS.find(l => l.id === id)), tripFound = t => t.stops.filter(id => Q.field.stamps['lm:' + id]).length;
const tripDone = t => !!Q.field.trips[t.id] || tripFound(t) === t.stops.length, tripsDone = () => TRIPS.filter(tripDone).length;
const tripMiles = t => { const s = tripStops(t); return s.slice(1).reduce((n, l, i) => n + milesTo(s[i], l), 0); };
/* Conventions still to come near any stop, soonest first. */
const tripCons = t => { const s = tripStops(t); return RESOURCES.filter(r => r.category === 'con' && r.next && !isPast(r) && !isVague(r) && !looksInactive(r)).map(r => ({ r, d:Math.min(...s.map(l => milesTo(l, r))) })).filter(o => o.d <= 60).sort((a, b) => (a.r.next < b.r.next ? -1 : a.r.next > b.r.next ? 1 : a.d - b.d)).slice(0, 4); };
FIELD_BADGES.push(
  { icon:'🚙', name:'Road tripper', how:'Finish a road trip', ok:() => tripsDone() >= 1 },
  { icon:'🧳', name:'Long hauler', how:'Finish 4 road trips', ok:() => tripsDone() >= 4 });

/* ---- Page half ---- */
function showTrips(){
  screen('Road trips', `Landmarks that go well together. Finish a trip for ${TRIP_POINTS} points. Go in any order, and take as many visits as you need.`);
  const near = t => suggestLoc ? Math.min(...tripStops(t).map(l => milesTo(suggestLoc, l))) : 0;
  [...TRIPS].sort((a, b) => near(a) - near(b)).forEach(t => questBody.appendChild(qButton('qopt', `<span class="qi" aria-hidden="true">${t.icon}</span><span><b>${esc(t.name)}</b><span>${esc(t.line)} ${tripDone(t) ? '★ Finished' : `${tripFound(t)} of ${t.stops.length} stops`}</span></span>`, () => showTrip(t))));
  row(miniButton('Back', openField));
}
function showTrip(t){
  const s = tripStops(t), cons = tripCons(t), total = tripMiles(t);
  screen(t.name, t.line);
  s.forEach((l, i) => { const got = !!Q.field.stamps['lm:' + l.id]; fieldRow(`${i + 1}. ${got ? l.name : 'Mystery in ' + l.city}`, got ? '✓ Found' : i ? '+' + fmtMiles(milesTo(s[i - 1], l)) : 'Start', got, () => showLandmark(l)); });
  fieldNote(tripDone(t) ? `Trip finished, +${TRIP_POINTS}!` : `About ${fmtMiles(total)} in straight lines. Roads are longer. The driver drives, and someone else plays.`);
  if (cons.length){ fieldHead('Cons along the way'); cons.forEach(o => questBody.appendChild(stopButton(o.r, fmtDates(o.r) + ' · in ' + o.r.city))); }
  row(primary(miniButton('📍 Check in', checkIn)), miniButton('All trips', showTrips));
  drawLandmarks(s); L.polyline(s.map(l => [l.lat, l.lng]), { color:'#FFC53D', weight:3, opacity:.75, dashArray:'6 8', interactive:false }).addTo(questLayer);
  fitQuest(s.map(l => [l.lat, l.lng]), 13);
}
