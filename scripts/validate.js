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
const crypto = require('crypto');

// version.json drives the service worker's skip-the-fetch cache gate for
// data.js/regions.js — if it's stale (doesn't match the files' real
// content), the SW will think nothing changed and keep serving OLD data
// to visitors forever. This is a MUST-FIX, not a flag: exit nonzero.
function checkVersionJson(root) {
  const sha256 = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16);
  const versionPath = path.join(root, 'version.json');
  if (!fs.existsSync(versionPath)) {
    console.log('\n!!! version.json is MISSING — run `node scripts/gen-version.js` before committing. !!!');
    return false;
  }
  const version = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
  const realDataHash = sha256(path.join(root, 'data.js'));
  const realRegionsHash = sha256(path.join(root, 'regions.js'));
  let stale = [];
  if (version.dataHash !== realDataHash) stale.push('data.js');
  if (version.regionsHash !== realRegionsHash) stale.push('regions.js');
  if (stale.length) {
    console.log(`\n!!! version.json is STALE for: ${stale.join(', ')} — run \`node scripts/gen-version.js\` before committing, or visitors will keep getting OLD cached data from the service worker. !!!`);
    return false;
  }
  return true;
}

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

const versionOk = checkVersionJson(path.join(__dirname, '..'));

console.log('\n--- Summary ---');
console.log('Total entries:', RESOURCES.length);
console.log('Geo flags (point outside its state polygon):', geoFlags);
console.log('Unknown state codes:', badState);
console.log('Bad categories:', badCategory);
console.log('Missing required fields:', missingFields);
console.log('Possible exact-duplicate entries:', dupeCoords);
console.log('Broken connections:', badLinks);
console.log('version.json in sync:', versionOk);

if (!versionOk || badLinks) process.exit(1);
