import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildVessels } from './vessels.js';
import { makeCookie, cookieMaterials } from './cookie.js';
import { makeSteam } from './steam.js';
import { beanGeometry, beanMaterial } from './bean.js';
import { stickerTexture, latteTexture, cremaTexture, chocolateTexture, foamTexture, shadeTexture } from './textures.js';

// One canvas, fixed behind the page. The frames in the page ([data-gl]) are transparent windows:
// this world paints their colour and puts the 3D inside, following them as you scroll.
// The Tod's cup starts in the hero frame and travels down into «Φτιάξε τον freddo σου».

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// what each drink looks like, in the vessel it is served in
const COFFEE = new THREE.Color('#341d10');
const FOAM = { fresh: '#f3e9dc', oat: '#ead8bd', almond: '#f1e2cc', none: '#bd8f63' };
function liquidSpec(s) {
  if (s.drink === 'freddo-espresso') {
    const milky = s.milk !== 'none';
    return { fill: 2.45, foamStart: milky ? 0.74 : 0.9, coffee: milky ? new THREE.Color('#5a3520') : COFFEE, foam: new THREE.Color(milky ? '#cfa57a' : FOAM.none), marble: milky ? 1.6 : 0.6 };
  }
  // freddo cappuccino
  return { fill: 2.55, foamStart: 0.56, coffee: COFFEE, foam: new THREE.Color(FOAM[s.milk] || FOAM.fresh), marble: 0.45 };
}
function vesselFor(s) {
  const cold = s.drink.startsWith('freddo');
  if (s.where === 'togo') return cold ? 'cold-cup' : 'paper';
  if (cold) return 'glass';
  return s.drink === 'espresso' ? 'demi' : 'cup';
}

export function createWorld({ canvas, builder, reduce, gsap }) {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const colour = (name, fallback) => (css.getPropertyValue(name).trim() || fallback);

  const anchors = {
    hero: document.querySelector('[data-gl="hero"]'),
    builder: document.querySelector('[data-gl="builder"]'),
    cookies: document.querySelector('[data-gl="cookies"]')
  };
  if (!anchors.hero || !anchors.builder) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const small = matchMedia('(max-width: 900px)').matches;
  const startsInset = matchMedia('(max-width: 900px), (pointer: coarse)').matches || reduce;
  // see-through plastic and glass refract the frame behind them only on the desktop overlay
  const lowPower = small || startsInset || (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.6 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
  camera.position.set(0, 0, 32);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;

  // ── materials ──
  const tex = {
    sticker: stickerTexture(renderer),
    latte: latteTexture(renderer),
    crema: cremaTexture(renderer),
    chocolate: chocolateTexture(renderer),
    foam: foamTexture(renderer),
    shade: shadeTexture(renderer)
  };
  // see-through plastic: the page behind (the big TOD'S) shows through the cup
  const clear = { transparent: true, opacity: 0.2, depthWrite: false };
  const mats = {
    plastic: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.6, ...clear }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8, transparent: true, opacity: 0.26, depthWrite: false }),
    ice: new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.12, metalness: 0, clearcoat: 1, envMapIntensity: 1.5, transparent: true, opacity: 0.72 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0xfffbf8, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.0 }),
    saucer: new THREE.MeshPhysicalMaterial({ color: colour('--pink', '#f6c9d7'), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xfbf7f3, roughness: 0.6, side: THREE.DoubleSide }),
    sleeve: new THREE.MeshStandardMaterial({ color: 0xc89a6a, roughness: 0.9, side: THREE.DoubleSide, bumpMap: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 8; const g2 = c.getContext('2d'); for (let x = 0; x < 256; x++) { const v = 128 + 110 * Math.sin(x / 256 * Math.PI * 2 * 48); g2.fillStyle = `rgb(${v},${v},${v})`; g2.fillRect(x, 0, 1, 8); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t; })(), bumpScale: 1.5 }),
    bead: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.0, metalness: 0, clearcoat: 1, envMapIntensity: 2.6, transparent: true, opacity: 0.28, depthWrite: false }),
    lid: new THREE.MeshStandardMaterial({ color: 0x3a2218, roughness: 0.36 }),
    straw: new THREE.MeshStandardMaterial({ color: colour('--rose', '#e98fb1'), roughness: 0.32 }),
    sticker: new THREE.MeshPhysicalMaterial({ map: tex.sticker, alphaTest: 0.5, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
    liquid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, envMapIntensity: 0.8 }),
    foamTop: new THREE.MeshStandardMaterial({ map: tex.foam, roughness: 0.92 }),
    surface: new THREE.MeshStandardMaterial({ map: tex.latte, roughness: 0.55 })
  };

  // ── the main scene: frame colours, the travelling cup and its cookies ──
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.95;
  const key = new THREE.DirectionalLight(0xfff0e6, 1.6); key.position.set(-8, 12, 14); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd3e2, 1.1); rim.position.set(10, 3, -8); scene.add(rim);

  // the colour of a frame, painted in the 3D so glass refracts it; corners rounded like the page
  const backdropGeo = new THREE.PlaneGeometry(1, 1);
  const backdrop = (hex, radius, target = scene) => {
    const mat = new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: { uColor: { value: new THREE.Color(hex) }, uSize: { value: new THREE.Vector2(1, 1) }, uRadius: { value: radius } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform vec2 uSize; uniform float uRadius; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * uSize;
          vec2 q = abs(p) - (uSize * 0.5 - uRadius);
          float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
          if (d > 0.0) discard;
          gl_FragColor = vec4(uColor, 1.0);
          #include <colorspace_fragment>
        }`
    });
    const m = new THREE.Mesh(backdropGeo, mat);
    m.position.z = -10;
    target.add(m);
    return m;
  };
  const backdrops = { hero: backdrop(colour('--ground', '#fffafb'), 0), builder: backdrop(colour('--stage-builder', '#ffffff'), 36) };
  // the big rounded colour panels around the builder and the Cookie Club, painted here so the
  // cup can travel over them (the page's own panel colour is switched off in this mode)
  const panelEls = [...document.querySelectorAll('[data-gl-panel]')];
  const radiusOf = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 40;
  const panels = panelEls.map((el) => {
    const hex = el.classList.contains('panel--rose') ? colour('--pink', '#ffb3cd') : colour('--pink-pale', '#ffe6ef');
    const m = backdrop(hex, radiusOf(el));
    m.position.z = -11;
    m.renderOrder = -2;
    return { el, m };
  });

  const wallShade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.shade, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
  wallShade.position.z = -9.9;
  scene.add(wallShade);

  const rig = new THREE.Group(); // placed on the page every frame
  const turn = new THREE.Group(); // turned by the visitor and by time
  const tilt = new THREE.Group(); // leans the cup so the drink is visible
  rig.add(tilt); tilt.add(turn);
  scene.add(rig);

  const vessels = buildVessels(mats, tex);
  Object.values(vessels).forEach((v) => turn.add(v.group));
  const steam = makeSteam();
  turn.add(steam.group);

  // sugar cubes, dropped into open drinks
  const sugarGeo = new RoundedBoxGeometry(0.2, 0.2, 0.2, 2, 0.035);
  const sugarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const sugar = [0, 1].map(() => { const m = new THREE.Mesh(sugarGeo, sugarMat); m.visible = false; turn.add(m); return m; });

  // ── coffee beans: two big ones over the cup in the hero, and a stream of small ones falling in ──
  const beanGeo = beanGeometry();
  const beanMat = beanMaterial();
  const beans = new THREE.Group();
  rig.add(beans);
  const bigBeans = [
    { x: -0.8, y: 3.2, z: 0.25, rz: 0.62, ry: -0.35, s: 0.64, ph: 0 },
    { x: 0.82, y: 3.28, z: -0.05, rz: -0.6, ry: 0.4, s: 0.6, ph: 1.7 }
  ].map((d) => { const m = new THREE.Mesh(beanGeo, beanMat); m.userData = d; beans.add(m); return m; });
  const STREAM = lowPower ? 12 : 18;
  const stream = new THREE.InstancedMesh(beanGeo, beanMat, STREAM);
  stream.frustumCulled = false;
  beans.add(stream);
  const streamState = Array.from({ length: STREAM }, (_, i) => ({ y: 2.9 - (i / STREAM) * 1.6, x: (Math.random() - 0.5) * 0.36, z: (Math.random() - 0.5) * 0.3, s: 0.17 + Math.random() * 0.1, r: Math.random() * 6, v: 0.7 + Math.random() * 0.5 }));
  const beanDummy = new THREE.Object3D();

  // ── cookies: orbiting the cup in the hero, one by the cup if ordered, a shower in the Cookie Club ──
  const cookieGroup = new THREE.Group();
  rig.add(cookieGroup);
  const orbit = [];
  let cookieMat = null, cookieGeo = null;
  const sideCookie = new THREE.Group();
  rig.add(sideCookie);
  const cookieScene = new THREE.Scene();
  cookieScene.environment = env;
  cookieScene.environmentIntensity = 0.55;
  const key2 = new THREE.DirectionalLight(0xfff0e2, 2.5); key2.position.set(-6, 9, 8); cookieScene.add(key2);
  const rim2 = new THREE.DirectionalLight(0xffb7cd, 1.2); rim2.position.set(7, 2, -6); cookieScene.add(rim2);
  const fill2 = new THREE.DirectionalLight(0xffc7d8, 0.8); fill2.position.set(9, -4, 6); cookieScene.add(fill2);
  let shower = null;
  let cookieBackdrop = null;
  const SHOWER = lowPower ? 7 : 9;
  const showerState = [];

  // the cookies are modelled in 3D (cookie.js): two kinds from the shop window
  const cookieMats = cookieMaterials();
  {
    const sc = makeCookie(0, cookieMats);
    sc.scale.setScalar(0.001);
    sideCookie.add(sc);
    shower = new THREE.Group();
    // a still life that breathes: one big cookie in the middle, the others floating round it
    const layout = [[0, 0.0, 1.05, 0], [-0.78, 0.78, 0.5, 1], [0.8, 0.74, 0.46, 0], [-0.82, -0.74, 0.48, 0], [0.8, -0.78, 0.52, 1], [0.02, 1.02, 0.36, 1], [0.0, -1.04, 0.38, 0], [1.02, 0.0, 0.34, 1], [-1.02, 0.02, 0.34, 0]];
    layout.slice(0, SHOWER).forEach(([x, y, sc, v], i) => {
      shower.add(makeCookie(v, cookieMats));
      showerState.push({ x, y, s: sc, rx: 0.95 + (i % 3) * 0.12, ry: i * 1.3, vr: (i % 2 ? 1 : -1) * (0.12 + i * 0.02), ph: i * 1.1 });
    });
    cookieScene.add(shower);
  }

  // ── the drink the visitor builds ──
  let current = null; // vessel key
  let state = null;
  const spec = { fill: 2.5, foamStart: 0.56, coffee: COFFEE.clone(), foam: new THREE.Color(FOAM.fresh), marble: 1.2 };
  const fromSpec = { ...spec, coffee: spec.coffee.clone(), foam: spec.foam.clone() };
  const toSpec = { ...spec, coffee: spec.coffee.clone(), foam: spec.foam.clone() };
  const mix = { t: 1 };
  const steamState = { a: 0 };
  const tiltState = { x: 0.12 };

  const rebuildLiquid = () => {
    const v = vessels[current];
    if (!v || !v.liquid) return;
    const t = mix.t;
    spec.fill = lerp(fromSpec.fill, toSpec.fill, t);
    spec.foamStart = lerp(fromSpec.foamStart, toSpec.foamStart, t);
    spec.marble = lerp(fromSpec.marble, toSpec.marble, t);
    spec.coffee.copy(fromSpec.coffee).lerp(toSpec.coffee, t);
    spec.foam.copy(fromSpec.foam).lerp(toSpec.foam, t);
    v.liquid.build(spec);
    if (v.ice) v.ice.children.forEach((c, i) => { c.position.y = v.liquid.level + 0.02 + (i % 2) * 0.07; });
  };

  const setSurface = (v, s) => {
    if (!v.surface) return;
    const m = v.surface.material;
    m.map = s.drink === 'espresso' ? tex.crema : s.drink === 'sokolata' ? tex.chocolate : tex.latte;
    const tint = { fresh: '#ffffff', oat: '#f3e6d2', almond: '#f8eedf', none: '#ffffff' }[s.milk] || '#ffffff';
    m.color.set(tint);
    m.needsUpdate = true;
  };

  const dropSugar = (n, v) => {
    if (reduce || v.lid) return;
    const fit = v.group.userData.fit || 1;
    const toTurn = (y) => (y - v.height / 2) * fit; // vessel units → the turning group's units
    const surfaceY = toTurn(v.liquid ? v.liquid.level : (v.surface ? v.surface.parent.position.y + v.surface.position.y : v.height));
    sugar.forEach((cube, i) => {
      if (i >= n) return;
      cube.visible = true;
      cube.scale.setScalar(1);
      cube.position.set((i ? 0.18 : -0.12), toTurn(v.height) + 2.4 + i * 0.6, 0.12);
      cube.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      gsap.killTweensOf(cube.position); gsap.killTweensOf(cube.scale);
      gsap.to(cube.position, { y: surfaceY + 0.05, duration: 0.7 + i * 0.15, ease: 'power2.in', delay: 0.15 + i * 0.12 });
      gsap.to(cube.rotation, { x: '+=3', z: '+=2', duration: 0.9, ease: 'none', delay: 0.15 + i * 0.12 });
      gsap.to(cube.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3, ease: 'power2.in', delay: 0.8 + i * 0.27, onComplete: () => { cube.visible = false; } });
    });
  };

  function applyState(s, changed) {
    const prev = state;
    state = { ...s };
    const next = vesselFor(s);
    const v = vessels[next];
    const dur = reduce ? 0 : 1;

    if (next !== current) {
      const old = vessels[current];
      if (old) {
        gsap.killTweensOf(old.group.scale);
        gsap.to(old.group.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.35 * dur, ease: 'power2.in', onComplete: () => { old.group.visible = false; } });
      }
      v.group.visible = true;
      v.group.position.y = -v.height / 2;
      gsap.killTweensOf(v.group.scale);
      const fit = 3.05 / Math.max(v.height, v.width / 1.15);
      v.group.userData.fit = fit;
      if (dur) gsap.fromTo(v.group.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: fit, y: fit, z: fit, duration: 0.75, ease: 'back.out(1.6)', delay: old ? 0.22 : 0 });
      else v.group.scale.setScalar(fit);
      v.group.position.y = (-v.height / 2) * fit;
      gsap.to(tiltState, { x: v.tilt, duration: 0.8 * dur, ease: 'power3.out' });
      if (dur && old) gsap.fromTo(turn.rotation, { y: turn.rotation.y }, { y: turn.rotation.y + Math.PI * 2, duration: 1.0, ease: 'power3.out' });
      current = next;
    }

    if (v.liquid) {
      const target = liquidSpec(s);
      Object.assign(fromSpec, { fill: spec.fill, foamStart: spec.foamStart, marble: spec.marble });
      fromSpec.coffee.copy(spec.coffee); fromSpec.foam.copy(spec.foam);
      if (changed === 'init' || changed === 'where' || !prev || vesselFor(prev) !== next) { fromSpec.fill = 0.15; }
      Object.assign(toSpec, { fill: target.fill, foamStart: target.foamStart, marble: target.marble });
      toSpec.coffee.copy(target.coffee); toSpec.foam.copy(target.foam);
      gsap.killTweensOf(mix);
      mix.t = 0;
      if (dur) gsap.to(mix, { t: 1, duration: 1.1, ease: 'power2.inOut', onUpdate: rebuildLiquid });
      else { mix.t = 1; rebuildLiquid(); }
    }
    setSurface(v, s);

    const hot = !s.drink.startsWith('freddo');
    steam.group.visible = hot;
    steam.group.position.set(v.steamX ? v.steamX * (v.group.userData.fit || 1) : 0, (v.steamY ? v.steamY - v.height / 2 : 0) * (v.group.userData.fit || 1), 0);
    gsap.to(steamState, { a: hot ? 1 : 0, duration: 0.8 * dur });

    if (changed === 'sugar' && prev) {
      const order = { sketo: 0, metrio: 1, glyko: 2 };
      const more = order[s.sugar] - order[prev.sugar];
      if (more > 0) dropSugar(Math.min(2, order[s.sugar]), v);
    }

    const sc = sideCookie.children[0];
    if (sc) {
      gsap.killTweensOf(sc.scale);
      const k = s.cookie ? 0.62 : 0.001;
      if (dur) gsap.to(sc.scale, { x: k, y: k, z: k, duration: s.cookie ? 0.7 : 0.35, ease: s.cookie ? 'back.out(2)' : 'power2.in' });
      else sc.scale.setScalar(k);
    }
  }

  builder.subscribe((s, changed) => applyState(s, changed));

  // ── turning the cup by hand ──
  const drag = { on: false, x: 0, v: 0 };
  const onDown = (e) => { drag.on = true; drag.x = e.clientX; drag.v = 0; };
  const onMove = (e) => { if (!drag.on) return; const dx = e.clientX - drag.x; drag.x = e.clientX; drag.v = dx * 0.012; turn.rotation.y += drag.v; };
  const onUp = () => { drag.on = false; };
  [anchors.hero, anchors.builder].forEach((el) => {
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('pointerleave', onUp);
  });
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX / window.innerWidth - 0.5; pointer.y = e.clientY / window.innerHeight - 0.5; }, { passive: true });

  // ── page ↔ world ──
  // overlay: one fixed canvas behind the page; the cup travels between frames (desktop, smooth scroll).
  // inset: the canvas moves into whichever frame is on screen, so it scrolls with the page exactly
  // (phones, tablets and reduced motion, where the browser scrolls natively).
  const insetQuery = matchMedia('(max-width: 900px), (pointer: coarse)');
  let mode = insetQuery.matches || reduce ? 'inset' : 'overlay';
  const home = { parent: canvas.parentElement, next: canvas.nextSibling };
  let host = null;
  const setMode = (m) => {
    mode = m;
    root.classList.toggle('gl-overlay', m === 'overlay');
    root.classList.toggle('gl-inset', m === 'inset');
    canvas.classList.toggle('is-inset', m === 'inset');
    if (m === 'overlay' && canvas.parentElement !== home.parent) { home.parent.insertBefore(canvas, home.next); host = null; }
  };
  setMode(mode);
  insetQuery.addEventListener('change', () => setMode(insetQuery.matches || reduce ? 'inset' : 'overlay'));

  const vp = { w: 1, h: 1 };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    vp.w = w; vp.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  const shown = (el) => {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const h = Math.min(window.innerHeight, r.bottom) - Math.max(0, r.top);
    return h > 0 ? h * r.width : 0;
  };
  const pickHost = () => {
    const list = [anchors.hero, anchors.builder, anchors.cookies].filter(Boolean);
    let best = null, area = 0;
    for (const el of list) { const a = shown(el); if (a > area) { area = a; best = el; } }
    if (host && best !== host && shown(host) * 1.25 > area) return host; // no flapping at the seams
    return best;
  };
  // When the canvas leaves a frame, the frame keeps a still of its last 3D picture,
  // so a frame is never an empty box while the 3D is elsewhere.
  const keepStill = (el) => {
    try {
      const url = canvas.toDataURL('image/webp', 0.86);
      if (!url || url.length < 2000) return;
      let img = el.querySelector('img.stage__still');
      if (!img) {
        img = document.createElement('img');
        img.className = 'stage__still';
        img.alt = '';
        img.setAttribute('aria-hidden', 'true');
        el.appendChild(img);
      }
      img.width = canvas.clientWidth; img.height = canvas.clientHeight;
      img.src = url;
      el.classList.add('has-still');
    } catch (e) { /* a still is a nicety */ }
  };
  let moveTo = null;
  const unitsPerPx = (z) => (2 * (camera.position.z - z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / vp.h;
  const place = (mesh, r, z) => {
    const u = unitsPerPx(z);
    mesh.position.set((r.left + r.width / 2 - vp.w / 2) * u, -(r.top + r.height / 2 - vp.h / 2) * u, z);
    mesh.scale.set(r.width * u, r.height * u, 1);
    if (mesh.material.uniforms) mesh.material.uniforms.uSize.value.set(r.width, r.height);
  };
  const visible = (r) => r.bottom > 0 && r.top < vp.h && r.width > 0;

  let ready = false;
  let idleCleared = false;
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; root.classList.remove('gl-ready'); });
  const brown = new THREE.Color(colour('--brown', '#3f261b'));
  const none = new THREE.Color(0x000000);

  const offRect = { left: -9999, top: -9999, width: 0, height: 0, right: -9999, bottom: -9999 };
  const tick = (time) => {
    if (lost) return;
    let rh, rb, rc, p;
    if (mode === 'inset') {
      const next = pickHost();
      if (next && next !== host) {
        if (host && ready && shown(host)) moveTo = next; // draw this frame here once more, keep it as a still, then move
        else { host = next; host.appendChild(canvas); }
      }
      if (!host || !shown(host)) {
        if (!idleCleared) { renderer.setClearColor(none, 0); renderer.clear(); idleCleared = true; }
        return;
      }
      if (canvas.clientWidth !== vp.w || canvas.clientHeight !== vp.h) resize();
      const full = { left: 0, top: 0, width: vp.w, height: vp.h, right: vp.w, bottom: vp.h };
      rh = host === anchors.hero ? full : offRect;
      rb = host === anchors.builder ? full : offRect;
      rc = host === anchors.cookies ? full : null;
      p = host === anchors.hero ? 0 : 1;
    } else {
      if (canvas.clientWidth !== vp.w || canvas.clientHeight !== vp.h) resize();
      rh = anchors.hero.getBoundingClientRect();
      rb = anchors.builder.getBoundingClientRect();
      rc = anchors.cookies ? anchors.cookies.getBoundingClientRect() : null;
      // how far the cup is on its way from the hero frame to the builder
      const hc0 = rh.top + rh.height / 2, bc0 = rb.top + rb.height / 2;
      p = clamp((vp.h / 2 - hc0) / Math.max(1, bc0 - hc0));
    }
    const hc = rh.top + rh.height / 2, bc = rb.top + rb.height / 2;
    if (reduce) p = p < 0.5 ? 0 : 1;
    const e = easeInOut(p);
    const heroVis = visible(rh), builderVis = visible(rb), cookieVis = rc && visible(rc) && !!shower;
    const cupVis = mode === 'inset' ? (heroVis || builderVis) : (p <= 0 && heroVis) || (p >= 1 && builderVis) || (p > 0 && p < 1);

    const anyPanelVis = mode === 'overlay' && panels.some((pn) => visible(pn.el.getBoundingClientRect()));
    if (!heroVis && !builderVis && !cupVis && !cookieVis && !anyPanelVis) {
      if (!idleCleared) { renderer.setScissorTest(false); renderer.setClearColor(none, 0); renderer.clear(); idleCleared = true; }
      return;
    }
    idleCleared = false;

    place(backdrops.builder, rb, -10);
    backdrops.hero.visible = false; // the hero has no frame: the cup floats over the page
    backdrops.builder.visible = builderVis && mode === 'overlay';
    let panelVis = false;
    for (const pn of panels) {
      if (mode !== 'overlay') { pn.m.visible = false; continue; }
      const r = pn.el.getBoundingClientRect();
      pn.m.visible = visible(r);
      if (pn.m.visible) { place(pn.m, r, -11); pn.m.material.uniforms.uRadius.value = radiusOf(pn.el); panelVis = true; }
    }

    // where the cup is, and how big
    const hcCup = rh.top + rh.height * 0.67;
    const cx = lerp(rh.left + rh.width / 2, rb.left + rb.width / 2, e);
    const bcCup = rb.top + rb.height * 0.55;
    const cy = lerp(hcCup, bcCup, p);
    const heroSize = Math.min(rh.height * (mode === 'inset' ? 0.47 : 0.44), rh.width * 0.62);
    const builderSize = Math.min(rb.height * 0.5, rb.width * 0.56);
    const size = lerp(heroSize, builderSize, e) * (1 - 0.14 * Math.sin(Math.PI * p));
    const u0 = unitsPerPx(0);
    const t = time;
    const bob = reduce ? 0 : Math.sin(t * 1.3) * 0.05;
    rig.position.set((cx - vp.w / 2) * u0, -(cy - vp.h / 2) * u0 + bob * size * u0 * 0.06, 0);
    const scale = (size * u0) / 3.05;
    rig.scale.setScalar(scale * Math.max(0.001, arrive.k));

    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;
    tilt.rotation.x = tiltState.x + (reduce ? 0 : pointer.sy * 0.25) + Math.sin(Math.PI * p) * 0.35;
    tilt.rotation.z = reduce ? 0 : -pointer.sx * 0.12 + Math.sin(Math.PI * p) * 0.18;
    if (!drag.on) {
      drag.v *= 0.94;
      turn.rotation.y += drag.v + (reduce ? 0 : 0.0045);
    }
    rig.rotation.y = e * Math.PI * 2 * (reduce ? 0 : 1);

    // the soft shade on the wall stays in the frames
    const inHero = 1 - smooth(0.02, 0.2, p), inBuilder = smooth(0.8, 0.98, p);
    wallShade.material.opacity = 0.26 * Math.max(inHero, inBuilder);
    const uS = unitsPerPx(-9.9);
    wallShade.position.set((cx + size * 0.08 - vp.w / 2) * uS, -(cy + size * 0.44 - vp.h / 2) * uS, -9.9);
    wallShade.scale.set(size * 1.05 * uS, size * 0.32 * uS, 1);

    // cookies circle the cup in the hero, then step aside on the way down
    const orbitK = 1 - smooth(0.0, 0.32, p);
    orbit.forEach((m, i) => {
      const d = m.userData;
      const a = d.a + (reduce ? 0 : t * 0.45);
      const R = 1.32 + i * 0.1;
      m.position.set(Math.cos(a) * R, d.h + Math.sin(t * 1.1 + i) * 0.06, Math.sin(a) * R * 0.8);
      m.rotation.set(0.9 + Math.sin(t * d.spin + i) * 0.4, t * d.spin, 0.3 * i);
      m.visible = false;
    });
    const sc = sideCookie.children[0];
    if (sc) {
      sc.position.set(1.25, -1.0, 0.75);
      sc.rotation.set(0.55, t * 0.35, -0.2);
      sc.visible = p > 0.6 && sc.scale.x > 0.01;
    }

    // the beans hang over the open cup in the hero and leave on the way down
    const beanK = 1 - smooth(0.0, 0.28, p);
    beans.visible = beanK > 0.01;
    if (beans.visible) {
      beans.scale.setScalar(Math.max(0.001, beanK));
      bigBeans.forEach((m) => {
        const d = m.userData;
        m.position.set(d.x, d.y + (reduce ? 0 : Math.sin(t * 0.9 + d.ph) * 0.08), d.z);
        m.rotation.set(0.25 + (reduce ? 0 : Math.sin(t * 0.6 + d.ph) * 0.06), d.ry + (reduce ? 0 : Math.sin(t * 0.4 + d.ph) * 0.12), d.rz);
        m.scale.setScalar(d.s);
      });
      const dt = reduce ? 0 : Math.min(0.05, t - (lastT || t));
      streamState.forEach((b, i) => {
        b.y -= b.v * dt; b.r += dt * 2.2;
        if (b.y < 1.05) { b.y = 2.95; b.x = (Math.random() - 0.5) * 0.36; }
        const k = smooth(1.05, 1.35, b.y) * smooth(2.95, 2.75, b.y); // in at the top, gone into the cup
        beanDummy.position.set(b.x + Math.sin(b.y * 3 + i) * 0.04, b.y, b.z);
        beanDummy.rotation.set(b.r, b.r * 0.7, i);
        beanDummy.scale.setScalar(Math.max(0.001, b.s * k));
        beanDummy.updateMatrix();
        stream.setMatrixAt(i, beanDummy.matrix);
      });
      stream.instanceMatrix.needsUpdate = true;
    }
    const cc = vessels['cold-cup'];
    cc.lidMesh.visible = p > 0.5;
    cc.strawMesh.visible = p > 0.5;

    steam.mat.uniforms.uTime.value = t;
    steam.mat.uniforms.uAlpha.value = steamState.a * (reduce ? 0.6 : 1);
    if (vessels.glass.ice && current === 'glass' && !reduce) {
      vessels.glass.ice.children.forEach((c) => { c.rotation.y += 0.003; c.position.x += Math.sin(t + c.userData.phase) * 0.0006; });
    }

    renderer.setScissorTest(false);
    renderer.setClearColor(none, 0);
    renderer.clear(true, true, true);
    if ((heroVis || builderVis || cupVis || panelVis) && !(mode === 'inset' && cookieVis)) renderer.render(scene, camera);

    // the Cookie Club frame: a brown field with cookies falling through it
    if (cookieVis) {
      const x = Math.max(0, rc.left), y = Math.max(0, vp.h - rc.bottom);
      const w = Math.min(vp.w, rc.right) - x, h = Math.min(vp.h, vp.h - rc.top) - y;
      if (w > 0 && h > 0) {
        renderer.setScissorTest(true);
        renderer.setScissor(x, y, w, h);
        renderer.clearDepth();
        if (!cookieBackdrop) cookieBackdrop = backdrop('#' + brown.getHexString(), 40, cookieScene);
        place(cookieBackdrop, rc, -10);
        cookieBackdrop.visible = mode === 'overlay';
        const u = unitsPerPx(0);
        const W = rc.width * u, Hh = rc.height * u;
        const ccx = (rc.left + rc.width / 2 - vp.w / 2) * u, ccy = -(rc.top + rc.height / 2 - vp.h / 2) * u;
        const cs = Math.min(W, Hh) * 0.2;
        const dt = reduce ? 0 : Math.min(0.05, t - (lastT || t));
        const cs2 = Math.min(W, Hh) * 0.2;
        showerState.forEach((c, i) => {
          c.ry += c.vr * dt;
          const m = shower.children[i];
          const drift = reduce ? 0 : Math.sin(t * 0.8 + c.ph) * 0.03;
          m.position.set(ccx + c.x * W * 0.36, ccy + (c.y * 0.36 + drift) * Hh, (i === 0 ? 1 : 0) * cs2);
          m.rotation.set(c.rx + (reduce ? 0 : Math.sin(t * 0.6 + c.ph) * 0.12), c.ry, reduce ? 0 : 0.15 * Math.sin(t * 0.5 + c.ph));
          m.scale.setScalar(cs2 * c.s);
        });
        renderer.render(cookieScene, camera);
        renderer.setScissorTest(false);
        renderer.setClearColor(none, 0);
      }
    }
    lastT = t;

    if (!ready) {
      ready = true;
      root.classList.remove('gl-off');
      root.classList.add('gl-ready');
      if (!reduce) gsap.to(arrive, { k: 1, duration: 1.4, ease: 'elastic.out(1, 0.75)' });
    }
    if (moveTo) {
      keepStill(host);
      host = moveTo;
      moveTo = null;
      host.appendChild(canvas);
    }
  };
  let lastT = 0;
  const arrive = { k: reduce ? 1 : 0.001 };
  // compile the shaders first (in parallel where the browser can), so the first frames don't stall the page
  const compile = (sc) => (renderer.compileAsync ? renderer.compileAsync(sc, camera) : Promise.resolve(renderer.compile(sc, camera)));
  Promise.all([compile(scene), compile(cookieScene)]).catch(() => {}).finally(() => gsap.ticker.add(tick));

  return { renderer, scene };
}
