import './styles.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initBuilder } from './ui/builder.js';
import { initMenu } from './ui/menu.js';
import { initDay } from './ui/day.js';
import { initReveals } from './ui/reveal.js';
import { initNav } from './ui/nav.js';
import { initClock } from './ui/clock.js';
import { initI18n } from './ui/i18n.js';
import { initFx } from './ui/fx.js';
import { initTicker } from './ui/ticker.js';
import { initStory } from './ui/story.js';
import { initOrdering } from './order/ui.js';

gsap.registerPlugin(ScrollTrigger);
// a phone's address bar sliding in and out must not re-measure the page mid-scroll
ScrollTrigger.config({ ignoreMobileResize: true });
const root = document.documentElement;
const reduce = root.classList.contains('reduce') || root.classList.contains('no-motion');

// smooth scrolling, driven by the same clock as every animation and the 3D
let lenis = null;
if (!reduce) {
  // the setup the Lenis docs give for GSAP: Lenis on GSAP's clock, ScrollTrigger told on every scroll
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 0.95, autoRaf: false, stopInertiaOnNavigate: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const target = id === '#top' ? document.body : document.querySelector(id);
  if (!target) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(id === '#top' ? 0 : target, { offset: -24, duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else target.scrollIntoView({ behavior: 'auto' });
  history.replaceState(null, '', id);
});

const i18n = initI18n();
const builder = initBuilder(i18n);
initMenu({ gsap, reduce, i18n });
// scroll triggers are made in page order (story, then the pinned band, then what follows it), as
// GSAP recommends, so each one is measured with the pinning above it already in place
initStory({ gsap, ScrollTrigger, reduce, scrollTo: (y) => (lenis ? lenis.scrollTo(y, { duration: 1.2, easing: (t) => 1 - Math.pow(1 - t, 4) }) : window.scrollTo({ top: y })) });
initDay({ gsap, ScrollTrigger, reduce });
initFx({ gsap, reduce });
initReveals({ gsap, ScrollTrigger, reduce });
initTicker({ gsap, reduce });
initNav();
initClock(i18n);
initOrdering({ i18n, builder, lenis });
i18n.onChange(() => ScrollTrigger.refresh());
window.__todsReady = true;

// fonts change line lengths: measure again once they are in
document.fonts?.ready.then(() => ScrollTrigger.refresh());

// the 3D layer loads after the page is usable
const canvas = document.getElementById('gl');
// (the frames show a photograph instead only if the 3D cannot run)
const glOff = () => { if (!root.classList.contains('gl-ready')) root.classList.add('gl-off'); };
const start3D = () => import('./gl/world.js')
  .then(({ createWorld }) => { if (!createWorld({ canvas, builder, reduce, gsap })) glOff(); })
  .catch((err) => { glOff(); console.warn('[Tod’s] 3D is off:', err); });
if ('requestIdleCallback' in window) requestIdleCallback(start3D, { timeout: 700 });
else setTimeout(start3D, 200);
setTimeout(glOff, 9000);
