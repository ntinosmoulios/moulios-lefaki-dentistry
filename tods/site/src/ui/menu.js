// The menu arrives as plain tables (readable without script). Here it becomes tabs,
// and the photograph on the left changes with the category.
export function initMenu({ gsap, reduce, i18n }) {
  const tabs = [...document.querySelectorAll('.menu__tabs [role="tab"]')];
  const cats = [...document.querySelectorAll('.menu__cat')];
  const figure = document.querySelector('[data-menu-photo]');
  if (!tabs.length) return;

  const select = (i, focus = false) => {
    tabs.forEach((t, k) => {
      const on = k === i;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      cats[k].hidden = !on;
    });
    if (focus) tabs[i].focus();
    const cat = cats[i];
    const rows = cat.querySelectorAll('tr');
    if (!reduce) gsap.fromTo(rows, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.045, overwrite: true });
    swapPhoto(cat.dataset);
  };

  const swapPhoto = ({ photo, alt, altEn, w, h, pos }) => {
    if (i18n && i18n.lang === 'en') alt = altEn || alt;
    if (!figure) return;
    const current = figure.querySelector('img:last-child');
    if (current && current.getAttribute('src') === photo) { current.style.objectPosition = pos; return; }
    const img = new Image();
    img.src = photo; img.alt = alt; img.width = +w; img.height = +h; img.loading = 'lazy';
    img.style.objectPosition = pos;
    figure.append(img);
    const done = () => { figure.querySelectorAll('img').forEach((el) => { if (el !== img) el.remove(); }); img.style.position = ''; img.style.inset = ''; img.style.height = ''; };
    if (reduce) { done(); return; }
    gsap.fromTo(img, { clipPath: 'inset(0 0 100% 0)', scale: 1.08 }, { clipPath: 'inset(0 0 0% 0)', scale: 1, duration: 0.9, ease: 'power3.inOut', onComplete: done });
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); select((i + 1) % n, true); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); select((i - 1 + n) % n, true); }
      if (e.key === 'Home') { e.preventDefault(); select(0, true); }
      if (e.key === 'End') { e.preventDefault(); select(n - 1, true); }
    });
  });

  cats.forEach((c, k) => { c.hidden = k !== 0; });
  const first = figure?.querySelector('img');
  if (first) first.style.objectPosition = cats[0].dataset.pos;
}
