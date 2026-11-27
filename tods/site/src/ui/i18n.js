// Ελληνικά / English. Every element with data-en carries its English text; the Greek is
// whatever the page was written in. The choice is remembered on this device and can be
// linked with ?lang=en.
const KEY = 'tods-lang';
const TITLES = {
  el: "Tod's Cookie Club | Soft cookies, freddo και bubble tea στα Καμένα Βούρλα",
  en: "Tod's Cookie Club | Soft cookies, freddo and bubble tea in Kamena Vourla"
};

export function initI18n() {
  const root = document.documentElement;
  const listeners = new Set();
  const nodes = [...document.querySelectorAll('[data-en], [data-en-alt], [data-en-aria]')];
  nodes.forEach((el) => {
    if (el.dataset.en !== undefined) el.dataset.el = el.textContent;
    if (el.dataset.enAlt !== undefined) el.dataset.elAlt = el.getAttribute('alt') || '';
    if (el.dataset.enAria !== undefined) el.dataset.elAria = el.getAttribute('aria-label') || '';
  });

  let lang = root.lang === 'en' ? 'en' : 'el';
  const apply = (next, save = true) => {
    lang = next;
    root.lang = next;
    for (const el of nodes) {
      if (el.dataset.en !== undefined) el.textContent = next === 'en' ? el.dataset.en : el.dataset.el;
      if (el.dataset.enAlt !== undefined) el.setAttribute('alt', next === 'en' ? el.dataset.enAlt : el.dataset.elAlt);
      if (el.dataset.enAria !== undefined) el.setAttribute('aria-label', next === 'en' ? el.dataset.enAria : el.dataset.elAria);
    }
    document.title = TITLES[next];
    if (save) { try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ } }
    listeners.forEach((fn) => fn(next));
  };

  document.querySelectorAll('[data-lang-toggle]').forEach((b) => b.addEventListener('click', () => apply(lang === 'en' ? 'el' : 'en')));
  if (lang === 'en') apply('en', false);

  return {
    get lang() { return lang; },
    onChange(fn) { listeners.add(fn); }
  };
}
