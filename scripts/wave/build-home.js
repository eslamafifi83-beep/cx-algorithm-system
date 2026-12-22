// Puts scripts/wave/home-s3.{css,js} and home-s3-main.html into templates/index.html.
// Run after editing them:  node scripts/wave/build-home.js
const fs = require('fs'), path = require('path');
const here = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');
const out = path.join(__dirname, '..', '..', 'templates', 'index.html');
let t = fs.readFileSync(out, 'utf8').replace(/\r\n/g, '\n');
const swap = (from, to, text) => { const a = t.indexOf(from), b = t.indexOf(to, a); if (a < 0 || b < 0) throw new Error('marker not found: ' + from); t = t.slice(0, a) + text + t.slice(b); };
const img = '<script src="/assets/img.js"></script>\n';
swap(img, '</head>', img + '<style>\n' + here('home-s3.css') + '</style>\n');
swap('<main id="top"', '<!-- ============ PLATFORMS / FOOTER', here('home-s3-main.html') + '  ');
t = t.replace(/(<\/footer>\s*)<\/main>\s*/, '$1\n');
swap('<script src="/assets/links.js">', '<script src="/assets/nav.js">', '<script src="/assets/links.js"></script>\n<script src="/assets/platforms.js"></script>\n<script src="/assets/home-voices.js"></script>\n' + here('home-s3.js').trimEnd() + '\n');
fs.writeFileSync(out, t);
console.log('templates/index.html', t.length);
