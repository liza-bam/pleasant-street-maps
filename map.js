(async () => {
  const CLASSES = [[0, 'None'], [1, 'Under 500'], [500, '500 to 1,000'], [1000, '1,000 to 2,000'], [2000, '2,000 to 5,000'], [5000, '5,000 to 10,000'], [10000, '10,000 to 20,000'], [20000, '20,000 to 50,000'], [50000, 'Over 50,000']];
  const US = [[-125.5, 22.2], [-66, 49.6]];
  // states too small for their own label: the label stands in the ocean, in this order
  const SIDE = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];
  const NUDGE = { FL: [-2.6, -1.2], MI: [.4, -.9], LA: [-.75, .2], ID: [0, -1], HI: [-2.2, .6], CA: [-.4, 0], KY: [.4, -.1] };
  // these labels stand on the water beside the state
  const AFLOAT = ['HI', 'FL'];
  const $ = (id) => document.getElementById(id);
  const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
  const label = (s) => s.id === 'DC' ? 'Washington, DC' : s.name;
  const num = (n) => n.toLocaleString('en-US');
  const homes = (n) => `${num(n)} ${n === 1 ? 'home' : 'homes'}`;
  const cls = (n) => CLASSES.findLastIndex(([from]) => n >= from);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the numbers come from the live map, or from data/ (written by build.mjs) where the live map can't be read; states.json holds the shapes
  const json = async (url) => { const r = await fetch(url); if (!r.ok) throw Error(`${r.status} ${url}`); return r.json(); };
  const LIVE = 'https://pleasant.vacations/';
  const live = json(LIVE + 'manifest.json').then(async (m) => ({ date: m.publishedAt, counts: (await json(LIVE + m.summary)).states })).catch(() => json('data/states.json')).catch(() => null);
  const data = await json('states.json');
  const now = await live;
  if (now) {
    for (const { properties: s } of data.features) s.n = now.counts[s.id] ?? 0;
    data.features.sort((a, b) => b.properties.n - a.properties.n);
    data.date = new Date(now.date).toLocaleDateString('en-US', { dateStyle: 'long' });
  }
  const states = data.features.map((f) => f.properties);
  $('total').textContent = num(states.reduce((sum, s) => sum + s.n, 0));
  $('what').textContent = `homes in ${states.filter((s) => s.n && s.id !== 'DC').length} states and Washington, DC`;
  $('date').textContent = data.date;
  $('key').innerHTML = CLASSES.map(([, label], i) => `<li><span class="sw ${i === 2 ? 'none-yet' : ''}" style="--sw:var(--n${i})"></span><span>${label}</span></li>`).join('');
  const most = states[0].n;
  $('list').innerHTML = states.toReversed().map((s) => `<button type="button" data-id="${s.id}" aria-pressed="false"><span class="n"><i class="sw ${cls(s.n) === 2 ? 'none-yet' : ''}" style="--sw:var(--n${cls(s.n)})"></i>${label(s)}</span><span><span class="bar ${cls(s.n) === 2 ? 'none-yet' : ''}" style="--sw:var(--n${cls(s.n)});width:${s.n && `max(2px, ${100 * s.n / most}%)`}"></span></span><span class="v">${num(s.n)}</span></button>`).join('');

  const map = new maplibregl.Map({ container: 'map', attributionControl: false, renderWorldCopies: false, interactive: false, fadeDuration: 0,
    style: { version: 8, sources: {}, layers: [{ id: 'sea', type: 'background', paint: { 'background-color': css('--sea') } }] } });
  const started = () => document.body.classList.contains('started');
  const frame = (animate) => {
    const { clientWidth: w, clientHeight: h } = $('map'), phone = w <= 760, bar = parseFloat(css('--bar')) || 60;
    const upright = !phone && innerHeight > innerWidth;
    const panel = document.querySelector('.panel'), words = $('words').offsetHeight;
    const padding = started()
      ? phone ? { top: bar + 104, bottom: panel.offsetHeight + 8, left: 8, right: 8 } : { top: bar + 16, bottom: document.querySelector('.legend').offsetHeight + 28, left: panel.offsetWidth + 24, right: w > 1000 ? 130 : 60 }
      : phone ? { top: 8, bottom: words + 90, left: 8, right: 8 } : upright ? { top: 16, bottom: words + 130, left: 16, right: 70 } : { top: 24, bottom: 84, left: $('words').offsetLeft + $('words').offsetWidth + 24, right: 110 };
    map.fitBounds(US, { padding, animate: !!animate && !calm, duration: 1400 });
    const scale = map.cameraForBounds(US, { padding })?.zoom ?? 0;
    $('map').classList.toggle('small', scale < 2.9);
    $('map').classList.toggle('tiny', scale < 2.2);
  };
  document.documentElement.style.setProperty('--cover-strip', `${$('words').offsetHeight}px`);
  frame();
  await new Promise((ok) => map.loaded() ? ok() : map.once('load', ok));

  map.addSource('states', { type: 'geojson', data, promoteId: 'id' });
  map.addLayer({ id: 'states', type: 'fill', source: 'states', paint: { 'fill-color': ['step', ['get', 'n'], css('--n0'), ...CLASSES.slice(1).flatMap(([from], i) => [from, css(`--n${i + 1}`)])] } });
  map.addLayer({ id: 'borders', type: 'line', source: 'states', paint: { 'line-color': css('--border'), 'line-width': 1.2 } });
  map.addLayer({ id: 'chosen', type: 'line', source: 'states', layout: { 'line-join': 'round' }, filter: ['==', ['get', 'id'], ''], paint: { 'line-color': css('--ink'), 'line-width': 2.5 } });
  for (const s of states) {
    const side = SIDE.indexOf(s.id), [dx, dy] = NUDGE[s.id] ?? [0, 0], el = document.createElement('div');
    el.className = `name${side >= 0 ? ' side' : ''}${side < 0 && !AFLOAT.includes(s.id) && cls(s.n) > 4 ? ' light' : ''}`;
    el.style.setProperty('--sw', AFLOAT.includes(s.id) ? 'var(--sea)' : `var(--n${cls(s.n)})`);
    el.innerHTML = side >= 0 ? `<i class="sw"></i><b>${s.id}</b><span>${num(s.n)}</span>` : `<b>${s.id}</b><span>${num(s.n)}</span>`;
    new maplibregl.Marker({ element: el, anchor: side >= 0 ? 'left' : 'center', offset: [0, side >= 0 ? side * 19 : 0] }).setLngLat(side >= 0 ? [-71, 39.6] : [s.at[0] + dx, s.at[1] + dy]).addTo(map);
  }
  document.body.dataset.map = 'ready';

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
  const choose = (id, at) => {
    const s = states.find((x) => x.id === id);
    map.setFilter('chosen', ['==', ['get', 'id'], id ?? '']);
    for (const b of $('list').children) b.setAttribute('aria-pressed', b.dataset.id === id);
    if (!s) return popup.remove();
    popup.setLngLat(at ?? s.at).setHTML(`<b>${label(s)}</b>${homes(s.n)}`).addTo(map);
  };
  const under = (e) => choose(map.queryRenderedFeatures(e.point, { layers: ['states'] })[0]?.properties.id, e.lngLat);
  map.on('mousemove', under);
  map.on('click', under);
  $('map').addEventListener('mouseleave', () => choose());
  $('list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.id); });
  const go = (open) => { document.body.classList.toggle('started', open); choose(); map.resize(); frame(true); };
  $('start').addEventListener('click', () => go(true));
  $('home').addEventListener('click', () => go(false));
  addEventListener('resize', () => { document.documentElement.style.setProperty('--cover-strip', `${$('words').offsetHeight}px`); map.resize(); frame(); });
})().catch((error) => { document.getElementById('msg').textContent = 'The map could not be drawn. Reload the page.'; throw error; });
