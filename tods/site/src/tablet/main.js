import './tablet.css';
import { getBackend, orderCode } from '../order/backend.js';
import { CATEGORIES, orderOptions, orderLine, euro } from '../data/menu.js';
import { athensMinutes, hhmm } from '../data/hours.js';

// The shop's screen: today's orders, live. New ones ring and glow; one big button moves each order
// along (new → being made → ready → picked up). The switch at the top stops online orders when the
// shop is too busy or closed.
const $ = (s) => document.querySelector(s);
const NEXT = { new: 'preparing', preparing: 'ready', ready: 'done' };
const ACTION = { new: 'Ξεκίνα', preparing: 'Έτοιμη', ready: 'Παραδόθηκε', done: 'Επαναφορά' };
const WHERE = { togo: 'Πακέτο', here: 'Στο τραπέζι' };
// where an order came from, when not straight from the site
const SOURCE = { instagram: 'Instagram μήνυμα', 'instagram-link': 'Από Instagram', phone: 'Τηλέφωνο' };

// (mine: the codes of orders written on this screen, which need no «ding»)
const state = { orders: [], seen: new Set(), mine: new Set(), sound: true, audio: null, armed: false, shopOpen: true, backend: null, first: true };
try { state.sound = localStorage.getItem('tods-tablet-sound') !== 'off'; } catch { /* private */ }

init();

async function init() {
  tickClock();
  setInterval(tickClock, 15000);
  setInterval(render, 20000); // ages of the orders
  addEventListener('online', () => { $('[data-offline]').hidden = true; });
  addEventListener('offline', () => { $('[data-offline]').hidden = false; });
  $('[data-offline]').hidden = navigator.onLine;

  const be = state.backend = await getBackend({ staff: true });
  $('[data-demo]').hidden = be.mode !== 'demo';
  bindTools(be);
  bindAdd(be);
  if (be.mode === 'demo') { askToStart(); return; }
  $('[data-logout]').hidden = false;
  be.onAuth((user) => {
    if (user) { $('[data-login]').hidden = true; askToStart(); }
    else { $('[data-start]').hidden = true; $('[data-login]').hidden = false; $('#tb-email').focus(); }
  });
  $('[data-login-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    $('[data-login-error]').textContent = '';
    try { await be.signIn(String(fd.get('email')).trim(), String(fd.get('password'))); }
    catch { $('[data-login-error]').textContent = 'Λάθος email ή κωδικός. Δοκίμασε ξανά.'; }
  });
}

// the orders show at once; one tap turns the sound on and keeps the screen awake
// (browsers only allow both after a tap)
function askToStart() {
  listen();
  const bar = $('[data-start]');
  bar.hidden = false;
  $('[data-start-btn]').onclick = async () => {
    bar.hidden = true;
    try { state.audio = new (window.AudioContext || window.webkitAudioContext)(); await state.audio.resume(); } catch { /* no sound */ }
    keepAwake();
    ding(1);
  };
}

let unwatch = null;
function listen() {
  unwatch?.();
  const be = state.backend;
  unwatch = be.watchToday((orders) => {
    $('[data-denied]').hidden = true;
    const fresh = orders.filter((o) => o.status === 'new' && !state.seen.has(o.id) && !state.mine.has(o.code));
    orders.forEach((o) => state.seen.add(o.id));
    state.orders = orders;
    render();
    if (fresh.length && !state.first) ding(3);
    state.first = false;
  }, (err) => {
    console.warn(err);
    if (String(err?.code || err).includes('permission')) $('[data-denied]').hidden = false;
  });
  be.watchShop(({ open }) => { state.shopOpen = open; paintShop(); });
}
// a reminder every 40 seconds while an order is still waiting to be started
setInterval(() => { if (state.orders.some((o) => o.status === 'new')) ding(1); }, 40000);

// ── drawing the board ──
const age = (ms) => {
  const m = Math.floor((Date.now() - ms) / 60000);
  return m < 1 ? 'μόλις τώρα' : m < 60 ? `πριν ${m}′` : `πριν ${Math.floor(m / 60)} ώ ${m % 60}′`;
};
function render() {
  const groups = { new: [], preparing: [], ready: [], done: [] };
  for (const o of state.orders) if (groups[o.status]) groups[o.status].push(o);
  // oldest first on the board, so the one waiting longest is on top
  ['new', 'preparing', 'ready'].forEach((k) => groups[k].sort((a, b) => a.createdAt - b.createdAt));
  for (const [k, list] of Object.entries(groups)) {
    const box = document.querySelector(`[data-list="${k}"]`);
    box.replaceChildren(...list.map(card));
    const c = document.querySelector(`[data-count="${k}"]`);
    if (c) c.textContent = list.length;
    box.parentElement.classList.toggle('is-empty', list.length === 0);
  }
  $('[data-done-count]').textContent = groups.done.length;
  $('[data-done-total]').textContent = euro(groups.done.reduce((s, o) => s + (o.total || 0), 0));
  const waiting = groups.new.length;
  document.title = waiting ? `(${waiting}) Νέα παραγγελία · Tod's` : "Tod's · Παραγγελίες";
}

function card(o) {
  const el = document.createElement('article');
  el.className = `tk tk--${o.status}`;
  const mins = (Date.now() - o.createdAt) / 60000;
  if (o.status !== 'done' && mins > 15) el.classList.add('is-late');
  const when = o.when && o.when !== 'asap' ? `για τις ${o.when}` : 'το συντομότερο';
  const where = o.where === 'here' ? `${WHERE.here}${o.table ? ` ${o.table}` : ''}` : WHERE.togo;
  el.innerHTML = `
    <header class="tk__head"><span class="tk__code"></span><span class="tk__age"></span></header>
    <p class="tk__meta"><span class="tk__where"></span><span class="tk__when"></span></p>
    <ul class="tk__items"></ul>
    <p class="tk__notes" hidden></p>
    <footer class="tk__foot"><span class="tk__who"><span class="tk__name"></span> <a class="tk__phone"></a></span><span class="tk__total"></span></footer>
    <div class="tk__actions"><button type="button" class="tb-btn tk__go"></button><button type="button" class="tk__cancel">Ακύρωση</button></div>`;
  el.querySelector('.tk__code').textContent = `#${o.code || '—'}`;
  el.querySelector('.tk__age').textContent = age(o.createdAt);
  el.querySelector('.tk__where').textContent = where;
  el.querySelector('.tk__when').textContent = when;
  if (SOURCE[o.source]) {
    const tag = document.createElement('span');
    tag.className = `tk__src tk__src--${o.source === 'phone' ? 'phone' : 'ig'}`;
    tag.textContent = SOURCE[o.source];
    el.querySelector('.tk__meta').prepend(tag);
  }
  const ul = el.querySelector('.tk__items');
  for (const i of o.items || []) {
    const li = document.createElement('li');
    const q = document.createElement('b'); q.textContent = `${i.qty}×`;
    const n = document.createElement('span'); n.textContent = i.name;
    li.append(q, n);
    if (i.detail) { const d = document.createElement('small'); d.textContent = i.detail; li.append(d); }
    ul.append(li);
  }
  if (o.notes) { const n = el.querySelector('.tk__notes'); n.hidden = false; n.textContent = `«${o.notes}»`; }
  el.querySelector('.tk__name').textContent = o.customer?.name || '';
  const ph = el.querySelector('.tk__phone');
  ph.textContent = o.customer?.phone || '';
  ph.href = `tel:${(o.customer?.phone || '').replace(/[^\d+]/g, '')}`;
  el.querySelector('.tk__total').textContent = euro(o.total || 0);
  const go = el.querySelector('.tk__go');
  go.textContent = ACTION[o.status] || '';
  go.onclick = () => move(o, o.status === 'done' ? 'ready' : NEXT[o.status], go);
  const cancel = el.querySelector('.tk__cancel');
  if (o.status === 'done') cancel.remove();
  else cancel.onclick = () => {
    if (!cancel.classList.contains('is-sure')) { cancel.classList.add('is-sure'); cancel.textContent = 'Σίγουρα; Πάτα ξανά'; setTimeout(() => { cancel.classList.remove('is-sure'); cancel.textContent = 'Ακύρωση'; }, 3500); return; }
    move(o, 'cancelled', cancel);
  };
  return el;
}

async function move(o, status, btn) {
  if (!status) return;
  btn.disabled = true;
  try { await state.backend.setStatus(o.id, status); }
  catch (err) { console.warn(err); btn.disabled = false; alert('Δεν άλλαξε. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.'); }
}

// ── «+ Νέα παραγγελία»: an order that came by an Instagram message or a phone call ──
// The staff taps what was ordered from the menu; it joins the «Νέες» like any other, tagged with
// where it came from, so every order of the day is on this one screen.
function bindAdd(be) {
  const dlg = $('[data-add]'), form = $('[data-add-form]');
  if (!dlg || !form || !dlg.showModal) { $('[data-add-open]')?.remove(); return; }
  const catsEl = $('[data-add-cats]'), itemsEl = $('[data-add-items]'), basketEl = $('[data-add-basket]'), err = $('[data-add-error]');
  const basket = new Map(); // key → { line, qty }
  let cat = CATEGORIES[0].id;
  const total = () => Math.round([...basket.values()].reduce((s, e) => s + e.line.price * e.qty, 0) * 100) / 100;

  const paintCats = () => catsEl.replaceChildren(...CATEGORIES.map((c) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tb-cat'; b.textContent = c.name;
    b.setAttribute('aria-pressed', String(c.id === cat));
    b.onclick = () => { cat = c.id; paintCats(); paintItems(); };
    return b;
  }));
  const paintItems = () => {
    const c = CATEGORIES.find((x) => x.id === cat);
    const out = [];
    c.items.forEach((it, i) => orderOptions(it).forEach((opt, v) => {
      const line = orderLine(cat, i, v);
      if (!line) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tb-item';
      b.innerHTML = '<span class="tb-item__name"></span><span class="tb-item__price"></span>';
      b.firstChild.textContent = line.detail ? `${it[0]} · ${line.detail}` : it[0];
      b.lastChild.textContent = euro(line.price);
      b.onclick = () => { const e = basket.get(line.key) || { line, qty: 0 }; e.qty++; basket.set(line.key, e); paintBasket(); err.textContent = ''; };
      out.push(b);
    }));
    itemsEl.replaceChildren(...out);
  };
  const paintBasket = () => {
    basketEl.replaceChildren(...[...basket.values()].map((e) => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="tb-line__name"></span><span class="tb-line__qty"><button type="button" aria-label="Ένα λιγότερο">−</button><b></b><button type="button" aria-label="Ένα ακόμα">+</button></span><span class="tb-line__price"></span>';
      li.querySelector('.tb-line__name').textContent = e.line.detail ? `${e.line.name} · ${e.line.detail}` : e.line.name;
      li.querySelector('b').textContent = e.qty;
      li.querySelector('.tb-line__price').textContent = euro(e.line.price * e.qty);
      const [minus, plus] = li.querySelectorAll('button');
      minus.onclick = () => { e.qty--; if (e.qty <= 0) basket.delete(e.line.key); paintBasket(); };
      plus.onclick = () => { e.qty++; paintBasket(); };
      return li;
    }));
    $('[data-add-empty]').hidden = basket.size > 0;
    $('[data-add-total]').textContent = euro(total());
  };
  // the staff can set any quarter hour, also outside the hours for online orders
  const fillWhen = () => {
    const sel = $('[data-add-when]');
    const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; return o; };
    const now = athensMinutes();
    const times = Array.from({ length: 16 }, (_, n) => hhmm((Math.ceil((now + 15) / 15) * 15 + n * 15) % 1440));
    sel.replaceChildren(opt('asap', 'Το συντομότερο'), ...times.map((t) => opt(t, `Στις ${t}`)));
  };

  form.addEventListener('change', (e) => { if (e.target.name === 'where') form.table.hidden = e.target.value !== 'here'; });
  $('[data-add-open]').onclick = () => {
    basket.clear(); form.reset(); form.table.hidden = true; err.textContent = '';
    cat = CATEGORIES[0].id;
    paintCats(); paintItems(); paintBasket(); fillWhen();
    dlg.showModal();
    // on a tablet straight to the name; on a phone it opens at the top, with the menu
    if (!matchMedia('(max-width: 820px)').matches) form.name.focus();
  };
  $('[data-add-close]').onclick = () => dlg.close();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    if (name.length < 2) { err.textContent = 'Γράψε το όνομα ή το @ του πελάτη.'; form.name.focus(); return; }
    if (!basket.size) { err.textContent = 'Πάτα τουλάχιστον ένα προϊόν από τον κατάλογο.'; return; }
    const here = fd.get('where') === 'here';
    const order = {
      code: orderCode(),
      items: [...basket.values()].map((x) => ({ name: x.line.name, detail: x.line.detail || '', qty: x.qty, price: x.line.price })),
      total: total(),
      customer: { name: name.slice(0, 40), phone: String(fd.get('phone') || '').replace(/[^\d+]/g, '').slice(0, 16) },
      where: here ? 'here' : 'togo',
      table: here ? String(fd.get('table') || '').trim().slice(0, 4) : '',
      when: String(fd.get('when') || 'asap'),
      notes: String(fd.get('notes') || '').trim().slice(0, 300),
      lang: 'el',
      source: fd.get('source') === 'phone' ? 'phone' : 'instagram'
    };
    state.mine.add(order.code);
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try { await be.submitOrder(order); dlg.close(); }
    catch (x) { console.warn(x); err.textContent = 'Δεν καταχωρήθηκε. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.'; }
    finally { btn.disabled = false; }
  });
}

// ── the tools at the top ──
function bindTools(be) {
  $('[data-shop]').onclick = async () => {
    const next = !state.shopOpen;
    if (!next && !confirm('Να σταματήσουν οι online παραγγελίες; Οι πελάτες θα βλέπουν ότι δεν δεχόμαστε τώρα.')) return;
    try { await be.setShopOpen(next); } catch { alert('Δεν άλλαξε. Ελέγξτε τη σύνδεση.'); }
  };
  const sound = $('[data-sound]');
  const paintSound = () => { sound.textContent = state.sound ? 'Ήχος: ναι' : 'Ήχος: όχι'; sound.setAttribute('aria-pressed', String(state.sound)); };
  paintSound();
  sound.onclick = () => { state.sound = !state.sound; try { localStorage.setItem('tods-tablet-sound', state.sound ? 'on' : 'off'); } catch { /* private */ } paintSound(); if (state.sound) ding(1); };
  $('[data-full]').onclick = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  $('[data-logout]').onclick = () => be.signOut();
}
function paintShop() {
  const b = $('[data-shop]');
  b.setAttribute('aria-pressed', String(state.shopOpen));
  b.classList.toggle('is-off', !state.shopOpen);
  $('[data-shop-label]').textContent = state.shopOpen ? 'Δεχόμαστε παραγγελίες' : 'Κλειστό για online παραγγελίες';
}

// a clear two-note «ding», repeated a few times for a new order
function ding(times = 1) {
  if (!state.sound || !state.audio) return;
  const ac = state.audio;
  for (let r = 0; r < times; r++) {
    [988, 1319].forEach((f, i) => {
      const t0 = ac.currentTime + r * 0.9 + i * 0.16;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.75);
      o.connect(g).connect(ac.destination);
      o.start(t0); o.stop(t0 + 0.8);
    });
  }
  navigator.vibrate?.([200, 100, 200]);
}

// keep the tablet's screen on while this page is open
let lock = null;
async function keepAwake() {
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not supported */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && lock?.released !== false) keepAwake(); });

function tickClock() {
  $('[data-clock]').textContent = new Date().toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}
