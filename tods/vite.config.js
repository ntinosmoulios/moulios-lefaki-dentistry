import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Tod's Coffee Spot. Source lives in tods/site/, the finished site is written to tods/www/
// (upload that folder anywhere: Netlify, Cloudflare Pages, GitHub Pages, any web host).
const here = import.meta.dirname;
const menuFile = resolve(here, 'site/src/data/menu.js');

// What to build. By default all three pages into tods/www/ (the preview links). For two separate
// uploads (scripts/pack.mjs): TODS_TARGET=site, the public site alone, or TODS_TARGET=admin, the
// shop's screen and the owner's numbers.
const target = process.env.TODS_TARGET || 'all';
const pages = {
  main: resolve(here, 'site/index.html'),
  tablet: resolve(here, 'site/tablet.html'),
  reports: resolve(here, 'site/reports.html')
};
const input = target === 'site' ? { main: pages.main } : target === 'admin' ? { tablet: pages.tablet, reports: pages.reports } : pages;
const outDir = target === 'all' ? resolve(here, 'www') : resolve(here, 'dist', target);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Writes the menu from src/data/menu.js straight into index.html, so the whole menu is
// readable without JavaScript and by search engines. The script turns it into tabs.
function menuPlugin() {
  return {
    name: 'tods-menu',
    async transformIndexHtml(html) {
      if (!html.includes('<!--MENU-->')) return html;
      const { CATEGORIES, orderOptions } = await import(pathToFileURL(menuFile).href + '?t=' + Date.now());
      const tabs = CATEGORIES.map((c, i) =>
        `<button type="button" role="tab" id="tab-${c.id}" aria-controls="cat-${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-en="${esc(c.nameEn || c.name)}">${esc(c.name)}</button>`
      ).join('\n          ');
      const cats = CATEGORIES.map((c) => {
        const rows = c.items.map((item, i) => {
          const [name, note, price, nameEn, noteEn] = item;
          // the «+» buttons that put the item in the basket (one per size when there are two)
          const opts = orderOptions(item);
          const adds = opts.map((o, v) => {
            const label = o.label ? `${esc(o.label)}` : '';
            const aria = `Βάλε ${name}${o.label ? ' ' + o.label.toLowerCase() : ''} στην παραγγελία`;
            const ariaEn = `Add ${nameEn || name}${o.labelEn ? ' ' + o.labelEn.toLowerCase() : ''} to your order`;
            return `<button type="button" class="menu__add${o.label ? ' menu__add--size' : ''}" data-add-item="${c.id}:${i}:${v}" aria-label="${esc(aria)}" data-en-aria="${esc(ariaEn)}"><span aria-hidden="true">+</span>${label ? `<span data-en="${esc(o.labelEn)}">${label}</span>` : ''}</button>`;
          }).join('');
          return `<tr><th scope="row"><span class="menu__name" data-en="${esc(nameEn || name)}">${esc(name)}</span>${note ? `<span class="menu__note" data-en="${esc(noteEn || note)}">${esc(note)}</span>` : ''}</th>${price ? `<td data-en="${esc(price.split('/').map((x) => x.trim().replace(/^(\+?)/, '$1€').replace(',', '.')).join(' / '))}">${esc(price)} €</td>` : '<td class="menu__ask" data-en="ask us">ρώτα μας</td>'}<td class="menu__order">${adds}</td></tr>`;
        }).join('\n              ');
        return `<div class="menu__cat" id="cat-${c.id}" role="tabpanel" aria-labelledby="tab-${c.id}" data-photo="${esc(c.photo.src)}" data-alt="${esc(c.photo.alt)}" data-alt-en="${esc(c.photo.altEn || c.photo.alt)}" data-w="${c.photo.w}" data-h="${c.photo.h}" data-pos="${esc(c.photo.pos)}">
          <h3 class="menu__cat-title" data-en="${esc(c.nameEn || c.name)}">${esc(c.name)}</h3>
          <table class="menu__table">
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>`;
      }).join('\n        ');
      const block = `<div class="menu__tabs" role="tablist" aria-label="Κατηγορίες του καταλόγου" data-en-aria="Menu categories">
          ${tabs}
        </div>
        <div class="menu__cats">
        ${cats}
        </div>`;
      return html.replace('<!--MENU-->', block);
    },
    handleHotUpdate({ file, server }) {
      if (file === menuFile) server.ws.send({ type: 'full-reload' });
    }
  };
}

export default defineConfig({
  root: resolve(here, 'site'),
  base: './',
  publicDir: resolve(here, 'site/public'),
  plugins: [menuPlugin()],
  server: { host: true },
  build: {
    outDir,
    emptyOutDir: true,
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      // three pages: the site, the screen the shop keeps open on a tablet for the orders, and the owner's numbers
      input,
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/gsap') || id.includes('node_modules/lenis')) return 'motion';
          if (id.includes('@firebase/auth') || id.includes('node_modules/firebase/auth')) return 'firebase-auth';
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) return 'firebase';
        }
      }
    }
  }
});
