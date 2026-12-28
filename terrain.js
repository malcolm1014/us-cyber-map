/* The textured base map. Each tile blends three pictures once, as it loads: the plain base map, the
   sea floor and shaded relief. Doing it here, not with CSS blending, keeps moving the map smooth.
   The first half is plain math, so scripts/check-terrain.js can test it. Loaded before the page script. */
const TERRAIN_SEA_MAX = 9, TERRAIN_RELIEF_MAX = 13;
/* Color changes as 3 by 3 tables, using the same numbers as the CSS filters of the same names. */
const colorTable = {
  saturate:s => [.213 + .787 * s, .715 - .715 * s, .072 - .072 * s, .213 - .213 * s, .715 + .285 * s, .072 - .072 * s, .213 - .213 * s, .715 - .715 * s, .072 + .928 * s],
};
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
/* tint colors the gray base map. relief turns a gray level into shade, where 1 leaves the ground alone. */
const TERRAIN_LOOKS = {
  dark:{ tint:[.71, .80, .93], sea:{ contrast:1.5, table:colorTable.saturate(2.4), gain:1.15, mix:1 }, relief:v => clamp01(1.82 * clamp01((.55 * v - .5) * 2 + .5)) },
  light:{ tint:[1, 1, 1], sea:{ contrast:1, table:colorTable.saturate(1.3), gain:1, mix:.75 }, relief:v => .25 + .75 * clamp01(1.62 * clamp01((.62 * v - .5) * 1.6 + .5)) },
};
Object.values(TERRAIN_LOOKS).forEach(k => { k.shade = Float32Array.from({ length:256 }, (_, i) => k.relief(i / 255)); });
/* Blend into base, an array of red, green, blue, alpha. sea and relief are the same size, or null. */
function shadeTile(base, sea, relief, look){
  const { tint, shade, sea:s } = look, t = s.table;
  for (let i = 0; i < base.length; i += 4){
    const k = relief ? shade[relief[i]] : 1; let r = tint[0] * k, g = tint[1] * k, b = tint[2] * k;
    if (sea){
      const x = clamp01((sea[i] / 255 - .5) * s.contrast + .5), y = clamp01((sea[i + 1] / 255 - .5) * s.contrast + .5), z = clamp01((sea[i + 2] / 255 - .5) * s.contrast + .5);
      r *= 1 - s.mix + s.mix * clamp01(s.gain * (t[0] * x + t[1] * y + t[2] * z)); g *= 1 - s.mix + s.mix * clamp01(s.gain * (t[3] * x + t[4] * y + t[5] * z)); b *= 1 - s.mix + s.mix * clamp01(s.gain * (t[6] * x + t[7] * y + t[8] * z));
    }
    base[i] *= r; base[i + 1] *= g; base[i + 2] *= b;
  }
  return base;
}
/* Relief stops at zoom 13. Closer in, use the matching corner of the last tile there is. */
function reliefPart(c){
  const up = Math.max(0, c.z - TERRAIN_RELIEF_MAX), n = 2 ** up;
  return { z:c.z - up, x:Math.floor(c.x / n), y:Math.floor(c.y / n), left:(c.x % n + n) % n / n, top:c.y % n / n, size:1 / n };
}

/* ---- Page half ---- */
const ESRI_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const TerrainLayer = typeof L === 'undefined' ? null : L.GridLayer.extend({
  initialize(look, options){ this.look = TERRAIN_LOOKS[look]; this.base = look === 'light' ? 'Canvas/World_Light_Gray_Base' : 'Canvas/World_Dark_Gray_Base'; L.setOptions(this, options); },
  createTile(coords, done){
    const c = document.createElement('canvas'), size = 256; c.width = c.height = size; c.setAttribute('role', 'presentation');
    const get = (service, z, x, y) => new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => no(new Error('tile')); im.src = `${ESRI_TILES}${service}/MapServer/tile/${z}/${y}/${x}`; });
    const pen = c.getContext('2d', { willReadFrequently:true }), wrap = this._wrapCoords(coords), part = reliefPart(wrap);
    const read = (im, sx = 0, sy = 0, k = 1) => { if (!im) return null; pen.drawImage(im, sx * im.width, sy * im.height, k * im.width, k * im.height, 0, 0, size, size); return pen.getImageData(0, 0, size, size); };
    /* The base has to load. Without the sea floor or relief, the tile is only plainer. */
    Promise.all([get(this.base, wrap.z, wrap.x, wrap.y), wrap.z <= TERRAIN_SEA_MAX ? get('Ocean/World_Ocean_Base', wrap.z, wrap.x, wrap.y).catch(() => null) : null, get('Elevation/World_Hillshade', part.z, part.x, part.y).catch(() => null)]).then(([base, sea, relief]) => {
      const s = read(sea), r = read(relief, part.left, part.top, part.size), b = read(base);
      shadeTile(b.data, s && s.data, r && r.data, this.look); pen.putImageData(b, 0, 0); done(null, c);
    }).catch(e => done(e, c));
    return c;
  },
});
