// Touches carried over from the two earlier sites:
//  · from the dental clinic: the opening with the name, film grain, magnetic buttons,
//    photographs that tilt in 3D under the pointer, titles that float in letter by letter,
//    and little sparks where you tap
//  · from Στίλβη: a thin ruler at the foot of the screen that fills as you scroll
export function initFx({ gsap, ScrollTrigger, reduce }) {
  const root = document.documentElement;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ── opening: the name writes itself, then the curtain lifts (once per visit) ──
  const loader = document.querySelector('.loader');
  if (loader) {
    if (!root.classList.contains('has-loader') || reduce) loader.remove();
    else {
      try { sessionStorage.setItem('tods-intro', '1'); } catch (e) { /* private mode */ }
      const tl = gsap.timeline({ onComplete: () => { loader.remove(); root.classList.remove('has-loader'); } });
      tl.fromTo('.loader__name', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'power3.inOut' })
        .fromTo('.loader__line', { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, '<0.2')
        .to('.loader__inner', { y: -40, opacity: 0, duration: 0.5, ease: 'power2.in' }, '+=0.25')
        .to(loader, { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, '<0.15');
    }
  }

  // ── the ruler at the foot of the screen ──
  const bar = document.createElement('div');
  bar.className = 'ruler';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<span class="ruler__fill"></span>';
  document.body.append(bar);
  const fill = bar.firstChild;
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    fill.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (reduce) return;

  // ── section titles float in, letter by letter ──
  document.querySelectorAll('[data-float]').forEach((h) => {
    const nodes = [...h.childNodes];
    const text = h.textContent;
    // keep words together so lines still break between words
    h.innerHTML = text.split(/(\s+)/).map((w) => (/^\s+$/.test(w) ? w : `<span class="fw">${[...w].map((c) => `<span class="fc">${c}</span>`).join('')}</span>`)).join('');
    h.dataset.floated = '1';
    const chars = h.querySelectorAll('.fc');
    gsap.fromTo(chars, { yPercent: 110, rotate: 8, opacity: 0 }, {
      yPercent: 0, rotate: 0, opacity: 1, duration: 1, ease: 'back.out(1.6)', stagger: 0.022,
      scrollTrigger: { trigger: h, start: 'top 85%', once: true }
    });
    h._restore = nodes;
  });

  if (!fine) return;

  // ── magnetic buttons ──
  document.querySelectorAll('.btn, .lang').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.28, y: (e.clientY - r.top - r.height / 2) * 0.38, duration: 0.4, ease: 'power3.out' });
    });
    b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }));
  });

  // ── photographs tilt in 3D under the pointer ──
  document.querySelectorAll('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(el, { rotateY: x * 12, rotateX: -y * 12, scale: 1.03, duration: 0.5, ease: 'power3.out', transformPerspective: 900 });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { rotateY: 0, rotateX: 0, scale: 1, duration: 0.9, ease: 'power3.out' }));
  });

  // ── sparks where you click ──
  const cv = document.createElement('canvas');
  cv.className = 'sparks';
  cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv);
  const g = cv.getContext('2d');
  const sparks = [];
  const size = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
  size(); addEventListener('resize', size);
  addEventListener('pointerdown', (e) => {
    for (let i = 0; i < 9; i++) sparks.push({ x: e.clientX, y: e.clientY, a: (i / 9) * Math.PI * 2, t: 0 });
  });
  gsap.ticker.add(() => {
    if (!sparks.length) return;
    g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.strokeStyle = '#e58fb0'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.t += 0.045;
      if (s.t >= 1) { sparks.splice(i, 1); continue; }
      const d = 8 + s.t * 30, len = 11 * (1 - s.t);
      g.beginPath();
      g.moveTo(s.x + Math.cos(s.a) * d, s.y + Math.sin(s.a) * d);
      g.lineTo(s.x + Math.cos(s.a) * (d + len), s.y + Math.sin(s.a) * (d + len));
      g.stroke();
    }
    if (!sparks.length) g.clearRect(0, 0, innerWidth, innerHeight);
  });
}
