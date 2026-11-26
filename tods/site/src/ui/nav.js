// The top bar steps aside while you read downwards and comes back when you scroll up.
// On a phone the links fold into a «Μενού» button.
export function initNav() {
  const bar = document.querySelector('.bar');
  const toggle = bar?.querySelector('.bar__toggle');
  if (!bar) return;
  let last = window.scrollY;
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const down = y > last + 4;
      const up = y < last - 4;
      if (down && y > 160 && !bar.classList.contains('is-open')) bar.classList.add('is-hidden');
      else if (up || y < 80) bar.classList.remove('is-hidden');
      last = y;
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  const close = () => { bar.classList.remove('is-open'); toggle?.setAttribute('aria-expanded', 'false'); };
  toggle?.addEventListener('click', () => {
    const open = !bar.classList.contains('is-open');
    bar.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  bar.querySelectorAll('.bar__nav a').forEach((a) => a.addEventListener('click', close));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // mark the link of the section in view
  const links = [...bar.querySelectorAll('.bar__nav a')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + en.target.id)));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
}
