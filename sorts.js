// Small buttons that sort a list, for both pages. A sort is [icon, what the arrow down means, what the arrow up means, order for the arrow down]; a second press turns the arrow.
const SORT_ICONS = {
  amount: '<path d="M11 5h10M11 10h8M11 15h5M11 20h2"/>',
  name: '<path d="m11 10 4-8 4 8M12.4 7.5h5.2M12 14h6.5l-6.5 8h7"/>',
  percent: '<path d="m20 6-8 12"/><circle cx="12.5" cy="8" r="2"/><circle cx="19.5" cy="16" r="2"/>',
  missing: '<circle cx="16" cy="12" r="5.5" stroke-dasharray="2.6 3.16"/>',
  coast: '<path d="M11 8q2.5-3 5 0t5 0M11 13q2.5-3 5 0t5 0M11 18q2.5-3 5 0t5 0"/>',
};
const sorted = (sorts, { key, up }) => { const order = sorts[key][3]; return up ? (a, b) => order(b, a) : order; };
function sortButtons(box, sorts, now, change) {
  const draw = () => {
    box.innerHTML = Object.entries(sorts).map(([key, [icon, down, up]]) => {
      const on = key === now.key, says = on && now.up ? up : down;
      return `<button type="button" class="btn" data-key="${key}" aria-pressed="${on}" aria-label="${says}" title="${says}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${on && now.up ? 'M5 20V4M2 7.5 5 4l3 3.5' : 'M5 4v16M2 16.5 5 20l3-3.5'}"/>${SORT_ICONS[icon]}</svg></button>`;
    }).join('');
  };
  box.onclick = (e) => {
    const key = e.target.closest('button')?.dataset.key;
    if (!key) return;
    now.up = key === now.key && !now.up;
    now.key = key;
    draw();
    box.querySelector(`[data-key="${key}"]`).focus();
    change();
  };
  draw();
}
