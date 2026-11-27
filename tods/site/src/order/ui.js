import { createCart } from './cart.js';
import { getBackend, orderCode } from './backend.js';
import { LAST_ORDER } from './config.js';
import { orderLine, euro } from '../data/menu.js';

// Ordering on the site: «+» on the menu, the cookie story and the freddo builder put things in the
// basket; the basket opens as a panel with a short form; the order goes to the shop's tablet and
// the customer watches it move: sent → being made → ready to pick up.
const ACTIVE = 'tods-active-order';
const T = {
  el: {
    added: (n) => `Μπήκε στην παραγγελία: ${n}`, asap: 'Το συντομότερο (περίπου 10′)', at: (t) => `Στις ${t}`,
    needName: 'Γράψε το όνομά σου, να ξέρουμε ποιον φωνάζουμε.', needPhone: 'Βάλε ένα κινητό, για να σε πάρουμε αν χρειαστεί.',
    empty: 'Η παραγγελία είναι ακόμα άδεια.', failed: 'Κάτι δεν πήγε καλά και δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.',
    sending: 'Στέλνεται…', tracking: (s) => ({ new: 'Στάλθηκε', preparing: 'Ετοιμάζεται', ready: 'Έτοιμη!', done: 'Παραδόθηκε', cancelled: 'Ακυρώθηκε' }[s] || ''),
    cancelled: 'Η παραγγελία ακυρώθηκε από το μαγαζί. Πέρνα από τον πάγκο να σου πούμε τι έγινε.', less: 'Ένα λιγότερο', more: 'Ένα ακόμα'
  },
  en: {
    added: (n) => `Added to your order: ${n}`, asap: 'As soon as possible (about 10′)', at: (t) => `At ${t}`,
    needName: 'Your name, please, so we know who to call.', needPhone: 'A mobile number, in case we need to reach you.',
    empty: 'Your order is still empty.', failed: 'Something went wrong and it was not sent. Please try again in a moment.',
    sending: 'Sending…', tracking: (s) => ({ new: 'Sent', preparing: 'Being made', ready: 'Ready!', done: 'Picked up', cancelled: 'Cancelled' }[s] || ''),
    cancelled: 'The shop cancelled this order. Come by the counter and we will sort it out.', less: 'One less', more: 'One more'
  }
};

export function initOrdering({ i18n, builder, lenis }) {
  const root = document.getElementById('order');
  const btn = document.querySelector('[data-cart-open]');
  if (!root || !btn) return;
  const panel = root.querySelector('.order__panel');
  const form = root.querySelector('[data-order-form]');
  const list = root.querySelector('[data-cart-items]');
  const emptyNote = root.querySelector('[data-cart-empty]');
  const errorNote = root.querySelector('[data-order-error]');
  const sendBtn = root.querySelector('[data-order-send]');
  const toast = document.querySelector('[data-cart-toast]');
  const whenSel = root.querySelector('[data-when]');
  const tableField = root.querySelector('[data-table-field]');
  const cart = createCart();
  const lang = () => (i18n?.lang === 'en' ? 'en' : 'el');
  const t = () => T[lang()];
  const money = (n) => euro(n, lang());
  let backend = null, shopOpen = true, watching = null, active = loadActive();

  // ── what is in the basket ──
  const nameOf = (i) => (lang() === 'en' ? i.nameEn || i.name : i.name);
  const detailOf = (i) => (lang() === 'en' ? i.detailEn || i.detail : i.detail);
  const renderCart = () => {
    const items = cart.items;
    list.innerHTML = '';
    for (const i of items) {
      const li = document.createElement('li');
      li.className = 'oitem';
      li.innerHTML = `<div class="oitem__text"><span class="oitem__name"></span><span class="oitem__detail"></span></div>
        <div class="oitem__qty"><button type="button" data-q="-1"></button><span></span><button type="button" data-q="1"></button></div>
        <span class="oitem__price"></span>`;
      li.querySelector('.oitem__name').textContent = nameOf(i);
      li.querySelector('.oitem__detail').textContent = detailOf(i) || '';
      const [minus, plus] = li.querySelectorAll('button');
      minus.textContent = '−'; plus.textContent = '+';
      minus.setAttribute('aria-label', `${t().less}: ${nameOf(i)}`);
      plus.setAttribute('aria-label', `${t().more}: ${nameOf(i)}`);
      minus.onclick = () => cart.setQty(i.key, i.qty - 1);
      plus.onclick = () => cart.setQty(i.key, i.qty + 1);
      li.querySelector('.oitem__qty span').textContent = i.qty;
      li.querySelector('.oitem__price').textContent = money(i.qty * i.price);
      list.append(li);
    }
    emptyNote.hidden = items.length > 0;
    form.hidden = items.length === 0;
    document.querySelectorAll('[data-cart-total]').forEach((el) => { el.textContent = money(cart.total()); });
    document.querySelectorAll('[data-cart-count]').forEach((el) => { el.textContent = cart.count(); });
    updateButton();
  };
  const updateButton = () => {
    const tracking = active && !['done', 'cancelled'].includes(active.status);
    btn.hidden = cart.count() === 0 && !tracking;
    btn.classList.toggle('is-tracking', !!tracking && cart.count() === 0);
    const status = btn.querySelector('[data-cart-status]');
    if (status) status.textContent = tracking ? `#${active.code} · ${t().tracking(active.status || 'new')}` : '';
  };
  cart.subscribe(renderCart);

  // ── adding things ──
  let toastTimer = 0;
  const added = (name) => {
    toast.textContent = t().added(name);
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2400);
    btn.classList.remove('is-bump'); void btn.offsetWidth; btn.classList.add('is-bump');
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-add-item]');
    if (!b) return;
    const [cat, i, v] = b.dataset.addItem.split(':');
    const line = orderLine(cat, +i, +(v || 0));
    if (!line) return;
    cart.add(line);
    added(nameOf(line) + (detailOf(line) ? ` · ${detailOf(line)}` : ''));
  });
  document.querySelector('[data-add-built]')?.addEventListener('click', () => {
    const lines = builder?.items?.() || [];
    lines.forEach((l) => cart.add(l));
    if (lines[0]) added(nameOf(lines[0]));
  });
  // prices next to the «add» buttons outside the menu (the cookie story)
  const fillPrices = () => document.querySelectorAll('[data-price-of]').forEach((el) => {
    const [cat, i, v] = el.dataset.priceOf.split(':');
    const line = orderLine(cat, +i, +(v || 0));
    if (line) el.textContent = money(line.price);
  });
  fillPrices();

  // ── when and where ──
  const fillWhen = () => {
    const keep = whenSel.value;
    whenSel.innerHTML = '';
    const opt = (value, text) => { const o = document.createElement('option'); o.value = value; o.textContent = text; whenSel.append(o); };
    opt('asap', t().asap);
    const [lh, lm] = LAST_ORDER.split(':').map(Number);
    const last = new Date(); last.setHours(lh, lm, 0, 0);
    const d = new Date(Date.now() + 20 * 60000);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    for (let n = 0; n < 10 && d <= last; n++, d.setMinutes(d.getMinutes() + 15)) {
      const hhmm = d.toLocaleTimeString('el-GR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      opt(hhmm, t().at(hhmm));
    }
    if ([...whenSel.options].some((o) => o.value === keep)) whenSel.value = keep;
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'where') tableField.hidden = e.target.value !== 'here'; });

  // ── the panel ──
  let lastFocus = null;
  const open = async () => {
    lastFocus = document.activeElement;
    fillWhen();
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('is-open'));
    lenis?.stop();
    document.documentElement.classList.add('order-open');
    setTimeout(() => (root.querySelector('[data-step]:not([hidden]) input, [data-step]:not([hidden]) button') || panel).focus({ preventScroll: true }), 60);
    await connect();
  };
  const close = () => {
    root.classList.remove('is-open');
    lenis?.start();
    document.documentElement.classList.remove('order-open');
    setTimeout(() => { if (!root.classList.contains('is-open')) root.hidden = true; }, 480);
    lastFocus?.focus?.({ preventScroll: true });
  };
  btn.addEventListener('click', open);
  root.querySelectorAll('[data-cart-close]').forEach((el) => el.addEventListener('click', close));
  document.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // keep the focus inside the panel
      const f = [...panel.querySelectorAll('button, input, select, textarea, a[href]')].filter((x) => !x.disabled && x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  // ── the shop's side ──
  async function connect() {
    if (backend) return backend;
    try {
      backend = await getBackend();
    } catch (err) {
      console.warn('[Tod’s] orders are off:', err);
      return null;
    }
    root.querySelector('[data-order-demo]').hidden = backend.mode !== 'demo';
    backend.watchShop(({ open: isOpen }) => {
      shopOpen = isOpen;
      root.querySelector('[data-order-closed]').hidden = isOpen;
      sendBtn.disabled = !isOpen;
    });
    if (active) track(active.id);
    return backend;
  }

  // ── sending ──
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorNote.textContent = '';
    const fd = new FormData(form);
    const name = String(fd.get('name') || '').trim();
    const phone = String(fd.get('phone') || '').replace(/[^\d+]/g, '');
    if (!cart.count()) { errorNote.textContent = t().empty; return; }
    if (name.length < 2) { errorNote.textContent = t().needName; form.name.focus(); return; }
    if (phone.replace(/\D/g, '').length < 10) { errorNote.textContent = t().needPhone; form.phone.focus(); return; }
    if (!shopOpen) return;
    const be = await connect();
    if (!be) { errorNote.textContent = t().failed; return; }
    const sendingNote = sendBtn.querySelector('[data-sending]'), sendLabel = sendBtn.querySelector('[data-send-label]');
    sendBtn.disabled = true;
    sendingNote.textContent = t().sending; sendingNote.hidden = false; sendLabel.hidden = true;
    const order = {
      code: orderCode(),
      items: cart.items.map((i) => ({ name: i.name, detail: i.detail || '', qty: i.qty, price: i.price })),
      total: cart.total(),
      customer: { name: name.slice(0, 40), phone: phone.slice(0, 16) },
      where: fd.get('where') === 'here' ? 'here' : 'togo',
      table: fd.get('where') === 'here' ? String(fd.get('table') || '').trim().slice(0, 4) : '',
      when: String(fd.get('when') || 'asap'),
      notes: String(fd.get('notes') || '').trim().slice(0, 300),
      lang: lang()
    };
    try {
      const { id } = await be.submitOrder(order);
      active = { id, code: order.code, status: 'new', at: Date.now(), items: cart.items.map((i) => ({ name: nameOf(i), detail: detailOf(i), qty: i.qty })) };
      saveActive(active);
      cart.clear();
      form.reset();
      tableField.hidden = true;
      showDone();
      track(id);
    } catch (err) {
      console.warn('[Tod’s] order failed:', err);
      errorNote.textContent = t().failed;
    } finally {
      sendBtn.disabled = !shopOpen;
      sendingNote.hidden = true; sendLabel.hidden = false;
      renderCart();
    }
  });

  // ── after sending: the code and where the order is ──
  const steps = () => ({ cart: root.querySelector('[data-step="cart"]'), done: root.querySelector('[data-step="done"]') });
  function showDone() {
    const { cart: c, done } = steps();
    c.hidden = true; done.hidden = false;
    root.querySelector('[data-order-code]').textContent = `#${active.code}`;
    const ul = root.querySelector('[data-done-items]');
    ul.innerHTML = '';
    for (const i of active.items || []) {
      const li = document.createElement('li');
      li.textContent = `${i.qty} × ${i.name}${i.detail ? ` · ${i.detail}` : ''}`;
      ul.append(li);
    }
    paintTrack();
  }
  function paintTrack() {
    const order = ['new', 'preparing', 'ready'];
    const s = active?.status || 'new';
    const at = s === 'done' ? 3 : order.indexOf(s);
    root.querySelectorAll('[data-order-track] li').forEach((li, i) => {
      li.classList.toggle('is-done', i < at || s === 'done');
      li.classList.toggle('is-now', i === at);
    });
    const msg = root.querySelector('[data-order-cancelled]');
    if (msg) { msg.hidden = s !== 'cancelled'; msg.textContent = t().cancelled; }
    updateButton();
  }
  function track(id) {
    watching?.();
    if (!backend) return;
    watching = backend.watchOrder(id, (o) => {
      if (!o || !active || active.id !== id) return;
      const was = active.status;
      active.status = o.status;
      saveActive(active);
      paintTrack();
      if (o.status === 'ready' && was !== 'ready') ping();
    });
  }
  root.querySelector('[data-order-new]').addEventListener('click', () => {
    watching?.(); watching = null;
    active = null; saveActive(null);
    const { cart: c, done } = steps();
    done.hidden = true; c.hidden = false;
    updateButton();
  });
  if (active && !['done', 'cancelled'].includes(active.status)) { showDone(); connect(); }

  // a soft «ding» when the order is ready (if the page is open)
  function ping() {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      [880, 1320].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = f; o.type = 'sine';
        g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.18);
        g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + i * 0.18 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.18 + 0.6);
        o.connect(g).connect(ac.destination); o.start(ac.currentTime + i * 0.18); o.stop(ac.currentTime + i * 0.18 + 0.7);
      });
    } catch { /* no sound */ }
    navigator.vibrate?.([120, 80, 120]);
  }

  i18n?.onChange(() => { renderCart(); fillPrices(); fillWhen(); if (active) showDone(); });
}

function loadActive() {
  try {
    const a = JSON.parse(localStorage.getItem(ACTIVE) || 'null');
    return a && Date.now() - a.at < 6 * 3600 * 1000 ? a : null;
  } catch { return null; }
}
function saveActive(a) {
  try { if (a) localStorage.setItem(ACTIVE, JSON.stringify(a)); else localStorage.removeItem(ACTIVE); } catch { /* private */ }
}
