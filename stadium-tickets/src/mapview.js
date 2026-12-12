import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { ATTICA } from './geo/attica-height.js';
import { VENUES, PLACES } from './venues.js';

// 3D night map of Attica built from real elevation data (AWS Terrain Tiles).
// 1 unit = 100 m. North is -z.
const LAT_C = 38.01, LON_C = 23.75;
const KX = (111320 * Math.cos((LAT_C * Math.PI) / 180)) / 100, KZ = 110540 / 100;
export const toXZ = (lat, lon) => [(lon - LON_C) * KX, -(lat - LAT_C) * KZ];
const EXAG = 1.6; // vertical exaggeration so the mountains read from above

const terrainVS = /* glsl */`
attribute float aH;
varying float vH; varying vec3 vN; varying vec3 vW; varying float vDist;
void main(){
  vH = aH; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vec4 mv = viewMatrix * w; vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const terrainFS = /* glsl */`
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
varying float vH; varying vec3 vN; varying vec3 vW; varying float vDist;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 n = normalize(vN);
  float sea = 1.0 - smoothstep(0.2, 1.2, vH);
  float shade = clamp(dot(n, normalize(vec3(-0.45, 0.75, 0.35))), 0.0, 1.0);
  vec3 land = mix(vec3(0.045, 0.05, 0.065), vec3(0.11, 0.11, 0.125), smoothstep(200.0, 1000.0, vH));
  land *= 0.45 + 0.9 * shade;
  // the urban basin: dense warm lights below ~350 m on gentle slopes
  float urban = (1.0 - smoothstep(220.0, 480.0, vH)) * smoothstep(1.0, 8.0, vH) * smoothstep(0.82, 0.95, n.y);
  vec2 g = vW.xz / 0.42;
  vec2 cell = floor(g);
  float r = hash(cell);
  // jittered dots (no grid look) that fade into an averaged glow when a
  // cell gets smaller than a pixel, so there is no moire from afar
  vec2 jit = vec2(hash(cell + 1.7), hash(cell + 4.1)) - 0.5;
  float fw = length(fwidth(g));
  float rad = 0.14 + 0.1 * hash(cell + 9.9);
  float dotm = 1.0 - smoothstep(rad - fw * 0.5, rad + fw * 0.5, length(fract(g) - 0.5 - jit * 0.5));
  float lit = step(1.0 - urban * 0.6, r);
  vec3 lc = mix(vec3(1.0, 0.6, 0.3), vec3(1.0, 0.86, 0.62), hash(cell + 7.3));
  lc = mix(lc, vec3(0.75, 0.85, 1.0), step(0.95, hash(cell + 2.1)));
  float far = smoothstep(0.25, 0.9, fw);
  vec3 lights = mix(lc * dotm * lit * 1.1, vec3(1.0, 0.7, 0.42) * urban * 0.6 * 0.16, far);
  vec3 col = land + lights;
  col += vec3(0.17, 0.1, 0.06) * urban * 0.28;
  // sea, with a faint coastal glow
  vec3 seaCol = mix(vec3(0.01, 0.022, 0.045), vec3(0.02, 0.04, 0.07), smoothstep(-200.0, 0.0, vW.z * 3.0));
  col = mix(col, seaCol, sea);
  col += vec3(1.0, 0.7, 0.45) * 0.12 * (1.0 - smoothstep(0.6, 10.0, vH)) * (1.0 - sea);
  float f = smoothstep(fogNear, fogFar, vDist);
  gl_FragColor = vec4(mix(col, fogColor, f), 1.0);
}`;

export async function buildMap(renderer, { mobile = false, onVenue } = {}) {
  const scene = new THREE.Scene();
  const fog = new THREE.Fog('#07080d', 320, 980);
  scene.fog = fog;
  scene.background = new THREE.Color('#07080d');
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 1, 5000);

  // ---------- heightmap
  const img = new Image();
  img.src = ATTICA.png;
  await img.decode();
  const cv = document.createElement('canvas'); cv.width = ATTICA.w; cv.height = ATTICA.h;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
  const px = cx.getImageData(0, 0, ATTICA.w, ATTICA.h).data;
  const H = (i, j) => { const k = (j * ATTICA.w + i) * 4; return (px[k] * 256 + px[k + 1]) / 10 - 100; };
  const [x0, z0] = toXZ(ATTICA.lat1, ATTICA.lon0), [x1, z1] = toXZ(ATTICA.lat0, ATTICA.lon1);
  const step = mobile ? 2 : 1;
  const nx = Math.floor((ATTICA.w - 1) / step) + 1, nz = Math.floor((ATTICA.h - 1) / step) + 1;
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx - 1, nz - 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = geo.attributes.position;
  const hAttr = new Float32Array(pos.count);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const h = H(Math.min(ATTICA.w - 1, i * step), Math.min(ATTICA.h - 1, j * step));
    const k = j * nx + i;
    hAttr[k] = h;
    pos.setY(k, Math.max(h, 0) / 100 * EXAG);
  }
  geo.setAttribute('aH', new THREE.BufferAttribute(hAttr, 1));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: terrainVS, fragmentShader: terrainFS,
    uniforms: { fogColor: { value: fog.color }, fogNear: { value: fog.near }, fogFar: { value: fog.far } },
  }));
  scene.add(terrain);

  // ground height lookup (units)
  const groundAt = (x, z) => {
    const i = THREE.MathUtils.clamp(Math.round(((x - x0) / (x1 - x0)) * (ATTICA.w - 1)), 0, ATTICA.w - 1);
    const j = THREE.MathUtils.clamp(Math.round(((z - z0) / (z1 - z0)) * (ATTICA.h - 1)), 0, ATTICA.h - 1);
    return Math.max(H(i, j), 0) / 100 * EXAG;
  };

  // ---------- venue markers
  const markers = [];
  const ringGeo = new THREE.RingGeometry(1.3, 1.7, 48); ringGeo.rotateX(-Math.PI / 2);
  const beamGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 6); beamGeo.translate(0, 0.5, 0);
  const bowlGeo = new THREE.CylinderGeometry(1.15, 0.85, 0.55, 40, 1, true);
  const pitchGeo = new THREE.CircleGeometry(0.8, 32); pitchGeo.rotateX(-Math.PI / 2);
  for (const v of VENUES) {
    const [x, z] = toXZ(v.lat, v.lon);
    const y = groundAt(x, z);
    const c = new THREE.Color(v.color);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.4), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    ring.position.y = 0.15; g.add(ring);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.2), transparent: true, opacity: 0.75, toneMapped: false }));
    beam.scale.y = 9; g.add(beam);
    const bowl = new THREE.Mesh(bowlGeo, new THREE.MeshBasicMaterial({ color: c.clone().lerp(new THREE.Color('#ffffff'), 0.35), side: THREE.DoubleSide }));
    bowl.scale.set(1.35, 1, 1); bowl.position.y = 0.3; g.add(bowl);
    const pitch = new THREE.Mesh(pitchGeo, new THREE.MeshBasicMaterial({ color: v.sport === 'football' ? '#3f8a2a' : v.sport === 'basketball' ? '#b8864a' : '#9c8f7a' }));
    pitch.scale.set(1.35, 1, 1); pitch.position.y = 0.12; g.add(pitch);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), toneMapped: false }));
    head.position.y = 9.2; g.add(head);
    scene.add(g);
    markers.push({ v, g, ring, beam, x, y, z, top: new THREE.Vector3(x, y + 10, z) });
  }

  // ---------- labels (HTML)
  const layer = document.getElementById('mapLabels');
  layer.innerHTML = '';
  const labels = [];
  for (const p of PLACES) {
    const [x, z] = toXZ(p.lat, p.lon);
    const el = document.createElement('div');
    el.className = 'plabel' + (p.big ? ' big' : '') + (p.mountain ? ' mtn' : '') + (p.sea ? ' sea' : '');
    el.textContent = p.n;
    layer.appendChild(el);
    labels.push({ el, pos: new THREE.Vector3(x, groundAt(x, z) + (p.mountain ? 1.5 : 0.5), z) });
  }
  for (const m of markers) {
    const el = document.createElement('button');
    el.className = 'vlabel';
    el.style.setProperty('--c', m.v.color);
    el.innerHTML = `<i></i><b>${m.v.name}</b><small>${m.v.teams[0]}</small>`;
    el.onclick = () => onVenue && onVenue(m.v);
    layer.appendChild(el);
    m.el = el;
    labels.push({ el, pos: m.top, marker: m });
  }

  // ---------- camera + controls
  const controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 14; controls.maxDistance = 520;
  controls.maxPolarAngle = 1.25;
  controls.screenSpacePanning = false;
  controls.enabled = false;
  const home = () => {
    const [ax, az] = toXZ(38.005, 23.725);
    controls.target.set(ax, 0, az);
    camera.position.set(ax + 10, mobile ? 300 : 220, az + (mobile ? 260 : 230));
    camera.lookAt(controls.target);
    controls.update();
  };
  home();

  // smooth flights over the map
  let fly = null;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function flyTo(target, dist = 60, pitch = 0.95, dur = 1.6) {
    const off = camera.position.clone().sub(controls.target);
    const az = Math.atan2(off.x, off.z);
    const end = new THREE.Vector3().setFromSphericalCoords(dist, pitch, az).add(target);
    fly = { p0: camera.position.clone(), p1: end, t0: controls.target.clone(), t1: target.clone(), start: performance.now(), dur: dur * 1000 };
  }

  let filter = 'all';
  const _v = new THREE.Vector3();
  function update(now) {
    if (fly) {
      const u = Math.min(1, (now - fly.start) / fly.dur), e = ease(u);
      controls.target.lerpVectors(fly.t0, fly.t1, e);
      // arc up a little mid-flight
      camera.position.lerpVectors(fly.p0, fly.p1, e).y += Math.sin(Math.PI * e) * fly.p0.distanceTo(fly.p1) * 0.12;
      camera.lookAt(controls.target);
      if (u >= 1) fly = null;
    } else controls.update();
    const t = now / 1000;
    for (const m of markers) {
      const on = filter === 'all' || m.v.sport === filter;
      m.g.visible = on;
      m.ring.scale.setScalar(1 + 0.25 * Math.sin(t * 2 + m.x));
    }
    // venue labels never overlap: a label that would sit on another is
    // lifted above it (sorted nearest-first so close venues keep their spot)
    const placed = [];
    const items = [];
    for (const l of labels) {
      if (l.marker && !l.marker.g.visible) { l.el.style.display = 'none'; continue; }
      _v.copy(l.pos).project(camera);
      if (_v.z > 1 || Math.abs(_v.x) > 1.2 || Math.abs(_v.y) > 1.2) { l.el.style.display = 'none'; continue; }
      l.el.style.display = '';
      items.push({ l, x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, z: _v.z });
    }
    items.sort((a, b) => (a.l.marker ? 0 : 1) - (b.l.marker ? 0 : 1) || a.z - b.z);
    for (const it of items) {
      if (!it.w) { it.w = it.l.el.offsetWidth || 120; it.h = it.l.el.offsetHeight || 26; }
      let y = it.y;
      if (it.l.marker) {
        for (let k = 0; k < 6; k++) {
          const hit = placed.find((p) => Math.abs(p.x - it.x) < (p.w + it.w) / 2 + 4 && Math.abs(p.y - y) < (p.h + it.h) / 2 + 3);
          if (!hit) break;
          y = hit.y - (hit.h + it.h) / 2 - 4;
        }
        placed.push({ x: it.x, y, w: it.w, h: it.h });
      }
      it.l.el.style.transform = `translate3d(${it.x}px, ${y}px, 0) translate(-50%, -100%)`;
    }
  }

  return {
    scene, camera, controls, update, flyTo, home,
    setFilter: (f) => { filter = f; },
    venuePos: (id) => { const m = markers.find((x) => x.v.id === id); return m ? new THREE.Vector3(m.x, m.y, m.z) : null; },
    nearest: (lat, lon) => {
      const [x, z] = toXZ(lat, lon);
      return markers.map((m) => ({ v: m.v, d: Math.hypot(m.x - x, m.z - z) / 10 })).sort((a, b) => a.d - b.d);
    },
    resize: () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); },
  };
}
