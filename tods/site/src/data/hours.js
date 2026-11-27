// ─────────────────────────────────────────────────────────────────────────────
//  ΩΡΑΡΙΟ ΤΟΥ TOD'S (ώρα Ελλάδας)
//  ΠΡΟΣΟΧΗ: είναι ΔΕΙΓΜΑ. Βάλτε το πραγματικό ωράριο πριν ανεβεί η σελίδα.
//  Από εδώ βγαίνουν: το «Ανοιχτά τώρα», το ωράριο στο «Βρες μας» και οι ώρες
//  που δέχεται η σελίδα online παραγγελίες (lastOrder = η τελευταία).
//  Για κλείσιμο μετά τα μεσάνυχτα γράψτε π.χ. close: '01:00'.
// ─────────────────────────────────────────────────────────────────────────────
export const HOURS = { open: '07:30', close: '24:00', lastOrder: '23:30' };

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

// minutes since midnight in Kamena Vourla, whatever the visitor's own time zone
export function athensMinutes(d = new Date()) {
  const parts = clock.formatToParts(d);
  const get = (t) => +(parts.find((p) => p.type === t)?.value || 0);
  return (get('hour') % 24) * 60 + get('minute');
}
export const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`; // taste-skill-ignore: a clock time

// is `now` inside [from, to)? the span may run past midnight
const within = (now, from, to) => {
  if (to <= from) { to += 1440; if (now < from) now += 1440; }
  return now >= from && now < to;
};
// how many minutes from `now` until `then` (later today or after midnight)
const until = (now, then) => ((then - now) % 1440 + 1440) % 1440;

export function shopState(now = athensMinutes()) {
  const open = toMin(HOURS.open), close = toMin(HOURS.close), last = toMin(HOURS.lastOrder);
  const isOpen = within(now, open, close);
  const left = isOpen ? until(now, close) || 1440 : 0;
  return {
    isOpen,
    closingSoon: isOpen && left <= 30,
    left,
    ordering: within(now, open, last), // online orders are taken
    orderUntil: last
  };
}

// pick-up times for an order: every quarter of an hour from about 20 minutes from now, up to the last order
export function pickupTimes(now = athensMinutes(), max = 10) {
  const s = shopState(now);
  if (!s.ordering) return [];
  const out = [];
  const minsLeft = until(now, s.orderUntil);
  let t = Math.ceil((now + 20) / 15) * 15;
  while (out.length < max && until(now, t % 1440) <= minsLeft && t - now <= minsLeft) {
    out.push(hhmm(t % 1440));
    t += 15;
  }
  return out;
}
