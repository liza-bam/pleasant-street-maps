// Counts the homes again and puts the maps for pleasant.vacations into a folder: node pleasant.mjs <folder>. The site's deploy runs it on every push of homes.
// How Much We've Collected (collected.js, airbnb.json) stays out.
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import './build.mjs';
const to = process.argv[2], from = (name) => new URL(name, import.meta.url);
for (const name of ['maps.html', 'map.js', 'maps.js', 'tokens.css', 'header.css', 'story.css', 'skin.css', 'maps.css', 'states.json', 'lazy-logo.svg', 'noto-serif-latin.woff2', 'data']) cpSync(from(name), `${to}/${name}`, { recursive: true });
// /maps without the slash opens the same page, so its files need the whole address
writeFileSync(`${to}/index.html`, readFileSync(from('index.html'), 'utf8').replace('<meta charset="utf-8">', '$&\n<base href="/maps/">').replace('<script src="collected.js"></script>\n', ''));
