// Ticketing back-end abstraction.
//
// The 3D picker only talks to a "provider". Today that is DemoProvider (seats
// generated locally). A real deployment swaps in a provider backed by the
// club's ticketing system or Ticketmaster's Partner API; see INTEGRATION.md.
//
// Provider contract (all async):
//   availability()                 -> Map<seatKey, { free, price }>
//   bestAvailable({ qty, maxPrice, pref }) -> [{ section, row, seats[], price, score }]
//   hold(seats)                    -> { holdId, expiresAt }
//   release(holdId)
//   checkout(holdId)               -> { url } | { demo: true }

export const seatKey = (s) => `${s.section.id}-${s.row}-${s.num}`;

export class DemoProvider {
  constructor(stadium, cfg) {
    this.stadium = stadium;
    this.cfg = cfg;
    this.holds = new Map();
  }

  async availability() {
    const m = new Map();
    for (const s of this.stadium.seats) m.set(seatKey(s), { free: s.free, price: s.price });
    return m;
  }

  // View-quality score, the same idea as Ticketmaster's "Top Picks": close to
  // the halfway line, a comfortable viewing angle, long sides first, and the
  // fan's own preference (centre / behind the goal / with the ultras).
  score(seat, pref) {
    const D = Math.hypot(seat.x, seat.z);
    const elev = Math.atan2(seat.y + 1.2, D);
    const sec = seat.section;
    const long = sec.key === 'S' || sec.key === 'N';
    let sc = (1 - Math.min(1, D / 120)) * 0.45 + (1 - Math.min(1, Math.abs(elev - 0.36) / 0.36)) * 0.3 + (long ? 0.2 : 0);
    sc += long ? (1 - Math.min(1, Math.abs(seat.x) / 50)) * 0.15 : 0;
    if (pref === 'ultras' && sec.key === this.cfg.ultras) sc += 0.8;
    if (pref === 'goal' && (sec.key === 'E' || sec.key === 'W')) sc += 0.5;
    if (pref === 'center' && long) sc += 0.3;
    if (pref === 'cheap') sc -= seat.price / 120;
    return sc;
  }

  async bestAvailable({ qty = 2, maxPrice = Infinity, pref = 'center' } = {}) {
    const out = [];
    for (const sec of this.stadium.sections) {
      if (!sec.free) continue;
      const rows = new Map();
      for (const s of sec.seats) { if (!rows.has(s.row)) rows.set(s.row, []); rows.get(s.row).push(s); }
      let best = null;
      for (const [, row] of rows) {
        row.sort((a, b) => a.num - b.num);
        for (let i = 0; i + qty <= row.length; i++) {
          const win = row.slice(i, i + qty);
          if (!win.every((s, k) => s.free && s.price <= maxPrice && (k === 0 || s.num === win[k - 1].num + 1))) continue;
          const sc = win.reduce((a, s) => a + this.score(s, pref), 0) / qty;
          if (!best || sc > best.score) best = { section: sec, row: win[0].row, seats: win, price: win[0].price, score: sc };
        }
      }
      if (best) out.push(best);
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 3);
  }

  async hold(seats) {
    const holdId = 'H' + Math.random().toString(36).slice(2, 9).toUpperCase();
    const expiresAt = Date.now() + 10 * 60 * 1000;
    this.holds.set(holdId, { seats, expiresAt });
    return { holdId, expiresAt };
  }

  async release(holdId) { this.holds.delete(holdId); }

  async checkout() { return { demo: true }; }
}
