/* Checks terrain.js: blending keeps colors in range, darkens slopes and deep water, and close zooms pick the right corner. */
const fs = require('fs'), path = require('path'), vm = require('vm'), t = fs.readFileSync(path.join(__dirname, '..', 'terrain.js'), 'utf8'), c = {};
vm.runInNewContext(t.slice(0, t.indexOf('/* ---- Page half')) + ';globalThis.G = { TERRAIN_LOOKS, shadeTile, reliefPart };', c); const G = c.G;
let n = 0, bad = 0; const ok = (what, yes) => { n++; if (!yes){ bad++; console.log('FAIL', what); } };
const px = (...v) => Uint8ClampedArray.from([...v, 255]), sum = p => p[0] + p[1] + p[2], one = (look, b, s, r) => G.shadeTile(px(b, b, b), s && px(...s), r === undefined ? null : px(r, r, r), G.TERRAIN_LOOKS[look]);
for (const look of ['dark', 'light']){
  const shade = G.TERRAIN_LOOKS[look].shade; ok(look + ' shade never brightens and never reverses', shade.every((v, i) => v >= 0 && v <= 1 && (!i || v >= shade[i - 1])));
  ok(look + ' slope is darker than flat ground', sum(one(look, 60, null, 90)) < sum(one(look, 60, null, 180)));
  const deep = one(look, 60, [120, 160, 200], 180), shelf = one(look, 60, [190, 215, 235], 180), land = one(look, 60, [240, 238, 230], 180); ok(look + ' deep water is darkest, land is brightest', sum(deep) < sum(shelf) && sum(shelf) < sum(land)); ok(look + ' water is blue', deep[2] > deep[0]);
  ok(look + ' stays solid', deep[3] === 255); ok(look + ' works with base only', sum(one(look, 60)) > 0);
}
for (const z of [3, 13, 14, 16]) for (const [x, y] of [[0, 0], [5, 7], [13677, 24817]]){ const p = G.reliefPart({ z, x, y }); ok(`corner ${z}/${x}/${y}`, p.z === Math.min(z, 13) && p.left >= 0 && p.left + p.size <= 1 && p.top + p.size <= 1 && Math.abs((p.x + p.left) / p.size - x) < 1e-6 && Math.abs((p.y + p.top) / p.size - y) < 1e-6); }
const big = new Uint8ClampedArray(262144).fill(120), at = process.hrtime.bigint(); for (let i = 0; i < 20; i++) G.shadeTile(big, big, big, G.TERRAIN_LOOKS.dark);
console.log(`terrain checks ${n} | failed ${bad} | ${(Number(process.hrtime.bigint() - at) / 2e7).toFixed(1)} ms a tile`); process.exit(bad ? 1 : 0);
