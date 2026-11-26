// «Εδώ πάντα κάτι συμβαίνει»: the band of four photographs is held on screen while you
// scroll, and each panel opens in turn. On a phone it is a still two-by-two block.
export function initDay({ gsap, ScrollTrigger, reduce }) {
  const section = document.querySelector('.day');
  const band = section?.querySelector('.day__band');
  if (!band) return;
  const panels = [...band.querySelectorAll('.day__panel')];
  const base = panels.map((p) => +p.dataset.grow || 2);

  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    if (reduce) return;
    band.classList.add('is-scrubbed');
    const apply = (progress) => {
      const focus = progress * (panels.length - 1);
      panels.forEach((p, i) => {
        const near = Math.max(0, 1 - Math.abs(focus - i));
        const grow = base[i] + 6 * near * near * (3 - 2 * near);
        p.style.flexGrow = grow.toFixed(3);
        const img = p.querySelector('img');
        img.style.transform = `scale(${(1.12 - 0.08 * near).toFixed(4)})`;
        // a label only shows while its panel is wide enough to hold it
        const label = p.querySelector('.day__label');
        const wide = p.getBoundingClientRect().width;
        label.style.opacity = Math.min(1, Math.max(0, (wide - 170) / 90)).toFixed(3);
      });
    };
    apply(0);
    const st = ScrollTrigger.create({
      trigger: section.querySelector('.day__pin'),
      start: 'top top',
      end: () => '+=' + Math.round(window.innerHeight * 1.1),
      pin: true,
      scrub: 0.6,
      onUpdate: (self) => apply(self.progress)
    });
    return () => {
      st.kill();
      band.classList.remove('is-scrubbed');
      panels.forEach((p) => { p.style.flexGrow = ''; p.querySelector('img').style.transform = ''; p.querySelector('.day__label').style.opacity = ''; });
    };
  });
}
