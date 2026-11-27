import './tablet.css';
import { getBackend } from '../order/backend.js';
import { euro } from '../data/menu.js';

// The shop's screen: today's orders, live. New ones ring and glow; one big button moves each order
// along (new → being made → ready → picked up). The switch at the top stops online orders when the
// shop is too busy or closed.
const $ = (s) => document.querySelector(s);
const NEXT = { new: 'preparing', preparing: 'ready', ready: 'done' };
const ACTION = { new: 'Ξεκίνα', preparing: 'Έτοιμη', ready: 'Παραδόθηκε', done: 'Επαναφορά' };
const WHERE = { togo: 'Πακέτο', here: 'Στο τραπέζι' };

const state = { orders: [], seen: new Set(), sound: true, audio: null, armed: false, shopOpen: true, backend: null, first: true };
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
    const fresh = orders.filter((o) => o.status === 'new' && !state.seen.has(o.id));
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
