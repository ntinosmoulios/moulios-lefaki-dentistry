import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { STADIUMS } from './data.js';
import { buildStadium } from './stadium.js';
import { buildCity } from './city.js';
import { ease, damp } from './geo.js';
import { FONT_COND } from './textures.js';

const $ = (id) => document.getElementById(id);
const isMobile = matchMedia('(max-width: 900px)').matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio, isMobile ? 1.75 : 2);
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
window.__maxTex = isMobile ? 2048 : renderer.capabilities.maxTextureSize;

const scene = new THREE.Scene();
const FOG = new THREE.Fog('#0a0b11', 520, 2300);
scene.fog = FOG;
scene.background = new THREE.Color('#0a0b11');

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 1, 9000);

const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: isMobile ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.55, 0.9);
composer.addPass(bloom);
// zoom blur driven by camera speed — sells the "fly in" moments
const zoomBlur = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, strength: { value: 0 }, center: { value: new THREE.Vector2(0.5, 0.5) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float strength; uniform vec2 center; varying vec2 vUv;
    void main(){ vec2 d = vUv - center; vec4 c = vec4(0.0); float tot = 0.0;
      for (int i = 0; i < 14; i++) { float t = float(i) / 13.0; float w = 1.0 - t * 0.6; c += texture2D(tDiffuse, vUv - d * strength * t) * w; tot += w; }
      gl_FragColor = c / tot; }`,
});
zoomBlur.enabled = false;
composer.addPass(zoomBlur);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight('#a9b8ff', '#2b1f1c', 0.55);
scene.add(hemi);
const key = new THREE.DirectionalLight('#fff4e6', 2.4);
key.position.set(40, 220, 70);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 2048 : 4096, isMobile ? 2048 : 4096);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.04;
scene.add(key, key.target);
// four "floodlight banks" washing each stand from across the pitch
const washes = [];
for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
  const l = new THREE.DirectionalLight('#fff1e0', 0.75);
  l.position.set(-x * 80, 60, -z * 80);
  l.target.position.set(x * 60, 0, z * 60);
  scene.add(l, l.target); washes.push(l);
}

// ---------------------------------------------------------------- controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.autoRotateSpeed = 0.35;

// ---------------------------------------------------------------- state
const S = {
  idx: 0, cfg: null, stadium: null, city: null,
  mode: 'intro', // intro | overview | section | seat
  section: null, seat: null, hover: null, hoverSeat: null,
  priceMap: false, drawer: false, qty: 1,
  lastInteract: 0,
};
const lookTarget = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(9, 9);
let pointerDirty = false;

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
  btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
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
  scene.add(S.city.group, S.stadium.group);
  const ext = cfg.bowl.hx + S.stadium.dOut + 10;
  const sc = key.shadow.camera;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 50; sc.far = 400;
  sc.updateProjectionMatrix();
  S.section = null; S.seat = null; S.hover = null; S.hoverSeat = null;
  buildList();
  updatePriceLegend();
  applyPriceMap();
  // warm up shaders so the first frame after the fade is smooth
  renderer.compile(scene, camera);
}

let switching = false;
async function switchStadium(i) {
  if (switching || i === S.idx) return;
  switching = true;
  closeSheet();
  $('fade').classList.remove('hide');
  await wait(520);
  await loadStadium(i);
  startIntro();
  $('fade').classList.add('hide');
  switching = false;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- camera flights
let flight = null;
const _v = new THREE.Vector3();
function overviewPose() {
  const cfg = S.cfg;
  const r = Math.max(cfg.bowl.hx, cfg.bowl.hz * 1.4) * (camera.aspect < 0.8 ? 6.6 : isMobile ? 5.2 : 4.3);
  return { pos: new THREE.Vector3(r * 0.42, r * 0.78, r * 0.72), target: new THREE.Vector3(0, 4, 0) };
}
function flyTo(pos, target, { duration = 1.7, via = null, onDone = null, curve = ease.flight } = {}) {
  if (reduceMotion) duration = 0.01;
  controls.enabled = false;
  controls.autoRotate = false;
  flight = {
    p0: camera.position.clone(), p1: pos.clone(), c: via ? via.clone() : camera.position.clone().lerp(pos, 0.5),
    t0: lookTarget.clone(), t1: target.clone(), time: 0, duration, onDone, curve, last: camera.position.clone(),
  };
}
function bezier(a, c, b, t, out) {
  const u = 1 - t;
  return out.set(
    u * u * a.x + 2 * u * t * c.x + t * t * b.x,
    u * u * a.y + 2 * u * t * c.y + t * t * b.y,
    u * u * a.z + 2 * u * t * c.z + t * t * b.z,
  );
}

function startIntro() {
  S.mode = 'intro';
  const o = overviewPose();
  camera.position.copy(o.pos).multiplyScalar(2.6).add(new THREE.Vector3(-400, 300, 200));
  lookTarget.set(0, 0, 0);
  camera.lookAt(lookTarget);
  flyTo(o.pos, o.target, {
    duration: 3.2,
    via: o.pos.clone().multiplyScalar(1.5).add(new THREE.Vector3(-150, 60, 200)),
    curve: ease.inOutQuint,
    onDone: () => enterOverview(true),
  });
  renderUI();
}

function enterOverview(fromIntro = false) {
  const prev = S.mode;
  S.mode = 'overview';
  if (S.section) setSectionHighlight(S.section, false);
  S.section = null; S.seat = null; S.hoverSeat = null;
  const done = () => {
    controls.target.copy(lookTarget);
    controls.minDistance = 140; controls.maxDistance = 900;
    controls.minPolarAngle = 0.12; controls.maxPolarAngle = 1.32;
    controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
    controls.enabled = true; controls.update();
    S.lastInteract = performance.now() - (fromIntro ? 5000 : 0);
  };
  if (fromIntro) { done(); renderUI(); return; }
  const o = overviewPose();
  // keep the current viewing direction so the camera doesn't spin around
  const dir = _v.copy(camera.position).setY(0);
  if (dir.lengthSq() < 1) dir.set(o.pos.x, 0, o.pos.z);
  dir.normalize();
  const flat = Math.hypot(o.pos.x, o.pos.z);
  const pos = new THREE.Vector3(dir.x * flat, o.pos.y, dir.z * flat);
  const via = camera.position.clone().lerp(pos, 0.35); via.y = Math.max(camera.position.y, pos.y) * 0.9 + 60;
  if (prev === 'seat') via.copy(camera.position).add(new THREE.Vector3(0, 80, 0));
  flyTo(pos, o.target, { duration: 1.9, via, onDone: done });
  renderUI();
}

function sectionPose(s) {
  const t = S.stadium.tiers[s.tier];
  const dist = (t.dBack - t.d0) * 1.25 + (isMobile ? 46 : 32);
  const pos = s.center.clone().addScaledVector(s.normal, -dist);
  pos.y = s.center.y + 6 + s.tier * 2;
  return { pos, target: s.center.clone().add(new THREE.Vector3(0, -0.5, 0)) };
}

function enterSection(s) {
  const prev = S.mode;
  if (S.section && S.section !== s) setSectionHighlight(S.section, false);
  S.mode = 'section'; S.section = s; S.seat = null; S.hoverSeat = null;
  setSectionHighlight(s, true);
  const { pos, target } = sectionPose(s);
  let via;
  if (prev === 'overview' || prev === 'intro') {
    // drop in through the roof opening, above the pitch
    via = new THREE.Vector3(pos.x * 0.85, Math.max(camera.position.y * 0.75, S.stadium.roofHeight + 70), pos.z * 0.85);
  } else if (prev === 'seat') {
    via = camera.position.clone().lerp(pos, 0.5).add(new THREE.Vector3(0, 6, 0));
  } else {
    via = camera.position.clone().lerp(pos, 0.5); via.y += 14;
  }
  flyTo(pos, target, {
    duration: prev === 'section' ? 1.35 : 2.1,
    via,
    onDone: () => {
      controls.target.copy(lookTarget);
      const off = camera.position.clone().sub(lookTarget);
      const az = Math.atan2(off.x, off.z);
      controls.minAzimuthAngle = az - 0.75; controls.maxAzimuthAngle = az + 0.75;
      controls.minPolarAngle = 0.6; controls.maxPolarAngle = 1.62;
      controls.minDistance = 14; controls.maxDistance = off.length() * 1.6;
      controls.enabled = true; controls.update();
    },
  });
  renderUI();
}

let look = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, base: new THREE.Vector3() };
function enterSeat(seat) {
  if (!seat || !seat.free) return;
  const prevSeat = S.seat;
  S.mode = 'seat'; S.seat = seat; S.hoverSeat = null;
  seat.section.seats.forEach(paintSeat);
  const eye = new THREE.Vector3(seat.x - seat.nx * 0.08, seat.y + 1.18, seat.z - seat.nz * 0.08);
  const target = new THREE.Vector3(seat.x * 0.1, 1.5, seat.z * 0.1);
  look.yaw = look.tyaw = 0; look.pitch = look.tpitch = 0;
  const fromSeat = !!prevSeat;
  const via = fromSeat
    ? camera.position.clone().lerp(eye, 0.5).add(new THREE.Vector3(0, 0.6, 0))
    : camera.position.clone().lerp(eye, 0.55).add(new THREE.Vector3(0, 3, 0));
  flyTo(eye, target, {
    duration: fromSeat ? 0.9 : 1.8,
    via,
    onDone: () => { look.base.copy(lookTarget); },
  });
  renderUI();
}

// ---------------------------------------------------------------- seat colouring
const tmpC = new THREE.Color();
const FREE = new THREE.Color('#ffffff');
function paintSeat(seat) {
  const mesh = S.stadium.seatMesh;
  const inSection = S.section && seat.section === S.section && S.mode === 'section';
  if (S.seat === seat) tmpC.set(S.cfg.accent === '#ffffff' ? '#7fd6ff' : S.cfg.accent).multiplyScalar(3.2);
  else if (S.hoverSeat === seat) tmpC.set('#ffffff').multiplyScalar(seat.free ? 3 : 0.9);
  else if (inSection) {
    if (seat.free) tmpC.copy(seat.color).lerp(FREE, 0.62).multiplyScalar(1.85);
    else tmpC.copy(seat.color).multiplyScalar(0.3);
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
function priceColor(p, out) {
  const secs = S.stadium.sections;
  const lo = Math.min(...secs.map((s) => s.minPrice)), hi = Math.max(...secs.map((s) => s.maxPrice));
  const t = (p - lo) / Math.max(1, hi - lo);
  return out.setHSL(0.36 - t * 0.36, 0.85, 0.55);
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
  const secs = S.stadium.sections;
  const lo = Math.min(...secs.map((s) => s.minPrice)), hi = Math.max(...secs.map((s) => s.maxPrice));
  $('lmin').textContent = `€${lo}`; $('lmax').textContent = `€${hi}`;
  $('lgrad').style.background = 'linear-gradient(90deg, hsl(130,85%,55%), hsl(65,85%,55%), hsl(0,85%,55%))';
}

// ---------------------------------------------------------------- sections list
function buildList() {
  const list = $('list');
  list.innerHTML = '';
  const groups = new Map();
  for (const s of S.stadium.sections) {
    const k = s.stand;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s);
  }
  let total = 0;
  for (const [name, secs] of groups) {
    const h = document.createElement('div'); h.className = 'grp'; h.textContent = name; list.appendChild(h);
    for (const s of secs) {
      total += s.free;
      const b = document.createElement('button');
      b.className = 'it' + (s.free ? '' : ' sold');
      const pct = Math.round((s.free / Math.max(1, s.seats.length)) * 100);
      b.innerHTML = `<b>${s.id}</b><span>${s.tierName}<small>${s.free} διαθέσιμες από ${s.seats.length}</small><span class="bar"><i style="width:${Math.max(3, pct)}%"></i></span></span><span class="p">€${s.minPrice}</span>`;
      b.onmouseenter = () => { S.listHover = s; };
      b.onmouseleave = () => { if (S.listHover === s) S.listHover = null; };
      b.onclick = () => { if (s.free) { if (isMobile) toggleDrawer(false); enterSection(s); } };
      list.appendChild(b);
    }
  }
  $('drawerCount').textContent = `${total.toLocaleString('el-GR')} θέσεις`;
}
function toggleDrawer(v = !S.drawer) {
  S.drawer = v;
  $('drawer').classList.toggle('open', v);
  $('listBtn').classList.toggle('on', v);
}

// ---------------------------------------------------------------- UI text
const ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg>';
let lastHeadline = '';
function setHeadline(num, stand, sub) {
  const key = num + '|' + stand + '|' + sub;
  if (key === lastHeadline) return;
  lastHeadline = key;
  const el = $('headline');
  el.classList.add('out');
  clearTimeout(setHeadline.t);
  setHeadline.t = setTimeout(() => {
    $('num').textContent = num; $('stand').innerHTML = stand; $('sub').textContent = sub;
    el.classList.remove('out');
  }, 160);
}
function freeLine(s) {
  return s.free ? `${s.free} θέσεις διαθέσιμες από €${s.minPrice}` : 'Εξαντλήθηκε';
}
function renderUI() {
  const cfg = S.cfg; const crumbs = $('crumbs');
  crumbs.innerHTML = '';
  const crumb = (label, fn) => { const b = document.createElement('button'); b.className = 'crumb'; b.innerHTML = ICON_BACK + label; b.onclick = fn; crumbs.appendChild(b); };
  const m = S.mode;
  $('buy').style.display = m === 'seat' ? 'flex' : 'none';
  $('seatnav').style.display = m === 'seat' ? 'flex' : 'none';
  $('tools').style.display = m === 'seat' ? 'none' : 'flex';
  $('legend').style.display = S.priceMap && m === 'overview' ? 'flex' : 'none';
  if (m === 'overview' || m === 'intro') {
    const free = S.stadium.sections.reduce((a, s) => a + s.free, 0);
    const minP = Math.min(...S.stadium.sections.filter((s) => s.free).map((s) => s.minPrice));
    const h = S.hover;
    if (h) setHeadline(h.id, `${h.stand} <em>·</em> ${h.tierName}`, freeLine(h));
    else setHeadline(cfg.capacity.toLocaleString('el-GR'), `${cfg.venueGreek} <em>·</em> χωρητικότητα`, `${free.toLocaleString('el-GR')} διαθέσιμες θέσεις · από €${minP}`);
    $('hint').textContent = isMobile ? '' : 'Επίλεξε ένα τμήμα στο γήπεδο ή από τη λίστα για να δεις τις διαθέσιμες θέσεις.';
    $('viewNote').textContent = '';
  } else if (m === 'section') {
    const s = S.section;
    crumb('Όλα τα τμήματα', () => enterOverview());
    const hs = S.hoverSeat;
    if (hs) setHeadline(s.id, `${s.stand} <em>·</em> ${s.tierName}`, `Σειρά ${hs.row} · Θέση ${hs.num} · ${hs.free ? '€' + hs.price : 'μη διαθέσιμη'}`);
    else setHeadline(s.id, `${s.stand} <em>·</em> ${s.tierName}`, freeLine(s));
    $('hint').textContent = isMobile ? '' : 'Οι φωτεινές θέσεις είναι διαθέσιμες. Πάτα σε μία για να δεις τη θέα από εκεί.';
    $('viewNote').textContent = '';
  } else if (m === 'seat') {
    const s = S.section, st = S.seat;
    crumb('Όλα τα τμήματα', () => enterOverview());
    crumb(`Τμήμα ${s.id}`, () => enterSection(s));
    setHeadline(s.id, `Σειρά ${st.row} <em>·</em> Θέση ${st.num}`, `${s.stand} · ${s.tierName}`);
    $('hint').textContent = isMobile ? '' : 'Σύρε για να κοιτάξεις γύρω. ← → για την επόμενη διαθέσιμη θέση.';
    $('viewNote').textContent = `Θέα από σειρά ${st.row}, θέση ${st.num}`;
    $('buyPrice').textContent = `€${st.price}`;
  }
}

// ---------------------------------------------------------------- hover tag
const tag = $('tag');
function showTag(worldPos, title, line, extra) {
  const p = worldPos.clone().project(camera);
  if (p.z > 1) { tag.classList.remove('show'); return; }
  const x = (p.x * 0.5 + 0.5) * innerWidth, y = (-p.y * 0.5 + 0.5) * innerHeight - 12;
  tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  tag.children[0].textContent = title;
  tag.children[1].textContent = line;
  tag.children[2].innerHTML = extra;
  tag.classList.add('show');
}

// ---------------------------------------------------------------- picking
function pick() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(S.stadium.sections.map((s) => s.mesh), false);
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
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, ly: e.clientY };
  S.lastInteract = performance.now();
  controls.autoRotate = false;
  if (S.mode === 'seat') canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  pointerDirty = true;
  if (down && S.mode === 'seat' && !flight) {
    look.tyaw = THREE.MathUtils.clamp(look.tyaw - (e.clientX - down.lx) * 0.0035, -1.1, 1.1);
    look.tpitch = THREE.MathUtils.clamp(look.tpitch + (e.clientY - down.ly) * 0.0028, -0.45, 0.35);
    down.lx = e.clientX; down.ly = e.clientY;
  }
});
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 7 && performance.now() - down.t < 600) {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    pointerDirty = true; updateHover(); onClick();
  }
  down = null;
});
canvas.addEventListener('pointerleave', () => { pointer.set(9, 9); pointerDirty = true; });
canvas.addEventListener('wheel', () => { S.lastInteract = performance.now(); controls.autoRotate = false; }, { passive: true });

function stepSeat(dir) {
  if (S.mode !== 'seat') return;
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

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if ($('sheet').classList.contains('open')) closeSheet();
    else if (S.mode === 'seat') enterSection(S.section);
    else if (S.mode === 'section') enterOverview();
    else if (S.drawer) toggleDrawer(false);
  }
  if (e.key === 'ArrowRight') stepSeat(1);
  if (e.key === 'ArrowLeft') stepSeat(-1);
});

// ---------------------------------------------------------------- checkout (demo)
function adjacentSeats(seat, n) {
  // only truly contiguous free seats in the same row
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
  return s.stand.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().split(/\s+/).map((w) => w[0]).join('');
}
function renderSheet() {
  const st = S.seat, s = S.section, cfg = S.cfg;
  S.qtyWanted = S.qty;
  const group = adjacentSeats(st, S.qty);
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
  const fmt = (v) => '€' + v.toLocaleString('el-GR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  $('lPriceLbl').textContent = `Εισιτήριο × ${group.length}`;
  $('lPrice').textContent = fmt(sum); $('lFee').textContent = fmt(fee); $('lTotal').textContent = fmt(sum + fee);
}
function openSheet() {
  S.qty = 1;
  $('done').style.display = 'none'; $('confirm').style.display = 'block';
  document.querySelector('.form').style.display = 'block';
  renderSheet();
  $('sheet').classList.add('open'); $('sheetBg').classList.add('open');
}
function closeSheet() { $('sheet').classList.remove('open'); $('sheetBg').classList.remove('open'); }
$('buy').onclick = openSheet;
$('closeSheet').onclick = closeSheet;
$('sheetBg').onclick = closeSheet;
$('qPlus').onclick = () => { S.qty = Math.min(6, S.qty + 1); renderSheet(); };
$('qMinus').onclick = () => { S.qty = Math.max(1, S.qty - 1); renderSheet(); };
$('confirm').onclick = () => {
  $('done').style.display = 'flex'; $('confirm').style.display = 'none';
  document.querySelector('.form').style.display = 'none';
};

// ---------------------------------------------------------------- loop
const timer = new THREE.Timer(); timer.connect(document);
const camDir = new THREE.Vector3();
let blurAmt = 0;
function frame() {
  timer.update(); const dt = Math.min(timer.getDelta(), 1 / 20);
  const now = performance.now();

  if (flight) {
    flight.time += dt;
    const u = Math.min(1, flight.time / flight.duration);
    const e = flight.curve(u);
    bezier(flight.p0, flight.c, flight.p1, e, camera.position);
    lookTarget.lerpVectors(flight.t0, flight.t1, ease.inOutCubic(Math.min(1, u * 1.15)));
    camera.lookAt(lookTarget);
    const speed = camera.position.distanceTo(flight.last) / Math.max(dt, 1e-4);
    flight.last.copy(camera.position);
    const scale = S.mode === 'seat' ? 120 : S.mode === 'section' ? 900 : 2400;
    blurAmt = damp(blurAmt, THREE.MathUtils.clamp((speed / scale) * 0.08, 0, 0.09), 12, dt);
    if (u >= 1) { const f = flight; flight = null; f.onDone && f.onDone(); }
  } else {
    blurAmt = damp(blurAmt, 0, 10, dt);
    if (S.mode === 'seat') {
      look.yaw = damp(look.yaw, look.tyaw, 8, dt);
      look.pitch = damp(look.pitch, look.tpitch, 8, dt);
      camDir.copy(look.base).sub(camera.position);
      const r = camDir.length();
      camDir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), look.yaw);
      const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();
      camDir.applyAxisAngle(right, -look.pitch);
      lookTarget.copy(camera.position).addScaledVector(camDir, r);
      camera.lookAt(lookTarget);
    } else if (controls.enabled) {
      if (S.mode === 'overview' && now - S.lastInteract > 7000 && !reduceMotion) controls.autoRotate = true;
      controls.update(dt);
      lookTarget.copy(controls.target);
    }
  }
  zoomBlur.uniforms.strength.value = blurAmt;
  zoomBlur.enabled = blurAmt > 0.002;

  // near plane follows how close we are to things
  const wantNear = S.mode === 'seat' || (flight && S.mode === 'seat') ? 0.08 : S.mode === 'section' ? 0.5 : 2;
  if (Math.abs(camera.near - wantNear) > 0.01) { camera.near = flight ? Math.min(camera.near, wantNear) : wantNear; camera.updateProjectionMatrix(); }

  // roof becomes x-ray from above, solid when you're inside the bowl
  if (S.stadium) {
    const inside = S.mode === 'section' || S.mode === 'seat';
    bloom.strength = damp(bloom.strength, inside ? 0.42 : 0.7, 3, dt);
    for (const rm of S.stadium.roofMats) {
      const target = inside ? rm.userData.inside : rm.userData.over;
      rm.opacity = damp(rm.opacity, target, 4, dt);
      const solid = rm.opacity > 0.9;
      if (rm.depthWrite !== solid) rm.depthWrite = solid;
    }
    updateHover();
    // section highlight fades
    for (const s of S.stadium.sections) {
      let tgt = 0;
      if (S.mode === 'overview') {
        if (S.priceMap) tgt = s.free ? 0.42 : 0.08;
        if (s === S.hover || s === S.listHover) tgt = s.free ? 0.62 : 0.2;
      } else if (S.mode === 'section') {
        if (s === S.hover && s !== S.section) tgt = 0.4;
      }
      s.hover = damp(s.hover, tgt, 14, dt);
      s.mesh.material.opacity = s.hover;
      s.mesh.visible = s.hover > 0.003 || true;
    }
    S.stadium.update(dt, now / 1000);
    S.city.update(dt);

    // floating tag
    if (!flight && S.mode === 'overview' && (S.hover || S.listHover)) {
      const s = S.hover || S.listHover;
      showTag(s.top, String(s.id), `${s.stand} · ${s.tierName}`, s.free ? `${s.free} θέσεις από <strong>€${s.minPrice}</strong>` : 'Εξαντλήθηκε');
    } else if (!flight && S.mode === 'section' && S.hoverSeat) {
      const st = S.hoverSeat;
      showTag(new THREE.Vector3(st.x, st.y + 1.2, st.z), `€${st.price}`, `Σειρά ${st.row} · Θέση ${st.num}`, st.free ? 'Πάτα για θέα από τη θέση' : 'Μη διαθέσιμη');
    } else if (!flight && S.mode === 'section' && S.hover && S.hover !== S.section) {
      const s = S.hover;
      showTag(s.top, String(s.id), `${s.stand} · ${s.tierName}`, s.free ? `${s.free} θέσεις από <strong>€${s.minPrice}</strong>` : 'Εξαντλήθηκε');
    } else tag.classList.remove('show');
  }

  composer.render(dt);
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
  placePill();
});

// ---------------------------------------------------------------- boot
(async function boot() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`900 40px ${FONT_COND}`),
        document.fonts.load(`800 40px ${FONT_COND}`),
        document.fonts.load('600 12px Inter'),
      ]),
      wait(2500),
    ]);
  } catch (e) { /* fall back to system fonts */ }
  const q = new URLSearchParams(location.search).get('club');
  const start = Math.max(0, STADIUMS.findIndex((s) => s.id === q));
  await loadStadium(start);
  startIntro();
  requestAnimationFrame(frame);
  await wait(150);
  $('fade').classList.add('hide');
  // debugging / automation hooks
  window.__app = { busy: () => !!flight, S, enterSection, enterSeat, enterOverview, switchStadium, camera, renderer };
})();
