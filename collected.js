// How Much We've Collected: our homes as a percent of active Airbnb listings, as AirROI estimates them (airroi.com, 12 months to November 2026). map.js adds it to the states
async function collected({ json, states, sum, num, label, date }) {
  // the last number is the color, when it is not the class's own
  const SHARE = [[0, 'Under 1%', 0], [1, '1 to 10%', 1], [10, '10 to 20%', 3], [20, '20 to 30%', 4], [30, '30 to 50%', 5], [50, 'Over 50%', 7]];
  const airbnb = await json('airbnb.json');
  const percent = (n, all) => +(100 * n / all).toFixed(n / all < .01 ? 1 : 0);
  for (const s of states) { s.all = airbnb[s.id]; s.share = percent(s.n, s.all); }
  const share = (s) => s.n && !s.share ? '<0.1%' : `${s.share}%`;
  return { tab: 'How Much We’ve Collected', title: 'How Much We’ve Collected', big: `${percent(sum('n'), sum('all'))}%`, what: `of what Airbnb has: ${num(sum('n'))} homes next to about ${(sum('all') / 1e6).toFixed(1)} million`, start: 'See the states',
    note: `Airbnb: estimates of active listings by <a href="https://www.airroi.com/airbnb-data/united-states">AirROI</a>, 12 months to November 2026. Our homes: ${date}. The percent compares the two counts; the homes are not matched one by one.`,
    key: 'Pleasant Street as a percent of Airbnb', versus: true, classes: SHARE, by: 'share', short: share, tip: (s) => `<strong>${share(s)}</strong><br>Pleasant Street: ${num(s.n)}<br>Airbnb: ${num(s.all)}`,
    row: (s, bar) => `<span class="n">${label(s)}</span><b>${share(s)}</b><span class="v">${num(s.n)} of ${num(s.all)}</span><span class="whole">${bar(100 * s.n / s.all)}</span>`,
    sorts: {
      percent: ['percent', 'Highest percent first', 'Lowest percent first', (a, b) => b.n / b.all - a.n / a.all || a.all - b.all],
      missing: ['missing', 'Most homes missing first', 'Fewest homes missing first', (a, b) => b.all - b.n - a.all + a.n],
      name: ['name', 'A to Z', 'Z to A', (a, b) => label(a).localeCompare(label(b))],
    } };
}
