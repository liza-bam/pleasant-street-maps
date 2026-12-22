// Reads the homes that pleasant.vacations shows now and writes data/ for the maps. Run it after every publish: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const LIVE = 'https://pleasant.vacations/';
const NEAR = 1;        // km from the sea
const SHARED = 20;     // this many homes on one point: the point may be the middle of the town, so it says nothing about the sea
const MOST = 1500;     // homes in one file
const json = async (path) => { for (let t = 0; ; t++) try { const r = await fetch(LIVE + path); if (!r.ok) throw Error(`${r.status} ${path}`); return await r.json(); } catch (e) { if (t === 3) throw e; } };
const each = async (list, fn, n = 24) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) await fn(list[i++]); })); };
const write = (name, value) => writeFileSync(new URL(`data/${name}.json`, import.meta.url), JSON.stringify(value));
const group = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (k != null) m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return m; };
const rad = Math.PI / 180;
const km = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] + b[1]) / 2 * rad), a[1] - b[1]) * 111.2;
const at = (h) => [h.lng, h.lat];

const manifest = await json('manifest.json');
const files = [...manifest.cells, ...Object.values(manifest.unlocated)].map((c) => c.cards);
const byId = new Map();
await each(files, async (path) => { const d = await json(path); for (const h of d.cards ?? d) byId.set(h.id, h); });
const all = [...byId.values()], homes = all.filter((h) => h.lat != null);
const { towns } = await json(manifest.places);

// a home whose point is far outside its state has the wrong state and destination, so the nearest place counts instead
const states = JSON.parse(readFileSync(new URL('states.json', import.meta.url))).features;
const edges = Object.fromEntries(states.map((f) => { const p = f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2), x = p.map((c) => c[0]), y = p.map((c) => c[1]); return [f.properties.id, [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]]; }));
const outside = (state, [x, y]) => { const b = state !== 'AK' && edges[state]; return !!b && (x < b[0] - .3 || x > b[2] + .3 || y < b[1] - .3 || y > b[3] + .3); };
for (const h of homes) h.astray = outside(h.state, at(h));

// what a home's name says
const NOT_POOL = /pool[\s-]*(tables?|tbles?|hall|cue)|(tide|whirl|swirl|kiddie|baby|car|biddeford)[\s-]*pool/gi;
const NOT_SKI = /(jet|water)[\s-]*ski\w*|(south|sunny) slope|swim, ski|skis and seas|ski harbor|…$|season pass/i;
const WARM = ['FL', 'SC', 'AL', 'GA', 'LA', 'MS', 'TX', 'DE', 'HI'];
const says = {
  'hot-tubs': (h) => /hot[\s-]?tub|jacuzzi/i.test(h.name),
  pools: (h) => /\bpools?\b/i.test(h.name.replace(NOT_POOL, '')),
  dogs: (h) => h.pets === 'yes' || h.pets === 'conditional',
  kids: (h) => h.kids === 'yes' || h.kids === 'conditional',
  ski: (h) => /\bski(ing|ers?|resort|way|loft)?\b|\bslopes?\b|\bslope[\s-]?side/i.test(h.name) && !NOT_SKI.test(h.name) && !WARM.includes(h.state),
};

// one house, one owner: the only home on its own website, or on its own page of a site builder, with no word of an inn or a company in the name or address
const BUILDERS = 'hospitable.rentals byhospitable.com guestybookings.com directstays.com holidayfuture.com lodgify.com ownerrez.com futurestay.com igms.com wixsite.com weebly.com wordpress.com directbyhost.com lazy.vacations staydirectly.com tripod.com webs.com blogspot.com godaddysites.com square.site bookeddirectly.com canva.site'.split(' ');
const MANY = /\b(inns?|b ?& ?b'?s?|b and b|bed (and|&|n) breakfast|hotels?|motels?|hostels?|resorts?|realty|real estate|realtors?|rentals|properties|vacations|homes|houses|cottages|cabins|villas|condos|apartments|suites|rooms|units|campgrounds?|camp|camping|rv|park|glamping|yurts|lodging|lodges|management|llc|inc|group|company|stays|getaways|retreats|escapes|estates|hospitality|stables|plantation|village|marina|treehouses|domes|tents|chalets|bungalows|lofts|operator|team|gallery|club|restaurant|cuisine|dining|dinning|facilities|winery|vineyards?|guest ?house)\b/i;
const MANY_SITES = /(inn|bnb|bandb|motel|hotel|resort|realty|realestate|rentals|properties|vacations|homes|cottages|cabins|villas|condos|suites|campground|lodging|management|group|stays|getaways|retreats|escapes|estates|hospitality|reservations|booking|llc)s?$|^(secure|book|reservations|reserve|rentals|stay)\./i;
const site = (h) => { try { return new URL(h.websiteUrl).hostname.replace(/^www\./, ''); } catch { return ''; } };
const root = (s) => s.split('.').slice(-2).join('.');
const sites = group(all, site), roots = group(all, (h) => root(site(h)));
says['one-owner'] = (h) => {
  const s = site(h), r = root(s), built = BUILDERS.includes(r);
  return sites.get(s).length === 1 && (built || roots.get(r).length === 1) && /property$/.test(h.recordType) && !MANY.test(h.name) && !MANY_SITES.test(built ? s.split('.')[0] : s.replace(/\.[^.]+$/, ''));
};

// how far the sea is: the coastline cut into cells of .02 degrees, each home measured to the pieces round it
const CELL = .02, coast = new Map();
for (const line of JSON.parse(readFileSync(new URL('coast.json', import.meta.url)))) {
  let x = 0, y = 0, before;
  for (let i = 0; i < line.length; i += 2) {
    const p = [(x += line[i]) / 1e4, (y += line[i + 1]) / 1e4];
    if (before) for (let s = 0, n = Math.ceil(km(before, p)) + 1; s <= n; s++) {
      const k = `${Math.floor((before[0] + (p[0] - before[0]) * s / n) / CELL)},${Math.floor((before[1] + (p[1] - before[1]) * s / n) / CELL)}`;
      if (!coast.has(k)) coast.set(k, new Set());
      coast.get(k).add([before, p]);
    }
    before = p;
  }
}
const toLine = (h, [a, b]) => {
  const w = Math.cos(h.lat * rad), dx = (b[0] - a[0]) * w, dy = b[1] - a[1], px = (h.lng - a[0]) * w, py = h.lat - a[1];
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - t * dx, py - t * dy) * 111.2;
};
const here = group(homes, (h) => `${h.lng},${h.lat}`);
says['by-the-sea'] = (h) => {
  if (h.lat == null || here.get(`${h.lng},${h.lat}`).length >= SHARED) return false;
  const x = Math.floor(h.lng / CELL), y = Math.floor(h.lat / CELL);
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const piece of coast.get(`${x + i},${y + j}`) ?? []) if (toLine(h, piece) <= NEAR) return true;
  return false;
};

// the place of a home: its destination, or the nearest town or destination when it has none
const middle = (list, i) => list.map((h) => at(h)[i]).sort((a, b) => a - b)[list.length >> 1];
const box = (list) => {
  const c = [middle(list, 0), middle(list, 1)], near = list.filter((h) => km(c, at(h)) < 60), from = near.length ? near : list;
  const cut = (i, q) => { const v = from.map((h) => at(h)[i]).sort((a, b) => a - b); return +v[Math.round(q * (v.length - 1))].toFixed(4); };
  return [cut(0, .03), cut(1, .03), cut(0, .97), cut(1, .97)];
};
const destinations = [...group(homes, (h) => h.destination && !h.astray ? `${h.destination}|${h.state}` : null)].filter(([, list]) => list.length >= 5)
  .map(([key, list]) => { const [name, state] = key.split('|'); return { name, state, box: box(list), c: [middle(list, 0), middle(list, 1)] }; });
const known = new Set(destinations.map((d) => `${d.name}|${d.state}`));
const named = towns.filter((t) => t.center && !outside(t.state, t.center) && t.count >= 20 && /^[A-Z][A-Za-z.' -]+$/.test(t.town) && !/county|resort/i.test(t.town) && !known.has(`${t.town}|${t.state}`)).map((t) => ({ name: t.town, state: t.state, c: t.center, box: t.bounds }));
const nearest = (h, list, most) => { let best = null, d = most; for (const p of list) if ((h.astray || p.state === h.state) && Math.abs(p.c[1] - h.lat) < .4) { const k = km(p.c, at(h)); if (k < d) { d = k; best = p; } } return best; };
const placeOf = new Map(destinations.map((d) => [`${d.name}|${d.state}`, d]));
for (const h of homes) h.place = (!h.astray && placeOf.get(`${h.destination}|${h.state}`)) || (nearest(h, named, 12) ?? nearest(h, destinations, 25));

rmSync(new URL('data', import.meta.url), { recursive: true, force: true });
mkdirSync(new URL('data/homes', import.meta.url), { recursive: true });

const totals = {};
for (const [theme, test] of Object.entries(says)) {
  const found = all.filter(test), dots = found.filter((h) => h.lat != null);
  const places = [...group(dots, (h) => h.place)].map(([p, list]) => ({ name: p.name, state: p.state, n: list.length, at: [middle(list, 0), middle(list, 1)], box: box(list) })).sort((a, b) => b.n - a.n);
  totals[theme] = found.length;
  write(theme, { places, dots: dots.flatMap((h) => [Math.round(h.lng * 1e5), Math.round(h.lat * 1e5)]) });
  console.log(theme, found.length, 'on the map', dots.length, places.slice(0, 6).map((p) => `${p.name} ${p.n}`).join(', '));
}

// homes in each county; a point just off the simplified coast goes to the nearest county
const { counties } = JSON.parse(readFileSync(new URL('counties.json', import.meta.url))), near = new Map(), inCounty = {};
for (const c of counties) {
  const x = c.rings.flat().map((p) => p[0]), y = c.rings.flat().map((p) => p[1]);
  for (let i = Math.floor(Math.min(...x) - .3); i <= Math.max(...x) + .3; i++) for (let j = Math.floor(Math.min(...y) - .3); j <= Math.max(...y) + .3; j++) near.set(`${i},${j}`, [...near.get(`${i},${j}`) ?? [], c]);
}
const inside = (rings, [x, y]) => { let is = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) is = !is; return is; };
const off = ({ rings }, p) => Math.min(...rings.map((r) => Math.min(...r.map((q) => km(q, p)))));
for (const h of homes) {
  const p = at(h), list = near.get(`${Math.floor(p[0])},${Math.floor(p[1])}`) ?? [];
  const c = list.find((c) => inside(c.rings, p)) ?? list.map((c) => [off(c, p), c]).sort((a, b) => a[0] - b[0]).find(([d]) => d < 25)?.[1];
  if (c) inCounty[c.id] = (inCounty[c.id] ?? 0) + 1;
}
write('counties', inCounty);

// every home with its name, in squares that split until each file is small
const cells = [];
const split = (list, z, x, y) => {
  if (list.length <= MOST || z === 14) { cells.push([z, x, y]); return write(`homes/${z}-${x}-${y}`, list.map((h) => [+h.lng.toFixed(5), +h.lat.toFixed(5), h.name, h.id])); }
  for (const [k, part] of group(list, (h) => square(h, z + 1).join())) split(part, z + 1, ...k.split(',').map(Number));
};
const square = (h, z) => { const n = 2 ** z, s = Math.sin(h.lat * rad); return [Math.floor((h.lng + 180) / 360 * n), Math.floor((.5 - Math.log((1 + s) / (1 - s)) / 4 / Math.PI) * n)]; };
split(homes, 0, 0, 0);
write('states', { date: manifest.publishedAt, counts: (await json(manifest.summary)).states });
write('index', { date: manifest.publishedAt, onMap: homes.length, totals, asked: { dogs: all.filter((h) => h.pets).length, kids: all.filter((h) => h.kids).length }, cells, places: [...destinations, ...named].map(({ name, state, box }) => [name, state, box]).sort((a, b) => a[0].localeCompare(b[0])) });
console.log(all.length, 'homes,', homes.length, 'on the map,', cells.length, 'files,', destinations.length + named.length, 'places');
