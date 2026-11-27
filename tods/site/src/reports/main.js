import '../tablet/tablet.css';
import './reports.css';
import { getBackend } from '../order/backend.js';
import { makeSample } from './sample.js';

// «Τα νούμερα»: what the online side of the shop brought in, month by month. Revenue, orders and
// the average order against the same stretch of the month before; an estimate of the gross profit
// from the owner's own cost of ingredients; revenue per day; where the orders come from; what
// sells; the busy hours and days; and a file for the accountant. Same login as the tablet.
const $ = (s, el = document) => el.querySelector(s);
const MONTH = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const MONTH_OF = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
const DAY = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const SHORT = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
const SOURCE = { web: 'Σελίδα', 'instagram-link': 'Από Instagram (link)', instagram: 'Instagram μήνυμα', phone: 'Τηλέφωνο' };
const STATUS = { new: 'Νέα', preparing: 'Ετοιμάζεται', ready: 'Έτοιμη', done: 'Παραδόθηκε', cancelled: 'Ακυρώθηκε' };
const COST_KEY = 'tods-cost-pct';

const money = new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR' });
const money0 = new Intl.NumberFormat('el-GR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('el-GR', { maximumFractionDigits: 1 });
const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; // taste-skill-ignore: a clock time

const today = new Date();
const state = { y: today.getFullYear(), m: today.getMonth(), be: null, orders: [], prev: null, range: null, cost: 35, seq: 0 };
try { const c = parseFloat(localStorage.getItem(COST_KEY)); if (Number.isFinite(c)) state.cost = c; } catch { /* private */ }

init();

async function init() {
  const be = state.be = await getBackend({ staff: true });
  bind();
  if (be.mode === 'demo') { paintDemo(); load(); return; }
  $('[data-logout]').hidden = false;
  $('[data-logout]').onclick = () => be.signOut();
  be.onAuth((user) => {
    $('[data-login]').hidden = !!user;
    if (user) load(); else $('#rp-email').focus();
  });
  $('[data-login-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    $('[data-login-error]').textContent = '';
    try { await be.signIn(String(fd.get('email')).trim(), String(fd.get('password'))); }
    catch { $('[data-login-error]').textContent = 'Λάθος email ή κωδικός. Δοκίμασε ξανά.'; }
  });
}

function bind() {
  document.querySelectorAll('[data-month]').forEach((b) => b.addEventListener('click', () => {
    const d = new Date(state.y, state.m + +b.dataset.month, 1);
    state.y = d.getFullYear(); state.m = d.getMonth();
    load();
  }));
  const cost = $('[data-cost]');
  cost.value = String(state.cost);
  cost.addEventListener('input', () => {
    const v = Math.min(90, Math.max(0, parseFloat(cost.value) || 0));
    state.cost = v;
    try { localStorage.setItem(COST_KEY, String(v)); } catch { /* private */ }
    if (state.range) paintKpis();
  });
  $('[data-export]').addEventListener('click', exportCsv);
}

// test mode: the test orders of this browser, or a made-up sample to see the page full
function paintDemo() {
  const be = state.be, on = be.hasSample();
  $('[data-demo]').hidden = false;
  $('[data-demo]').classList.toggle('is-sample', on);
  $('[data-demo-text]').textContent = on
    ? 'Βλέπεις ΔΕΙΓΜΑ, όχι πραγματικές παραγγελίες: δύο μήνες φτιαγμένοι για να δεις πώς δουλεύει η σελίδα.'
    : 'Δοκιμαστική λειτουργία: εδώ μετράνε μόνο οι δοκιμαστικές παραγγελίες αυτού του browser. Δες πώς θα μοιάζει η σελίδα με ένα δείγμα δύο μηνών.';
  const btn = $('[data-sample]');
  btn.textContent = on ? 'Σβήσε το δείγμα' : 'Δείξε με δείγμα';
  btn.onclick = () => { be.setSample(on ? null : makeSample()); paintDemo(); load(); };
}

// ── the month: its orders and the same stretch of the month before ──
async function load() {
  const seq = ++state.seq;
  const from = new Date(state.y, state.m, 1).getTime(), to = new Date(state.y, state.m + 1, 1).getTime();
  const now = Date.now(), running = now >= from && now < to;
  const pFrom = new Date(state.y, state.m - 1, 1).getTime();
  const pTo = running ? Math.min(from, pFrom + (now - from)) : from;
  $('[data-month-name]').textContent = `${MONTH[state.m]} ${state.y}`;
  $('[data-month="1"]').disabled = running || from > now;
  const board = $('[data-board]');
  board.classList.add('is-loading'); // the last picture stays, dimmed, until the new one is ready
  try {
    const [orders, prev] = await Promise.all([state.be.listRange(from, to), state.be.listRange(pFrom, pTo)]);
    if (seq !== state.seq) return;
    state.orders = orders; state.prev = prev;
    state.range = { from, to, now, running, pFrom, pTo };
    paint();
  } catch (err) {
    console.warn(err);
    if (String(err?.code || err).includes('permission')) alert('Αυτός ο λογαριασμός δεν έχει πρόσβαση στις παραγγελίες (δείτε ORDERS.md).');
  } finally {
    if (seq === state.seq) board.classList.remove('is-loading');
  }
}

const live = (list) => list.filter((o) => o.status !== 'cancelled');
const sum = (list) => list.reduce((s, o) => s + (o.total || 0), 0);
function totals(list) {
  const l = live(list), revenue = sum(l);
  return { revenue, orders: l.length, avg: l.length ? revenue / l.length : 0, cancelled: list.length - l.length };
}

function paint() {
  // the tables only once there is something to list
  const any = live(state.orders).length > 0;
  document.querySelectorAll('.rp-table').forEach((d) => { d.hidden = !any; });
  paintKpis();
  paintDays();
  paintSources();
  paintProducts();
  paintHours();
  paintWeek();
  paintWhere();
}

// ── the four numbers at the top ──
function paintKpis() {
  const cur = totals(state.orders), prev = totals(state.prev || []);
  const { running, pFrom, now, from } = state.range;
  $('[data-kpi="revenue"]').textContent = money0.format(cur.revenue);
  $('[data-kpi="orders"]').textContent = String(cur.orders);
  $('[data-kpi="avg"]').textContent = money.format(cur.avg);
  $('[data-kpi="profit"]').textContent = money0.format(cur.revenue * (1 - state.cost / 100));
  const pm = new Date(pFrom).getMonth();
  const vs = running ? `από 1–${new Date(now).getDate()} ${MONTH_OF[pm]}` : `από τον ${MONTH[pm]}`;
  for (const k of ['revenue', 'orders', 'avg']) {
    const el = $(`[data-delta="${k}"]`);
    el.className = 'rp-kpi__delta';
    if (!prev[k] || !cur[k]) { el.textContent = cur[k] && !prev[k] ? 'πρώτος μήνας με online παραγγελίες' : ''; continue; }
    const pct = ((cur[k] - prev[k]) / prev[k]) * 100;
    const flat = Math.abs(pct) < 0.5;
    el.classList.add(flat ? 'is-flat' : pct > 0 ? 'is-up' : 'is-down');
    el.textContent = `${flat ? '=' : pct > 0 ? '▲' : '▼'} ${flat ? 'ίδια' : `${num.format(Math.abs(pct))}%`} ${vs}`;
  }
  const c = cur.cancelled;
  $('[data-days-sub]').textContent = c ? `${c} ${c === 1 ? 'ακυρωμένη δεν μετράει' : 'ακυρωμένες δεν μετράνε'}` : `${MONTH[new Date(from).getMonth()]}, ανά μέρα`;
}

// ── charts: columns with a hairline grid, one hue, the highest picked out ──
const tip = $('[data-tip]');
function showTip(btn, value, label) {
  tip.replaceChildren();
  const v = document.createElement('strong'); v.textContent = value;
  const l = document.createElement('span'); l.textContent = label;
  tip.append(v, l);
  tip.hidden = false;
  const r = btn.getBoundingClientRect(), t = tip.getBoundingClientRect();
  const x = Math.min(innerWidth - t.width - 8, Math.max(8, r.left + r.width / 2 - t.width / 2));
  const y = r.top - t.height - 8 < 8 ? r.bottom + 8 : r.top - t.height - 8;
  tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}
const hideTip = () => { tip.hidden = true; };
addEventListener('scroll', hideTip, { passive: true });

const niceStep = (max, n = 4) => {
  const raw = max / n || 1, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
};
// data: [{ x, v, tipValue, tipLabel, aria, off }]; emph: index of the column to pick out
function columns(el, data, { tick, emph, emphLabel, every = 1 }) {
  el.replaceChildren();
  const max = Math.max(0, ...data.map((d) => d.v));
  if (!max) {
    const p = document.createElement('p');
    p.className = 'rp-empty';
    p.textContent = 'Καμία παραγγελία αυτόν τον μήνα ακόμα.';
    el.append(p);
    return;
  }
  const step = niceStep(max), top = step * Math.ceil(max / step);
  const plot = document.createElement('div'); plot.className = 'rp-plot';
  for (let v = 0; v <= top + 1e-9; v += step) {
    const line = document.createElement('span');
    line.className = 'rp-tick';
    line.style.bottom = `${(v / top) * 100}%`;
    const em = document.createElement('em'); em.textContent = tick(v);
    line.append(em);
    plot.append(line);
  }
  const bars = document.createElement('div'); bars.className = 'rp-bars';
  const axis = document.createElement('div'); axis.className = 'rp-xaxis';
  data.forEach((d, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'rp-bar' + (i === emph ? ' is-max' : '') + (d.off ? ' is-off' : '');
    b.style.setProperty('--h', `${(d.v / top) * 100}%`);
    b.setAttribute('aria-label', d.aria);
    const mark = document.createElement('i'); b.append(mark);
    if (i === emph && emphLabel) { const val = document.createElement('b'); val.className = 'rp-bar__val'; val.textContent = emphLabel; b.append(val); }
    const on = () => showTip(b, d.tipValue, d.tipLabel);
    b.addEventListener('pointerenter', on);
    b.addEventListener('focus', on);
    b.addEventListener('pointerleave', hideTip);
    b.addEventListener('blur', hideTip);
    bars.append(b);
    const x = document.createElement('span');
    // every n-th label, and the last one only where it does not crowd the one before
    const last = data.length - 1;
    x.textContent = i % every === 0 || (i === last && last % every >= Math.ceil(every / 2)) ? d.x : '';
    axis.append(x);
  });
  plot.append(bars);
  el.append(plot, axis);
}

function table(el, head, rows) {
  el.replaceChildren();
  const thead = document.createElement('thead'), tr = document.createElement('tr');
  head.forEach((h) => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = h; tr.append(th); });
  thead.append(tr);
  const tbody = document.createElement('tbody');
  rows.forEach((r) => { const row = document.createElement('tr'); r.forEach((c, i) => { const td = document.createElement(i ? 'td' : 'th'); if (!i) td.scope = 'row'; td.textContent = c; row.append(td); }); tbody.append(row); });
  el.append(thead, tbody);
}

function paintDays() {
  const { from, now, running } = state.range;
  const d0 = new Date(from), days = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const rev = Array(days).fill(0), cnt = Array(days).fill(0);
  for (const o of live(state.orders)) { const k = new Date(o.createdAt).getDate() - 1; rev[k] += o.total || 0; cnt[k]++; }
  const last = running ? new Date(now).getDate() : days;
  let best = -1;
  rev.forEach((v, i) => { if (v > 0 && (best < 0 || v > rev[best])) best = i; });
  const mo = MONTH_OF[d0.getMonth()];
  const data = rev.map((v, i) => {
    const wd = DAY[new Date(d0.getFullYear(), d0.getMonth(), i + 1).getDay()];
    const label = `${wd} ${i + 1} ${mo} · ${cnt[i]} ${cnt[i] === 1 ? 'παραγγελία' : 'παραγγελίες'}`;
    return { x: String(i + 1), v, tipValue: money.format(v), tipLabel: label, aria: `${i + 1} ${mo}: ${money.format(v)}, ${cnt[i]} παραγγελίες`, off: i >= last };
  });
  columns($('[data-chart="days"]'), data, { tick: (v) => money0.format(v), emph: best, emphLabel: best >= 0 ? money0.format(rev[best]) : '', every: innerWidth < 700 ? 5 : 2 });
  table($('[data-table="days"]'), ['Μέρα', 'Παραγγελίες', 'Τζίρος'], rev.slice(0, last).map((v, i) => [`${i + 1} ${mo}`, String(cnt[i]), money.format(v)]));
}

// ── ranked rows: a name, a bar on one baseline, the figures printed beside it ──
function rows(el, list, { max, aria }) {
  el.replaceChildren();
  if (!list.length) { const li = document.createElement('li'); li.className = 'rp-empty'; li.textContent = 'Τίποτα ακόμα.'; el.append(li); return; }
  for (const r of list) {
    const li = document.createElement('li');
    li.className = 'rp-row';
    const name = document.createElement('span'); name.className = 'rp-row__name'; name.textContent = r.name;
    const track = document.createElement('span'); track.className = 'rp-row__track';
    const bar = document.createElement('i'); bar.style.setProperty('--w', `${max ? (r.v / max) * 100 : 0}%`);
    track.append(bar);
    const fig = document.createElement('span'); fig.className = 'rp-row__fig'; fig.textContent = r.fig;
    li.append(name, track, fig);
    if (aria) li.setAttribute('aria-label', aria(r));
    el.append(li);
  }
}

function paintSources() {
  const by = {};
  for (const o of live(state.orders)) { const k = SOURCE[o.source] ? o.source : 'web'; (by[k] ||= { v: 0, n: 0 }); by[k].v += o.total || 0; by[k].n++; }
  const total = Object.values(by).reduce((s, x) => s + x.v, 0);
  const list = Object.entries(by).map(([k, x]) => {
    const share = total ? Math.round((x.v / total) * 100) : 0;
    return { name: SOURCE[k], v: x.v, n: x.n, share, fig: `${money0.format(x.v)} · ${share}%` };
  }).sort((a, b) => b.v - a.v);
  rows($('[data-rows="sources"]'), list, { max: list[0]?.v || 0, aria: (r) => `${r.name}: ${money0.format(r.v)}, ${r.n} παραγγελίες, ${r.share}% του τζίρου` });
}

function paintProducts() {
  const by = new Map();
  for (const o of live(state.orders)) for (const i of o.items || []) {
    const k = i.detail ? `${i.name} · ${i.detail}` : i.name;
    const e = by.get(k) || { name: k, n: 0, v: 0 };
    e.n += i.qty || 0; e.v += (i.qty || 0) * (i.price || 0);
    by.set(k, e);
  }
  const list = [...by.values()].sort((a, b) => b.n - a.n || b.v - a.v).slice(0, 8).map((e) => ({ name: e.name, v: e.n, fig: `${e.n} · ${money0.format(e.v)}`, money: e.v }));
  rows($('[data-rows="products"]'), list, { max: list[0]?.v || 0, aria: (r) => `${r.name}: ${r.v} κομμάτια, ${money0.format(r.money)}` });
}

function paintHours() {
  const cnt = Array(24).fill(0);
  for (const o of live(state.orders)) cnt[new Date(o.createdAt).getHours()]++;
  let lo = 7, hi = 23;
  cnt.forEach((c, h) => { if (c) { lo = Math.min(lo, h); hi = Math.max(hi, h); } });
  const span = cnt.slice(lo, hi + 1);
  let peak = -1;
  span.forEach((c, i) => { if (c && (peak < 0 || c > span[peak])) peak = i; });
  const data = span.map((c, i) => {
    const h = lo + i, range = `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00`; // taste-skill-ignore: clock times
    return { x: String(h), v: c, tipValue: `${c} ${c === 1 ? 'παραγγελία' : 'παραγγελίες'}`, tipLabel: range, aria: `${range}: ${c} παραγγελίες` };
  });
  columns($('[data-chart="hours"]'), data, { tick: (v) => num.format(v), emph: peak, emphLabel: peak >= 0 ? String(span[peak]) : '', every: innerWidth < 700 ? 3 : 2 });
  table($('[data-table="hours"]'), ['Ώρα', 'Παραγγελίες'], data.filter((d) => d.v).map((d) => [d.tipLabel, String(d.v)]));
}

function paintWeek() {
  const { from, to, now } = state.range;
  // how many of each weekday the month has had so far, for a fair average
  const seen = Array(7).fill(0), cnt = Array(7).fill(0);
  // (by calendar day, not by 24-hour steps, which slip an hour when the clocks change in October)
  for (const d = new Date(from); d.getTime() < Math.min(to, now); d.setDate(d.getDate() + 1)) seen[d.getDay()]++;
  for (const o of live(state.orders)) cnt[new Date(o.createdAt).getDay()]++;
  const avg = WEEK.map((d) => (seen[d] ? cnt[d] / seen[d] : 0));
  let best = -1;
  avg.forEach((v, i) => { if (v && (best < 0 || v > avg[best])) best = i; });
  const data = WEEK.map((d, i) => ({ x: SHORT[d], v: avg[i], tipValue: `${num.format(avg[i])} τη μέρα`, tipLabel: `${DAY[d]} · μέσος όρος παραγγελιών`, aria: `${DAY[d]}: ${num.format(avg[i])} παραγγελίες τη μέρα κατά μέσο όρο` }));
  columns($('[data-chart="week"]'), data, { tick: (v) => num.format(v), emph: best, emphLabel: best >= 0 ? num.format(avg[best]) : '' });
  table($('[data-table="week"]'), ['Μέρα', 'Παραγγελίες τη μέρα', 'Φορές στον μήνα'], WEEK.map((d, i) => [DAY[d], num.format(avg[i]), String(seen[d])]));
}

function paintWhere() {
  const l = live(state.orders), togo = l.filter((o) => o.where !== 'here').length, here = l.length - togo;
  const pct = (n) => (l.length ? Math.round((n / l.length) * 100) : 0);
  const list = l.length ? [{ name: 'Πακέτο', v: pct(togo), fig: `${pct(togo)}%` }, { name: 'Στο τραπέζι', v: pct(here), fig: `${pct(here)}%` }] : [];
  rows($('[data-rows="where"]'), list, { max: 100, aria: (r) => `${r.name}: ${r.fig} των παραγγελιών` });
}

// ── a file for the accountant: every order of the month, no names or phone numbers ──
function exportCsv() {
  if (!state.range) return;
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // a spreadsheet must not read it as a formula
    return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const amount = (n) => (n || 0).toFixed(2).replace('.', ',');
  const lines = [['Ημερομηνία', 'Ώρα', 'Κωδικός', 'Πηγή', 'Κατάσταση', 'Πού', 'Προϊόντα', 'Σύνολο (€)']];
  for (const o of state.orders) {
    const d = new Date(o.createdAt);
    lines.push([
      d.toLocaleDateString('el-GR'), hhmm(d), o.code || '', SOURCE[o.source] || SOURCE.web, STATUS[o.status] || o.status,
      o.where === 'here' ? `Τραπέζι ${o.table || ''}`.trim() : 'Πακέτο',
      (o.items || []).map((i) => `${i.qty}× ${i.name}${i.detail ? ` (${i.detail})` : ''}`).join(' + '),
      amount(o.total)
    ]);
  }
  const t = totals(state.orders);
  lines.push([], ['Σύνολο μήνα (χωρίς ακυρωμένες)', '', '', '', '', '', `${t.orders} παραγγελίες`, amount(t.revenue)]);
  // a byte-order mark and semicolons: Excel set to Greek opens it with the right letters and columns
  const csv = '﻿' + lines.map((r) => r.map(cell).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `tods-online-${state.y}-${String(state.m + 1).padStart(2, '0')}.csv`; // taste-skill-ignore: a month number in a file name
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
