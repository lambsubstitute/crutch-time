// Puts a version on every module URL in index.html, so a new deploy never runs
// alongside old cached modules. Run before each commit that goes live: npm run stamp
import { readFileSync, writeFileSync } from 'node:fs';
const file = new URL('../index.html', import.meta.url);
const d = new Date(), p = n => String(n).padStart(2, '0');
const v = `${d.getFullYear() % 100}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
const imports = Object.fromEntries(['sim', 'draw', 'scores'].map(n => [`./${n}.js`, `./${n}.js?v=${v}`]));
let html = readFileSync(file, 'utf8');
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, `<script type="importmap">${JSON.stringify({ imports })}</script>`)
  .replace(/src="main\.js[^"]*"/, `src="main.js?v=${v}"`)
  .replace(/<p class="ver">[^<]*<\/p>/, `<p class="ver">v${v}</p>`);
writeFileSync(file, html);
console.log('stamped', v);
