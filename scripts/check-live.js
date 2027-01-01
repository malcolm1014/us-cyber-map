/* Checks the live site: every file arrives whole and matches, and both library CDNs still serve the exact files the page expects.
   Usage: node scripts/check-live.js */
const crypto = require('crypto'), HOME = 'https://malcolm1014.github.io/us-cyber-map/';
let bad = 0; const fail = t => { bad++; console.log('FAIL', t); };
async function get(url){
  for (let i = 1; ; i++){
    try { const r = await fetch(url, { cache:'no-store', signal:AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('status ' + r.status); return Buffer.from(await r.arrayBuffer()); }
    catch(e){ if (i === 3) throw new Error(`${url}: ${e.message}`); await new Promise(ok => setTimeout(ok, i * 3000)); }
  }
}
(async () => {
  const info = JSON.parse(await get(HOME + 'version.json')), html = (await get(HOME)).toString('utf8');
  if (!(await get(HOME + 'sw.js')).toString('utf8').includes(`const BUILD = '${info.build}';`)) fail('sw.js and version.json are from different builds');
  for (const [f, want] of Object.entries(info.files)) try { if (crypto.createHash('sha256').update(await get(HOME + f.slice(2))).digest('hex').slice(0, 16) !== want) fail(f + ' does not match version.json'); } catch(e){ fail(e.message); }
  const pairs = [...html.matchAll(/(?:href|src)="(https:\/\/[^"]+)" integrity="(sha\d+)-([^"]+)"/g)].map(m => m.slice(1)).concat([...html.matchAll(/this\.integrity='(sha\d+)-([^']+)';this\.href='([^']+)'/g)].map(m => [m[3], m[1], m[2]]));
  if (pairs.length !== 8) fail(`expected 8 library files in the page, found ${pairs.length}`);
  for (const [url, kind, want] of pairs) try { if (crypto.createHash(kind).update(await get(url)).digest('base64') !== want) fail('checksum differs: ' + url); } catch(e){ fail(e.message); }
  console.log(`live site: build ${info.build}, ${Object.keys(info.files).length} files, ${pairs.length} library files | failed ${bad}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
