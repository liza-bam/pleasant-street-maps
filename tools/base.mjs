// Makes base/, a light copy of the basemap (land, water, roads, state lines), for a preview that can't reach maps.lazy.vacations. Run build.mjs first, then: npm i pmtiles && node tools/base.mjs
import { PMTiles } from 'pmtiles';
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const src = new PMTiles('https://maps.lazy.vacations/us-20260829.pmtiles');
const read = (f) => JSON.parse(readFileSync(f));
const homes = read('data/index.json').cells.flatMap((c) => read(`data/homes/${c.join('-')}.json`));
const xy = (lng, lat, z) => { const n = 2 ** z, s = Math.sin(lat * Math.PI / 180); return [Math.floor((lng + 180) / 360 * n), Math.floor((.5 - Math.log((1 + s) / (1 - s)) / 4 / Math.PI) * n)]; };
const want = new Set();
for (let z = 0; z <= 6; z++) { const [a, b] = xy(z < 5 ? -179 : -140, z < 5 ? 70 : 56, z), [c, d] = xy(z < 5 ? -10 : -50, z < 5 ? 0 : 15, z); for (let x = a; x <= c; x++) for (let y = b; y <= d; y++) want.add(`${z}/${x}/${y}`); }
for (let z = 7; z <= 9; z++) for (const k of new Set(homes.map(([lng, lat]) => xy(lng, lat, z).join('/')))) { const [x, y] = k.split('/').map(Number); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) want.add(`${z}/${x + i}/${y + j}`); }
// keeps whole layers of a tile, by the zoom they start at
const KEEP = { earth: 0, water: 0, boundaries: 0, roads: 7 }, text = new TextDecoder();
const cut = (u, zoom) => {
  const out = []; let i = 0;
  const int = () => { let r = 0, s = 0, c; do { c = u[i++]; r += (c & 127) * 2 ** s; s += 7; } while (c & 128); return r; };
  while (i < u.length) {
    const from = i; int(); const size = int(), to = i + size; let name = '';
    while (i < to && !name) { const tag = int(); if ((tag & 7) === 0) int(); else { const n = int(); if (tag === 10) name = text.decode(u.subarray(i, i + n)); i += n; } }
    i = to;
    if (zoom >= KEEP[name]) out.push(u.subarray(from, to));
  }
  return gzipSync(Buffer.concat(out));
};
const tiles = [...want], got = []; let next = 0;
await Promise.all(Array.from({ length: 32 }, async () => { while (next < tiles.length) { const k = next++, [z, x, y] = tiles[k].split('/').map(Number), r = await src.getZxy(z, x, y); if (r) got[k] = cut(new Uint8Array(r.data), z); } }));
rmSync('base', { recursive: true, force: true }); mkdirSync('base');
const index = {}; let part = [], size = 0, n = 0;
const flush = () => { writeFileSync(`base/${n++}.bin`, Buffer.concat(part)); part = []; size = 0; };
tiles.forEach((k, i) => { const b = got[i]; if (!b) return; if (size + b.length > 1.5e6) flush(); index[k] = [n, size, b.length]; part.push(b); size += b.length; });
flush();
writeFileSync('base/index.json', JSON.stringify(index));
