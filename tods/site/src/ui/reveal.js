// Entrances: the hero's headline rises line by line as the page opens (settled within 1.2 s), and the
// parts of every section come up in order as it enters (heading, text, picture).
export function initReveals({ gsap, ScrollTrigger, reduce }) {
  if (reduce) return;

  const lines = document.querySelectorAll('[data-split] .line > span');
  gsap.to(lines, { y: 0, duration: 0.95, ease: 'expo.out', stagger: 0.08, delay: 0.05 });

  const items = gsap.utils.toArray('[data-reveal]').filter((el) => !el.closest('.hero'));
  const heroItems = gsap.utils.toArray('.hero [data-reveal]');
  gsap.to(heroItems, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07, delay: 0.25 });

  ScrollTrigger.batch(items, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07, overwrite: true })
  });

  // anything that is already above the fold after a jump (anchor, reload) shows at once
  ScrollTrigger.addEventListener('refresh', () => {
    items.forEach((el) => { if (el.getBoundingClientRect().bottom < 0) gsap.set(el, { opacity: 1, y: 0 }); });
  });
}
