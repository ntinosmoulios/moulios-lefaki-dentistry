// «Ώρα τώρα στα Βούρλα»: the local time in Greece, whatever the visitor's own time zone.
export function initClock(i18n) {
  const el = document.querySelector('[data-clock]');
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
  if (!el) return;
  const fmts = {
    el: new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', weekday: 'long', hourCycle: 'h23' }),
    en: new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', weekday: 'long', hourCycle: 'h23' })
  };
  const tick = () => {
    const parts = fmts[i18n && i18n.lang === 'en' ? 'en' : 'el'].formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t)?.value || '';
    const day = get('weekday');
    el.textContent = `${day.charAt(0).toUpperCase() + day.slice(1)}, ${get('hour')}:${get('minute')}`;
  };
  tick();
  i18n?.onChange(tick);
  setInterval(tick, 20000);
}
