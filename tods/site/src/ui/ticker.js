// The chocolate band under the first screen: the words slide sideways without end,
// speed up while you scroll and turn round when you scroll back up.
export function initTicker({ gsap, reduce }) {
  const track = document.querySelector('[data-ticker]');
  if (!track || reduce) return;

  const originals = [...track.children];
  let setWidth = 0;
  // enough copies of the words to cover the screen twice, so the loop never shows a gap
  const fill = () => {
    track.querySelectorAll('[data-copy]').forEach((n) => n.remove());
    const firstCopy = [];
    let guard = 0;
    do {
      originals.forEach((n, i) => {
        const c = n.cloneNode(true);
        c.setAttribute('data-copy', '');
        track.append(c);
        if (guard === 0 && i === 0) firstCopy.push(c);
      });
      guard++;
    } while (track.scrollWidth < innerWidth * 2 + 200 && guard < 12);
    setWidth = firstCopy[0].offsetLeft - originals[0].offsetLeft;
  };
  fill();
  document.fonts?.ready.then(fill);
  let lastW = innerWidth;
  addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) > 40) { lastW = innerWidth; fill(); } });

  let x = 0, dir = 1, speed = 0, boost = 0, lastY = scrollY, onScreen = true;
  new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; }).observe(track);
  const setX = gsap.quickSetter(track, 'x', 'px');
  const base = innerWidth < 720 ? 48 : 70; // px per second

  gsap.ticker.add((time, deltaMs) => {
    const dt = Math.min(0.05, deltaMs / 1000);
    const y = scrollY, dy = y - lastY;
    lastY = y;
    if (dy > 1) dir = 1; else if (dy < -1) dir = -1;
    boost += (Math.min(900, Math.abs(dy) / Math.max(dt, 0.001) * 0.35) - boost) * 0.08;
    // the speed glides towards where it should be, so turning round is a smooth slow-down and back
    speed += (dir * (base + boost) - speed) * Math.min(1, dt * 3);
    if (!onScreen || !setWidth) return;
    x -= speed * dt;
    if (x <= -setWidth) x += setWidth;
    if (x > 0) x -= setWidth;
    setX(x);
  });
}
