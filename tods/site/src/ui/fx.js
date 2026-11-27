// Small touches that make the page feel alive, kept quiet so it stays clean:
//  · the giant TOD'S behind the hero cup pops up letter by letter as the page opens, then
//    drifts up slower than the page, for depth
//  · a thin pink ruler at the foot of the screen that fills as you scroll (from Στίλβη)
//  · section titles that float in letter by letter, big buttons that lean towards the
//    pointer, prints that tilt in 3D and little sparks where you tap (from the dental clinic)
//  · the counter photos settle into place as they scroll in; the TOD'S at the foot squishes
export function initFx({ gsap, reduce }) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ── the ruler at the foot of the screen ──
  const bar = document.createElement('div');
  bar.className = 'ruler';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<span class="ruler__fill"></span>';
  document.body.append(bar);
  const fill = bar.firstChild;
  // the page's length is measured when it changes, not on every scroll (reading it after the page
  // has changed forces the browser to lay it out again in the middle of the scroll)
  let max = 1;
  const measure = () => { max = document.documentElement.scrollHeight - innerHeight; onScroll(); };
  const onScroll = () => { fill.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', measure);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.body);
  measure();

  if (reduce) return;

  // ── the giant word behind the cookie pops up, then drifts up slower than the page ──
  // (a transform on its own layer: an animated CSS variable would restyle every letter each frame)
  const drift = document.querySelector('.hero__drift');
  if (drift) {
    gsap.fromTo(drift.children, { yPercent: 45, y: 0, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1, ease: 'back.out(1.6)', stagger: 0.07, delay: 0.1 });
    gsap.fromTo(drift, { y: 0 }, { y: () => -0.14 * window.innerHeight, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.4, invalidateOnRefresh: true } });
  }

  // ── section titles float in, letter by letter ──
  document.querySelectorAll('[data-float]').forEach((h) => {
    const text = h.textContent;
    // keep words together so lines still break between words
    h.innerHTML = text.split(/(\s+)/).map((w) => (/^\s+$/.test(w) ? w : `<span class="fw">${[...w].map((c) => `<span class="fc">${c}</span>`).join('')}</span>`)).join('');
    h.dataset.floated = '1';
    const chars = h.querySelectorAll('.fc');
    gsap.fromTo(chars, { yPercent: 105, opacity: 0 }, {
      yPercent: 0, opacity: 1, duration: 0.9, ease: 'back.out(1.5)', stagger: 0.02,
      scrollTrigger: { trigger: h, start: 'top 86%', once: true }
    });
  });

  // ── one section hands over to the next: each big colour panel rises into place, settling
  // from a little smaller and lower to full size as it enters (scroll-linked, transform only).
  // The panels are painted by the 3D on desktop, which reads their size every frame, so the 3D
  // follows the same motion.
  gsap.matchMedia().add('(min-width: 901px)', () => {
    const tweens = [...document.querySelectorAll('main > .panel, .story__panel, .flavours__grid, .visit__grid, .foot')].map((el) => {
      const trigger = el.classList.contains('story__panel') ? el.closest('.story') : el;
      return gsap.fromTo(el, { scale: 0.93, y: 70, transformOrigin: '50% 0%' }, {
        scale: 1, y: 0, ease: 'none',
        scrollTrigger: { trigger, start: 'top bottom', end: 'top 22%', scrub: 0.6 }
      });
    });
    return () => tweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); gsap.set(t.targets(), { clearProps: 'transform' }); });
  });

  // ── the counter photos settle as they come up: each starts a little closer and higher and eases
  // back into place by the time it reaches the middle of the screen (scroll-linked, transform only)
  document.querySelectorAll('.flavour img').forEach((img) => {
    gsap.fromTo(img, { scale: 1.16, yPercent: -5 }, {
      scale: 1.02, yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'center 55%', scrub: 0.5 }
    });
  });

  // ── the big TOD'S at the foot: a letter squishes like soft dough under the pointer or a tap ──
  document.querySelectorAll('[data-squish] > span').forEach((letter) => {
    const squish = () => letter.classList.add('is-squish');
    letter.addEventListener('pointerenter', squish);
    letter.addEventListener('pointerdown', squish);
    letter.addEventListener('animationend', () => letter.classList.remove('is-squish'));
  });

  if (!fine) return;

  // ── the big buttons lean towards the pointer ──
  document.querySelectorAll('.pill--big, .bar__cta, .lang').forEach((b) => {
    const pull = b.classList.contains('pill--big') ? 0.22 : 0.3;
    const xTo = gsap.quickTo(b, 'x', { duration: 0.45, ease: 'power3.out' });
    const yTo = gsap.quickTo(b, 'y', { duration: 0.45, ease: 'power3.out' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * pull);
      yTo((e.clientY - r.top - r.height / 2) * pull * 1.3);
    });
    b.addEventListener('pointerleave', () => { gsap.to(b, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.45)', overwrite: true }); });
  });

  // ── prints tilt in 3D under the pointer ──
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(el, { rotateY: x * 10, rotateX: -y * 10, scale: 1.03, duration: 0.5, ease: 'power3.out', transformPerspective: 900 });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { rotateY: 0, rotateX: 0, scale: 1, duration: 0.9, ease: 'power3.out' }));
  });

  // ── sparks where you click ──
  // (the canvas is only shown while sparks fly, so no layer sits over the page the rest of the time)
  const cv = document.createElement('canvas');
  cv.className = 'sparks';
  cv.setAttribute('aria-hidden', 'true');
  cv.hidden = true;
  document.body.append(cv);
  const g = cv.getContext('2d');
  const sparks = [];
  const size = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
  size(); addEventListener('resize', size);
  addEventListener('pointerdown', (e) => {
    cv.hidden = false;
    for (let i = 0; i < 8; i++) sparks.push({ x: e.clientX, y: e.clientY, a: (i / 8) * Math.PI * 2 + 0.2, t: 0 });
  });
  gsap.ticker.add(() => {
    if (!sparks.length) return;
    g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.strokeStyle = '#ff86b2'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += 0.05;
      if (s.t >= 1) { sparks.splice(i, 1); continue; }
      const k = 1 - Math.pow(1 - s.t, 3);
      const d = 10 + k * 26, len = 10 * (1 - s.t);
      g.beginPath();
      g.moveTo(s.x + Math.cos(s.a) * d, s.y + Math.sin(s.a) * d);
      g.lineTo(s.x + Math.cos(s.a) * (d + len), s.y + Math.sin(s.a) * (d + len));
      g.stroke();
    }
    if (!sparks.length) { g.clearRect(0, 0, innerWidth, innerHeight); cv.hidden = true; }
  });

}
