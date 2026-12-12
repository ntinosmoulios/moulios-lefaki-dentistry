import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { STADIUMS } from './data.js';
import { buildStadium } from './stadium.js';
import { buildCity } from './city.js';
import { damp } from './geo.js';
import { FONT_COND } from './textures.js';
import { DemoProvider } from './tickets.js';
import { buildMap } from './mapview.js';
import { FIXTURES, OTHER, VENUES } from './venues.js';

const $ = (id) => document.getElementById(id);
const isMobile = matchMedia('(max-width: 900px)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const UP = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- renderer
// Resolution is what costs the most here (bloom + MSAA on a retina screen),
// so it starts modest and adapts to the frame rate the device really gets.
const canvas = $('gl');
// Phones skip post-processing entirely: one pass straight to the screen with
// native antialiasing. Desktops keep a light half-resolution bloom.
const usePost = !isMobile;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !usePost, powerPreference: 'high-performance' });
const DPR_MAX = Math.min(window.devicePixelRatio, isMobile ? 1.3 : 1.5);
const DPR_MIN = isMobile ? 0.7 : 0.85;
let dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // the stadium never moves: render shadows once
window.__maxTex = isMobile ? 2048 : Math.min(4096, renderer.capabilities.maxTextureSize);

const scene = new THREE.Scene();
const FOG = new THREE.Fog('#0a0b11', 520, 2300);
scene.fog = FOG;
scene.background = new THREE.Color('#0a0b11');

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1.5, 9000);

const rt = new THREE.WebGLRenderTarget(usePost ? innerWidth * dpr : 1, usePost ? innerHeight * dpr : 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(dpr);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.45, 0.5, 0.95);
const bloomSetSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => bloomSetSize(Math.ceil(w / 2), Math.ceil(h / 2)); // bloom at half resolution
composer.addPass(bloom);
composer.addPass(new OutputPass());

function applyDpr(v) {
  dpr = v;
  renderer.setPixelRatio(dpr);
  if (usePost) { composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); }
}

// ---------------------------------------------------------------- lights
scene.add(new THREE.HemisphereLight('#9fb0e6', '#2a211c', 0.5));
const key = new THREE.DirectionalLight('#fff1df', 1.9);
key.position.set(40, 220, 70);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.05;
scene.add(key, key.target);
for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
  const l = new THREE.DirectionalLight('#ffeedd', 0.5);
  l.position.set(-x * 80, 60, -z * 80);
  l.target.position.set(x * 60, 0, z * 60);
  scene.add(l, l.target);
}

// ---------------------------------------------------------------- controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.rotateSpeed = 0.5;
controls.zoomSpeed = 0.7;
controls.enablePan = false;
controls.autoRotateSpeed = 0.3;

// ---------------------------------------------------------------- state
const S = {
  idx: 0, cfg: null, stadium: null, city: null, provider: null,
  view: 'map', // map | stadium
  mode: 'intro', // intro | overview | section | seat
  section: null, seat: null, hover: null, hoverSeat: null, group: null,
  priceMap: false, drawer: false, crowd: false, qty: 1, qtyWanted: 1,
  find: { qty: 2, max: 0, pref: 'center' },
  hold: null,
  lastInteract: 0,
};
const lookTarget = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(9, 9);
let pointerDirty = false;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (v) => '€' + v.toLocaleString('el-GR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------------------------------------------------------------- club switcher
const clubsEl = $('clubs');
STADIUMS.forEach((s, i) => {
  const b = document.createElement('button');
  b.innerHTML = `<span class="dot" style="background:${s.accent}"></span>${s.club}`;
  b.onclick = () => switchStadium(i);
  clubsEl.appendChild(b);
});
function placePill() {
  const btn = clubsEl.querySelectorAll('button')[S.idx];
  const pill = $('pill');
  pill.style.left = btn.offsetLeft + 'px';
  pill.style.width = btn.offsetWidth + 'px';
  clubsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === S.idx));
}
function setTheme(cfg) {
  const root = document.documentElement.style;
  root.setProperty('--accent', cfg.accent);
  const c = new THREE.Color(cfg.accent);
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  root.setProperty('--accent-ink', lum > 0.35 ? '#111' : '#fff');
  $('venue').textContent = cfg.venue;
  $('venueSub').textContent = `${cfg.venueGreek} · ${cfg.area}`;
  $('home').textContent = cfg.match.home;
  $('away').textContent = cfg.match.away;
  $('hBar').style.background = cfg.match.homeColor;
  $('aBar').style.background = cfg.match.awayColor;
  $('when').textContent = `${cfg.match.date} · ${cfg.match.time} · Super League, ${cfg.match.round}η αγωνιστική`;
  $('ultrasPref').textContent = cfg.ultrasLabel || cfg.sides[cfg.ultras];
  $('reqNote').textContent = cfg.requirement || '';
  document.title = `Εισιτήρια · ${cfg.club} – ${cfg.venueGreek} (concept)`;
  placePill();
}

// ---------------------------------------------------------------- build / switch
async function loadStadium(i) {
  const cfg = STADIUMS[i];
  S.idx = i; S.cfg = cfg;
  $('loadName').textContent = cfg.venue;
  $('loadSub').textContent = `${cfg.venueGreek} · ${cfg.capacity.toLocaleString('el-GR')} θέσεις`;
  setTheme(cfg);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (S.stadium) { scene.remove(S.stadium.group); S.stadium.dispose(); }
  if (S.city) { scene.remove(S.city.group); S.city.dispose(); }
  S.stadium = buildStadium(cfg);
  S.city = buildCity(cfg, S.stadium, FOG);
  S.provider = new DemoProvider(S.stadium, cfg);
  scene.add(S.city.group, S.stadium.group);
  const ext = cfg.bowl.hx + S.stadium.dOut + 10;
  const sc = key.shadow.camera;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 50; sc.far = 400;
  sc.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
  S.section = null; S.seat = null; S.hover = null; S.hoverSeat = null; S.group = null;
  S.stadium.crowd.visible = S.crowd;
  const prices = S.stadium.sections.map((s) => s.maxPrice);
  S.find.max = Math.max(...prices);
  setupFinder();
  buildList();
  updatePriceLegend();
  applyPriceMap();
  renderer.compile(scene, camera);
}

let switching = false;
async function switchStadium(i) {
  if (switching || i === S.idx) return;
  switching = true;
  closeSheet(); toggleFinder(false);
  $('fade').classList.remove('hide');
  await wait(450);
  await loadStadium(i);
  startIntro();
  $('fade').classList.add('hide');
  switching = false;
}

// ---------------------------------------------------------------- camera flights
// Two kinds of move:
//  * orbit: the camera circles a moving point of interest, zooming in log
//    space. Used between the aerial view and the stands, it reads like a
//    drone shot and never whips the view around.
//  * path: arc-length-even cubic curve with the head turning at the right
//    moment (look at the seat while approaching, then turn to the pitch).
// Progress runs on wall-clock time so a slow frame never stretches a move.
let flight = null;
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (t, a, b) => { const x = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const _m = new THREE.Matrix4();
function quatLookAt(pos, target, out = new THREE.Quaternion()) {
  _m.lookAt(pos, target, UP);
  return out.setFromRotationMatrix(_m);
}
function beginFlight(f) {
  controls.enabled = false; controls.autoRotate = false;
  f.start = performance.now();
  f.duration = reduceMotion ? 1 : f.duration * 1000 * (window.__slowmo || 1);
  flight = f;
}
function flyOrbit(toPos, toTarget, { duration = 2.2, phiLate = 1, onDone } = {}) {
  const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(lookTarget));
  const s1 = new THREE.Spherical().setFromVector3(toPos.clone().sub(toTarget));
  let dth = s1.theta - s0.theta;
  dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  beginFlight({ kind: 'orbit', t0: lookTarget.clone(), t1: toTarget.clone(), s0, s1, dth, duration, phiLate, onDone, toPos: toPos.clone() });
}
function flyPath(toPos, toTarget, { duration = 1.8, c1, c2, turn = 'track', onDone } = {}) {
  const p0 = camera.position.clone(), p1 = toPos.clone();
  c1 = c1 || p0.clone().lerp(p1, 1 / 3);
  c2 = c2 || p0.clone().lerp(p1, 2 / 3);
  const pts = [], cum = [0];
  const P = (t, out = new THREE.Vector3()) => {
    const u = 1 - t;
    return out.set(0, 0, 0)
      .addScaledVector(p0, u * u * u).addScaledVector(c1, 3 * u * u * t)
      .addScaledVector(c2, 3 * u * t * t).addScaledVector(p1, t * t * t);
  };
  for (let k = 0; k <= 64; k++) { pts.push(P(k / 64)); if (k) cum.push(cum[k - 1] + pts[k].distanceTo(pts[k - 1])); }
  beginFlight({
    kind: 'path', pts, cum, len: cum[64], t0: lookTarget.clone(), t1: toTarget.clone(),
    q0: camera.quaternion.clone(), q1: quatLookAt(p1, toTarget), turn, duration, onDone, toPos: p1,
  });
}
const _qa = new THREE.Quaternion();
function stepFlight(now) {
  const f = flight;
  const u = Math.min(1, (now - f.start) / f.duration);
  const e = easeIO(u);
  if (f.kind === 'orbit') {
    lookTarget.lerpVectors(f.t0, f.t1, e);
    const r = Math.exp(THREE.MathUtils.lerp(Math.log(f.s0.radius), Math.log(f.s1.radius), e));
    const pe = f.phiLate >= 1 ? Math.pow(e, f.phiLate) : 1 - Math.pow(1 - e, 1 / f.phiLate);
    const phi = THREE.MathUtils.lerp(f.s0.phi, f.s1.phi, pe);
    camera.position.setFromSphericalCoords(r, phi, f.s0.theta + f.dth * e).add(lookTarget);
    camera.lookAt(lookTarget);
  } else {
    const target = e * f.len;
    let k = 1; while (k < 64 && f.cum[k] < target) k++;
    const a = f.cum[k - 1], b = f.cum[k];
    camera.position.lerpVectors(f.pts[k - 1], f.pts[k], b > a ? (target - a) / (b - a) : 0);
    if (f.turn === 'late') {
      quatLookAt(camera.position, f.t0, _qa);
      camera.quaternion.slerpQuaternions(_qa, f.q1, smooth(u, 0.32, 1));
    } else if (f.turn === 'early') {
      quatLookAt(camera.position, f.t1, _qa);
      camera.quaternion.slerpQuaternions(f.q0, _qa, smooth(u, 0, 0.55));
    } else {
      lookTarget.lerpVectors(f.t0, f.t1, e);
      camera.lookAt(lookTarget);
    }
    if (f.turn !== 'track') lookTarget.lerpVectors(f.t0, f.t1, e);
  }
  if (u >= 1) {
    camera.position.copy(f.toPos);
    lookTarget.copy(f.t1);
    camera.lookAt(lookTarget);
    flight = null;
    f.onDone && f.onDone();
  }
}

function overviewPose() {
  const cfg = S.cfg;
  const r = Math.max(cfg.bowl.hx, cfg.bowl.hz * 1.4) * (camera.aspect < 0.8 ? 6.6 : isMobile ? 5.2 : 4.2);
  return { pos: new THREE.Vector3(r * 0.42, r * 0.78, r * 0.72), target: new THREE.Vector3(0, 4, 0) };
}
function setOverviewControls() {
  controls.target.copy(lookTarget);
  controls.minDistance = 140; controls.maxDistance = 900;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = 1.32;
  controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
  controls.enabled = true; controls.update();
}

function startIntro() {
  S.mode = 'intro';
  const o = overviewPose();
  lookTarget.set(0, 0, 0);
  camera.position.copy(o.pos).multiplyScalar(2.4).applyAxisAngle(UP, -0.9);
  camera.lookAt(lookTarget);
  flyOrbit(o.pos, o.target, {
    duration: 3.4,
    onDone: () => { S.mode = 'overview'; setOverviewControls(); S.lastInteract = performance.now() - 4000; renderUI(); },
  });
  renderUI();
}

function clearGroup() {
  const g = S.group; S.group = null;
  if (g) g.forEach(paintSeat);
}

function enterOverview() {
  if (S.section) setSectionHighlight(S.section, false);
  const prevSeat = S.seat;
  S.mode = 'overview'; S.section = null; S.seat = null; S.hoverSeat = null;
  if (prevSeat) paintSeat(prevSeat);
  clearGroup();
  const o = overviewPose();
  const dir = camera.position.clone().setY(0);
  if (dir.lengthSq() < 1) dir.set(o.pos.x, 0, o.pos.z);
  dir.normalize();
  const flat = Math.hypot(o.pos.x, o.pos.z);
  const pos = new THREE.Vector3(dir.x * flat, o.pos.y, dir.z * flat);
  flyOrbit(pos, o.target, { duration: 2.3, phiLate: 0.55, onDone: setOverviewControls });
  renderUI();
}

function sectionPose(s) {
  const t = S.stadium.tiers[s.tier];
  const dist = (t.dBack - t.d0) * 1.2 + (camera.aspect < 0.8 ? 52 : isMobile ? 44 : 30);
  const pos = s.center.clone().addScaledVector(s.normal, -dist);
  pos.y = s.center.y + 5 + s.tier * 2;
  return { pos, target: s.center.clone().add(new THREE.Vector3(0, -0.5, 0)) };
}
function setSectionControls() {
  controls.target.copy(lookTarget);
  const off = camera.position.clone().sub(lookTarget);
  const az = Math.atan2(off.x, off.z);
  controls.minAzimuthAngle = az - 0.7; controls.maxAzimuthAngle = az + 0.7;
  controls.minPolarAngle = 0.6; controls.maxPolarAngle = 1.6;
  controls.minDistance = 14; controls.maxDistance = off.length() * 1.5;
  controls.enabled = true; controls.update();
}

function enterSection(s) {
  const prev = S.mode;
  const prevSeat = S.seat;
  if (S.section && S.section !== s) setSectionHighlight(S.section, false);
  S.mode = 'section'; S.section = s; S.seat = null; S.hoverSeat = null;
  clearGroup();
  if (prevSeat) paintSeat(prevSeat);
  setSectionHighlight(s, true);
  const { pos, target } = sectionPose(s);
  if (prev === 'seat') {
    flyPath(pos, target, {
      duration: 1.6, turn: 'early', onDone: setSectionControls,
      c1: camera.position.clone().add(new THREE.Vector3(0, 2.5, 0)),
      c2: pos.clone().add(new THREE.Vector3(0, 3, 0)),
    });
  } else {
    flyOrbit(pos, target, { duration: prev === 'section' ? 1.8 : 2.5, phiLate: prev === 'section' ? 1 : 1.7, onDone: setSectionControls });
  }
  renderUI();
}

const look = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, base: new THREE.Vector3() };
function enterSeat(seat, group = null) {
  if (!seat || !seat.free) return;
  const from = S.mode;
  if (S.section !== seat.section) {
    if (S.section) setSectionHighlight(S.section, false);
    S.section = seat.section;
  }
  const prevSeat = S.seat;
  clearGroup();
  S.mode = 'seat'; S.seat = seat; S.hoverSeat = null; S.group = group;
  if (prevSeat && prevSeat !== seat) paintSeat(prevSeat);
  seat.section.seats.forEach(paintSeat);
  const eye = new THREE.Vector3(seat.x - seat.nx * 0.08, seat.y + 1.18, seat.z - seat.nz * 0.08);
  const target = new THREE.Vector3(seat.x * 0.1, 1.5, seat.z * 0.1);
  look.yaw = look.tyaw = 0; look.pitch = look.tpitch = 0;
  const done = () => { look.base.copy(target); };
  if (from === 'seat' && prevSeat && prevSeat.section === seat.section) {
    flyPath(eye, target, {
      duration: 0.85, turn: 'track', onDone: done,
      c1: camera.position.clone().lerp(eye, 0.3).add(new THREE.Vector3(0, 0.35, 0)),
      c2: camera.position.clone().lerp(eye, 0.7).add(new THREE.Vector3(0, 0.35, 0)),
    });
  } else if (from === 'section') {
    const n = new THREE.Vector3(seat.nx, 0, seat.nz);
    flyPath(eye, target, {
      duration: 2.0, turn: 'late', onDone: done,
      c1: camera.position.clone().lerp(eye, 0.4).add(new THREE.Vector3(0, 6, 0)),
      c2: eye.clone().add(new THREE.Vector3(0, 3, 0)).addScaledVector(n, 2),
    });
  } else {
    // from the aerial view or another section: orbit down to the seat
    flyOrbit(eye, target, { duration: 2.6, phiLate: 1.7, onDone: done });
  }
  renderUI();
}

// ---------------------------------------------------------------- seat colouring
const tmpC = new THREE.Color();
const WHITE = new THREE.Color('#ffffff');
const accentCol = () => new THREE.Color(S.cfg.accent === '#ffffff' ? '#7fd6ff' : S.cfg.accent);
function paintSeat(seat) {
  const mesh = S.stadium.seatMesh;
  const inSection = S.section && seat.section === S.section && S.mode === 'section';
  if (S.seat === seat || (S.group && S.group.includes(seat))) tmpC.copy(accentCol()).multiplyScalar(3);
  else if (S.hoverSeat === seat) tmpC.set('#ffffff').multiplyScalar(seat.free ? 2.6 : 0.9);
  else if (inSection) {
    if (seat.free) tmpC.copy(seat.color).lerp(WHITE, 0.6).multiplyScalar(1.7);
    else tmpC.copy(seat.color).multiplyScalar(0.32);
  } else tmpC.copy(seat.color);
  mesh.setColorAt(seat.index, tmpC);
  mesh.instanceColor.needsUpdate = true;
}
function setSectionHighlight(s, on) {
  const keepSection = S.section;
  if (!on) S.section = null;
  s.seats.forEach(paintSeat);
  S.section = keepSection;
}

// ---------------------------------------------------------------- price map
function priceRange() {
  const secs = S.stadium.sections;
  return [Math.min(...secs.map((s) => s.minPrice)), Math.max(...secs.map((s) => s.maxPrice))];
}
function priceColor(p, out) {
  const [lo, hi] = priceRange();
  return out.setHSL(0.36 - ((p - lo) / Math.max(1, hi - lo)) * 0.36, 0.85, 0.55);
}
function applyPriceMap() {
  if (!S.stadium) return;
  const accent = new THREE.Color(S.cfg.accent === '#ffffff' ? '#9fd8ff' : S.cfg.accent);
  for (const s of S.stadium.sections) {
    if (S.priceMap) priceColor(s.minPrice, s.mesh.material.color); else s.mesh.material.color.copy(accent);
  }
  $('priceBtn').classList.toggle('on', S.priceMap);
  $('legend').style.display = S.priceMap && S.mode === 'overview' ? 'flex' : 'none';
}
function updatePriceLegend() {
  const [lo, hi] = priceRange();
  $('lmin').textContent = `€${lo}`; $('lmax').textContent = `€${hi}`;
  $('lgrad').style.background = 'linear-gradient(90deg, hsl(130,85%,55%), hsl(65,85%,55%), hsl(0,85%,55%))';
}

// ---------------------------------------------------------------- sections list
function buildList() {
  const list = $('list');
  list.innerHTML = '';
  const groups = new Map();
  for (const s of S.stadium.sections) {
    if (!groups.has(s.stand)) groups.set(s.stand, []);
    groups.get(s.stand).push(s);
  }
  let total = 0;
  for (const [name, secs] of groups) {
    const h = document.createElement('div'); h.className = 'grp'; h.textContent = name; list.appendChild(h);
    for (const s of secs) {
      total += s.free;
      const b = document.createElement('button');
      b.className = 'it' + (s.free ? '' : ' sold');
      const sub = s.away ? 'Φιλοξενούμενοι' : `${s.free} διαθέσιμες από ${s.seats.length}`;
      const pct = Math.round((s.free / Math.max(1, s.seats.length)) * 100);
      b.innerHTML = `<b>${s.id}</b><span>${s.tierName}<small>${s.gateName ? '«' + s.gateName + '» · ' : ''}${sub}</small><span class="bar"><i style="width:${Math.max(3, pct)}%"></i></span></span><span class="p">€${s.minPrice}</span>`;
      b.onmouseenter = () => { S.listHover = s; };
      b.onmouseleave = () => { if (S.listHover === s) S.listHover = null; };
      b.onclick = () => { if (s.free && !flight) { if (isMobile) toggleDrawer(false); enterSection(s); } };
      list.appendChild(b);
    }
  }
  $('drawerTitle').textContent = S.cfg.sectionWord ? 'Θύρες' : 'Διαθέσιμα τμήματα';
  $('drawerCount').textContent = `${total.toLocaleString('el-GR')} θέσεις`;
}
function toggleDrawer(v = !S.drawer) {
  S.drawer = v;
  if (v) toggleFinder(false);
  $('drawer').classList.toggle('open', v);
  $('listBtn').classList.toggle('on', v);
}

// ---------------------------------------------------------------- best-seat finder
function setupFinder() {
  const [lo, hi] = priceRange();
  const r = $('fMax');
  r.min = lo; r.max = hi; r.step = 5; r.value = hi;
  S.find.max = hi;
  $('fMaxV').textContent = `€${hi}`;
  $('fQty').textContent = S.find.qty;
  $('fRes').innerHTML = '';
}
function toggleFinder(v = !$('finder').classList.contains('open')) {
  $('finder').classList.toggle('open', v);
  $('findBtn').classList.toggle('on', v);
  if (v) { toggleDrawer(false); runFinder(); }
}
let finderTimer = 0;
async function runFinder() {
  const res = await S.provider.bestAvailable({ qty: S.find.qty, maxPrice: S.find.max, pref: S.find.pref });
  const box = $('fRes');
  if (!res.length) { box.innerHTML = '<p class="empty">Δεν βρέθηκαν συνεχόμενες θέσεις με αυτά τα κριτήρια.</p>'; return; }
  box.innerHTML = '';
  res.forEach((r, i) => {
    const b = document.createElement('button');
    b.className = 'pick';
    const nums = r.seats.length > 1 ? `${r.seats[0].num}–${r.seats[r.seats.length - 1].num}` : r.seats[0].num;
    b.innerHTML = `<span class="rank">${i + 1}</span><span class="pm"><b>${word()} ${r.section.id} · Σειρά ${r.row}</b><small>${r.section.stand} · ${r.section.tierName} · θέσεις ${nums}</small></span><span class="pp">€${r.price}<small>/θέση</small></span>`;
    b.onmouseenter = () => { S.listHover = r.section; };
    b.onmouseleave = () => { if (S.listHover === r.section) S.listHover = null; };
    b.onclick = () => { if (flight) return; toggleFinder(false); S.listHover = null; enterSeat(r.seats[0], r.seats); };
    box.appendChild(b);
  });
}
$('findBtn').onclick = () => toggleFinder();
$('fPlus').onclick = () => { S.find.qty = Math.min(6, S.find.qty + 1); $('fQty').textContent = S.find.qty; runFinder(); };
$('fMinus').onclick = () => { S.find.qty = Math.max(1, S.find.qty - 1); $('fQty').textContent = S.find.qty; runFinder(); };
$('fMax').oninput = (e) => {
  S.find.max = +e.target.value; $('fMaxV').textContent = `€${S.find.max}`;
  clearTimeout(finderTimer); finderTimer = setTimeout(runFinder, 120);
};
$('fPref').querySelectorAll('button').forEach((b) => {
  b.onclick = () => {
    S.find.pref = b.dataset.p;
    $('fPref').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    runFinder();
  };
});

// ---------------------------------------------------------------- UI text
const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg>';
let lastHeadline = '';
function setHeadline(num, stand, sub) {
  const k = num + '|' + stand + '|' + sub;
  if (k === lastHeadline) return;
  lastHeadline = k;
  const el = $('headline');
  el.classList.add('out');
  clearTimeout(setHeadline.t);
  setHeadline.t = setTimeout(() => {
    $('num').textContent = num; $('stand').innerHTML = stand; $('sub').textContent = sub;
    el.classList.remove('out');
  }, 140);
}
const freeLine = (s) => (s.away ? 'Θύρα φιλοξενούμενων · όχι προς πώληση' : s.free ? `${s.free} θέσεις διαθέσιμες από €${s.minPrice}` : 'Εξαντλήθηκε');
const word = () => S.cfg.sectionWord || 'Τμήμα';
const standLine = (s) => `${s.stand}${s.gateName ? ` <em>·</em> «${s.gateName}»` : ''} <em>·</em> ${s.tierName}`;
const tagExtra = (s) => (s.away ? 'Φιλοξενούμενοι' : s.free ? `${s.free} θέσεις από <strong>€${s.minPrice}</strong>${s.vip ? ' · VIP' : ''}` : 'Εξαντλήθηκε');

function seatFacts(st) {
  const D = Math.hypot(st.x, st.z);
  const gates = S.stadium.gates;
  let g = gates[0], gd = Infinity;
  for (const x of gates) { const d = Math.hypot(x.x - st.x, x.z - st.z); if (d < gd) { gd = d; g = x; } }
  const covered = st.d >= S.stadium.roofInner;
  const ang = Math.round((Math.atan2(st.y + 1.2, D) * 180) / Math.PI);
  return [
    ...(st.vip ? ['VIP · πρόσβαση στο lounge'] : []),
    ...(st.restricted ? ['Περιορισμένη θέα · γιγαντοοθόνη'] : []),
    `${Math.round(D)} μ από τη σέντρα`,
    `Κλίση θέας ${ang}°`,
    covered ? 'Κάτω από στέγαστρο' : 'Ανοιχτή θέση',
    S.cfg.gates ? `Είσοδος από Θύρα ${st.section.id}` : `Είσοδος: ${g.name}`,
  ];
}

function renderUI() {
  const cfg = S.cfg; const crumbs = $('crumbs');
  crumbs.innerHTML = '';
  const crumb = (label, fn) => { const b = document.createElement('button'); b.className = 'crumb'; b.innerHTML = ICON_BACK + label; b.onclick = () => { if (!flight) fn(); }; crumbs.appendChild(b); };
  const m = S.mode;
  document.body.dataset.mode = m;
  $('legend').style.display = S.priceMap && m === 'overview' ? 'flex' : 'none';
  $('facts').innerHTML = '';
  if (m === 'overview' || m === 'intro') {
    const free = S.stadium.sections.reduce((a, s) => a + s.free, 0);
    const minP = Math.min(...S.stadium.sections.filter((s) => s.free).map((s) => s.minPrice));
    const h = S.hover;
    if (h) setHeadline(h.id, standLine(h), freeLine(h));
    else setHeadline(cfg.capacity.toLocaleString('el-GR'), `${cfg.venueGreek} <em>·</em> χωρητικότητα`, `${free.toLocaleString('el-GR')} διαθέσιμες θέσεις · από €${minP}`);
    $('hint').textContent = isMobile ? '' : 'Διάλεξε τμήμα στο γήπεδο, ή άφησέ μας να βρούμε τις καλύτερες θέσεις.';
    $('viewNote').textContent = '';
  } else if (m === 'section') {
    const s = S.section;
    crumb(S.cfg.sectionWord ? 'Όλες οι θύρες' : 'Όλα τα τμήματα', () => enterOverview());
    const hs = S.hoverSeat;
    if (hs) setHeadline(s.id, standLine(s), `Σειρά ${hs.row} · Θέση ${hs.num} · ${hs.free ? '€' + hs.price : 'μη διαθέσιμη'}`);
    else setHeadline(s.id, standLine(s), freeLine(s));
    $('hint').textContent = isMobile ? '' : 'Οι φωτεινές θέσεις είναι διαθέσιμες. Πάτα σε μία για να δεις τη θέα από εκεί.';
    $('viewNote').textContent = '';
  } else if (m === 'seat') {
    const s = S.section, st = S.seat;
    crumb(S.cfg.sectionWord ? 'Όλες οι θύρες' : 'Όλα τα τμήματα', () => enterOverview());
    crumb(`${word()} ${s.id}`, () => enterSection(s));
    const g = S.group;
    const seatsTxt = g && g.length > 1 ? `Θέσεις ${g[0].num}–${g[g.length - 1].num}` : `Θέση ${st.num}`;
    setHeadline(s.id, `Σειρά ${st.row} <em>·</em> ${seatsTxt}`, `${s.gateName ? '«' + s.gateName + '» · ' : ''}${s.stand} · ${s.tierName}`);
    $('hint').textContent = isMobile ? '' : 'Σύρε για να κοιτάξεις γύρω · ← → επόμενη διαθέσιμη θέση';
    $('viewNote').textContent = `Θέα από σειρά ${st.row}, θέση ${st.num}`;
    const total = g && g.length > 1 ? g.reduce((a, x) => a + x.price, 0) : st.price;
    $('buyPrice').textContent = `€${total}`;
    $('facts').innerHTML = seatFacts(st).map((f) => `<span>${f}</span>`).join('');
  }
}

// ---------------------------------------------------------------- hover tag
const tag = $('tag');
const _p = new THREE.Vector3();
function showTag(worldPos, title, line, extra) {
  _p.copy(worldPos).project(camera);
  if (_p.z > 1) { tag.classList.remove('show'); return; }
  const x = (_p.x * 0.5 + 0.5) * innerWidth, y = (-_p.y * 0.5 + 0.5) * innerHeight - 12;
  tag.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
  if (tag.dataset.k !== title + line + extra) {
    tag.dataset.k = title + line + extra;
    tag.children[0].textContent = title;
    tag.children[1].textContent = line;
    tag.children[2].innerHTML = extra;
  }
  tag.classList.add('show');
}

// ---------------------------------------------------------------- picking
let hitMeshes = [];
function pick() {
  raycaster.setFromCamera(pointer, camera);
  if (hitMeshes.length !== S.stadium.sections.length) hitMeshes = S.stadium.sections.map((s) => s.mesh);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  return hits[0] || null;
}
function nearestSeat(section, p) {
  let best = null, bd = 2.2;
  for (const s of section.seats) {
    const d = (s.x - p.x) ** 2 + ((s.y + 0.6) - p.y) ** 2 * 0.6 + (s.z - p.z) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function updateHover() {
  if (!pointerDirty || flight || S.mode === 'seat' || S.mode === 'intro') return;
  pointerDirty = false;
  const hit = pick();
  let hs = hit ? hit.object.userData.section : null;
  if (S.mode === 'section' && hs === S.section) {
    const seat = nearestSeat(hs, hit.point);
    if (seat !== S.hoverSeat) {
      const prev = S.hoverSeat; S.hoverSeat = seat;
      if (prev) paintSeat(prev);
      if (seat) paintSeat(seat);
      renderUI();
    }
    hs = null;
  } else if (S.hoverSeat) {
    const prev = S.hoverSeat; S.hoverSeat = null; paintSeat(prev); renderUI();
  }
  if (hs !== S.hover) { S.hover = hs; if (S.mode === 'overview') renderUI(); }
  canvas.style.cursor = (S.hover && S.hover.free) || (S.hoverSeat && S.hoverSeat.free) ? 'pointer' : '';
}
function onClick() {
  if (flight || S.mode === 'intro') return;
  if (S.mode === 'overview') {
    if (S.hover && S.hover.free) enterSection(S.hover);
  } else if (S.mode === 'section') {
    if (S.hoverSeat && S.hoverSeat.free) enterSeat(S.hoverSeat);
    else if (S.hover && S.hover.free && S.hover !== S.section) enterSection(S.hover);
  }
}

let down = null;
const touched = () => { S.lastInteract = performance.now(); controls.autoRotate = false; };
canvas.addEventListener('pointerdown', (e) => {
  if (S.view !== 'stadium') { touched(); return; }
  down = { x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, ly: e.clientY };
  touched();
  if (S.mode === 'seat') canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (S.view !== 'stadium') return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  pointerDirty = true;
  if (down) touched();
  if (down && S.mode === 'seat' && !flight) {
    look.tyaw = THREE.MathUtils.clamp(look.tyaw - (e.clientX - down.lx) * 0.0035, -1.1, 1.1);
    look.tpitch = THREE.MathUtils.clamp(look.tpitch + (e.clientY - down.ly) * 0.0028, -0.45, 0.35);
    down.lx = e.clientX; down.ly = e.clientY;
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!down || S.view !== 'stadium') { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 7 && performance.now() - down.t < 600) {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    pointerDirty = true; updateHover(); onClick();
  }
  down = null;
});
canvas.addEventListener('pointerleave', () => { pointer.set(9, 9); pointerDirty = true; });
canvas.addEventListener('wheel', touched, { passive: true });

function stepSeat(dir) {
  if (S.mode !== 'seat' || flight) return;
  const s = S.section, cur = S.seat;
  const ordered = s.seats.filter((x) => x.free).sort((a, b) => (a.row - b.row) || (a.num - b.num));
  const i = ordered.indexOf(cur);
  const next = ordered[(i + dir + ordered.length) % ordered.length];
  if (next && next !== cur) enterSeat(next);
}
$('prevSeat').onclick = () => stepSeat(-1);
$('nextSeat').onclick = () => stepSeat(1);
$('priceBtn').onclick = () => { S.priceMap = !S.priceMap; applyPriceMap(); };
$('listBtn').onclick = () => toggleDrawer();
$('crowdBtn').onclick = () => {
  S.crowd = !S.crowd;
  S.stadium.crowd.visible = S.crowd;
  $('crowdBtn').classList.toggle('on', S.crowd);
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('sheet').classList.contains('open')) closeSheet();
    else if ($('finder').classList.contains('open')) toggleFinder(false);
    else if (flight) return;
    else if (S.mode === 'seat') enterSection(S.section);
    else if (S.mode === 'section') enterOverview();
    else if (S.drawer) toggleDrawer(false);
  }
  if (e.key === 'ArrowRight') stepSeat(1);
  if (e.key === 'ArrowLeft') stepSeat(-1);
});

// ---------------------------------------------------------------- checkout (demo, with a seat hold like the real thing)
function adjacentSeats(seat, n) {
  const row = seat.section.seats.filter((x) => x.row === seat.row).sort((a, b) => a.num - b.num);
  const i = row.indexOf(seat);
  let lo = i, hi = i;
  while (hi - lo + 1 < n) {
    const r = row[hi + 1], l = row[lo - 1];
    if (r && r.free && r.num === row[hi].num + 1) hi++;
    else if (l && l.free && l.num === row[lo].num - 1) lo--;
    else break;
  }
  return row.slice(lo, hi + 1);
}
function shortStand(s) {
  if (/^Θύρα /.test(s.stand)) return s.stand.replace('Θύρα ', '');
  return s.stand.split(/\s+/)[0];
}
function sheetGroup() {
  S.qtyWanted = S.qty;
  return adjacentSeats(S.seat, S.qty);
}
async function renderSheet() {
  const st = S.seat, s = S.section, cfg = S.cfg;
  const group = sheetGroup();
  S.qty = group.length;
  $('qty').textContent = S.qty;
  $('tMatch').textContent = `${cfg.match.home} – ${cfg.match.away}`;
  $('tWhen').textContent = `${cfg.match.date} · ${cfg.match.time} · ${cfg.venue}`;
  $('tGate').textContent = shortStand(s);
  $('qtyNote').textContent = group.length < S.qtyWanted ? `Μόνο ${group.length} συνεχόμενες ελεύθερες θέσεις σε αυτή τη σειρά` : '';
  $('tSec').textContent = s.id; $('tRow').textContent = st.row;
  $('tSeat').textContent = group.length > 1 ? `${group[0].num}–${group[group.length - 1].num}` : st.num;
  const sum = group.reduce((a, x) => a + x.price, 0);
  const fee = +(sum * 0.06 + 0.5 * group.length).toFixed(2);
  $('lPriceLbl').textContent = `Εισιτήριο × ${group.length}`;
  $('lPrice').textContent = fmt(sum); $('lFee').textContent = fmt(fee); $('lTotal').textContent = fmt(sum + fee);
  if (S.hold) S.provider.release(S.hold.holdId);
  S.hold = await S.provider.hold(group);
}
function openSheet() {
  S.qty = S.group ? S.group.length : 1;
  $('done').style.display = 'none'; $('confirm').style.display = 'block';
  $('expired').style.display = 'none';
  document.querySelector('.form').style.display = 'block';
  renderSheet();
  $('sheet').classList.add('open'); $('sheetBg').classList.add('open');
}
function closeSheet() {
  $('sheet').classList.remove('open'); $('sheetBg').classList.remove('open');
  if (S.hold) { S.provider.release(S.hold.holdId); S.hold = null; }
}
function tickHold() {
  if (!S.hold) { $('holdT').textContent = '10:00'; return; }
  const left = Math.max(0, S.hold.expiresAt - Date.now());
  const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
  $('holdT').textContent = `${m}:${String(s).padStart(2, '0')}`;
  if (!left && $('confirm').style.display !== 'none') {
    $('confirm').style.display = 'none'; $('expired').style.display = 'block';
  }
}
setInterval(tickHold, 500);
$('buy').onclick = openSheet;
$('closeSheet').onclick = closeSheet;
$('sheetBg').onclick = closeSheet;
$('qPlus').onclick = () => { S.qty = Math.min(6, S.qty + 1); renderSheet(); };
$('qMinus').onclick = () => { S.qty = Math.max(1, S.qty - 1); renderSheet(); };
$('confirm').onclick = () => {
  $('done').style.display = 'flex'; $('confirm').style.display = 'none';
  document.querySelector('.form').style.display = 'none';
};
$('retry').onclick = () => { $('expired').style.display = 'none'; $('confirm').style.display = 'block'; renderSheet(); };

// ---------------------------------------------------------------- kick-off countdown
function tickKick() {
  const k = S.cfg && S.cfg.match.kickoff;
  if (!k) { $('kick').textContent = ''; return; }
  const left = new Date(k).getTime() - Date.now();
  if (left <= 0) { $('kick').textContent = 'Σε εξέλιξη'; return; }
  const d = Math.floor(left / 864e5), h = Math.floor((left % 864e5) / 36e5), m = Math.floor((left % 36e5) / 6e4);
  $('kick').textContent = d ? `Σέντρα σε ${d}μ ${h}ω` : `Σέντρα σε ${h}ω ${m}λ`;
}
setInterval(tickKick, 30000);

// ---------------------------------------------------------------- Attica map hub
let MAP = null;
const SPORT = { football: 'Ποδόσφαιρο', basketball: 'Μπάσκετ', events: 'Εκδήλωση' };
const venueById = (id) => VENUES.find((v) => v.id === id) || OTHER.find((v) => v.id === id);
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 4200);
}
function buildMapUI() {
  const list = $('mList'); list.innerHTML = '';
  for (const f of FIXTURES) {
    const v = venueById(f.venue);
    const b = document.createElement('button');
    b.className = 'fx'; b.dataset.sport = f.sport;
    b.innerHTML = `<span class="dot" style="background:${v.color}"></span><span class="fm"><b>${f.home}${f.away ? ' – ' + f.away : ''}</b><small>${f.comp} · ${v.name}</small></span><span class="fw">${f.when}</span>`;
    b.onclick = () => (v.model && !VENUES.includes(v) ? enterStadium(v.model) : openVenue(v));
    list.appendChild(b);
  }
  $('mFilters').querySelectorAll('button').forEach((b) => {
    b.onclick = () => {
      $('mFilters').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      MAP.setFilter(b.dataset.f);
      list.querySelectorAll('.fx').forEach((x) => { x.style.display = b.dataset.f === 'all' || x.dataset.sport === b.dataset.f ? '' : 'none'; });
    };
  });
  $('vClose').onclick = () => $('vCard').classList.remove('open');
  $('nearBtn').onclick = () => {
    if (!navigator.geolocation) { toast('Η τοποθεσία δεν υποστηρίζεται σε αυτή τη συσκευή.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const near = MAP.nearest(p.coords.latitude, p.coords.longitude);
        const n = near[0];
        toast(`Πιο κοντά σου: ${n.v.name} (${n.d.toFixed(1)} χλμ)`);
        openVenue(n.v);
      },
      () => toast('Η τοποθεσία δεν είναι διαθέσιμη εδώ. Στην πραγματική εφαρμογή θα ζητούσαμε άδεια τοποθεσίας.'),
      { timeout: 6000 },
    );
  };
  $('toMap').onclick = () => backToMap();
}
function openVenue(v) {
  const pos = MAP.venuePos(v.id);
  if (pos) MAP.flyTo(pos, 70, 0.9);
  const fx = FIXTURES.filter((f) => f.venue === v.id);
  $('vName').textContent = v.name;
  $('vSub').textContent = [v.alt, v.area].filter(Boolean).join(' · ');
  $('vTeams').textContent = v.teams.join(' · ');
  $('vMeta').textContent = [SPORT[v.sport], v.capacity ? `${v.capacity.toLocaleString('el-GR')} θέσεις` : '', v.status || '', v.approx ? 'θέση κατά προσέγγιση' : ''].filter(Boolean).join(' · ');
  $('vFx').innerHTML = fx.length ? fx.map((f) => `<div class="vfx"><b>${f.home}${f.away ? ' – ' + f.away : ''}</b><span>${f.when}</span></div>`).join('') : '<p class="note">Δεν υπάρχουν προγραμματισμένοι αγώνες στο demo.</p>';
  const go = $('vGo');
  if (v.model) { go.disabled = false; go.textContent = 'Δες το γήπεδο σε 3D · Εισιτήρια'; go.onclick = () => enterStadium(v.model); }
  else { go.disabled = true; go.textContent = '3D μοντέλο: σύντομα'; go.onclick = null; }
  $('vCard').style.setProperty('--c', v.color);
  $('vCard').classList.add('open');
}
async function enterStadium(modelId) {
  const i = STADIUMS.findIndex((x) => x.id === modelId);
  if (i < 0 || switching) return;
  switching = true;
  $('vCard').classList.remove('open');
  $('fade').classList.remove('hide');
  await wait(420);
  MAP.controls.enabled = false;
  S.view = 'stadium'; document.body.dataset.view = 'stadium';
  if (!S.stadium || S.idx !== i) await loadStadium(i);
  tickKick();
  startIntro();
  $('fade').classList.add('hide');
  switching = false;
}
async function backToMap() {
  if (switching) return;
  switching = true;
  closeSheet(); toggleFinder(false); toggleDrawer(false);
  $('fade').classList.remove('hide');
  await wait(420);
  flight = null; controls.enabled = false; controls.autoRotate = false;
  S.view = 'map'; document.body.dataset.view = 'map';
  MAP.controls.enabled = true;
  tag.classList.remove('show');
  $('fade').classList.add('hide');
  switching = false;
}

// ---------------------------------------------------------------- loop
const camDir = new THREE.Vector3();
const right = new THREE.Vector3();
let last = performance.now();
let perf = { acc: 0, n: 0, since: performance.now() };
let skip = false;
let pendingDpr = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // idle: half frame rate when nothing is moving, to keep phones cool
  const idle = !flight && !controls.autoRotate && now - S.lastInteract > 2500 && S.mode !== 'intro';
  if (idle) { skip = !skip; if (skip) return; }
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  if (S.view === 'map' && MAP) {
    if (pendingDpr) { applyDpr(pendingDpr); pendingDpr = 0; }
    MAP.update(now);
    renderer.render(MAP.scene, MAP.camera);
    return;
  }
  // resolution changes are applied right before a render so the canvas never shows a cleared frame
  if (pendingDpr) { applyDpr(pendingDpr); pendingDpr = 0; }

  if (flight) stepFlight(now);
  else if (S.mode === 'seat') {
    look.yaw = damp(look.yaw, look.tyaw, 9, dt);
    look.pitch = damp(look.pitch, look.tpitch, 9, dt);
    camDir.copy(look.base).sub(camera.position);
    const r = camDir.length();
    camDir.normalize().applyAxisAngle(UP, look.yaw);
    right.crossVectors(camDir, UP).normalize();
    camDir.applyAxisAngle(right, -look.pitch);
    lookTarget.copy(camera.position).addScaledVector(camDir, r);
    camera.lookAt(lookTarget);
  } else if (controls.enabled) {
    if (S.mode === 'overview' && now - S.lastInteract > 8000 && !reduceMotion) controls.autoRotate = true;
    controls.update(dt);
    lookTarget.copy(controls.target);
  }

  // near plane follows how close we are to things
  const wantNear = S.mode === 'seat' ? 0.08 : S.mode === 'section' ? 0.4 : 1.5;
  if (Math.abs(camera.near - wantNear) > 0.01) {
    camera.near = flight ? Math.min(camera.near, wantNear) : wantNear;
    camera.updateProjectionMatrix();
  }

  if (S.stadium) {
    // roof: x-ray from above, solid once we're settled inside the bowl
    const inside = (S.mode === 'section' || S.mode === 'seat') && (!flight || flight.kind === 'path');
    bloom.strength = damp(bloom.strength, inside ? 0.25 : 0.45, 3, dt);
    for (const rm of S.stadium.roofMats) {
      const target = inside ? rm.userData.inside : rm.userData.over;
      rm.opacity = damp(rm.opacity, target, 5, dt);
      const solid = rm.opacity > 0.9;
      if (rm.depthWrite !== solid) rm.depthWrite = solid;
    }
    updateHover();
    for (const s of S.stadium.sections) {
      let tgt = 0;
      if (S.mode === 'overview') {
        if (S.priceMap) tgt = s.free ? 0.36 : 0.06;
        if (s === S.hover || s === S.listHover) tgt = s.free ? 0.5 : 0.15;
      } else if (S.mode === 'section' && s === S.hover && s !== S.section) tgt = 0.32;
      if (s.hover === 0 && tgt === 0) continue;
      s.hover = Math.abs(s.hover - tgt) < 0.002 ? tgt : damp(s.hover, tgt, 14, dt);
      s.mesh.material.opacity = s.hover;
      s.mesh.visible = s.hover > 0.003;
    }
    S.stadium.update(dt, now / 1000);
    S.city.update(dt);

    if (!flight && S.mode === 'overview' && (S.hover || S.listHover)) {
      const s = S.hover || S.listHover;
      showTag(s.top, `${word()} ${s.id}`, `${s.stand} · ${s.tierName}`, tagExtra(s));
    } else if (!flight && S.mode === 'section' && S.hoverSeat) {
      const st = S.hoverSeat;
      showTag(_hv.set(st.x, st.y + 1.2, st.z), `€${st.price}${st.vip ? ' · VIP' : ''}`, `Σειρά ${st.row} · Θέση ${st.num}`, !st.free ? 'Μη διαθέσιμη' : st.restricted ? 'Περιορισμένη θέα · πάτα για να τη δεις' : 'Πάτα για θέα από τη θέση');
    } else if (!flight && S.mode === 'section' && S.hover && S.hover !== S.section) {
      const s = S.hover;
      showTag(s.top, `${word()} ${s.id}`, `${s.stand} · ${s.tierName}`, tagExtra(s));
    } else tag.classList.remove('show');
  }

  if (usePost) composer.render(dt); else renderer.render(scene, camera);

  // adaptive resolution: measured on frames that actually render
  if (!idle) {
    perf.acc += dt; perf.n++;
    if (now - perf.since > 1500 && perf.n > 20) {
      const ms = (perf.acc / perf.n) * 1000;
      if (ms > 24 && dpr > DPR_MIN + 0.01) pendingDpr = Math.max(DPR_MIN, dpr - 0.15);
      else if (ms < 13 && dpr < DPR_MAX - 0.01 && !flight) pendingDpr = Math.min(DPR_MAX, dpr + 0.1);
      perf = { acc: 0, n: 0, since: now };
    }
  } else perf = { acc: 0, n: 0, since: now };
}
const _hv = new THREE.Vector3();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); if (usePost) composer.setSize(innerWidth, innerHeight);
  if (MAP) MAP.resize();
  placePill();
});

// ---------------------------------------------------------------- boot
(async function boot() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`900 40px ${FONT_COND}`),
        document.fonts.load(`800 40px ${FONT_COND}`),
        document.fonts.load('900 40px Inter'),
        document.fonts.load('600 12px Inter'),
      ]),
      wait(2500),
    ]);
  } catch (e) { /* fall back to system fonts */ }
  const q = new URLSearchParams(location.search).get('club');
  MAP = await buildMap(renderer, { mobile: isMobile, onVenue: openVenue });
  buildMapUI();
  if (q) {
    const start = Math.max(0, STADIUMS.findIndex((s) => s.id === q));
    S.view = 'stadium'; document.body.dataset.view = 'stadium';
    await loadStadium(start);
    tickKick();
    startIntro();
  } else {
    S.view = 'map'; document.body.dataset.view = 'map';
    controls.enabled = false;
    MAP.controls.enabled = true;
  }
  requestAnimationFrame(frame);
  await wait(150);
  $('fade').classList.add('hide');
  window.__app = { openVenue, enterStadium, backToMap, map: () => MAP, busy: () => !!flight, S, enterSection, enterSeat, enterOverview, switchStadium, camera, renderer, getDpr: () => dpr };
})();
