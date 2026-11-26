// «Εδώ πάντα κάτι συμβαίνει»: the band of four photographs is held on screen while you
// scroll, and each panel opens in turn. On a phone it is a still two-by-two block.
//
// Smoothness: the panels do not change width (that would lay the band out again on every
// frame). Each panel is as wide as the band and is moved with a transform and trimmed with
// a clip-path, both of which the browser composites without re-measuring the page. The widths
// are worked out here from the numbers, never read back from the page.
export function initDay({ gsap, ScrollTrigger, reduce }) {
  const section = document.querySelector('.day');
  const band = section?.querySelector('.day__band');
  if (!band) return;
  const panels = [...band.querySelectorAll('.day__panel')];
  const imgs = panels.map((p) => p.querySelector('img'));
  const labels = panels.map((p) => p.querySelector('.day__label'));
  const base = panels.map((p) => +p.dataset.grow || 2);
  const GAP = 10, RADIUS = 36;

  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    if (reduce) return;
    band.classList.add('is-scrubbed');
    let inner = 0, padL = 0;
    const measure = () => {
      const cs = getComputedStyle(band);
      padL = parseFloat(cs.paddingLeft) || 0;
      inner = band.clientWidth - padL - (parseFloat(cs.paddingRight) || 0);
      panels.forEach((p) => { p.style.width = `${inner}px`; });
    };
    const apply = (progress) => {
      const focus = progress * (panels.length - 1);
      const near = base.map((_, i) => { const n = Math.max(0, 1 - Math.abs(focus - i)); return n * n * (3 - 2 * n); });
      const grow = base.map((b, i) => b + 6 * near[i]);
      const sum = grow.reduce((a, b) => a + b, 0);
      const free = inner - GAP * (panels.length - 1);
      let x = padL;
      panels.forEach((p, i) => {
        const w = (free * grow[i]) / sum;
        p.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
        p.style.clipPath = `inset(0 ${(inner - w).toFixed(1)}px 0 0 round ${RADIUS}px)`;
        imgs[i].style.transform = `translate3d(${((w - inner) / 2).toFixed(1)}px,0,0) scale(${(1.12 - 0.08 * near[i]).toFixed(4)})`;
        // a label only shows while its panel is wide enough to hold it
        labels[i].style.opacity = Math.min(1, Math.max(0, (w - 170) / 90)).toFixed(3);
        x += w + GAP;
      });
    };
    measure();
    apply(0);
    const st = ScrollTrigger.create({
      trigger: section.querySelector('.day__pin'),
      start: 'top top',
      end: () => '+=' + Math.round(window.innerHeight * 1.1),
      pin: true,
      scrub: 0.6,
      onUpdate: (self) => apply(self.progress),
      onRefresh: (self) => { measure(); apply(self.progress); }
    });
    return () => {
      st.kill();
      band.classList.remove('is-scrubbed');
      panels.forEach((p, i) => {
        p.style.width = ''; p.style.transform = ''; p.style.clipPath = '';
        imgs[i].style.transform = ''; labels[i].style.opacity = '';
      });
    };
  });
}
