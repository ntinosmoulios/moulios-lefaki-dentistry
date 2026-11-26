// Entrances: the hero's headline rises line by line, the two prints open like shutters,
// and the parts of every section come up in order as it enters (heading, text, picture).
export function initReveals({ gsap, ScrollTrigger, reduce }) {
  if (reduce) return;

  const lines = document.querySelectorAll('[data-split] .line > span');
  gsap.to(lines, { y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay: 0.15 });

  // signature move: the prints open from an edge while the picture settles from 1.12 to rest
  document.querySelectorAll('[data-shutter]').forEach((fig, i) => {
    const img = fig.querySelector('img');
    const from = fig.dataset.shutter === 'left' ? 'inset(0 0 0 100%)' : 'inset(100% 0 0 0)';
    gsap.fromTo(img, { clipPath: from, scale: 1.12 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.1, ease: 'expo.inOut', delay: 0.25 + i * 0.18 });
  });

  // the hero's landscape print drifts slowly as the page moves
  const wide = document.querySelector('.hero__wide img');
  if (wide) gsap.to(wide, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  const items = gsap.utils.toArray('[data-reveal]').filter((el) => !el.closest('.hero'));
  const heroItems = gsap.utils.toArray('.hero [data-reveal]');
  gsap.to(heroItems, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.08, delay: 0.45 });

  ScrollTrigger.batch(items, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.95, ease: 'power3.out', stagger: 0.075, overwrite: true })
  });

  // anything that is already above the fold after a jump (anchor, reload) shows at once
  ScrollTrigger.addEventListener('refresh', () => {
    items.forEach((el) => { if (el.getBoundingClientRect().bottom < 0) gsap.set(el, { opacity: 1, y: 0 }); });
  });
}
