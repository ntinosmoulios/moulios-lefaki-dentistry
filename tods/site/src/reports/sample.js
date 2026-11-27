import { CATEGORIES, orderOptions, orderLine } from '../data/menu.js';
import { orderCode } from '../order/backend.js';

// A made-up but believable stretch of online orders (from the first of last month until now), only
// for test mode, so «Τα νούμερα» can be seen before real orders exist. Busier at weekends, a
// morning and an evening peak, mostly cookies and iced coffee, a few cancelled. The same every time
// (a seeded random), and every order is marked sample: true.
const NAMES = ['Μαρία', 'Γιώργος', 'Ελένη', 'Νίκος', 'Κατερίνα', 'Δημήτρης', 'Σοφία', 'Γιάννης', 'Άννα', 'Κώστας', 'Δέσποινα', 'Παναγιώτης', 'Χριστίνα', 'Βασίλης', 'Ιωάννα'];
const HOURS = { 7: 1, 8: 3, 9: 5, 10: 6, 11: 5, 12: 3, 13: 3, 14: 2, 15: 2, 16: 3, 17: 5, 18: 6, 19: 6, 20: 5, 21: 4, 22: 3, 23: 1 };
const CATS = { cookies: 45, kryos: 30, kafes: 11, bubble: 8, rofimata: 4, almyra: 2 };
const SOURCES = { web: 55, 'instagram-link': 25, instagram: 14, phone: 6 };

function seeded(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickWeighted = (rnd, table) => {
  const entries = Object.entries(table);
  let r = rnd() * entries.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of entries) { r -= w; if (r <= 0) return k; }
  return entries[entries.length - 1][0];
};

export function makeSample(now = new Date()) {
  const rnd = seeded(2026);
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const days = Math.ceil((now - start) / 86400000);
  const out = [];
  for (let d = 0; d < days; d++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + d);
    const wd = day.getDay();
    const growth = 0.85 + 0.25 * (d / Math.max(1, days)); // online ordering catching on
    const base = wd === 6 ? 28 : wd === 0 ? 24 : wd === 5 ? 21 : 17;
    const count = Math.round(base * growth * (0.75 + rnd() * 0.5));
    for (let n = 0; n < count; n++) {
      const hour = +pickWeighted(rnd, HOURS);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, Math.floor(rnd() * 60), Math.floor(rnd() * 60));
      if (at > now) continue;
      const lines = new Map();
      const many = 1 + Math.floor(Math.pow(rnd(), 1.8) * 4);
      for (let k = 0; k < many; k++) {
        const catId = pickWeighted(rnd, CATS);
        const cat = CATEGORIES.find((c) => c.id === catId);
        if (!cat) continue;
        // the first items of each list sell most
        const i = Math.min(cat.items.length - 1, Math.floor(Math.pow(rnd(), 2.2) * cat.items.length));
        const opts = orderOptions(cat.items[i]);
        if (!opts.length) continue;
        const line = orderLine(catId, i, Math.floor(rnd() * opts.length));
        if (!line) continue;
        const e = lines.get(line.key) || { name: line.name, detail: line.detail || '', qty: 0, price: line.price };
        e.qty += rnd() < 0.18 ? 2 : 1;
        lines.set(line.key, e);
      }
      if (!lines.size) continue;
      const items = [...lines.values()];
      const total = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;
      const here = rnd() < 0.28;
      const recent = now - at < 50 * 60000;
      out.push({
        id: `sample-${d}-${n}`, sample: true, code: orderCode(), items, total,
        customer: { name: NAMES[Math.floor(rnd() * NAMES.length)], phone: '' },
        where: here ? 'here' : 'togo', table: here ? String(1 + Math.floor(rnd() * 14)) : '',
        when: 'asap', notes: '', lang: 'el', source: pickWeighted(rnd, SOURCES),
        status: recent ? 'preparing' : rnd() < 0.045 ? 'cancelled' : 'done',
        createdAt: at.getTime()
      });
    }
  }
  return out;
}
