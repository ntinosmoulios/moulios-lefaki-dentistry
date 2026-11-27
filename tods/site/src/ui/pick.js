import { CATEGORIES, orderLine, euro } from '../data/menu.js';

// «Η πρόταση της ημέρας»: one cookie from the menu, a different one each day (the same for
// everyone on the same day, by the date in Greece), with its price and a button that puts it in
// the order. The cookie box is left out: it is not one flavour.
const dateIn = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' });
// «Η πρόταση της Παρασκευής» / «Friday's pick» (Sunday first, as Date counts the days)
const DAY_OF = ['Κυριακής', 'Δευτέρας', 'Τρίτης', 'Τετάρτης', 'Πέμπτης', 'Παρασκευής', 'Σαββάτου'];
const DAY_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function initPick(i18n) {
  const root = document.querySelector('[data-pick]');
  const cat = CATEGORIES.find((c) => c.id === 'cookies');
  if (!root || !cat) return;
  const choices = cat.items.map((it, i) => ({ it, i })).filter(({ it, i }) => !/box/i.test(it[0]) && orderLine('cookies', i, 0));
  if (!choices.length) { root.hidden = true; return; }
  // a step that shares no factor with the number of cookies walks through all of them before repeating
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let step = 5;
  while (gcd(step, choices.length) !== 1) step++;
  const lang = () => (i18n?.lang === 'en' ? 'en' : 'el');
  const $ = (k) => root.querySelector(`[data-pick-${k}]`);
  let shownFor = '';
  const paint = () => {
    const day = dateIn.format(new Date()); // 2026-11-27
    const [y, m, d] = day.split('-').map(Number);
    const utc = Date.UTC(y, m - 1, d), n = Math.floor(utc / 86400000), wd = new Date(utc).getUTCDay();
    const { it, i } = choices[(n * step) % choices.length];
    const L = lang();
    const [name, note, , nameEn, noteEn] = it;
    const line = orderLine('cookies', i, 0);
    $('day').textContent = L === 'en' ? `${DAY_EN[wd]}'s pick` : `Η πρόταση της ${DAY_OF[wd]}`;
    $('name').textContent = L === 'en' ? nameEn || name : name;
    const desc = L === 'en' ? noteEn || '' : note || '';
    $('desc').textContent = desc ? ` · ${desc}` : '';
    $('price').textContent = euro(line.price, L);
    const add = $('add');
    add.dataset.addItem = `cookies:${i}:0`;
    add.setAttribute('aria-label', L === 'en' ? `Add one: ${line.nameEn}` : `Βάλε ένα: ${line.name}`);
    shownFor = day;
  };
  paint();
  i18n?.onChange(paint);
  // past midnight, the next day's cookie
  setInterval(() => { if (dateIn.format(new Date()) !== shownFor) paint(); }, 60000);
}
