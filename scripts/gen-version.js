// Generates version.json: a tiny sidecar file with a content hash of data.js
// and regions.js. The service worker fetches this (always no-store, it's
// ~100 bytes) before deciding whether to bother re-downloading the big
// files — if the hash it already has cached matches, it skips the network
// fetch for data.js/regions.js entirely instead of blindly refetching
// ~535KB/91KB gz every single visit.
//
// This does NOT touch the no-store discipline for data.js/regions.js
// themselves (still fetched network-first, no browser HTTP cache involved)
// — it only adds a cheap pre-check using the service worker's own explicit
// Cache Storage, which is author-controlled and not subject to the browser
// HTTP-cache staleness bug that no-store was adopted to avoid. See sw.js.
//
// Run this any time data.js or regions.js changes, before committing —
// same discipline as running validate.js before a push.
//
// Usage: node scripts/gen-version.js

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function sha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

const root = path.join(__dirname, '..');
const dataHash = sha256(path.join(root, 'data.js'));
const regionsHash = sha256(path.join(root, 'regions.js'));

const version = {
  dataHash,
  regionsHash,
  generated: new Date().toISOString(),
};

fs.writeFileSync(
  path.join(root, 'version.json'),
  JSON.stringify(version) + '\n'
);

console.log('Wrote version.json:', version);
