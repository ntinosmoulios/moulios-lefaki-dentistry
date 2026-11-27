// The basket: what the visitor is putting together, kept in this browser for a day.
const KEY = 'tods-cart';
const DAY = 24 * 60 * 60 * 1000;

export function createCart() {
  let items = [];
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && Date.now() - saved.at < DAY) items = saved.items || [];
  } catch { /* nothing saved */ }
  const listeners = new Set();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), items })); } catch { /* private mode */ } };
  const emit = (change) => { save(); listeners.forEach((fn) => fn(items, change)); };
  return {
    get items() { return items; },
    count: () => items.reduce((n, i) => n + i.qty, 0),
    total: () => Math.round(items.reduce((s, i) => s + i.qty * i.price, 0) * 100) / 100,
    add(item, qty = 1) {
      const found = items.find((i) => i.key === item.key);
      if (found) found.qty = Math.min(20, found.qty + qty);
      else items = [...items, { ...item, qty }];
      emit({ type: 'add', item });
    },
    setQty(key, qty) {
      items = qty > 0 ? items.map((i) => (i.key === key ? { ...i, qty: Math.min(20, qty) } : i)) : items.filter((i) => i.key !== key);
      emit({ type: 'qty', key });
    },
    clear() { items = []; emit({ type: 'clear' }); },
    subscribe(fn) { listeners.add(fn); fn(items, { type: 'init' }); return () => listeners.delete(fn); }
  };
}
