// The Cookie Club story: a scroll scene. The section is (hold + 1) screens tall and its stage is held
// on screen for `hold` screens while the 3D cookie breaks open, takes its toppings and goes into its
// box (world.js reads the same progress). Here: the captions and the row of steps follow the beat,
// and a step can be clicked to scroll straight to it. The page always scrolls natively.
// Without motion (reduced motion, no script) it is an ordinary section that lists every step.
export function initStory({ gsap, ScrollTrigger, reduce, scrollTo }) {
  const root = document.querySelector('.story');
  if (!root) return;
  const steps = [...root.querySelectorAll('.story__step')];
  const chips = [...root.querySelectorAll('[data-go]')];
  const beats = steps.length;
  const hold = +(root.dataset.hold || 4);
  let beat = -1;
  const setBeat = (b) => {
    if (b === beat) return;
    beat = b;
    root.dataset.beat = String(b);
    // the caption that leaves lifts away, the next one rises in from below (backwards: the reverse)
    steps.forEach((el, i) => { el.classList.toggle('is-on', i === b); el.classList.toggle('is-past', i < b); });
    chips.forEach((c, i) => c.setAttribute('aria-current', String(i === b)));
  };

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    if (reduce) { root.classList.add('is-rest'); return () => root.classList.remove('is-rest'); }
    root.classList.remove('is-rest');
    root.classList.add('is-live');
    root.style.setProperty('--hold', hold);
    setBeat(0);
    const st = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      invalidateOnRefresh: true,
      onUpdate: (self) => setBeat(Math.min(beats - 1, Math.floor(self.progress * beats)))
    });
    ScrollTrigger.refresh();
    return () => { st.kill(); root.classList.remove('is-live'); root.style.removeProperty('--hold'); };
  });
  mm.add('(prefers-reduced-motion: reduce)', () => { root.classList.add('is-rest'); return () => root.classList.remove('is-rest'); });

  // a step in the row takes you to the middle of its beat
  chips.forEach((c) => c.addEventListener('click', () => {
    const i = +c.dataset.go;
    if (!root.classList.contains('is-live')) { steps[i]?.scrollIntoView({ block: 'center' }); return; }
    const top = root.getBoundingClientRect().top + window.scrollY;
    const span = root.offsetHeight - window.innerHeight;
    scrollTo(top + span * ((i + 0.5) / beats));
  }));
}
