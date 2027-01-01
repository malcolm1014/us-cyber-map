# US Cyber Resource Map

A free map for students and lifelong learners to find their community.
Whether you're a kid discovering hacking for the first time, a student
looking for a cyber program, or an adult career-changer who just wants to
find your people, this map is a no-cost, no-signup way to find the hacker
cons, clubs, hackerspaces, and schools nearest you — and get in the door.

5,000+ resources across the US hacker / cybersecurity community — the
anchors people actually use to get connected: hacker cons, DEF CON groups,
2600 meetings, OWASP chapters and other meetups, hackerspaces, ham radio
clubs, top cyber schools, library makerspace programs, student STEM/cyber
pipelines, and government/research hubs. **Two-tier drill-down:** pick a
region, then a state — every state and DC/PR has at least one entry.

No login, no tracking, no cost — just open `index.html` (or the
[live map](https://malcolm1014.github.io/us-cyber-map/)) and start
exploring.

Built on the same zero-build architecture as the companion
**florida-cyber-map** (which remains the deep-dive for Florida; only its
statewide anchors are repeated here).

## What it does

- **Opens on the whole country, then drops in** — with permission, the map flies
  from the full view into the visitor's area. Shared links open as shared.
- **Around you** — pick a location for nearby events, meetups, places to
  build and learn, and one bigger trip worth planning. Worked out in the
  browser; the location isn't stored.
- **Connected events** — events that belong together (BSides Las Vegas,
  Black Hat and DEF CON) shown as one trip, with one-tap calendar export.
- **Networks** — see every local DEF CON group, 2600 meeting or OWASP
  chapter and the national event it leads to.
- **Terrain and texture** — shaded relief, sea floor, a pattern for each region and
  raised pins. “Flat map” turns it off; it starts off when the browser asks to save data.
- **Next 12 months** — event counts by month that double as a filter.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app — Leaflet + markercluster from CDN, no build step, no API keys |
| `terrain.js` | The textured ground: base map, sea floor and shaded relief, blended once per tile. Run `node scripts/check-terrain.js` |
| `quest.js` | Quest mode — the discovery game. Reads `data.js`; progress is kept only in the visitor's browser |
| `cat.js` | Ping, the quest cat — click-through messages, community lessons and what's nearby. Lessons must be true and checkable; keep each message under `CAT_MAX` characters |
| `landmarks.js` | Places for the real-world game, grouped into collections. Each must be real, open to the public and safe to stop at; run `node scripts/check-field.js` after editing |
| `field.js` | The real-world game: GPS check-ins, photos, weekly missions, people, certs and degrees, ciphers, scoreboard. Location, photos and notes never leave the browser |
| `story.js` | Five couch mysteries, The missing badge, The Night Shift, The Dark Lighthouse, The Runaway Robot and The Grand Whisker Hotel (ten cases each, teaching real skills), career paths, and the electronic badge. Evidence uses only reserved example names and addresses |
| `terminal.js` | Ping's Terminal: twelve missions that teach real Linux commands on a pretend computer. Commands must act like GNU/Linux or say they can't; run `node scripts/check-terminal.js` after editing |
| `signal.js` | The Lost Signal, a mystery whose six clues open with GPS check-ins. The numbers form a landmark's coordinates, so keep that landmark's pin in step |
| `trips.js` | Road trips: landmarks in driving order, with the cons coming up near them |
| `legends.js` | Guess-who cards about real pioneers. Facts need a source; recheck living people once a year |
| `daily.js` | A puzzle a day, made from the date |
| `conday.js` | The 3 by 3 card that opens when you check in at a con |
| `journey.js` | Before, during and after a visit: plan a day and invite someone, look closer, break the ice, keep in touch, and My story. `?lm=<code>` opens a riddle a friend sent |
| `roleplay.js` | Step into a role: five made-up stories with details to find, choices, moods and several endings. Each teaches one real lesson with a source. Run `node scripts/check-roleplay.js` after editing |
| `backup.js` | Backup codes. New kinds of saved progress must be added to `cleanSave` and `mergeSaves`, or they won't be backed up; run `node scripts/check-backup.js` |
| `greet.js` | Ping's tour on the first visit and hello after that. Update the tour when the map or game changes |
| `ping3d.js` | 3D Ping: poses, dances, outfits, and where Ping goes on the page. Plain WebGL, no library |
| `pingmind.js` | Ping’s moods, routines, reactions to touch, and small movements such as breathing, blinks and ear flicks. Numbers in, numbers out, so checks can run whole days of it |
| `pingself.js` | Who Ping is: temperament, tastes, quirk, opinions, diary, and what Ping remembers about the player. Grown from one saved number, so each player’s Ping differs |
| `pingstudy.js` | Ping’s study cards, spaced out so they return before you forget. Settled facts only |
| `pingguide.js` | Ping on the map: fetches places, visits pins, notices searches, and coaches toward a career path and certs |
| `pinghelp.js` | Ask Ping (questions answered from the map’s own data, no AI), Ping’s curious questions, and help when a search finds nothing. Run `node scripts/check-help.js` |
| `pinglife.js` | Ping’s cat life: friendship, treasures, captions, purring, the red dot game and handing over rewards |
| `data.js` | **The only file you edit** to add/remove/fix resources |
| `regions.js` | Generated region borders (5 US super-regions from state polygons) |
| `scripts/make-regions.js` | Regenerates `regions.js` from a `us-states.json` GeoJSON |

## Regions

1. **Northeast** — CT ME MA NH RI VT NJ NY PA DE MD DC
2. **Southeast** — VA WV KY TN NC SC GA FL AL MS AR LA (+PR)
3. **Midwest** — OH MI IN IL WI MN IA MO ND SD NE KS
4. **Southwest** — TX OK NM AZ
5. **West** — CO WY MT ID UT NV WA OR CA AK HI

## Categories

`con` · `meetup` · `ctf` · `maker` · `school` · `library` (library
makerspaces) · `youth` (student STEM & cyber) · `gov` · `hamradio` ·
`testing` (certification testing) · `accelerator` (startup accelerators,
incubators & VC/pitch programs)

## Editing data

Open `data.js` — the header comment documents the row format. Every row
carries `st:"XX"` (state code, drives the state drill-down) and may carry
`org:` (who runs it — only when verifiable; sponsors rotate yearly and
belong on the linked site, not in this file). Rules of the house:
coordinates are approximate (city-level is fine), **never guess contact
details** (leave `url`/`address`/`phone` empty instead), and only set
`next:` dates you've verified — they drive the Upcoming panel and
expired-date flagging.

`EVENT_TRAILS` and `COMMUNITIES` at the bottom of `data.js` define the
connected events and networks. They refer to rows by exact name, and
`node scripts/validate.js` fails if a name no longer matches. After changing
any file the page uses, run `node scripts/gen-version.js`.

Entries with an empty `url` and a "verify" note are real, known community
fixtures whose current web presence wasn't confirmed at sweep time —
confirm before traveling.

## Running

Open `index.html` in a browser. That's it. (Tiles and Leaflet come from
CDNs, so it needs internet.)

Data sweep: **July 2026**. Verified 2026 dates at sweep time: DEF CON 34
(Aug 6–9), Black Hat USA (Aug 1–6), HOPE 26 (Aug 14–16), GrrCON
(Sept 24–25), Wild West Hackin' Fest Deadwood (Oct 7–9), SAINTCON
(Oct 27–30), BSides Orlando (Sept 25–26).

## When things go wrong

- **Forgot `gen-version.js`?** Returning visitors keep the old files. `validate.js`, and GitHub's checks on every push, fail until it is run.
- **Offline or a slow server:** `sw.js` keeps one complete, fingerprinted copy of the site and uses it. A damaged or half-updated copy is never stored.
- **The map library's CDN is down:** a second CDN steps in. Both are pinned by checksum in `index.html`; change the version in all places, including `LIB_FILES` in `sw.js`.
- **The page can't start:** visitors see a "Try again" screen, not a blank page.
- **A bad row in `data.js`:** the page skips that row, and `validate.js` fails.
- **A damaged save:** progress comes back from the last good copy.

`node scripts/check-robust.js` tests all of these except the "Try again" screen and the second CDN. `node scripts/check-live.js` checks the live site, and GitHub runs it every Monday.
