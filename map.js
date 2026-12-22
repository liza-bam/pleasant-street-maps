(async () => {
  const COUNT = [[0, 'None'], [1, 'Under 500'], [500, '500 to 1,000'], [1000, '1,000 to 2,000'], [2000, '2,000 to 5,000'], [5000, '5,000 to 10,000'], [10000, '10,000 to 20,000'], [20000, '20,000 to 50,000'], [50000, 'Over 50,000']];
  // the last number is the color, when it is not the class's own
  const SHARE = [[0, 'Under 1%', 0], [1, '1 to 10%', 1], [10, '10 to 20%', 3], [20, '20 to 30%', 4], [30, '30 to 50%', 5], [50, 'Over 50%', 7]];
  const US = [[-125.5, 22.2], [-66, 49.6]];
  // states too small for their own label: the label stands in the ocean, in this order
  const SIDE = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];
  const NUDGE = { FL: [-2.6, -1.2], MI: [.4, -.9], LA: [-.75, .2], ID: [0, -1], HI: [-2.2, .6], CA: [-.4, 0], KY: [.4, .1], SC: [0, -.3], NC: [.2, -.1], WV: [-.35, -.15], VA: [.75, 0], IL: [-.35, 0], IN: [.2, 0] };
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
  // active Airbnb listings as AirROI estimates them (airroi.com, 12 months to November 2026), and our homes as a percent of them
  const airbnb = await json('airbnb.json');
  const percent = (n, all) => +(100 * n / all).toFixed(n / all < .01 ? 1 : 0);
  const states = data.features.map((f) => f.properties);
  for (const s of states) { s.all = airbnb[s.id]; s.share = percent(s.n, s.all); }
  const share = (s) => s.n && !s.share ? '<0.1%' : `${s.share}%`;
  const sum = (key) => states.reduce((n, s) => n + s[key], 0);
  const VIEWS = {
    states: { tab: 'Homes by State', title: 'Where Pleasant Street Has Homes', big: num(sum('n')), what: `homes in ${states.filter((s) => s.n && s.id !== 'DC').length} states and Washington, DC`, start: 'See the states',
      note: `Homes on pleasant.vacations on ${data.date}, including those without a point on the map.`,
      key: 'Homes', classes: COUNT, by: 'n', short: (s) => num(s.n), tip: (s) => homes(s.n),
      orders: [{ list: 'Fewest Homes First', order: (a, b) => a.n - b.n }] },
    collected: { tab: 'How Much We’ve Collected', title: 'How Much We’ve Collected', big: `${percent(sum('n'), sum('all'))}%`, what: `of what Airbnb has: ${num(sum('n'))} homes next to about ${(sum('all') / 1e6).toFixed(1)} million`, start: 'See the states',
      note: `Airbnb: estimates of active listings by <a href="https://www.airroi.com/airbnb-data/united-states">AirROI</a>, 12 months to November 2026. Our homes: ${data.date}. The percent compares the two counts; the homes are not matched one by one.`,
      key: 'Collected', classes: SHARE, by: 'share', short: share, tip: (s) => `<strong>${share(s)}</strong><br>Ours: ${num(s.n)}<br>Airbnb: ${num(s.all)}`,
      orders: [
        { tab: 'Lowest percent', list: 'Lowest Percent First', order: (a, b) => a.n / a.all - b.n / b.all || b.all - a.all },
        { tab: 'Most missing', list: 'Most Homes Missing First', order: (a, b) => b.all - b.n - a.all + a.n },
      ] },
  };
  let view = VIEWS.states, turn = 0;
  const shade = (classes, i) => classes[i][2] ?? i;
  const cls = (s) => shade(view.classes, view.classes.findLastIndex(([from]) => s[view.by] >= from));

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

  const color = (v) => ['step', ['get', v.by], css(`--n${shade(v.classes, 0)}`), ...v.classes.slice(1).flatMap(([from], i) => [from, css(`--n${shade(v.classes, i + 1)}`)])];
  map.addSource('states', { type: 'geojson', data, promoteId: 'id' });
  map.addLayer({ id: 'states', type: 'fill', source: 'states' });
  map.addLayer({ id: 'borders', type: 'line', source: 'states', paint: { 'line-color': css('--border'), 'line-width': 1.2 } });
  map.addLayer({ id: 'chosen', type: 'line', source: 'states', layout: { 'line-join': 'round' }, filter: ['==', ['get', 'id'], ''], paint: { 'line-color': css('--ink'), 'line-width': 2.5 } });
  let marks = [];
  const list = () => {
    const { orders } = view, { list: heading, order } = orders[turn], most = Math.max(...states.map((s) => s.n));
    $('heading').textContent = heading;
    $('order').hidden = orders.length < 2;
    $('order').innerHTML = orders.map((o, i) => `<button type="button" class="btn" data-i="${i}" aria-pressed="${i === turn}">${o.tab}</button>`).join('');
    $('list').innerHTML = states.toSorted(order).map((s) => {
      const c = cls(s), white = c === 2 ? 'none-yet' : '', color = `--sw:var(--n${c})`, bar = (width) => `<span class="bar ${white}" style="${color};width:${s.n && `max(2px, ${width}%)`}"></span>`;
      return `<button type="button" data-id="${s.id}" aria-pressed="false">${view === VIEWS.collected
        ? `<span class="n">${label(s)}</span><b>${share(s)}</b><span class="v">${num(s.n)} of ${num(s.all)}</span><span class="whole">${bar(100 * s.n / s.all)}</span>`
        : `<span class="n"><i class="sw ${white}" style="${color}"></i>${label(s)}</span><span>${bar(100 * s.n / most)}</span><span class="v">${num(s.n)}</span>`}</button>`;
    }).join('');
  };
  const draw = (id) => {
    view = VIEWS[id];
    history.replaceState(null, '', id === 'states' ? location.pathname : `#${id}`);
    document.body.dataset.view = id;
    document.title = view.title;
    $('title').textContent = view.title; $('total').textContent = view.big; $('what').textContent = view.what; $('start').textContent = view.start; $('note').innerHTML = view.note;
    $('tabs').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button type="button" data-id="${k}"${k === id ? ' aria-current="true"' : ''}>${v.tab}<span class="marks"><i class="on"></i></span></button>`).join('');
    $('key-title').textContent = view.key;
    $('key').innerHTML = view.classes.map(([, label], i) => `<li><span class="sw ${shade(view.classes, i) === 2 ? 'none-yet' : ''}" style="--sw:var(--n${shade(view.classes, i)})"></span><span>${label}</span></li>`).join('');
    turn = 0;
    list();
    map.setPaintProperty('states', 'fill-color', color(view));
    for (const m of marks) m.remove();
    marks = states.map((s) => {
      const side = SIDE.indexOf(s.id), [dx, dy] = NUDGE[s.id] ?? [0, 0], el = document.createElement('div'), afloat = AFLOAT.includes(s.id);
      el.className = `name${side >= 0 ? ' side' : ''}${side < 0 && !afloat && cls(s) > 4 ? ' light' : ''}`;
      el.style.setProperty('--sw', afloat ? 'var(--sea)' : `var(--n${cls(s)})`);
      el.innerHTML = `${side >= 0 ? '<i class="sw"></i>' : ''}<b>${s.id}</b><span>${view.short(s)}</span>`;
      return new maplibregl.Marker({ element: el, anchor: side >= 0 ? 'left' : 'center', offset: [0, side >= 0 ? side * 19 : 0] }).setLngLat(side >= 0 ? [-71, 39.6] : [s.at[0] + dx, s.at[1] + dy]).addTo(map);
    });
    strip();
    frame();
  };
  draw(['#collected', '#missing'].includes(location.hash) ? 'collected' : 'states');
  document.body.dataset.map = 'ready';

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 14 });
  const choose = (id, at) => {
    const s = states.find((x) => x.id === id);
    map.setFilter('chosen', ['==', ['get', 'id'], id ?? '']);
    for (const b of $('list').children) b.setAttribute('aria-pressed', b.dataset.id === id);
    if (!s) return popup.remove();
    // under the point where the key of the phone would cover it
    popup.options.anchor = innerWidth <= 760 && started() && map.project(at ?? s.at).y < document.querySelector('.legend').getBoundingClientRect().bottom + 100 ? 'top' : undefined;
    popup.setLngLat(at ?? s.at).setHTML(`<b>${label(s)}</b>${view.tip(s)}`).addTo(map);
  };
  const under = (e) => choose(map.queryRenderedFeatures(e.point, { layers: ['states'] })[0]?.properties.id, e.lngLat);
  map.on('mousemove', under);
  map.on('click', under);
  $('map').addEventListener('mouseleave', () => choose());
  $('list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.id); });
  const go = (open) => { document.body.classList.toggle('started', open); choose(); map.resize(); frame(true); };
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { choose(); draw(b.dataset.id); } });
  $('order').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { choose(); turn = +b.dataset.i; list(); } });
  $('start').addEventListener('click', () => go(true));
  $('home').addEventListener('click', () => go(false));
  addEventListener('resize', () => { strip(); map.resize(); frame(); });
})().catch((error) => { document.getElementById('msg').textContent = 'The map could not be drawn. Reload the page.'; throw error; });
