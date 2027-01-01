// Fingerprints every file the page needs, writes them to version.json and stamps BUILD in sw.js.
// The service worker uses them to skip unchanged downloads and to refuse a broken or half-updated copy.
//
// Usage: node scripts/gen-version.js           after changing any file, before committing
//        node scripts/gen-version.js --check   only says whether it is needed (used by validate.js)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), at = f => path.join(root, f);
const hash = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
const STAMP = /const BUILD = '[0-9a-f]{16}';/;

function work(){
  const sw = fs.readFileSync(at('sw.js'), 'utf8'); if (!STAMP.test(sw)) throw new Error('sw.js has no BUILD line');
  const names = [...sw.match(/const SHELL_FILES = \[([\s\S]*?)\];/)[1].matchAll(/'(\.\/[^']+)'/g)].map(m => m[1]);
  const files = Object.fromEntries(names.map(f => [f, hash(fs.readFileSync(at(f)))]));
  const build = hash(JSON.stringify(files) + sw.replace(STAMP, ''));
  return { sw:sw.replace(STAMP, `const BUILD = '${build}';`), same:sw.includes(`const BUILD = '${build}';`), version:{ build, dataHash:files['./data.js'], regionsHash:files['./regions.js'], files } };
}
function inSync(){
  const w = work(); let old = {}; try { old = JSON.parse(fs.readFileSync(at('version.json'), 'utf8')); } catch(e){ /* missing or broken */ }
  return w.same && Object.keys(w.version).every(k => JSON.stringify(old[k]) === JSON.stringify(w.version[k]));
}
module.exports = { inSync };
if (require.main === module){
  if (inSync()) console.log('version.json and sw.js are up to date.');
  else if (process.argv.includes('--check')){ console.log('OUT OF DATE: run `node scripts/gen-version.js`, or visitors keep the old files.'); process.exit(1); }
  else {
    const w = work(); fs.writeFileSync(at('sw.js'), w.sw);
    fs.writeFileSync(at('version.json'), JSON.stringify({ ...w.version, generated:new Date().toISOString() }) + '\n');
    console.log('Stamped build', w.version.build, 'over', Object.keys(w.version.files).length, 'files.');
  }
}
