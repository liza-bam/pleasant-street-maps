# Pleasant Street maps

Maps made from the vacation homes on [pleasant.vacations](https://pleasant.vacations/).

The site has two pages, one for us and one for them.

- `index.html`, For Us: the states, colored by how many homes each has, and how much is missing next to Airbnb.
- `maps.html`, For Them: homes by the sea, one house one owner, dogs, hot tubs, pools, ski, and a poster for any place. Every map opens close up and flies from place to place by itself, unless the visitor asked for reduced motion.

## Numbers

`node build.mjs` reads the homes that pleasant.vacations shows now and writes `data/`. GitHub Actions runs it every three hours and on every push to `main`, then puts the site on GitHub Pages. `data/` is not kept in the repository.

Hot tubs, pools and ski are counted from the names of the homes, so the real numbers are higher. The sea is measured to the Census Bureau's coastline (`coast.json`, made by `tools/coast.py`).

Dogs come from the house rules on pleasant.vacations, known only for some homes. One house, one owner means the only home on its own website, with no word of a company in its name or address. Small inns count.

How much is missing is the number of active Airbnb listings in a state (`airbnb.json`, read once from the state pages of [AirROI](https://www.airroi.com/airbnb-data/united-states), its estimates for the 12 months to November 2026) minus our homes there. Some listings are rooms, and some homes are on both, so the map shows it in broad strokes: rounded numbers.

## Look at it here

    node build.mjs
    python3 -m http.server

## Files

`tokens.css`, `header.css` and `story.css` are the map story's own styles. `skin.css` puts Pleasant Street's colors, type and corners on top, and `maps.css` adds what the other maps need. States are drawn by `map.js`, the other maps by `maps.js`.
