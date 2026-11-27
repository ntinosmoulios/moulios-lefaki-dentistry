// Two zips for Cloudflare Pages (or any static host), each uploaded as its own project:
//   tods/dist/tods-site.zip   the public site
//   tods/dist/tods-admin.zip  the shop's screen (opens at its address) and «Τα νούμερα»
// Both carry tods-config.js at the top: paste the firebaseConfig there (in both) to turn on orders.
// Run from the repository root: npm run pack:tods
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const here = resolve(import.meta.dirname, '..');
const dist = join(here, 'dist');
const vite = join(here, '..', 'node_modules', '.bin', 'vite');
rmSync(dist, { recursive: true, force: true });
// the settings file must be valid JavaScript, or every page quietly falls back
new Function('window', readFileSync(join(here, 'site', 'public', 'tods-config.js'), 'utf8'))({});

for (const target of ['site', 'admin']) {
  execFileSync(vite, ['build', '--config', join(here, 'vite.config.js'), '--logLevel', 'warn'], { stdio: 'inherit', env: { ...process.env, TODS_TARGET: target } });
}

// the admin needs no photographs, only its icons; each side keeps its own manifest and pages
const adminImages = join(dist, 'admin', 'images');
for (const f of readdirSync(adminImages)) if (!/^(favicon\.svg|icon-.*\.png)$/.test(f)) rmSync(join(adminImages, f));
for (const f of ['site.webmanifest', '404.html']) rmSync(join(dist, 'admin', f), { force: true });
rmSync(join(dist, 'site', 'admin.webmanifest'), { force: true });

// a shared link shows the picture only with a full address: SITE_URL=https://… npm run pack:tods
const site = (process.env.SITE_URL || '').replace(/\/+$/, '');
if (site) {
  const page = join(dist, 'site', 'index.html');
  writeFileSync(page, readFileSync(page, 'utf8')
    .replace('content="./images/share.jpg"', `content="${site}/images/share.jpg"`)
    .replace('<meta property="og:type"', `<meta property="og:url" content="${site}/">\n  <meta property="og:type"`));
}
// its address opens straight on the shop's screen
copyFileSync(join(dist, 'admin', 'tablet.html'), join(dist, 'admin', 'index.html'));

// Cloudflare Pages reads these: long caching for the hashed files, the settings always fresh, and
// the admin kept out of search engines
const cache = `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/tods-config.js\n  Cache-Control: no-cache\n`;
writeFileSync(join(dist, 'site', '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n\n${cache}`);
writeFileSync(join(dist, 'admin', '_headers'), `/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n\n${cache}`);
writeFileSync(join(dist, 'admin', 'robots.txt'), 'User-agent: *\nDisallow: /\n');

const size = (dir) => readdirSync(dir, { recursive: true }).reduce((s, f) => { const p = join(dir, f); return s + (statSync(p).isFile() ? statSync(p).size : 0); }, 0);
for (const [name, dir] of [['tods-site.zip', 'site'], ['tods-admin.zip', 'admin']]) {
  const zip = join(dist, name);
  if (existsSync(zip)) rmSync(zip);
  // the files at the top of the zip (no folder around them), as Cloudflare's upload expects
  execFileSync('zip', ['-r', '-q', '-X', zip, '.'], { cwd: join(dist, dir) });
  console.log(`${name}: ${(statSync(zip).size / 1048576).toFixed(1)} MB (${(size(join(dist, dir)) / 1048576).toFixed(1)} MB unpacked)`);
}
