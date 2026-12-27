/**
 * build-single.js — składa aplikację w JEDEN plik HTML (dist/bizcalc-pl.html).
 *
 * Wstawia do index.html treść wszystkich lokalnych arkuszy <link rel="stylesheet" href="css/...">
 * i skryptów <script src="js/..."></script> (w tej samej kolejności), a favicon jako data URI.
 * Zewnętrzny link do Google Fonts zostaje bez zmian (offline działają zamienniki systemowe).
 *
 * Uruchomienie:  node tools/build-single.js     lub     npm run build:single
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(OUT_DIR, 'bizcalc-pl.html');

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let html = read('index.html');

// 1. Arkusze CSS (tylko lokalne ścieżki)
html = html.replace(/<link rel="stylesheet" href="((?!https?:)[^"]+\.css)">/g, (_, href) => {
  const css = read(href).replace(/<\/style/gi, '<\\/style')
    // kroje pisma jako data:, żeby jeden plik działał bez sieci
    .replace(/url\((?:\.\.\/)?(fonts\/[\w.-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, f)).toString('base64')})`);
  return `<style data-source="${href}">\n${css}\n</style>`;
});

// 2. Skrypty JS (tylko lokalne ścieżki)
html = html.replace(/<script src="((?!https?:)[^"]+\.js)"><\/script>/g, (_, src) => {
  const js = read(src).replace(/<\/script/gi, '<\\/script');
  return `<script data-source="${src}">\n${js}\n</script>`;
});

// 3. Favicon jako data URI
html = html.replace(/<link rel="icon" href="([^"]+\.svg)" type="image\/svg\+xml">/, (_, href) => {
  const svg = read(href).trim();
  return `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(svg)}" type="image/svg+xml">`;
});

const leftovers = html.match(/<(?:script src|link rel="stylesheet" href)="(?!https?:)[^"]+"/g);
if (leftovers) {
  console.error('Nie wstawiono:', leftovers);
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_FILE, html, 'utf8');
console.log(`Zapisano ${path.relative(ROOT, OUT_FILE)} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
