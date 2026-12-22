(async () => {
  const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington, DC', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  const names = (date) => `Counted from the names of the homes on pleasant.vacations on ${date}. Many homes don’t say it in the name, so the real number is higher.`;
  const MAPS = {
    'by-the-sea': { tab: 'By the Sea', title: 'Steps from the Sea', what: 'homes within 1 km of the sea', start: 'See every stop', dot: '--n0',
      note: (date) => `Homes on pleasant.vacations on ${date}, measured to the Census Bureau’s coastline, which goes into bays and harbors.` },
    'one-owner': { tab: 'One Owner', title: 'One House, One Owner', what: 'homes and inns with a website of their own', start: 'See where they are', dot: '--n0', exact: true,
      note: (date) => `Homes on pleasant.vacations on ${date} that are the only one on their website. Small inns count. Companies are left out by their names, so a few may have slipped through.` },
    dogs: { tab: 'Dogs', title: 'Bring the Dog', what: 'homes that welcome pets', start: 'Find a home', dot: '--n5', note: (date, n) => `From pleasant.vacations on ${date}. The rule about pets is known for ${num(n)} homes; the others are not on this map until we know.` },
    'hot-tubs': { tab: 'Hot Tubs', title: 'Hot Tub Country', what: 'homes with a hot tub', start: 'Find a hot tub', dot: '--n0', note: names },
    pools: { tab: 'Pools', title: 'Pool Country', what: 'homes with a pool', start: 'Find a pool', dot: '--n5', note: names },
    ski: { tab: 'Ski', title: 'Ski Weekend', what: 'homes for a ski weekend', start: 'Find a ski home', dot: '--n7', note: names },
    poster: { tab: 'Your Poster', title: 'My House Is on This Map', what: 'homes on the map', start: 'Make a poster', dot: '--n5', exact: true, note: (date) => `Homes with a point on pleasant.vacations on ${date}.` },
  };
  const SORTS = {
    coast: ['coast', 'Along the coast from Maine', 'Along the coast from California', (a, b) => along(a) - along(b)],
    n: ['amount', 'Most homes first', 'Fewest homes first', (a, b) => b.n - a.n],
    name: ['name', 'A to Z', 'Z to A', (a, b) => a.name.localeCompare(b.name)],
  };
  const US = [[-125.2, 24.2], [-66.6, 49.4]];
  const BASEMAP = 'https://maps.lazy.vacations/us-20260829.pmtiles';
  const $ = (id) => document.getElementById(id);
  const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
  const num = (n) => n.toLocaleString('en-US');
  const text = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt()};`);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kept = new Map();
  const json = (path) => { if (!kept.has(path)) kept.set(path, fetch(path).then((r) => { if (!r.ok) throw Error(`${r.status} ${path}`); return r.json(); })); return kept.get(path); };
  const index = await json('data/index.json');
  const date = new Date(index.date).toLocaleDateString('en-US', { dateStyle: 'long' });

  // the basemap of the live map; base/ is a light copy of it for places that can't reach it
  const live = new pmtiles.PMTiles(BASEMAP), deep = await live.getHeader().then((h) => h.maxZoom).catch(() => 0);
  const copy = deep ? null : await json('base/index.json'), parts = new Map();
  const part = (n) => { if (!parts.has(n)) parts.set(n, fetch(`base/${n}.bin`).then((r) => r.arrayBuffer())); return parts.get(n); };
  const read = async (key) => {
    if (deep) return (await live.getZxy(...key.split('/').map(Number)))?.data ?? new ArrayBuffer();
    if (!copy[key]) return new ArrayBuffer();
    const [n, from, size] = copy[key], bytes = (await part(n)).slice(from, from + size);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  };
  // tiles are kept, so the next place of the flight can be read while the map is still at this one
  const tiles = new Map();
  const tileData = (key) => { if (!tiles.has(key)) { tiles.set(key, read(key).catch((e) => { tiles.delete(key); throw e; })); if (tiles.size > 400) tiles.delete(tiles.keys().next().value); } return tiles.get(key); };
  maplibregl.addProtocol('base', async ({ url }) => ({ data: (await tileData(url.slice(7))).slice(0) }));
  const base = { source: 'base' }, grow = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
  const map = new maplibregl.Map({ container: 'map', attributionControl: false, renderWorldCopies: false, fadeDuration: 0, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 15,
    canvasContextAttributes: { antialias: true }, bounds: US,
    style: { version: 8, sources: { base: { type: 'vector', tiles: ['base://{z}/{x}/{y}'], maxzoom: deep || 9 }, homes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, mine: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
      layers: [
        { id: 'ground', type: 'background', paint: { 'background-color': css('--sea') } },
        { id: 'land', type: 'fill', ...base, 'source-layer': 'earth', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': css('--land'), 'fill-antialias': false } },
        { id: 'water', type: 'fill', ...base, 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': css('--sea') } },
        { id: 'streets', type: 'line', ...base, 'source-layer': 'roads', minzoom: 11, filter: ['==', ['get', 'kind'], 'minor_road'], paint: { 'line-color': css('--road'), 'line-width': grow(11, .3, 15, 3) } },
        { id: 'roads', type: 'line', ...base, 'source-layer': 'roads', minzoom: 7, filter: ['in', ['get', 'kind'], ['literal', ['highway', 'major_road']]], paint: { 'line-color': css('--road'), 'line-width': grow(7, .5, 11, 1.6, 15, 7) } },
        { id: 'states', type: 'line', ...base, 'source-layer': 'boundaries', filter: ['in', ['get', 'kind'], ['literal', ['region', 'country']]], paint: { 'line-color': css('--edge'), 'line-width': 1 } },
        { id: 'homes', type: 'circle', source: 'homes' },
        { id: 'mine', type: 'circle', source: 'mine', paint: { 'circle-color': css('--action'), 'circle-radius': 8, 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } },
      ] } });
  const drawn = new Promise((ok) => map.once('load', ok));
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();

  let now, seen, all = [], places = [], want, spots = [], stop = -1, playing, ready, mine, wanted = 0;
  const started = () => document.body.classList.contains('started');
  const phone = () => innerWidth <= 760;
  const room = () => {
    const { clientWidth: w, clientHeight: h } = $('map'), words = $('words');
    if (now === 'poster' && started()) return 0;
    if (started()) return phone() ? { top: 16, bottom: document.querySelector('.panel').offsetHeight + 16, left: 16, right: 16 } : { top: 24, bottom: 24, left: document.querySelector('.panel').offsetWidth + 32, right: 32 };
    return phone() ? { top: 8, bottom: words.offsetHeight + 16, left: 8, right: 8 } : innerHeight > w ? { top: 16, bottom: words.offsetHeight + 130, left: 16, right: 16 } : { top: 24, bottom: 64, left: words.offsetLeft + words.offsetWidth + 24, right: 24 };
  };
  const show = (box, animate, maxZoom = 13) => map.fitBounds(seen = box, { padding: room(), animate: animate && !calm, maxZoom, duration: 2600, curve: 1.3 });
  // reads the tiles of the next place and of the way there, so the flight never crosses an empty map
  const ahead = (from, to) => {
    const way = from.map((v, i) => i < 2 ? Math.min(v, to[i]) : Math.max(v, to[i])), keys = new Set();
    for (const box of [way, to]) {
      const c = map.cameraForBounds(box, { padding: room(), maxZoom: 13 }), { x, y } = maplibregl.MercatorCoordinate.fromLngLat(c.center);
      for (let z = Math.min(Math.floor(c.zoom), deep || 9); z > 2; z--) {
        const n = 2 ** z, half = 2 ** (z - c.zoom) / 1024, w = $('map').clientWidth * half, h = $('map').clientHeight * half;
        for (let i = Math.floor(x * n - w); i <= x * n + w; i++) for (let j = Math.floor(y * n - h); j <= y * n + h; j++) keys.add(`${z}/${i}/${j}`);
      }
    }
    return Promise.allSettled([...keys].map(tileData));
  };
  const points = (list) => ({ type: 'FeatureCollection', features: list.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } })) });

  const chosen = (d) => !want.state || d.state === want.state;
  const filter = () => {
    want.state = $('state').value;
    popup.remove();
    play(false);
    list();
    const at = all.filter(chosen).map((d) => d.at), cut = (i, end) => at.reduce((v, c) => end(v, c[i]), at[0][i]);
    show(want.state ? [[cut(0, Math.min), cut(1, Math.min)], [cut(0, Math.max), cut(1, Math.max)]] : US, true);
  };

  // every home in a box, by name
  const tile = (z, x, y) => { const lat = (k) => Math.atan(Math.sinh(Math.PI * (1 - 2 * k / 2 ** z))) * 180 / Math.PI; return [x / 2 ** z * 360 - 180, lat(y + 1), (x + 1) / 2 ** z * 360 - 180, lat(y)]; };
  const homesIn = async ([w, s, e, n]) => (await Promise.all(index.cells.filter((c) => { const b = tile(...c); return b[0] <= e && b[2] >= w && b[1] <= n && b[3] >= s; }).map((c) => json(`data/homes/${c.join('-')}.json`)))).flat().filter(([x, y]) => x >= w && x <= e && y >= s && y <= n);

  // the names of the biggest places that fit without touching
  const labels = [];
  const label = () => {
    while (labels.length) labels.pop().remove();
    if (now === 'poster') return;
    const { clientWidth: w, clientHeight: h } = $('map'), pad = room(), taken = [], most = w < 760 ? 4 : 12;
    for (const p of spots.toSorted((a, b) => b.n - a.n)) {
      if (labels.length === most) break;
      const { x, y } = map.project(p.at), short = p.name.split(/,| & | and /)[0], half = short.length * 4.6 + 6;
      if (x - half < pad.left - 20 || x + half > w || y < pad.top || y > h - pad.bottom + 20 || taken.some((t) => Math.abs(t.x - x) < t.half + half && Math.abs(t.y - y) < 40)) continue;
      taken.push({ x, y, half });
      const el = document.createElement('div');
      el.className = 'place';
      el.innerHTML = `${text(short)}<span>${num(p.n)}</span>`;
      labels.push(new maplibregl.Marker({ element: el }).setLngLat(p.at).addTo(map));
    }
  };

  // one line round the country: Maine to the Keys, up the Gulf side to Texas, then the Pacific from north to south
  const along = ({ at: [x, y], state }) => {
    if (x < -110) return 400 - y;
    if (['TX', 'LA', 'MS', 'AL'].includes(state)) return 200 - x;
    if (state === 'FL') return x > -81.75 && y > 25.12 ? 100 - y : y < 25.12 ? 100 - y + (-80 - x) : y < 29.2 && x > -83.3 ? 100 + y : 200 - x;
    return y > 40.4 && y < 42.2 ? 57.8 + (-69.9 - x) * .4 + (41.7 - y) * .2 : 100 - y;
  };
  const list = () => {
    const kept = all.filter(chosen), n = new Map();
    for (const d of kept) n.set(d.place, (n.get(d.place) ?? 0) + 1);
    const long = want.sort.key === 'coast' && !want.state;
    // the flight along the whole coast stops only at the big places
    spots = places.map((p, i) => ({ ...p, n: n.get(i) ?? 0 })).filter((p) => p.n >= (long ? 100 : 1) && (!want.state || p.state === want.state)).sort(sorted(SORTS, want.sort));
    stop = -1; ready = null;
    map.getSource('homes').setData(points(kept.map((d) => d.at)));
    const most = Math.max(...spots.map((p) => p.n));
    $('list').innerHTML = spots.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="false" title="${text(p.name)}, ${p.state}"><span class="n">${text(p.name)}, ${p.state}</span><span><span class="bar" style="width:max(2px, ${100 * p.n / most}%)"></span></span><span class="v">${num(p.n)}</span></button>`).join('');
    label();
  };
  const panel = () => {
    const states = [...new Set(all.map((d) => d.state))].filter(Boolean).map((id) => [STATES[id] ?? id, id]).sort(), { n, name } = SORTS;
    $('card').innerHTML = `<h2>${MAPS[now].title}</h2>
      <div class="controls"><select id="state" aria-label="State"><option value="">All states</option>${states.map(([name, id]) => `<option value="${id}">${name}</option>`).join('')}</select><div class="sorts" id="sorts" role="group" aria-label="Sort the list"></div></div>
      <div class="tour"><button type="button" class="btn" id="back" aria-label="Previous place">‹</button><button type="button" class="btn" id="play"></button><button type="button" class="btn" id="next" aria-label="Next place">›</button><button type="button" class="btn" id="whole" aria-label="Whole country" title="Whole country"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg></button></div>
      <div class="hbars" id="list"></div>`;
    sortButtons($('sorts'), now === 'by-the-sea' ? SORTS : { n, name }, want.sort, () => { play(false); list(); });
    list();
  };
  const visit = (i) => {
    stop = (i + spots.length) % spots.length;
    for (const b of $('list').children) b.setAttribute('aria-pressed', +b.dataset.i === stop);
    const b = $('list').children[stop], box = $('list');
    box.scrollTo({ top: b.offsetTop - box.clientHeight / 2, behavior: calm ? 'auto' : 'smooth' });
    popup.remove();
    show(spots[stop].box, true);
    ready = spots[stop + 1] && ahead(spots[stop].box, spots[stop + 1].box);
  };
  const play = (on, wait = 1200) => {
    clearTimeout(playing);
    const turn = playing = on ? setTimeout(async () => {
      await ready;
      if (turn !== playing) return;
      if (stop === spots.length - 1) return play(false);
      visit(stop + 1);
      play(true, 4600);
    }, wait) : 0;
    $('hold').textContent = on ? 'Stop the flight' : 'Fly on';
    if ($('play')) $('play').textContent = on ? 'Stop' : 'Fly on';
  };

  // the poster
  let place, inside = [];
  const title = (p) => p[0].replace(/ Vacation Resorts$/, '');
  const poster = async (p) => {
    const turn = ++wanted;
    place = p; mine = null; pin.remove(); map.getSource('mine').setData(points([]));
    $('place').value = `${p[0]}, ${STATES[p[1]] ?? p[1]}`;
    $('house').value = ''; $('houses').innerHTML = ''; $('places').innerHTML = '';
    map.resize();
    const [w, s, e, n] = p[2], m = .06, dx = Math.max(e - w, .02) * m, dy = Math.max(n - s, .02) * m;
    show([[w - dx, s - dy], [e + dx, n + dy]], false, 14);
    await dots(turn);
    history.replaceState(null, '', `#poster/${encodeURIComponent(`${p[0]}, ${p[1]}`)}`);
  };
  const dots = async (turn = ++wanted) => {
    const found = await homesIn(map.getBounds().toArray().flat());
    if (turn !== wanted) return;
    inside = found;
    map.getSource('homes').setData(points(inside));
    const [name, , count] = $('caption').children;
    name.textContent = `${title(place)}, ${STATES[place[1]] ?? place[1]}`;
    name.classList.toggle('long', name.textContent.length > 24);
    count.textContent = `${num(inside.length)} vacation ${inside.length === 1 ? 'home' : 'homes'}, one dot each`;
  };
  const pinned = document.createElement('div');
  pinned.className = 'mine'; pinned.textContent = 'My house is on this map';
  const pin = new maplibregl.Marker({ element: pinned, anchor: 'bottom', offset: [0, -16] });
  const mark = (h) => {
    const spot = h.slice(0, 2);
    mine = h;
    map.getSource('mine').setData(points([spot]));
    pin.setLngLat(spot).addTo(map);
    const { x } = map.project(spot), w = $('map').clientWidth;
    pin.setOffset([Math.max(110 - x, 0) + Math.min(w - 110 - x, 0), -16]);
    $('house').value = h[2]; $('houses').innerHTML = '';
  };
  const search = (box, all, name, pick) => (e) => {
    const q = e.target.value.trim().toLowerCase(), hits = q.length < 2 ? [] : all().filter((x) => name(x).toLowerCase().includes(q)).sort((a, b) => name(a).toLowerCase().indexOf(q) - name(b).toLowerCase().indexOf(q)).slice(0, 30);
    $(box).innerHTML = hits.map((x, i) => `<button type="button" data-i="${i}">${text(name(x))}</button>`).join('') || (q.length < 2 ? '' : '<p>Nothing with this name here.</p>');
    $(box).onclick = (c) => { const b = c.target.closest('button'); if (b) pick(hits[b.dataset.i]); };
  };
  const studio = () => {
    $('card').innerHTML = `<h2>A Poster for Any Place</h2><p>Every home on pleasant.vacations is a dot. Pick a place, then find your house.</p>
      <label class="field">Place<input id="place" type="search" autocomplete="off" placeholder="Cape Cod"></label><div class="found" id="places"></div>
      <label class="field">Your house<input id="house" type="search" autocomplete="off" placeholder="Its name on Pleasant Street"></label><div class="found" id="houses"></div>
      <button type="button" class="btn start wide" id="save">Download the poster</button>`;
    $('place').addEventListener('input', search('places', () => index.places, (p) => `${p[0]}, ${STATES[p[1]] ?? p[1]}`, poster));
    $('place').addEventListener('focus', (e) => e.target.select());
    $('house').addEventListener('input', search('houses', () => inside, (h) => h[2], mark));
    $('save').addEventListener('click', save);
  };
  const save = async () => {
    const W = 2400, H = 3200, u = W / 100, el = $('map'), c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d'), ratio = 90 * u / el.clientWidth;
    $('save').disabled = true;
    map.setPixelRatio(ratio);
    await new Promise((ok) => { map.once('idle', ok); map.triggerRepaint(); });
    x.fillStyle = css('--deep'); x.fillRect(0, 0, W, H);
    // the picture can only be taken while the map is drawing
    await new Promise((ok) => { map.once('render', () => { x.drawImage(map.getCanvas(), 5 * u, 5 * u, 90 * u, H - 32 * u); ok(); }); map.triggerRepaint(); });
    const [name, , count, site] = $('caption').children, box = $('sheet').getBoundingClientRect(), k = W / box.width;
    const write = (node, align) => {
      const s = getComputedStyle(node), size = parseFloat(s.fontSize) * k, range = document.createRange(), lines = [];
      x.font = `${s.fontWeight} ${size}px "Noto Serif", Georgia, serif`; x.fillStyle = s.color; x.textAlign = align; x.textBaseline = 'alphabetic';
      for (let i = 0, t = node.firstChild; i < t.length; i++) { range.setStart(t, i); range.setEnd(t, i + 1); const r = range.getBoundingClientRect(); if (!lines.length || r.top > lines.at(-1).top + 4) lines.push({ top: r.top, bottom: r.bottom, text: '' }); lines.at(-1).text += t.data[i]; }
      for (const l of lines) x.fillText(l.text.trim(), align === 'right' ? W - 5 * u : 5 * u, ((l.top + l.bottom) / 2 - box.top) * k + size * .35);
    };
    await document.fonts.ready;
    write(name, 'left'); write(count, 'left'); write(site, 'right');
    if (mine) {
      const r = pinned.getBoundingClientRect(), [l, t, w, h] = [(r.left - box.left) * k, (r.top - box.top) * k, r.width * k, r.height * k];
      x.fillStyle = css('--action'); x.beginPath(); x.roundRect(l, t, w, h, 8 * k); x.fill();
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${parseFloat(getComputedStyle(pinned).fontSize) * k}px "Noto Serif", Georgia, serif`; x.fillText(pinned.textContent, l + w / 2, t + h / 2);
    }
    map.setPixelRatio(devicePixelRatio);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(await new Promise((ok) => c.toBlob(ok, 'image/png')));
    a.download = `${title(place)} poster.png`;
    a.click();
    $('save').disabled = false;
  };

  // the first page: every map of this site, as a card
  const front = () => {
    now = undefined; wanted++; play(false); popup.remove(); pin.remove();
    document.body.classList.remove('started', 'poster');
    document.body.classList.add('front-page');
    document.title = 'Pleasant Street maps';
    history.replaceState(null, '', location.pathname + location.search);
  };

  const open = async (id, go) => {
    await drawn;
    document.body.classList.remove('front-page');
    const m = MAPS[id], turn = ++wanted, from = go && id === now ? Math.max(stop, 0) : 0;
    now = id; want = { state: '', sort: { key: id === 'by-the-sea' ? 'coast' : 'n', up: false } }; play(false); popup.remove(); pin.remove(); mine = null;
    document.body.style.setProperty('--dot', `var(${m.dot})`);
    document.body.classList.toggle('started', go);
    document.body.classList.toggle('poster', go && id === 'poster');
    for (const b of $('tabs').children) b.dataset.id === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
    document.querySelector('#tabs [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' });
    document.title = `${m.title} | Pleasant Street`;
    $('title').textContent = m.title; $('what').textContent = m.what; $('start').textContent = m.start; $('note').textContent = m.note(date, index.asked[id]);
    $('total').textContent = num(index.totals[id]);
    $('hold').hidden = calm || id === 'poster';
    $('figure').classList.toggle('exact', !!m.exact);
    document.documentElement.style.setProperty('--cover-strip', `${$('words').offsetHeight}px`);
    map.getSource('mine').setData(points([]));
    const small = id === 'ski' || id === 'one-owner' ? 3.2 : id === 'by-the-sea' || id === 'poster' ? 1.3 : 1.9;
    map.setPaintProperty('homes', 'circle-color', css(m.dot));
    map.setPaintProperty('homes', 'circle-opacity', ['interpolate', ['linear'], ['zoom'], 4, .55, 9, .85]);
    map.setPaintProperty('homes', 'circle-radius', grow(3, small, 7, small + 1, 11, 4, 15, 8));
    map.setPaintProperty('homes', 'circle-stroke-color', '#fff');
    map.setPaintProperty('homes', 'circle-stroke-width', ['interpolate', ['linear'], ['zoom'], 9, 0, 11, .8]);
    map.resize();
    if (id === 'poster' && go) {
      studio();
      const asked = decodeURIComponent(location.hash.split('/')[1] ?? '');
      return poster(index.places.find((p) => `${p[0]}, ${p[1]}` === asked) ?? index.places.find((p) => p[0] === 'Cape Cod'));
    }
    history.replaceState(null, '', `#${id}`);
    const data = await json(`data/${id === 'poster' ? 'by-the-sea' : id}.json`);
    if (turn !== wanted) return;
    ({ places } = data);
    all = []; for (let i = 0, d = data.dots; i < d.length; i += 4) all.push({ at: [d[i] / 1e5, d[i + 1] / 1e5], place: d[i + 2], state: index.states[d[i + 3]] });
    if (id === 'poster') { spots = places.filter((p) => p.name === 'Cape Cod'); map.getSource('homes').setData(points(all.map((d) => d.at))); } else panel();
    // every map opens close up and flies by itself, also behind the words of the cover
    show(spots[from].box, false);
    label();
    if (id === 'poster') return;
    visit(from);
    play(!calm, 3000);
  };

  const popup = new maplibregl.Popup({ closeButton: false, offset: 10, maxWidth: '280px' });
  map.on('click', async (e) => {
    play(false);
    const r = 8, hit = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['homes'] }).map((f) => f.geometry.coordinates).sort((a, b) => dist(a, e.lngLat) - dist(b, e.lngLat))[0];
    if (!hit) return;
    if (map.getZoom() < 8) return map.flyTo({ center: e.lngLat, zoom: 10, animate: !calm });
    const d = 2e-4, near = (await homesIn([hit[0] - d, hit[1] - d, hit[0] + d, hit[1] + d])).sort((a, b) => dist(a, { lng: hit[0], lat: hit[1] }) - dist(b, { lng: hit[0], lat: hit[1] }));
    if (!near.length) return;
    if (now === 'poster') return mark(near[0]);
    const same = near.filter((h) => h[0] === near[0][0] && h[1] === near[0][1]).length - 1;
    popup.setLngLat(near[0].slice(0, 2)).setHTML(`<b>${text(near[0][2])}</b>${same ? `and ${num(same)} more at this point<br>` : ''}<a href="https://pleasant.vacations/?listing=${near[0][3]}" target="_blank" rel="noopener">See it on Pleasant Street</a>`).addTo(map);
  });
  const dist = ([x, y], p) => (x - p.lng) ** 2 + (y - p.lat) ** 2;
  map.on('mousemove', (e) => { map.getCanvas().style.cursor = map.queryRenderedFeatures(e.point, { layers: ['homes'] }).length ? 'pointer' : ''; });
  map.on('dragstart', () => play(false));
  map.on('moveend', (e) => { if (now === 'poster') { if (started() && place && e.originalEvent) dots(); } else label(); });

  $('tabs').innerHTML = Object.entries(MAPS).map(([id, m]) => `<button type="button" data-id="${id}">${m.tab}<span class="marks"><i class="on"></i></span></button>`).join('');
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) open(b.dataset.id, true); });
  $('card').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'play') { if (stop === spots.length - 1) stop = -1; return play(!playing, 0); }
    if (b.id === 'whole') { play(false); popup.remove(); return show(US, true); }
    if (b.id === 'next' || b.id === 'back') { play(false); return visit(b.id === 'next' ? stop + 1 : Math.max(stop, 0) - 1); }
    if (b.closest('#list')) { play(false); visit(+b.dataset.i); }
  });
  $('card').addEventListener('change', (e) => { if (e.target.id === 'state') filter(); });
  $('start').addEventListener('click', () => open(now, true));
  $('hold').addEventListener('click', () => { if (stop === spots.length - 1) stop = -1; play(!playing, 0); });
  $('home').addEventListener('click', front);
  addEventListener('hashchange', () => { const id = location.hash.slice(1).split('/')[0]; if (!MAPS[id]) front(); else if (id !== now) open(id, started()); });
  addEventListener('resize', () => { map.resize(); if (!now) return; if (now === 'poster' && started()) poster(place); else show(seen, false); });

  index.totals.poster = index.onMap;
  const first = location.hash.slice(1).split('/')[0];
  document.querySelector('.front').insertAdjacentHTML('beforeend', Object.entries(MAPS).map(([id, m]) => `<a href="#${id}"><img src="covers/${id}.webp" alt="" width="640" height="400"><h2>${m.title}</h2><p>${m.exact ? '' : 'At least '}${num(index.totals[id])} ${m.what}</p></a>`).join(''));
  if (MAPS[first]) await open(first, first === 'poster' && location.hash.includes('/'));
  document.body.dataset.map = 'ready';
})().catch((error) => { document.getElementById('msg').textContent = 'The map could not be drawn. Reload the page.'; throw error; });
