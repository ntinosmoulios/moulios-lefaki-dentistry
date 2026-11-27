import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildVessels } from './vessels.js';
import { cookieKit } from './cookie.js';
import { makeBox } from './box.js';
import { makeWords } from './words.js';
import { makeSteam } from './steam.js';
import { stickerTexture, latteTexture, cremaTexture, chocolateTexture, foamTexture, shadeTexture } from './textures.js';

// One canvas, fixed behind the page (on phones it moves into the frame on screen). The cookie is the
// star: it floats in the first screen, travels down into the Cookie Club story and, while the story is
// held on screen, breaks open, takes three toppings from the shop and goes into its pink box.
// Then comes the coffee: the cup lives in «Φτιάξε τον freddo σου».

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const TAU = Math.PI * 2;

// the story: one beat per screen of scroll
export const WORDS = ['SOFT', 'CHOCO', 'LOTUS', 'VELVET', 'BOX'];
const BEATS = WORDS.length;

// what each drink looks like, in the vessel it is served in
const COFFEE = new THREE.Color('#341d10');
const FOAM = { fresh: '#f3e9dc', oat: '#ead8bd', almond: '#f1e2cc', none: '#bd8f63' };
function liquidSpec(s) {
  if (s.drink === 'freddo-espresso') {
    const milky = s.milk !== 'none';
    return { fill: 2.45, foamStart: milky ? 0.74 : 0.9, coffee: milky ? new THREE.Color('#5a3520') : COFFEE, foam: new THREE.Color(milky ? '#cfa57a' : FOAM.none), marble: milky ? 1.6 : 0.6 };
  }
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
    story: document.querySelector('[data-gl="story"]'),
    builder: document.querySelector('[data-gl="builder"]')
  };
  const storyScene = document.querySelector('.story');
  if (!anchors.hero || !anchors.story || !anchors.builder) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const small = matchMedia('(max-width: 900px)').matches;
  const startsInset = matchMedia('(max-width: 900px), (pointer: coarse)').matches || reduce;
  const lowPower = small || startsInset || (navigator.hardwareConcurrency || 8) <= 4;
  // the sharpest picture the screen can show, lowered step by step if frames start arriving late
  const maxDpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.6 : 2);
  const minDpr = Math.min(1, maxDpr);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
  camera.position.set(0, 0, 32);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;

  // ── the cup's materials ──
  const tex = { sticker: stickerTexture(renderer), latte: latteTexture(renderer), crema: cremaTexture(renderer), chocolate: chocolateTexture(renderer), foam: foamTexture(renderer), shade: shadeTexture(renderer) };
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
    straw: new THREE.MeshStandardMaterial({ color: '#e98fb1', roughness: 0.32 }),
    sticker: new THREE.MeshPhysicalMaterial({ map: tex.sticker, alphaTest: 0.5, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2, side: THREE.DoubleSide }),
    liquid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, envMapIntensity: 0.8 }),
    foamTop: new THREE.MeshStandardMaterial({ map: tex.foam, roughness: 0.92 }),
    surface: new THREE.MeshStandardMaterial({ map: tex.latte, roughness: 0.55 })
  };

  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.8;
  scene.add(new THREE.HemisphereLight(0xfff4ec, 0xf3c1d2, 0.35));
  const key = new THREE.DirectionalLight(0xfff0e2, 2.1); key.position.set(-7, 10, 12); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc4d6, 1.0); rim.position.set(9, 3, -8); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffd9e4, 0.4); fill.position.set(8, -3, 8); scene.add(fill);

  // a colour field with rounded corners, painted in the 3D under a frame of the page
  const backdropGeo = new THREE.PlaneGeometry(1, 1);
  const backdrop = (hex, radius) => {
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
    scene.add(m);
    return m;
  };
  const frame = backdrop(colour('--stage-builder', '#ffffff'), 36); // the white frame of the builder
  // the big rounded panels (the story's pink field, the builder's pale pink), painted here in the
  // desktop layout so the cookie and the cup can sit in front of them
  const radiusOf = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 40;
  const panels = [...document.querySelectorAll('[data-gl-panel]')].map((el) => {
    const hex = el.classList.contains('panel--rose') ? colour('--pink', '#ffb3cd') : colour('--pink-pale', '#ffe6ef');
    const radius = radiusOf(el);
    const m = backdrop(hex, radius);
    m.position.z = -11;
    m.renderOrder = -2;
    return { el, m, radius, r: null };
  });
  const shade = () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.shade, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
    m.position.z = -9.9;
    scene.add(m);
    return m;
  };
  const cookieShade = shade(), cupShade = shade();

  // ── the cookie ──
  const kit = cookieKit({ lite: lowPower });
  const cookie = kit.makeCookie();
  const cRig = new THREE.Group(), cTilt = new THREE.Group(), cLift = new THREE.Group(), cTurn = new THREE.Group();
  scene.add(cRig); cRig.add(cTilt); cTilt.add(cLift); cLift.add(cTurn); cTurn.add(cookie.root);
  cookie.root.position.y = -0.31;
  const tops = {};
  ['choco', 'caramel', 'velvet'].forEach((k) => { const t = kit.top[k].clone(); t.visible = false; cookie.toppings.add(t); tops[k] = t; });
  const box = makeBox(renderer);
  box.group.visible = false;
  cTilt.add(box.group);
  const words = makeWords(WORDS, { color: colour('--pink-pale', '#ffe6ef') });
  scene.add(words.group);

  // chocolate chunks drifting down past the cookie in the first screen
  const CHIPS = lowPower ? 7 : 11;
  const chips = new THREE.InstancedMesh(kit.chunks[1], kit.mats.chocolate, CHIPS);
  chips.frustumCulled = false;
  cRig.add(chips);
  const chipState = Array.from({ length: CHIPS }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return { x: side > 0 ? 0.95 + Math.random() * 0.95 : -(0.9 + Math.random() * 0.4), y: -1.3 + Math.random() * 3.4, z: -0.7 + Math.random() * 1.3, s: 0.055 + Math.random() * 0.055, v: 0.18 + Math.random() * 0.22, r: Math.random() * 6, rv: 0.5 + Math.random() };
  });
  const chipDummy = new THREE.Object3D();

  // a tap on the cookie in the first screen: it squashes like something soft, turns a little and
  // sheds a handful of crumbs and chocolate bits that fall away (a spring and a little gravity)
  const pop = { x: 0, v: 0 };
  const CRUMBS = lowPower ? 9 : 16, BITS = lowPower ? 5 : 8;
  const crumbMat = new THREE.MeshStandardMaterial({ color: '#d9a35f', roughness: 0.82 });
  const flyers = [
    { mesh: new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), crumbMat, CRUMBS), size: [0.034, 0.064] },
    { mesh: new THREE.InstancedMesh(kit.chunks[1], kit.mats.chocolate, BITS), size: [0.045, 0.08] }
  ].map((f) => {
    f.mesh.frustumCulled = false;
    f.mesh.visible = false;
    cRig.add(f.mesh);
    f.state = Array.from({ length: f.mesh.count }, () => ({ age: 1, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), s: new THREE.Vector3() }));
    return f;
  });
  const poke = () => {
    if (reduce) return;
    pop.v -= 3.4;
    spinTarget += 0.85;
    flyers.forEach((f) => f.state.forEach((c) => {
      const a = Math.random() * TAU;
      // from around the rim of the cookie as it is seen (a tilted disc), outwards and up
      c.p.set(Math.cos(a) * (0.62 + Math.random() * 0.3), 0.12 + Math.sin(a) * 0.3, 0.35 + Math.random() * 0.2);
      const out = 1.1 + Math.random() * 1.5;
      c.v.set(Math.cos(a) * out, 1.9 + Math.random() * 1.7, 0.5 + Math.random() * 0.9);
      c.r.set(Math.random() * TAU, Math.random() * TAU, 0);
      c.rv.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, 0);
      const k = f.size[0] + Math.random() * (f.size[1] - f.size[0]);
      c.s.set(k * (0.7 + Math.random() * 0.6), k * (0.6 + Math.random() * 0.5), k * (0.7 + Math.random() * 0.6));
      c.age = 0;
      c.life = 0.9 + Math.random() * 0.6;
    }));
  };
  const stepFlyers = (dt) => {
    // the spring that squashes the cookie and lets it wobble back
    pop.v += (-210 * pop.x - 10 * pop.v) * dt;
    pop.x = clamp(pop.x + pop.v * dt, -0.28, 0.28);
    flyers.forEach((f) => {
      let any = false;
      f.state.forEach((c, i) => {
        if (c.age < c.life) {
          c.age += dt;
          c.v.y -= 7.5 * dt;
          c.p.addScaledVector(c.v, dt);
          c.r.x += c.rv.x * dt; c.r.y += c.rv.y * dt;
          any = true;
        }
        const k = c.age < c.life ? 1 - smooth(c.life * 0.55, c.life, c.age) : 0;
        chipDummy.position.copy(c.p);
        chipDummy.rotation.copy(c.r);
        chipDummy.scale.copy(c.s).multiplyScalar(Math.max(0.0001, k));
        chipDummy.updateMatrix();
        f.mesh.setMatrixAt(i, chipDummy.matrix);
      });
      f.mesh.visible = any;
      if (any) f.mesh.instanceMatrix.needsUpdate = true;
    });
  };
  const hit = { x: -1e4, y: -1e4, r: 0 }; // where the cookie was drawn last, on the screen

  // the toppings change with the scroll itself (no timed pops): each one comes down from above
  // and settles as its beat begins, and lifts away just before the next one arrives. The cookie
  // turns with the scroll and blushes into red velvet the same way, so nothing jumps.
  // the hand-over, as a share of the story either side of the seam between two beats (together about
  // a third of a screen of scrolling): the next topping comes in while the last one sinks away, and
  // at the seam they cross halfway, so the cookie is never bare
  const HAND = 0.045;
  const TOPPINGS = ['choco', 'caramel', 'velvet'];
  const WHITE = new THREE.Color('#ffffff'), VELVET = new THREE.Color('#8f3434');
  const DARK_CHUNK = new THREE.Color('#3b1d10'), WHITE_CHUNK = new THREE.Color('#f3ead9');
  let spin = 0, spinTarget = 0, spinBase = 0, wasInStory = false;
  const squash = { y: 1 };
  // (on a narrow screen the cookie already fills the space under the chips, so a topping does not
  // drop from high above, over the title: it settles from just above and grows into place)
  const placeToppings = (sp, on, narrow = false) => {
    const drop = narrow ? 0.3 : 1.7, grow = narrow ? 0.55 : 0.3;
    let covered = 0, velvet = 0, land = 0;
    TOPPINGS.forEach((name, i) => {
      const k = i + 1, lo = k / BEATS, hi = (k + 1) / BEATS;
      // the next topping starts coming down while the last one sinks into the cookie, so the cookie
      // is never bare at the seam between two beats
      const inK = on ? smooth(lo - HAND, lo + HAND, sp) : 0;
      const outK = k === TOPPINGS.length ? 0 : smooth(hi - HAND, hi + HAND, sp); // velvet goes into the box
      const amount = inK * (1 - outK);
      const t = tops[name];
      t.visible = amount > 0.002;
      if (name !== 'choco') covered = Math.max(covered, amount);
      if (name === 'velvet') velvet = amount;
      land = Math.max(land, on ? smooth(lo + HAND * 0.4, lo + HAND, sp) * (1 - smooth(lo + HAND, lo + HAND * 2, sp)) : 0);
      if (!t.visible) return;
      const arriving = 1 - inK;
      t.position.y = drop * Math.pow(arriving, 1.6) - 0.12 * outK;
      t.rotation.y = 0.8 * arriving - 0.5 * outK;
      t.scale.setScalar(Math.max(0.001, (1 - grow * arriving) * (1 - outK)));
    });
    // the chocolate chunks on the top sink out of sight under a spread or frosting
    cookie.topChunks.forEach((m) => { m.position.y = -0.08 * smooth(0, 0.7, covered); });
    // the blush comes mostly as the frosting lands, and the chunks go from dark to white chocolate
    // through warm browns (a straight mix passes through a grey that looks like mould)
    const vk = smooth(0.35, 0.9, velvet);
    tint.dough.copy(WHITE).lerp(VELVET, vk);
    tint.chunk.copy(DARK_CHUNK).lerpHSL(WHITE_CHUNK, vk);
    squash.y = 1 - 0.06 * Math.sin(Math.PI * land);
  };
  const tint = { dough: new THREE.Color('#ffffff'), chunk: new THREE.Color('#3b1d10') };

  // ── the cup, in «Φτιάξε τον freddo σου» ──
  const cupRig = new THREE.Group(), cupTilt = new THREE.Group(), cupTurn = new THREE.Group();
  cupRig.add(cupTilt); cupTilt.add(cupTurn);
  scene.add(cupRig);
  const vessels = buildVessels(mats, tex);
  Object.values(vessels).forEach((v) => cupTurn.add(v.group));
  const steam = makeSteam();
  cupTurn.add(steam.group);
  const sugarGeo = new RoundedBoxGeometry(0.2, 0.2, 0.2, 2, 0.035);
  const sugarMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const sugar = [0, 1].map(() => { const m = new THREE.Mesh(sugarGeo, sugarMat); m.visible = false; cupTurn.add(m); return m; });
  // the cookie you can add to the order sits by the cup
  const sideCookie = kit.makeCookie();
  sideCookie.toppings.add(kit.top.choco.clone());
  const sideHolder = new THREE.Group();
  sideHolder.add(sideCookie.root);
  sideCookie.root.position.y = -0.31;
  sideHolder.scale.setScalar(0.001);
  cupRig.add(sideHolder);

  let current = null, state = null;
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
    m.color.set({ fresh: '#ffffff', oat: '#f3e6d2', almond: '#f8eedf', none: '#ffffff' }[s.milk] || '#ffffff');
    m.needsUpdate = true;
  };
  const dropSugar = (n, v) => {
    if (reduce || v.lid) return;
    const fit = v.group.userData.fit || 1;
    const toTurn = (y) => (y - v.height / 2) * fit;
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
      gsap.killTweensOf(v.group.scale);
      const fit = 3.05 / Math.max(v.height, v.width / 1.15);
      v.group.userData.fit = fit;
      if (dur) gsap.fromTo(v.group.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: fit, y: fit, z: fit, duration: 0.75, ease: 'back.out(1.6)', delay: old ? 0.22 : 0 });
      else v.group.scale.setScalar(fit);
      v.group.position.y = (-v.height / 2) * fit;
      gsap.to(tiltState, { x: v.tilt, duration: 0.8 * dur, ease: 'power3.out' });
      if (dur && old) gsap.fromTo(cupTurn.rotation, { y: cupTurn.rotation.y }, { y: cupTurn.rotation.y + TAU, duration: 1.0, ease: 'power3.out' });
      current = next;
    }
    if (v.liquid) {
      const target = liquidSpec(s);
      Object.assign(fromSpec, { fill: spec.fill, foamStart: spec.foamStart, marble: spec.marble });
      fromSpec.coffee.copy(spec.coffee); fromSpec.foam.copy(spec.foam);
      if (changed === 'init' || changed === 'where' || !prev || vesselFor(prev) !== next) fromSpec.fill = 0.15;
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
      if (order[s.sugar] - order[prev.sugar] > 0) dropSugar(Math.min(2, order[s.sugar]), v);
    }
    gsap.killTweensOf(sideHolder.scale);
    const k = s.cookie ? 0.55 : 0.001;
    if (dur) gsap.to(sideHolder.scale, { x: k, y: k, z: k, duration: s.cookie ? 0.7 : 0.35, ease: s.cookie ? 'back.out(2)' : 'power2.in' });
    else sideHolder.scale.setScalar(k);
  }
  builder.subscribe((s, changed) => applyState(s, changed));

  // ── turning things by hand ──
  const drag = { on: false, x: 0, v: 0, target: null, t0: 0, x0: 0, y0: 0 };
  const onDown = (e) => {
    drag.on = true; drag.x = e.clientX; drag.v = 0; drag.target = e.currentTarget === anchors.builder ? 'cup' : 'cookie';
    drag.t0 = performance.now(); drag.x0 = e.clientX; drag.y0 = e.clientY;
  };
  const onMove = (e) => {
    if (!drag.on) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    drag.v = dx * 0.012;
    if (drag.target === 'cup') cupTurn.rotation.y += drag.v;
    else { spin += drag.v; spinTarget += drag.v; spinBase += drag.v; }
  };
  const onUp = (e) => {
    // a quick tap that did not turn it, on the cookie itself, in the first screen
    if (drag.on && e.type === 'pointerup' && e.currentTarget === anchors.hero && performance.now() - drag.t0 < 320
      && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) {
      const r = (mode === 'inset' ? canvas : anchors.hero).getBoundingClientRect();
      const x = e.clientX - (mode === 'inset' ? r.left : 0), y = e.clientY - (mode === 'inset' ? r.top : 0);
      if (Math.hypot(x - hit.x, y - hit.y) < hit.r) poke();
    }
    drag.on = false;
  };
  Object.values(anchors).forEach((el) => {
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('pointerleave', onUp);
  });
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => { pointer.x = e.clientX / window.innerWidth - 0.5; pointer.y = e.clientY / window.innerHeight - 0.5; }, { passive: true });

  // ── page ↔ world ──
  // overlay: one fixed canvas behind the page (desktop, smooth scroll): the cookie travels between frames.
  // inset: the canvas moves into whichever frame is on screen and scrolls with it (phones, tablets,
  // reduced motion).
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
  // Setting a canvas's size clears it and makes a new buffer, even with the same numbers (a phone's
  // address bar sliding in and out sends resize events all the time): only on a real change.
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (w === vp.w && h === vp.h)) return;
    vp.w = w; vp.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  let sizeDirty = true;
  if ('ResizeObserver' in window) new ResizeObserver(() => { sizeDirty = true; }).observe(canvas);
  window.addEventListener('resize', () => {
    sizeDirty = true;
    if (mode === 'overlay') panels.forEach((pn) => { pn.radius = radiusOf(pn.el); });
  });
  resize();
  let lastScroll = 0;
  window.addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
  // frame pacing: count late and early frames, step the resolution down or back up (rarely)
  const pace = { slow: 0, fast: 0, last: 0, prev: 0 };
  const adapt = (t) => {
    const ms = (t - (pace.prev || t)) * 1000;
    pace.prev = t;
    if (!(ms > 0 && ms < 250)) return;
    if (ms > 24) { pace.slow++; pace.fast = 0; } else if (ms < 13) { pace.fast++; pace.slow = Math.max(0, pace.slow - 1); } else { pace.slow = Math.max(0, pace.slow - 1); pace.fast = Math.max(0, pace.fast - 1); }
    // (setPixelRatio sizes the buffer once; going back up waits for a pause in the scrolling, so the
    // new buffer is never made in the middle of a swipe)
    const step = (to) => { dpr = to; renderer.setPixelRatio(dpr); pace.last = t; pace.slow = 0; pace.fast = 0; };
    if (pace.slow > 40 && dpr > minDpr && t - pace.last > 2) step(Math.max(minDpr, Math.round((dpr - 0.25) * 100) / 100));
    else if (pace.fast > 300 && dpr < maxDpr && t - pace.last > 5 && performance.now() - lastScroll > 600) step(Math.min(maxDpr, Math.round((dpr + 0.25) * 100) / 100));
  };

  const shown = (el) => {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const h = Math.min(window.innerHeight, r.bottom) - Math.max(0, r.top);
    return h > 0 ? h * r.width : 0;
  };
  const pickHost = () => {
    const list = [anchors.hero, anchors.story, anchors.builder];
    let best = null, area = 0;
    for (const el of list) { const a = shown(el); if (a > area) { area = a; best = el; } }
    if (host && best !== host && shown(host) * 1.25 > area) return host; // no flapping at the seams
    return best;
  };
  // When the canvas leaves a frame, the frame keeps a still of its last picture: drawn into a 2D
  // canvas right after the frame was rendered (a copy on the graphics card). An encoded image
  // (toDataURL) stalled a phone for a fifth of a second at every move between frames.
  const keepStill = (el) => {
    try {
      let still = el.querySelector('canvas.stage__still');
      if (!still) {
        still = document.createElement('canvas');
        still.className = 'stage__still';
        still.setAttribute('aria-hidden', 'true');
        el.appendChild(still);
      }
      if (still.width !== vp.w || still.height !== vp.h) { still.width = vp.w; still.height = vp.h; }
      const g = still.getContext('2d');
      g.clearRect(0, 0, vp.w, vp.h);
      g.drawImage(canvas, 0, 0, vp.w, vp.h);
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

  let ready = false, idleCleared = false, lost = false, lastT = 0, lastBrk = 0, spGlide = null;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; root.classList.remove('gl-ready'); });
  const none = new THREE.Color(0x000000);
  const offRect = { left: -9999, top: -9999, width: 0, height: 0, right: -9999, bottom: -9999 };
  const arrive = { k: reduce ? 1 : 0.001 }, cupArrive = { k: reduce ? 1 : 0.001, done: reduce };

  const tick = (time) => {
    if (lost) return;
    const t = time;
    const dt = reduce ? 0 : Math.min(0.05, t - (lastT || t));
    lastT = t;
    let rh, rs, rb, p;
    if (mode === 'inset') {
      const next = pickHost();
      if (next && next !== host) {
        if (host && ready && shown(host)) moveTo = next; // draw here once more, keep it as a still, then move
        else { host = next; host.appendChild(canvas); sizeDirty = true; }
      }
      if (!host || !shown(host)) {
        if (!idleCleared) { renderer.setClearColor(none, 0); renderer.clear(); idleCleared = true; }
        return;
      }
      if (sizeDirty) { sizeDirty = false; resize(); }
      const full = { left: 0, top: 0, width: vp.w, height: vp.h, right: vp.w, bottom: vp.h };
      rh = host === anchors.hero ? full : offRect;
      rs = host === anchors.story ? full : offRect;
      rb = host === anchors.builder ? full : offRect;
      p = host === anchors.story ? 1 : 0;
    } else {
      if (sizeDirty) { sizeDirty = false; resize(); }
      rh = anchors.hero.getBoundingClientRect();
      rs = anchors.story.getBoundingClientRect();
      rb = anchors.builder.getBoundingClientRect();
      const hc0 = rh.top + rh.height * 0.55, sc0 = rs.top + rs.height * 0.5;
      p = clamp((vp.h / 2 - hc0) / Math.max(1, sc0 - hc0));
    }
    if (reduce) p = p < 0.5 ? 0 : 1;
    const heroVis = visible(rh), storyVis = visible(rs), builderVis = visible(rb);
    const cookieVis = mode === 'inset' ? (heroVis || storyVis) : (p <= 0 && heroVis) || (p >= 1 && storyVis) || (p > 0 && p < 1);
    let panelVis = false;
    for (const pn of panels) { pn.r = mode === 'overlay' ? pn.el.getBoundingClientRect() : null; if (pn.r && visible(pn.r)) panelVis = true; }
    if (!cookieVis && !builderVis && !panelVis) {
      if (!idleCleared) { renderer.setClearColor(none, 0); renderer.clear(); idleCleared = true; }
      return;
    }
    idleCleared = false;

    // the frames and panels painted in the 3D (desktop layout only)
    frame.visible = builderVis && mode === 'overlay';
    if (frame.visible) place(frame, rb, -10);
    for (const pn of panels) {
      if (!pn.r) { pn.m.visible = false; continue; }
      pn.m.visible = visible(pn.r);
      if (pn.m.visible) { place(pn.m, pn.r, -11); pn.m.material.uniforms.uRadius.value = pn.radius; }
    }

    // ── the story: how far through, and which beat ──
    const live = !!storyScene && storyScene.classList.contains('is-live');
    let sp = 0.3; // without the held scene (reduced motion), the chocolate cookie stands for the story
    if (live) {
      const r = storyScene.getBoundingClientRect();
      sp = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
    }
    const inStory = p >= 0.999;
    // the 3D follows the scroll through a short glide (about a third of a second), so a quick flick
    // of the finger still turns into a smooth change from one cookie to the next
    spGlide = spGlide === null || !inStory || !live || reduce ? sp : spGlide + (sp - spGlide) * (1 - Math.exp(-dt * 7));
    sp = spGlide;
    const beat = inStory ? Math.min(BEATS - 1, Math.floor(sp * BEATS)) : -1;
    const narrow = live && inStory && narrowQ.matches;
    placeToppings(sp, inStory, narrow);
    const brk = live && beat === 0 ? smooth(0.025, 0.12, sp) * (1 - smooth(0.155, 0.195, sp)) : 0;
    if (brk !== lastBrk) { cookie.setBreak(brk); lastBrk = brk; }
    const k1 = live && inStory ? smooth(0.8, 0.845, sp) : 0; // the box comes up
    const k2 = live && inStory ? smooth(0.835, 0.89, sp) : 0; // the cookie goes in
    const k3 = live && inStory ? smooth(0.885, 0.94, sp) : 0; // the lid shuts
    const k4 = live && inStory ? smooth(0.93, 0.99, sp) : 0; // the box turns to show its lid
    cookie.dough.color.copy(tint.dough);
    cookie.chunkMat.color.copy(tint.chunk);

    // ── where the cookie is, and how big ──
    const e = easeInOut(p);
    const cx = lerp(rh.left + rh.width / 2, rs.left + rs.width / 2, e);
    const cyWide = lerp(rh.top + rh.height * 0.55, rs.top + rs.height * 0.47, e) + rs.height * 0.07 * k1;
    const heroSize = Math.min(rh.height * 0.56, rh.width * 0.74);
    const storySize = Math.min(rs.height * 0.5, rs.width * (rs.width < 700 ? 0.8 : 0.56));
    let size = lerp(heroSize, storySize, e) * (1 - 0.12 * Math.sin(Math.PI * p)) * lerp(1, 0.6, k1) * (1 - (rs.width < 700 ? 0.46 : 0.16) * brk);
    let cy = cyWide;
    if (narrow) {
      // the content's height and width at this moment, from the measured key moments
      let E = mixExt(EXT.cookie, EXT.broken, brk);
      E = mixExt(E, EXT.open, k1); E = mixExt(E, EXT.shut, k3); E = mixExt(E, EXT.turned, k4);
      readBand(dt);
      const bandH = Math.max(90, band.bottom - band.top);
      const ppu = Math.min((bandH * 0.94) / (E.y1 - E.y0), (rs.width * 0.4) / E.hw); // pixels per unit of the rig
      size = 2 * ppu;
      cy = rs.top + (band.top + band.bottom) / 2 + ((E.y1 + E.y0) / 2) * ppu;
    } else band.on = false;
    const u0 = unitsPerPx(0);
    const bob = reduce ? 0 : Math.sin(t * 1.1) * 0.035 * (1 - k1) * (narrow ? 0.4 : 1);
    cRig.position.set((cx - vp.w / 2) * u0, -(cy - vp.h / 2) * u0 + bob * size * u0, 0);
    cRig.scale.setScalar(Math.max(0.0001, (size * u0) / 2) * Math.max(0.001, arrive.k));
    cRig.visible = cookieVis;

    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;
    const calm = beat === 0 || beat === 4 ? 0.3 : 1;
    cTilt.rotation.x = lerp(0.5, 0.56, e) + (reduce ? 0 : pointer.sy * 0.22 * calm) + Math.sin(Math.PI * p) * 0.3 + 0.32 * k4;
    cTilt.rotation.z = reduce ? 0 : -pointer.sx * 0.1 * calm + Math.sin(Math.PI * p) * 0.12;
    cTilt.rotation.y = -0.55 * k4;
    // turning: slowly by itself in the first screen; in the story it turns with the scroll, square
    // to the camera while it breaks (beat one) and when it goes into the box (beat five)
    if (inStory && !wasInStory) spinBase = Math.round(spin / TAU) * TAU;
    wasInStory = inStory;
    if (!drag.on) {
      if (!inStory) spinTarget += dt * 0.35;
      else spinTarget = spinBase + TAU * 2 * easeInOut(clamp((sp - 0.2) / 0.6));
    }
    spin += (spinTarget - spin) * Math.min(1, dt * 3.2 + (reduce ? 1 : 0));
    cTurn.rotation.y = spin;
    cLift.position.y = -0.6 * k2;
    // a tap squashes it on top of the little settle a topping gives it
    stepFlyers(dt);
    const sy = squash.y * (1 + pop.x);
    cLift.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    const inHero = !inStory && p < 0.05 && cookieVis;
    hit.x = cx; hit.y = cy; hit.r = inHero ? size * 0.6 : 0;
    if (!inHero) flyers.forEach((f) => { f.mesh.visible = false; });
    box.group.visible = k1 > 0.001;
    if (box.group.visible) {
      box.group.position.y = lerp(-5.5, -0.95, easeInOut(k1));
      box.setLid(k3);
    }

    // the soft shadow under the cookie (a 3D contact shadow on the ground) taste-skill-ignore
    const shadeK = (1 - k1) * (inStory || p < 0.05 ? 1 : 0.5);
    cookieShade.visible = cookieVis && shadeK > 0.01;
    if (cookieShade.visible) {
      const uS = unitsPerPx(-9.9);
      cookieShade.material.opacity = 0.32 * shadeK;
      cookieShade.position.set((cx + size * 0.05 - vp.w / 2) * uS, -(cy + size * 0.42 - vp.h / 2) * uS, -9.9);
      cookieShade.scale.set(size * 1.1 * uS, size * 0.3 * uS, 1);
    }

    // chocolate chunks drifting past in the first screen
    const chipK = 1 - smooth(0.0, 0.3, p);
    chips.visible = chipK > 0.01 && cookieVis;
    if (chips.visible) {
      chipState.forEach((c, i) => {
        c.y -= c.v * dt; c.r += c.rv * dt;
        if (c.y < -1.5) { c.y = 2.1; c.x = i % 2 ? 0.95 + Math.random() * 0.95 : -(0.9 + Math.random() * 0.4); }
        const k = smooth(-1.5, -1.1, c.y) * smooth(2.1, 1.7, c.y) * chipK;
        chipDummy.position.set(c.x + Math.sin(t * 0.6 + i) * 0.05, c.y, c.z);
        chipDummy.rotation.set(c.r, c.r * 0.7, i);
        chipDummy.scale.setScalar(Math.max(0.0001, c.s * k));
        chipDummy.updateMatrix();
        chips.setMatrixAt(i, chipDummy.matrix);
      });
      chips.instanceMatrix.needsUpdate = true;
    }

    // the giant words behind the cookie
    words.items.forEach((it, i) => {
      const lo = i / BEATS, hi = (i + 1) / BEATS, f = 0.06;
      let pres = (i === 0 ? 1 : smooth(lo, lo + f, sp)) * (i === BEATS - 1 ? 1 : 1 - smooth(hi - f, hi, sp));
      if (!live || !storyVis) pres = 0;
      it.mesh.visible = pres > 0.002;
      if (!it.mesh.visible) return;
      const bandH = band.on ? band.bottom - band.top : rs.height;
      const wPx = Math.min(rs.width * 0.92, (band.on ? bandH * 0.5 : rs.height * 0.44) * it.aspect);
      const hPx = wPx / it.aspect;
      const dir = sp < (lo + hi) / 2 ? 1 : -1; // in from below, out over the top
      const mid = band.on ? rs.top + (band.top + band.bottom) / 2 : rs.top + rs.height * 0.42;
      const yPx = mid + dir * (1 - pres) * hPx * 0.4;
      const uW = unitsPerPx(-10.5);
      it.mesh.position.set((rs.left + rs.width / 2 - vp.w / 2) * uW, -(yPx - vp.h / 2) * uW, -10.5);
      it.mesh.scale.set(wPx * uW, hPx * uW, 1);
      it.mat.opacity = pres;
    });

    // ── the cup ──
    cupRig.visible = builderVis;
    if (builderVis) {
      if (!cupArrive.done) { cupArrive.done = true; gsap.to(cupArrive, { k: 1, duration: 1.3, ease: 'elastic.out(1, 0.7)' }); }
      const bx = rb.left + rb.width / 2, by = rb.top + rb.height * 0.55;
      const bSize = Math.min(rb.height * 0.5, rb.width * 0.56);
      cupRig.position.set((bx - vp.w / 2) * u0, -(by - vp.h / 2) * u0 + (reduce ? 0 : Math.sin(t * 1.3) * 0.05) * bSize * u0 * 0.06, 0);
      cupRig.scale.setScalar(Math.max(0.0001, (bSize * u0) / 3.05) * Math.max(0.001, cupArrive.k));
      cupTilt.rotation.x = tiltState.x + (reduce ? 0 : pointer.sy * 0.25);
      cupTilt.rotation.z = reduce ? 0 : -pointer.sx * 0.12;
      if (!(drag.on && drag.target === 'cup')) cupTurn.rotation.y += reduce ? 0 : 0.0045;
      sideHolder.position.set(1.25, -1.0, 0.75);
      sideHolder.rotation.set(0.55, t * 0.35, -0.2);
      const uS = unitsPerPx(-9.9);
      cupShade.visible = mode === 'overlay';
      cupShade.material.opacity = 0.26;
      cupShade.position.set((bx + bSize * 0.08 - vp.w / 2) * uS, -(by + bSize * 0.44 - vp.h / 2) * uS, -9.9);
      cupShade.scale.set(bSize * 1.05 * uS, bSize * 0.32 * uS, 1);
      steam.mat.uniforms.uTime.value = t;
      steam.mat.uniforms.uAlpha.value = steamState.a * (reduce ? 0.6 : 1);
      if (vessels.glass.ice && current === 'glass' && !reduce) vessels.glass.ice.children.forEach((c) => { c.rotation.y += 0.003; c.position.x += Math.sin(t + c.userData.phase) * 0.0006; });
    } else cupShade.visible = false;
    const cc = vessels['cold-cup'];
    if (cc.lidMesh) cc.lidMesh.visible = true;
    if (cc.strawMesh) cc.strawMesh.visible = true;

    renderer.setClearColor(none, 0);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    if (!reduce) adapt(t);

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
      sizeDirty = true;
    }
  };

  // ── the story on a narrow screen ──
  // The chips sit at the top of the frame and the caption at its foot, so the cookie and its box are
  // fitted into the space between them, never under the words. Their height and width at the key
  // moments are measured once, in the rig's own units: the cookie with its tallest topping, broken
  // open, the box open with the cookie inside, shut, and turned to show its lid.
  const narrowQ = matchMedia('(max-width: 900px)');
  const EXT = (() => {
    const B = new THREE.Box3(), T = new THREE.Box3();
    const keep = { rp: cRig.position.clone(), rsc: cRig.scale.clone(), tilt: cTilt.rotation.clone(), ly: cLift.position.y, ls: cLift.scale.clone(), turn: cTurn.rotation.y, bv: box.group.visible, by: box.group.position.y };
    const topsKeep = Object.entries(tops).map(([k, m]) => [k, m.visible, m.position.clone(), m.rotation.clone(), m.scale.clone()]);
    cRig.position.set(0, 0, 0); cRig.scale.setScalar(1); cLift.scale.setScalar(1); cTurn.rotation.y = 0;
    const measure = () => {
      cRig.updateMatrixWorld(true);
      B.makeEmpty();
      for (const o of [cookie.root, box.group]) o.traverseVisible((m) => {
        if (!m.isMesh || !m.geometry) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        T.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
        B.union(T);
      });
      return { y0: B.min.y, y1: B.max.y, hw: Math.max(-B.min.x, B.max.x) };
    };
    const pose = ({ tiltX = 0.56, tiltY = 0, lift = 0, top = null, boxY = null, lid = 0, brk = 0 }) => {
      cTilt.rotation.set(tiltX, tiltY, 0);
      cLift.position.y = lift;
      for (const [k, m] of Object.entries(tops)) { m.visible = k === top; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); }
      box.group.visible = boxY !== null;
      if (boxY !== null) { box.group.position.y = boxY; box.setLid(lid); }
      cookie.setBreak(brk);
      return measure();
    };
    const both = (a, b) => ({ y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), hw: Math.max(a.hw, b.hw) });
    let plain = pose({});
    for (const k of Object.keys(tops)) plain = both(plain, pose({ top: k }));
    const out = {
      cookie: plain,
      broken: both(plain, pose({ brk: 1 })),
      open: pose({ top: 'velvet', lift: -0.6, boxY: -0.95, lid: 0 }),
      shut: pose({ top: 'velvet', lift: -0.6, boxY: -0.95, lid: 1 }),
      turned: pose({ tiltX: 0.88, tiltY: -0.55, top: 'velvet', lift: -0.6, boxY: -0.95, lid: 1 })
    };
    cRig.position.copy(keep.rp); cRig.scale.copy(keep.rsc); cTilt.rotation.copy(keep.tilt);
    cLift.position.y = keep.ly; cLift.scale.copy(keep.ls); cTurn.rotation.y = keep.turn;
    box.group.visible = keep.bv; box.group.position.y = keep.by; box.setLid(0);
    for (const [k, v, ps, r, sc] of topsKeep) { const m = tops[k]; m.visible = v; m.position.copy(ps); m.rotation.copy(r); m.scale.copy(sc); }
    cookie.setBreak(0);
    return out;
  })();
  const mixExt = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : { y0: lerp(a.y0, b.y0, k), y1: lerp(a.y1, b.y1, k), hw: lerp(a.hw, b.hw, k) });
  // the free band of the frame, in canvas pixels: under the chips, over the tallest caption (which
  // rises when the order bar is showing). It glides to a new size instead of jumping.
  const beatsEl = storyScene?.querySelector('.story__beats');
  const stepEls = storyScene ? [...storyScene.querySelectorAll('.story__step')] : [];
  const band = { top: 0, bottom: 0, on: false };
  const readBand = (dt) => {
    const c = canvas.getBoundingClientRect();
    const top = (beatsEl ? beatsEl.getBoundingClientRect().bottom - c.top : 120) + 14;
    let bottom = c.height - 20;
    for (const el of stepEls) { const r = el.getBoundingClientRect(); if (r.height) bottom = Math.min(bottom, r.top - c.top - 18); }
    if (!band.on) { band.top = top; band.bottom = bottom; band.on = true; return; }
    const k = 1 - Math.exp(-dt * 8);
    band.top += (top - band.top) * k;
    band.bottom += (bottom - band.bottom) * k;
  };

  // Before the first frame: every look compiled (in parallel where the browser can) and every
  // picture sent to the graphics card. three does both the first time a thing is drawn, so a
  // topping, a giant word, the box or a drink would otherwise stall the page the moment it appears.
  const compile = (sc) => (renderer.compileAsync ? renderer.compileAsync(sc, camera) : Promise.resolve(renderer.compile(sc, camera)));
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  cookie.setBreak(0.5);
  // the pictures go up one or two at a time while the page has nothing else to do, so the
  // uploads never add up to one long pause either
  const upload = () => {
    const queue = new Set();
    const add = (v) => { if (v && v.isTexture && !v.isRenderTargetTexture) queue.add(v); };
    scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        for (const k of Object.keys(m)) add(m[k]);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) add(u && u.value);
      }
    });
    const list = [...queue];
    const idle = window.requestIdleCallback || ((fn) => setTimeout(() => fn({ timeRemaining: () => 8 }), 60));
    const next = (deadline) => {
      do {
        const tex = list.shift();
        if (!tex) return;
        try { renderer.initTexture(tex); } catch (e) { /* it goes up when first drawn, then */ }
      } while (deadline.timeRemaining() > 8);
      idle(next, { timeout: 800 });
    };
    idle(next, { timeout: 800 });
  };
  compile(scene).catch(() => {}).finally(() => {
    hidden.forEach((o) => { o.visible = false; });
    cookie.setBreak(0);
    gsap.ticker.add(tick);
    upload();
  });

  return { renderer, scene };
}
