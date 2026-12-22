# Pleasant Street maps

Maps made from the vacation homes on [pleasant.vacations](https://pleasant.vacations/).

- `index.html`: the states, colored by how many homes each has.
- `maps.html`: hot tubs, homes by the sea, pools, ski, and a poster for any place.

## Numbers

`node build.mjs` reads the homes that pleasant.vacations shows now and writes `data/`. GitHub Actions runs it every three hours and on every push to `main`, then puts the site on GitHub Pages. `data/` is not kept in the repository.

Hot tubs, pools and ski are counted from the names of the homes, so the real numbers are higher. The sea is measured to the Census Bureau's coastline (`coast.json`, made by `tools/coast.py`).

## Look at it here

    node build.mjs
    python3 -m http.server

## Files

`tokens.css`, `header.css` and `story.css` are the map story's own styles. `skin.css` puts Pleasant Street's colors, type and corners on top, and `maps.css` adds what the five maps need. States are drawn by `map.js`, the five maps by `maps.js`.
