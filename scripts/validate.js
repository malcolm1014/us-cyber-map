// Validate data.js: point-in-state coordinate check + basic schema sanity.
//
// Every past enrichment session reconstructed this point-in-polygon check
// from scratch via `node -e "..."`. Saving it here means future sessions
// (and CI, eventually) can just run `node scripts/validate.js` instead.
//
// A FLAG from the point-in-state check is not automatically a bug — real
// coastal/border resources correctly sit just outside their state's
// simplified polygon (Golden Gate Bridge, Honolulu, El Paso, etc). Treat
// every flag as "investigate," not "fix blindly." See project memory for
// the running list of known-good flags.
//
// Usage: node scripts/validate.js

const fs = require('fs');
const path = require('path');

// A stale version.json makes the service worker keep serving old files, so it fails the run.
const { inSync } = require('./gen-version.js');

function loadVars(relPath, ...names) {
  const src = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8').replace(/\bconst\b/g, 'var');
  const fn = new Function(src + `\nreturn {${names.join(',')}};`);
  return fn();
}

const { RESOURCES, EVENT_TRAILS, COMMUNITIES } = loadVars('data.js', 'RESOURCES', 'EVENT_TRAILS', 'COMMUNITIES');
const { STATE_GEO } = loadVars('regions.js', 'STATE_GEO');

function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    const intersect = (yi > pt[1]) !== (yj > pt[1]) &&
      pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function inState(lng, lat, code) {
  const f = STATE_GEO.features.find(f => f.properties.code === code);
  if (!f) return null; // unknown state code — separate error, not a geo flag
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
  return polys.some(poly => pointInPolygon([lng, lat], poly[0]));
}

const VALID_CATEGORIES = new Set([
  'con', 'meetup', 'ctf', 'maker', 'school', 'library', 'youth', 'gov', 'hamradio', 'testing', 'accelerator', 'gadgets',
]);

let geoFlags = 0, badState = 0, badCategory = 0, missingFields = 0, dupeCoords = 0;
const seenCoords = new Map(); // "lat,lng" -> [names]

for (const r of RESOURCES) {
  if (!r.name || !r.category || r.lat == null || r.lng == null || !r.st || !r.region) {
    console.log('MISSING FIELDS:', r.name || '(unnamed)');
    missingFields++;
    continue;
  }
  if (!VALID_CATEGORIES.has(r.category)) {
    console.log('BAD CATEGORY:', r.name, '->', r.category);
    badCategory++;
  }
  const ok = inState(r.lng, r.lat, r.st);
  if (ok === null) {
    console.log('UNKNOWN STATE CODE:', r.name, '->', r.st);
    badState++;
  } else if (!ok) {
    console.log('GEO FLAG:', r.name, `(${r.st}) at ${r.lat},${r.lng}`);
    geoFlags++;
  }
  const key = `${r.lat.toFixed(4)},${r.lng.toFixed(4)}`;
  if (!seenCoords.has(key)) seenCoords.set(key, []);
  seenCoords.get(key).push(r.name);
}

for (const [coord, names] of seenCoords) {
  if (names.length > 1) {
    const uniqueNames = new Set(names);
    if (uniqueNames.size < names.length) {
      // Same name at the same coordinate more than once = likely a true duplicate.
      console.log('POSSIBLE DUPLICATE:', [...uniqueNames].join(', '), 'at', coord, `(x${names.length})`);
      dupeCoords++;
    }
  }
}

// Connections (EVENT_TRAILS / COMMUNITIES) refer to rows by exact name. A
// miss or an ambiguous name breaks the feature, so it fails the run.
let badLinks = 0;
const nameCount = {};
for (const r of RESOURCES) nameCount[r.name] = (nameCount[r.name] || 0) + 1;
for (const [label, names] of [
  ...EVENT_TRAILS.map(t => [`trail "${t.key}"`, t.stops]),
  ...COMMUNITIES.map(c => [`community "${c.key}"`, c.flagships]),
]) {
  for (const n of names) if (nameCount[n] !== 1) {
    console.log('BROKEN CONNECTION:', label, '->', n, `(${nameCount[n] || 0} matches)`);
    badLinks++;
  }
}
for (const c of COMMUNITIES) {
  const re = new RegExp(c.match);
  if (!RESOURCES.some(r => r.category === 'meetup' && re.test(r.name))) {
    console.log('BROKEN CONNECTION: community matches no meetups ->', c.key);
    badLinks++;
  }
}

const versionOk = inSync();
if (!versionOk) console.log('\n!!! version.json is OUT OF DATE: run `node scripts/gen-version.js` before committing, or visitors keep the old files. !!!');

// Broken values the page would trip over: bad links, impossible dates, lists that aren't lists.
let badValues = 0;
const bad = (r, what) => { console.log('BAD VALUE:', r.name, '->', what); badValues++; };
const realDate = v => /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
for (const r of RESOURCES) {
  for (const k of ['url', 'cfpUrl', 'cftUrl', 'cfvUrl']) if (r[k]) { try { if (!/^https?:$/.test(new URL(r[k]).protocol)) bad(r, k); } catch { bad(r, `${k} ${r[k]}`); } }
  for (const k of ['next', 'verified']) if (r[k] && !realDate(r[k])) bad(r, `${k} ${r[k]}`);
  for (const k of ['topics', 'certs', 'talks', 'events']) if (r[k] !== undefined && !Array.isArray(r[k])) bad(r, `${k} is not a list`);
  if (typeof r.lat !== 'number' || typeof r.lng !== 'number') bad(r, 'lat/lng is not a number');
  if (!r.city) bad(r, 'no city');
  if (![1, 2, 3, 4, 5].includes(r.region)) bad(r, `region ${r.region}`);
}

console.log('\n--- Summary ---');
console.log('Total entries:', RESOURCES.length);
console.log('Geo flags (point outside its state polygon):', geoFlags);
console.log('Unknown state codes:', badState);
console.log('Bad categories:', badCategory);
console.log('Missing required fields:', missingFields);
console.log('Possible exact-duplicate entries:', dupeCoords);
console.log('Broken connections:', badLinks);
console.log('Bad values:', badValues);
console.log('version.json in sync:', versionOk);

if (!versionOk || badLinks || badValues || badState || badCategory || missingFields) process.exit(1);
