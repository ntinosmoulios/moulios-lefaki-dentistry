import { DRINKS, SUGAR, MILK, COOKIE, euro } from '../data/menu.js';

// «Φτιάξε τον freddo σου»: reads the form, writes the ticket, tells the 3D cup what to show.
export function initBuilder() {
  const form = document.querySelector('[data-builder]');
  const lines = document.querySelector('[data-ticket-lines]');
  const total = document.querySelector('[data-ticket-total]');
  const copyBtn = document.querySelector('[data-copy]');
  const note = document.querySelector('[data-copy-note]');
  const listeners = new Set();
  if (!form) return { state: null, subscribe() {} };

  const read = () => {
    const fd = new FormData(form);
    return {
      drink: fd.get('drink') || 'freddo-cappuccino',
      sugar: fd.get('sugar') || 'metrio',
      milk: fd.get('milk') || 'fresh',
      where: fd.get('where') || 'togo',
      cookie: fd.get('cookie') === 'on'
    };
  };

  const needsMilk = (drink) => DRINKS[drink].milkDefault !== 'none';

  const describe = (s) => {
    const d = DRINKS[s.drink];
    const sugar = SUGAR[s.sugar][d.gender];
    const showMilk = s.milk !== 'none' && (s.milk !== d.milkDefault || !needsMilk(s.drink));
    const parts = [`${d.name} ${sugar}`];
    if (showMilk) parts.push(MILK[s.milk].phrase);
    parts.push(s.where === 'togo' ? 'για πακέτο' : 'για εδώ');
    return { text: parts.join(', '), price: d.price + (s.milk !== 'none' ? MILK[s.milk].extra : 0) };
  };

  let state = read();

  const render = () => {
    const d = DRINKS[state.drink];
    // the sugar words agree with the drink: «σκέτος freddo», «σκέτη σοκολάτα»
    form.querySelectorAll('[data-sugar-label]').forEach((el) => { el.textContent = SUGAR[el.dataset.sugarLabel].label[d.gender]; });
    const none = form.querySelector('input[name="milk"][value="none"]');
    none.disabled = needsMilk(state.drink);
    const main = describe(state);
    const rows = [[main.text, main.price]];
    if (state.cookie) rows.push([COOKIE.name, COOKIE.price]);
    lines.innerHTML = '';
    for (const [text, price] of rows) {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.textContent = text;
      const b = document.createElement('span'); b.textContent = euro(price);
      li.append(a, b); lines.append(li);
    }
    total.textContent = euro(rows.reduce((sum, r) => sum + r[1], 0));
  };

  form.addEventListener('change', (e) => {
    const name = e.target.name;
    if (name === 'drink') {
      const drink = e.target.value;
      const want = DRINKS[drink].milkDefault;
      const none = form.querySelector('input[name="milk"][value="none"]');
      // a cappuccino cannot be «χωρίς γάλα», an espresso starts without (enable first: a disabled
      // choice is left out of the form)
      none.disabled = needsMilk(drink);
      const current = form.querySelector('input[name="milk"]:checked');
      if (want === 'none' || !current || current.value === 'none') {
        form.querySelector(`input[name="milk"][value="${want}"]`).checked = true;
      }
    }
    state = read();
    render();
    if (note) note.textContent = '';
    listeners.forEach((fn) => fn(state, name));
  });

  copyBtn?.addEventListener('click', async () => {
    const items = [...lines.querySelectorAll('li')].map((li) => `${li.children[0].textContent} (${li.children[1].textContent})`);
    const text = `Γεια σας! Θα ήθελα: ${items.join(' + ')}. Σύνολο ${total.textContent}.`;
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = 'Αντιγράφηκε. Στείλ’ την μας στο Instagram ή δείξ’ την στον πάγκο.';
    } catch {
      note.textContent = text;
    }
  });

  render();

  return {
    get state() { return state; },
    subscribe(fn) { listeners.add(fn); fn(state, 'init'); return () => listeners.delete(fn); }
  };
}
