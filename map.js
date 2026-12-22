(async () => {
  const COUNT = [[0, 'None'], [1, 'Under 500'], [500, '500 to 1,000'], [1000, '1,000 to 2,000'], [2000, '2,000 to 5,000'], [5000, '5,000 to 10,000'], [10000, '10,000 to 20,000'], [20000, '20,000 to 50,000'], [50000, 'Over 50,000']];
  const SHARE = [[0, 'None'], [1e-9, 'Under 0.5%'], [.5, '0.5 to 1%'], [1, '1 to 2%'], [2, '2 to 5%'], [5, '5 to 10%'], [10, '10 to 20%'], [20, '20 to 50%'], [50, 'Over 50%']];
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
  // the Census count of vacation homes, by state and county, and our homes in each county
  const census = await json('counties.json'), ours = await json('data/counties.json').catch(() => null);
  const states = data.features.map((f) => f.properties);
  const percent = (n, all) => all ? 100 * n / all : 0;
  for (const s of states) { s.all = census.states[s.id]; s.share = percent(s.n, s.all); s.missing = Math.max(0, s.all - s.n); }
  const part = (x) => `${x && x < .1 ? 'under 0.1' : x.toLocaleString('en-US', { maximumFractionDigits: x < 10 ? 1 : 0 })}%`;
  const sum = (key) => states.reduce((n, s) => n + s[key], 0);
  const VIEWS = {
    states: { tab: 'Homes by State', title: 'Where Pleasant Street Has Homes', big: num(sum('n')), what: `homes in ${states.filter((s) => s.n && s.id !== 'DC').length} states and Washington, DC`, start: 'See the states',
      note: `Homes on pleasant.vacations on ${data.date}, including those without a point on the map.`,
      key: 'Homes', classes: COUNT, by: 'n', list: 'Fewest Homes First', order: (a, b) => a.n - b.n, value: (s) => s.n, short: (s) => num(s.n), tip: (s) => homes(s.n) },
    missing: { tab: 'How Much We’re Missing', title: 'How Much We’re Missing', big: num(sum('missing')), what: 'vacation homes are in the Census count and not on our map', start: 'See where they are',
      note: `Census Bureau, 2020 to 2024: homes kept for seasonal or occasional use. Many are never rented, so this shows where vacation homes are, not our share of rentals. Our homes: ${data.date}.`,
      key: 'Our share', classes: SHARE, by: 'share', list: 'Most Missing First', order: (a, b) => b.missing - a.missing, value: (s) => s.missing, short: (s) => part(s.share), tip: (s) => `We have ${num(s.n)} of ${num(s.all)}, ${part(s.share)}` },
  };
  let view = VIEWS.states;
  const cls = (s) => view.classes.findLastIndex(([from]) => s[view.by] >= from);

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
  const strip = () => document.documentElement.style.setProperty('--cover-strip', `${$('words').offsetHeight}px`);
  await new Promise((ok) => map.loaded() ? ok() : map.once('load', ok));

  // Alaska and Hawaii stand under California, as in states.json
  const merc = (y) => Math.log(Math.tan(Math.PI / 4 + y * Math.PI / 360)) * 180 / Math.PI, back = (y) => Math.atan(Math.exp(y * Math.PI / 180)) * 360 / Math.PI - 90;
  const move = { AK: ([x, y]) => [(x + 152) * .22 - 117, back((merc(y) - merc(64)) * .22 + merc(26))], HI: ([x, y]) => [x + 50, back(merc(y) - merc(20.5) + merc(24.5))] };
  const counties = { type: 'FeatureCollection', features: census.counties.filter((c) => ours && !(c.state === 'HI' && c.rings.flat().every(([x]) => x < -161))).map(({ id, name, state, all, rings }) => {
    const n = ours[id] ?? 0;
    return { type: 'Feature', properties: { name: `${name}, ${state}`, state, n, all, share: percent(n, all) }, geometry: { type: 'MultiPolygon', coordinates: rings.map((r) => [move[state] ? r.map(move[state]) : r]) } };
  }) };
  const color = (v) => ['step', ['get', v.by], css('--n0'), ...v.classes.slice(1).flatMap(([from], i) => [from, css(`--n${i + 1}`)])];
  map.addSource('states', { type: 'geojson', data, promoteId: 'id' });
  map.addSource('counties', { type: 'geojson', data: counties });
  map.addLayer({ id: 'states', type: 'fill', source: 'states' });
  map.addLayer({ id: 'counties', type: 'fill', source: 'counties', paint: { 'fill-color': color(VIEWS.missing), 'fill-antialias': false } });
  map.addLayer({ id: 'borders', type: 'line', source: 'states', paint: { 'line-color': css('--border'), 'line-width': 1.2 } });
  map.addLayer({ id: 'chosen', type: 'line', source: 'states', layout: { 'line-join': 'round' }, filter: ['==', ['get', 'id'], ''], paint: { 'line-color': css('--ink'), 'line-width': 2.5 } });
  let marks = [];
  const draw = (id) => {
    view = VIEWS[id];
    history.replaceState(null, '', id === 'states' ? location.pathname : `#${id}`);
    document.body.dataset.view = id;
    document.title = view.title;
    $('title').textContent = view.title; $('total').textContent = view.big; $('what').textContent = view.what; $('start').textContent = view.start; $('note').textContent = view.note;
    $('tabs').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button type="button" data-id="${k}"${k === id ? ' aria-current="true"' : ''}>${v.tab}<span class="marks"><i class="on"></i></span></button>`).join('');
    $('key-title').textContent = view.key;
    $('key').innerHTML = view.classes.map(([, label], i) => `<li><span class="sw ${i === 2 ? 'none-yet' : ''}" style="--sw:var(--n${i})"></span><span>${label}</span></li>`).join('');
    $('heading').textContent = view.list;
    const most = Math.max(...states.map(view.value));
    $('list').innerHTML = states.toSorted(view.order).map((s) => { const c = cls(s), white = c === 2 ? 'none-yet' : '', n = view.value(s); return `<button type="button" data-id="${s.id}" aria-pressed="false"><span class="n"><i class="sw ${white}" style="--sw:var(--n${c})"></i>${label(s)}</span><span><span class="bar ${white}" style="--sw:var(--n${c});width:${n && `max(2px, ${100 * n / most}%)`}"></span></span><span class="v">${num(n)}</span></button>`; }).join('');
    map.setPaintProperty('states', 'fill-color', color(view));
    map.setLayoutProperty('counties', 'visibility', id === 'missing' ? 'visible' : 'none');
    for (const m of marks) m.remove();
    marks = states.map((s) => {
      const side = SIDE.indexOf(s.id), [dx, dy] = NUDGE[s.id] ?? [0, 0], el = document.createElement('div'), afloat = AFLOAT.includes(s.id);
      el.className = `name${side >= 0 ? ' side' : ''}${id === 'states' && side < 0 && !afloat && cls(s) > 4 ? ' light' : ''}`;
      el.style.setProperty('--sw', id === 'missing' && side < 0 ? '#fff' : afloat ? 'var(--sea)' : `var(--n${cls(s)})`);
      el.innerHTML = `${side >= 0 ? '<i class="sw"></i>' : ''}<b>${s.id}</b>${id === 'states' || side >= 0 ? `<span>${view.short(s)}</span>` : ''}`;
      return new maplibregl.Marker({ element: el, anchor: side >= 0 ? 'left' : 'center', offset: [0, side >= 0 ? side * 19 : 0] }).setLngLat(side >= 0 ? [-71, 39.6] : [s.at[0] + dx, s.at[1] + dy]).addTo(map);
    });
    strip();
    frame();
  };
  draw(location.hash === '#missing' ? 'missing' : 'states');
  document.body.dataset.map = 'ready';

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
  const choose = (id, at, county) => {
    const s = states.find((x) => x.id === id);
    map.setFilter('chosen', ['==', ['get', 'id'], id ?? '']);
    for (const b of $('list').children) b.setAttribute('aria-pressed', b.dataset.id === id);
    if (!s) return popup.remove();
    popup.setLngLat(at ?? s.at).setHTML(`${county && view === VIEWS.missing ? `<b>${county.name}</b>${view.tip(county)}<br>` : ''}<b>${label(s)}</b>${view.tip(s)}`).addTo(map);
  };
  const under = (e) => {
    const county = view === VIEWS.missing && map.queryRenderedFeatures(e.point, { layers: ['counties'] })[0]?.properties;
    choose(county ? county.state : map.queryRenderedFeatures(e.point, { layers: ['states'] })[0]?.properties.id, e.lngLat, county);
  };
  map.on('mousemove', under);
  map.on('click', under);
  $('map').addEventListener('mouseleave', () => choose());
  $('list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.id); });
  const go = (open) => { document.body.classList.toggle('started', open); choose(); map.resize(); frame(true); };
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { choose(); draw(b.dataset.id); } });
  $('start').addEventListener('click', () => go(true));
  $('home').addEventListener('click', () => go(false));
  addEventListener('resize', () => { strip(); map.resize(); frame(); });
})().catch((error) => { document.getElementById('msg').textContent = 'The map could not be drawn. Reload the page.'; throw error; });
