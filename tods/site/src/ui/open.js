import { HOURS, shopState } from '../data/hours.js';

// «Ανοιχτά τώρα»: open, closing soon or closed, from the hours in src/data/hours.js and the time
// in Greece. It shows in the first screen and on the hours card, and keeps itself up to date.
const TXT = {
  el: {
    open: (until) => `Ανοιχτά τώρα · ως ${until}`, midnight: 'τα μεσάνυχτα', at: (t) => `τις ${t}`,
    soon: (m) => `Κλείνουμε σε ${m}′`, closed: (t) => `Κλειστά τώρα · ανοίγουμε στις ${t}`,
    every: (a, b) => `Κάθε μέρα ${a}\u00a0–\u00a0${b}`
  },
  en: {
    open: (until) => `Open now · until ${until}`, midnight: 'midnight', at: (t) => t,
    soon: (m) => `Closing in ${m} min`, closed: (t) => `Closed now · opening at ${t}`,
    every: (a, b) => `Every day ${a}\u00a0–\u00a0${b}`
  }
};

export function initOpenNow(i18n) {
  const lang = () => (i18n?.lang === 'en' ? 'en' : 'el');
  // the hours card says what the file says (both languages, so the switch keeps working; the
  // times stay together on one line)
  document.querySelectorAll('[data-hours]').forEach((el) => {
    el.dataset.el = TXT.el.every(HOURS.open, HOURS.close);
    el.dataset.en = TXT.en.every(HOURS.open, HOURS.close);
    el.textContent = el.dataset[lang()];
  });
  const spots = [...document.querySelectorAll('[data-open-status]')];
  if (!spots.length) return;
  const paint = () => {
    const s = shopState(), t = TXT[lang()];
    const until = /^(24|00):00$/.test(HOURS.close) ? t.midnight : t.at(HOURS.close);
    const state = !s.isOpen ? 'closed' : s.closingSoon ? 'soon' : 'open';
    const text = state === 'closed' ? t.closed(HOURS.open) : state === 'soon' ? t.soon(s.left) : t.open(until);
    spots.forEach((el) => {
      el.dataset.state = state;
      const out = el.querySelector('[data-open-text]');
      if (out.textContent !== text) out.textContent = text;
    });
  };
  paint();
  i18n?.onChange(paint);
  setInterval(paint, 30000);
}
