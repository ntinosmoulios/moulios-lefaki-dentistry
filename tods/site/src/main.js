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
import { ORDERING_ON } from './order/config.js';
import { initOpenNow } from './ui/open.js';
import { initPick } from './ui/pick.js';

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

// where an element sits in the layout, not where its entrance animation has it right now
// (a panel that is still rising in would otherwise make a jump stop short)
const layoutTop = (el) => { let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y; };
const byId = (hash) => { try { return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; } catch (e) { return null; } };
// (Lenis is told the page's height first: it may not have caught up with the pinned band yet,
// and it would stop the jump short at the old bottom of the page)
const jump = (y) => {
  if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else window.scrollTo(0, y);
  ScrollTrigger.update();
};

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const target = id === '#top' ? document.body : byId(id);
  if (!target) return;
  e.preventDefault();
  const y = id === '#top' ? 0 : layoutTop(target) - 24;
  if (lenis) lenis.scrollTo(y, { duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 4) });
  else target.scrollIntoView({ behavior: 'auto' });
  history.replaceState(null, '', id);
});

// The place you are reading, as "this far into that section", so it survives text changing length
// above it (the other language, fonts arriving, a reload).
const SCROLL_KEY = 'tods-scroll';
const sections = () => [...document.querySelectorAll('main > section, body > footer')];
const readingAt = () => {
  const y = window.scrollY, all = sections();
  let i = 0;
  all.forEach((s, k) => { if (layoutTop(s) <= y + 1) i = k; });
  return { i, into: Math.round(y - layoutTop(all[i])), y: Math.round(y) };
};
const placeOf = (at) => { const s = sections()[at.i]; return s ? layoutTop(s) + at.into : at.y; };
addEventListener('pagehide', () => {
  try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ path: location.pathname, ...readingAt() })); } catch (e) { /* private mode */ }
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
initOpenNow(i18n);
initPick(i18n);
// online orders only where they reach the shop: with Firebase set up in tods-config.js (or on the
// test links). Until then the site shows the menu and «Στείλ' το στο Instagram», and no order buttons.
if (ORDERING_ON) initOrdering({ i18n, builder, lenis });
else {
  root.classList.add('no-ordering');
  const ig = document.querySelector('[data-ig-send]');
  if (ig) {
    ig.dataset.el = "Στείλ' το στο Instagram";
    ig.dataset.en = 'Send it on Instagram';
    ig.textContent = i18n.lang === 'en' ? ig.dataset.en : ig.dataset.el;
    ig.classList.replace('pill--line', 'pill--choc');
  }
}

// switching language changes the length of every text above you: keep the same spot on screen
let keep = null;
document.addEventListener('click', (e) => { if (e.target.closest('[data-lang-toggle]')) keep = readingAt(); }, true);
i18n.onChange(() => {
  ScrollTrigger.refresh();
  if (keep) { jump(placeOf(keep)); keep = null; }
});
window.__todsReady = true;

// Where the page opens: back where you were after a reload or the back button (the browser's own
// restore lands early, before the fonts and the pinned band are in, so it ends up a little off),
// or at the section a shared link points to (#katalogos), lined up like a click from the bar.
// It is set again after each re-measure of the first seconds, unless you have started scrolling.
let opening = null;
const navType = performance.getEntriesByType?.('navigation')?.[0]?.type;
let saved = null;
try { saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || 'null'); } catch (e) { /* private mode */ }
if ((navType === 'reload' || navType === 'back_forward') && saved && saved.path === location.pathname) opening = () => placeOf(saved);
else if (byId(location.hash)) opening = () => (location.hash === '#top' ? 0 : layoutTop(byId(location.hash)) - 24);
if (opening) {
  let moved = false;
  const stop = () => { moved = true; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, stop, { once: true, passive: true }));
  const settle = () => { if (!moved) jump(opening()); };
  settle();
  const onRefresh = () => requestAnimationFrame(settle);
  ScrollTrigger.addEventListener('refresh', onRefresh);
  setTimeout(() => ScrollTrigger.removeEventListener('refresh', onRefresh), 5000);
}

// a #hash typed into the address bar of the open page lines up the same way
addEventListener('hashchange', () => { const t = byId(location.hash); if (t) jump(location.hash === '#top' ? 0 : layoutTop(t) - 24); });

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
