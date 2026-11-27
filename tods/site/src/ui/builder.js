import { DRINKS, SUGAR, MILK, COOKIE, euro, orderLine } from '../data/menu.js';

// «Φτιάξε τον freddo σου»: reads the form, writes the ticket (in Greek or English),
// tells the 3D cup what to show.
export function initBuilder(i18n) {
  const form = document.querySelector('[data-builder]');
  const lines = document.querySelector('[data-ticket-lines]');
  const total = document.querySelector('[data-ticket-total]');
  const copyBtn = document.querySelector('[data-copy]');
  const note = document.querySelector('[data-copy-note]');
  const listeners = new Set();
  if (!form) return { state: null, subscribe() {} };
  const lang = () => (i18n ? i18n.lang : 'el');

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
    const en = lang() === 'en';
    const showMilk = s.milk !== 'none' && (s.milk !== d.milkDefault || !needsMilk(s.drink));
    const parts = en ? [`${d.nameEn}, ${SUGAR[s.sugar].en}`] : [`${d.name} ${SUGAR[s.sugar][d.gender]}`];
    if (showMilk) parts.push(en ? MILK[s.milk].phraseEn : MILK[s.milk].phrase);
    parts.push(s.where === 'togo' ? (en ? 'to go' : 'για πακέτο') : (en ? 'to stay' : 'για εδώ'));
    return { text: parts.join(', '), price: d.price + (s.milk !== 'none' ? MILK[s.milk].extra : 0) };
  };

  let state = read();

  const render = () => {
    const d = DRINKS[state.drink];
    const en = lang() === 'en';
    // the sugar words agree with the drink: «σκέτος freddo», «σκέτη σοκολάτα»
    form.querySelectorAll('[data-sugar-label]').forEach((el) => { el.textContent = SUGAR[el.dataset.sugarLabel].label[en ? 'en' : d.gender]; });
    form.querySelector('input[name="milk"][value="none"]').disabled = needsMilk(state.drink);
    const main = describe(state);
    const rows = [[main.text, main.price]];
    if (state.cookie) rows.push([en ? COOKIE.nameEn : COOKIE.name, COOKIE.price]);
    lines.innerHTML = '';
    for (const [text, price] of rows) {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.textContent = text;
      const b = document.createElement('span'); b.textContent = euro(price, lang());
      li.append(a, b); lines.append(li);
    }
    total.textContent = euro(rows.reduce((sum, r) => sum + r[1], 0), lang());
  };

  form.addEventListener('change', (e) => {
    const name = e.target.name;
    if (name === 'drink') {
      const drink = e.target.value;
      const want = DRINKS[drink].milkDefault;
      // a cappuccino cannot be without milk, an espresso starts without (enable first:
      // a disabled choice is left out of the form)
      form.querySelector('input[name="milk"][value="none"]').disabled = needsMilk(drink);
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
    const en = lang() === 'en';
    const items = [...lines.querySelectorAll('li')].map((li) => `${li.children[0].textContent} (${li.children[1].textContent})`);
    const text = en
      ? `Hello! I would like: ${items.join(' + ')}. Total ${total.textContent}.`
      : `Γεια σας! Θα ήθελα: ${items.join(' + ')}. Σύνολο ${total.textContent}.`;
    try {
      await navigator.clipboard.writeText(text);
      note.textContent = en ? 'Copied. Send it to us on Instagram or show it at the counter.' : 'Αντιγράφηκε. Στείλ’ την μας στο Instagram ή δείξ’ την στον πάγκο.';
    } catch {
      note.textContent = text;
    }
  });

  i18n?.onChange(() => { render(); if (note) note.textContent = ''; });
  render();

  // the drink as lines for the order basket (the shop reads Greek; the English is for the visitor)
  const items = () => {
    const d = DRINKS[state.drink];
    const el = [SUGAR[state.sugar][d.gender]], en = [SUGAR[state.sugar].en];
    if (state.milk !== 'none' && (state.milk !== d.milkDefault || !needsMilk(state.drink))) { el.push(MILK[state.milk].phrase); en.push(MILK[state.milk].phraseEn); }
    const out = [{ key: `drink:${state.drink}:${state.sugar}:${state.milk}`, name: d.name, nameEn: d.nameEn, detail: el.join(', '), detailEn: en.join(', '), price: describe(state).price }];
    if (state.cookie) out.push(orderLine('cookies', 0, 0));
    return out.filter(Boolean);
  };

  return {
    get state() { return state; },
    items,
    subscribe(fn) { listeners.add(fn); fn(state, 'init'); return () => listeners.delete(fn); }
  };
}
