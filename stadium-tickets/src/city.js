import * as THREE from 'three';
import { Bowl, rng } from './geo.js';
import { glowSprite } from './textures.js';

const SIZE = 1500; // metres covered by the detailed ground texture

const buildingVS = /* glsl */`
attribute vec2 aWall;
attribute float aSeed;
attribute vec3 aColor;
varying vec2 vWall; varying float vSeed; varying vec3 vN; varying vec3 vColor; varying float vDist; varying float vY;
void main(){
  vWall = aWall; vSeed = aSeed; vN = normal; vColor = aColor; vY = position.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const buildingFS = /* glsl */`
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; uniform float uLit; uniform float uTerracotta;
varying vec2 vWall; varying float vSeed; varying vec3 vN; varying vec3 vColor; varying float vDist; varying float vY;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 col;
  if (vN.y > 0.5) {
    float h = hash(floor(vWall * 0.25) + vSeed);
    float tile = step(hash(vec2(vSeed, 4.2)), uTerracotta);
    col = mix(vColor * (0.022 + 0.012 * h), vec3(0.62, 0.24, 0.13) * (0.07 + 0.03 * h), tile);
    // rooftop solar heaters / AC units glints
    col += vec3(1.0, 0.85, 0.7) * step(0.996, hash(floor(vWall * 1.3) + vSeed * 3.1)) * 0.25;
  } else {
    float side = 0.03 + 0.018 * abs(vN.x);
    col = vColor * side;
    col += vec3(1.0, 0.56, 0.5) * 0.09 * exp(-vY / 5.0); // street glow on lower floors
    float floorH = 3.1;
    vec2 cell = vec2(floor(vWall.x / 3.4), floor((vWall.y - 0.6) / floorH));
    vec2 f = vec2(fract(vWall.x / 3.4), fract((vWall.y - 0.6) / floorH));
    float win = step(0.16, f.x) * step(f.x, 0.84) * step(0.28, f.y) * step(f.y, 0.86) * step(3.6, vWall.y);
    float balcony = step(0.0, f.y) * step(f.y, 0.08) * step(3.6, vWall.y);
    col = mix(col, vColor * 0.12, balcony * 0.8);
    float h = hash(cell + vSeed * 17.3 + vN.xz * 5.1);
    float lit = step(1.0 - uLit, h);
    vec3 wc = mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.86, 0.66), hash(cell + 3.7 + vSeed));
    wc = mix(wc, vec3(0.62, 0.78, 1.0), step(0.94, hash(cell + 9.1 + vSeed)));
    vec3 glass = vec3(0.018, 0.02, 0.028);
    col = mix(col, mix(glass, wc * (0.35 + 0.55 * hash(cell + 1.3)), lit), win);
    // ground floor shops
    float shop = step(0.5, vWall.y) * step(vWall.y, 3.2) * step(0.12, fract(vWall.x / 6.0)) * step(fract(vWall.x / 6.0), 0.9);
    float shopLit = step(0.45, hash(vec2(floor(vWall.x / 6.0), vSeed)));
    col = mix(col, vec3(1.0, 0.78, 0.6) * 0.55, shop * shopLit);
  }
  float fogF = smoothstep(fogNear, fogFar, vDist);
  gl_FragColor = vec4(mix(col, fogColor, fogF), 1.0);
}`;

export function buildCity(cfg, stadium, fog) {
  const group = new THREE.Group();
  const env = cfg.env;
  const R = rng(env.seed * 131 + 7);
  const bowl = stadium.bowl;
  const disposables = [];
  const keep = (o) => { disposables.push(o); return o; };
  const animated = [];

  const dPlaza = stadium.dOut + env.plaza;
  const dRing1 = dPlaza + env.ring;
  const ringBowl = new Bowl({ hx: bowl.hx, hz: bowl.hz, r: Math.max(bowl.r, 10) });
  const clearD = dRing1 + 5;
  const ang = env.gridAngle || 0;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const toWorld = (u, v) => [u * ca - v * sa, u * sa + v * ca];

  const isSea = (x, z) => env.type === 'sea' && z > bowl.hz + 260 + Math.sin(x * 0.004) * 40;
  const parkLots = [];
  if (env.parking) {
    const px = bowl.hx + dRing1 + 62;
    parkLots.push({ x: px, z: -20, w: 92, h: 130 }, { x: -px, z: 25, w: 92, h: 120 });
  }
  // Alsos Neas Filadelfeias wraps the west and north sides of the AEK ground
  // the Alsos lies beside the east (VIP) stand and the Gate 21 end: model z+ and x-
  const parkW = -(bowl.hx + dRing1 + 14), parkS = bowl.hz + dRing1 + 14;
  const inPark = (x, z) => env.type === 'park' && x > -560 && z < 460 && (
    (x < parkW && z > -200) || (z > parkS && x < 90));
  const inLot = (x, z, m = 6) => parkLots.some((p) => Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.h / 2 + m);
  const sefPos = env.sef ? new THREE.Vector3(70, 0, bowl.hz + 165) : null;
  const nearSef = (x, z) => sefPos && Math.hypot(x - sefPos.x, z - sefPos.z) < 115;
  const avenueZ = env.avenue ? -(bowl.hz + dRing1 + 26) : null;

  // ---------- grid streets (in rotated grid space)
  const half = SIZE / 2 + 200;
  const lines = (axisSeed) => {
    const out = []; let p = -half; let i = 0;
    while (p < half) {
      const major = i % 4 === 0;
      out.push({ p, w: major ? 22 : 11, major });
      p += 62 + R() * 48; i++;
    }
    return out;
  };
  const us = lines(1), vs = lines(2);

  // ---------- ground canvas
  const TEX = Math.min(3072, window.__maxTex || 3072);
  const c = document.createElement('canvas'); c.width = c.height = TEX;
  const g = c.getContext('2d');
  const ppm = TEX / SIZE;
  const W2C = (x, z) => [(x + SIZE / 2) * ppm, (z + SIZE / 2) * ppm];
  g.fillStyle = '#16171c'; g.fillRect(0, 0, TEX, TEX);
  // subtle texture
  for (let i = 0; i < 6000; i++) {
    g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + R() * 0.03})`;
    g.fillRect(R() * TEX, R() * TEX, 1 + R() * 3, 1 + R() * 3);
  }
  // streets in grid space
  g.save();
  g.translate(TEX / 2, TEX / 2); g.scale(ppm, ppm); g.rotate(ang);
  for (const L of us) { g.fillStyle = '#0b0c0f'; g.fillRect(L.p - L.w / 2, -half, L.w, half * 2); }
  for (const L of vs) { g.fillStyle = '#0b0c0f'; g.fillRect(-half, L.p - L.w / 2, half * 2, L.w); }
  g.setLineDash([3, 4]); g.lineWidth = 0.25; g.strokeStyle = 'rgba(200,200,190,0.45)';
  for (const L of us) { g.beginPath(); g.moveTo(L.p, -half); g.lineTo(L.p, half); g.stroke(); }
  for (const L of vs) { g.beginPath(); g.moveTo(-half, L.p); g.lineTo(half, L.p); g.stroke(); }
  g.setLineDash([]);
  // zebra crossings at major intersections
  g.fillStyle = 'rgba(220,220,210,0.35)';
  for (const a of us) for (const b of vs) {
    if (!(a.major || b.major)) continue;
    for (let k = -4; k <= 4; k++) {
      g.fillRect(a.p + k * 1.1 - 0.3, b.p - b.w / 2 - 3.5, 0.6, 3);
      g.fillRect(a.p - a.w / 2 - 3.5, b.p + k * 1.1 - 0.3, 3, 0.6);
    }
  }
  g.restore();

  // sea
  if (env.type === 'sea') {
    g.save();
    g.beginPath();
    for (let x = -SIZE / 2; x <= SIZE / 2; x += 10) {
      const z = bowl.hz + 260 + Math.sin(x * 0.004) * 40;
      const [cx, cz] = W2C(x, z); x === -SIZE / 2 ? g.moveTo(cx, cz) : g.lineTo(cx, cz);
    }
    g.lineTo(TEX, TEX); g.lineTo(0, TEX); g.closePath();
    const grd = g.createLinearGradient(0, W2C(0, bowl.hz + 250)[1], 0, TEX);
    grd.addColorStop(0, '#0a1626'); grd.addColorStop(1, '#040912');
    g.fillStyle = grd; g.fill();
    g.clip();
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(160,190,255,${0.03 + R() * 0.05})`;
      g.fillRect(R() * TEX, W2C(0, bowl.hz + 250)[1] + R() * TEX, 8 + R() * 30, 1);
    }
    g.restore();
    // coastal avenue
    g.strokeStyle = '#0b0c0f'; g.lineWidth = 26 * ppm; g.beginPath();
    for (let x = -SIZE / 2; x <= SIZE / 2; x += 10) {
      const z = bowl.hz + 240 + Math.sin(x * 0.004) * 40;
      const [cx, cz] = W2C(x, z); x === -SIZE / 2 ? g.moveTo(cx, cz) : g.lineTo(cx, cz);
    }
    g.stroke();
  }
  // park
  if (env.type === 'park') {
    g.fillStyle = '#0f1611';
    const rect = (xa, za, xb, zb) => { const [x0, z0] = W2C(xa, za), [x1, z1] = W2C(xb, zb); g.fillRect(x0, z0, x1 - x0, z1 - z0); };
    rect(-560, -200, parkW, 460); rect(-560, parkS, 90, 460);
    g.strokeStyle = 'rgba(190,170,140,0.25)'; g.lineWidth = 3 * ppm;
    for (let i = 0; i < 12; i++) {
      const [ax, az] = W2C(-560 + R() * 600, 460);
      const [bx, bz] = W2C(-560 + R() * 300, -200);
      const [c1x, c1z] = W2C(-560 + R() * 650, 460 - R() * 400), [c2x, c2z] = W2C(-560 + R() * 400, 300 - R() * 500);
      g.beginPath(); g.moveTo(ax, az); g.bezierCurveTo(c1x, c1z, c2x, c2z, bx, bz); g.stroke();
    }
    // the lake in the Alsos
    const [lx, lz] = W2C(-330, 250);
    g.fillStyle = '#0a1420'; g.beginPath(); g.ellipse(lx, lz, 55 * ppm, 30 * ppm, 0.4, 0, Math.PI * 2); g.fill();
  }
  // stadium precinct: ring road + plaza
  const roundedPath = (d) => {
    g.beginPath();
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) for (const f of ringBowl.samples(i)) {
      const p = ringBowl.point(i, f, d); const [cx, cz] = W2C(p.x, p.z);
      g.lineTo(cx, cz);
    }
    g.closePath();
  };
  if (env.ring > 0) {
    roundedPath(dRing1 + 3); g.fillStyle = '#1d1e24'; g.fill();
    roundedPath(dRing1); g.fillStyle = '#0b0c0f'; g.fill();
    g.setLineDash([3 * ppm, 4 * ppm]); g.strokeStyle = 'rgba(210,210,200,0.5)'; g.lineWidth = 0.3 * ppm;
    roundedPath(dPlaza + env.ring / 2); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(240,200,80,0.5)'; g.lineWidth = 0.25 * ppm;
    roundedPath(dPlaza + env.ring / 2 + 0.4); g.stroke();
  }
  roundedPath(dPlaza); g.fillStyle = '#26262a'; g.fill();
  // plaza paving pattern
  g.save(); roundedPath(dPlaza); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1;
  for (let k = -SIZE / 2; k < SIZE / 2; k += 4) {
    const [a] = W2C(k, 0); g.beginPath(); g.moveTo(a, 0); g.lineTo(a, TEX); g.stroke();
    const [, b] = W2C(0, k); g.beginPath(); g.moveTo(0, b); g.lineTo(TEX, b); g.stroke();
  }
  g.restore();
  // parking lots with cars
  const carColors = ['#c9c9c9', '#2b2b2b', '#8a8f96', '#e8e8e8', '#5a1a1a', '#1b2a44', '#3d3d3d', '#d8d2c0', '#6b7a8c', '#101010'];
  for (const p of parkLots) {
    const [x0, z0] = W2C(p.x - p.w / 2, p.z - p.h / 2);
    g.fillStyle = '#121317'; g.fillRect(x0, z0, p.w * ppm, p.h * ppm);
    g.strokeStyle = 'rgba(230,230,220,0.35)'; g.lineWidth = 0.15 * ppm;
    for (let row = 0; row < Math.floor(p.h / 14); row++) {
      const rz = p.z - p.h / 2 + 3 + row * 14;
      for (let x = p.x - p.w / 2 + 2; x < p.x + p.w / 2 - 2.5; x += 2.6) {
        for (const off of [0, 5.2]) {
          const [cx, cz] = W2C(x, rz + off);
          g.beginPath(); g.moveTo(cx, cz); g.lineTo(cx, cz + 5 * ppm); g.stroke();
          if (R() < 0.78) {
            g.fillStyle = carColors[Math.floor(R() * carColors.length)];
            const [qx, qz] = W2C(x + 0.35, rz + off + 0.4);
            g.fillRect(qx, qz, 1.85 * ppm, 4.3 * ppm);
            g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(qx + 0.2 * ppm, qz + 1.2 * ppm, 1.45 * ppm, 1.6 * ppm);
          }
        }
      }
    }
  }
  // street lights + light pools
  const lamps = [];
  const addLamp = (x, z, strong) => {
    if (Math.abs(x) > SIZE / 2 || Math.abs(z) > SIZE / 2 || isSea(x, z)) return;
    lamps.push([x, z, strong]);
  };
  for (const L of us) for (let v = -half; v < half; v += 30) {
    for (const s of [-1, 1]) { const [x, z] = toWorld(L.p + s * (L.w / 2 + 1), v + (s > 0 ? 15 : 0)); if (bowl.sdf(x, z) > clearD - 2) addLamp(x, z); }
  }
  for (const L of vs) for (let u = -half; u < half; u += 30) {
    for (const s of [-1, 1]) { const [x, z] = toWorld(u + (s > 0 ? 15 : 0), L.p + s * (L.w / 2 + 1)); if (bowl.sdf(x, z) > clearD - 2) addLamp(x, z); }
  }
  // precinct lamps (brighter, pinkish haze ring around the stadium)
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const L = ringBowl.len(i, dPlaza - 8);
    const n = Math.max(1, Math.round(L / 16));
    for (let k = 0; k < n; k++) {
      const p = ringBowl.point(i, (k + 0.5) / n, dPlaza - 8); addLamp(p.x, p.z, true);
      if (env.ring > 0) { const q = ringBowl.point(i, (k + 0.5) / n, dRing1 + 1.5); addLamp(q.x, q.z, false); }
    }
  }
  for (const p of parkLots) for (let x = -1; x <= 1; x += 1) for (let z = -1; z <= 1; z += 1) addLamp(p.x + x * p.w * 0.32, p.z + z * p.h * 0.32, true);
  g.globalCompositeOperation = 'lighter';
  // one pre-rendered light pool stamped many times (much faster than a gradient per lamp)
  const pool = document.createElement('canvas'); pool.width = pool.height = 64;
  { const pg = pool.getContext('2d'); const gr = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,200,150,1)'); gr.addColorStop(0.5, 'rgba(240,165,120,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    pg.fillStyle = gr; pg.fillRect(0, 0, 64, 64); }
  for (const [x, z, strong] of lamps) {
    const [cx, cz] = W2C(x, z);
    const rad = (strong ? 20 : 14) * ppm;
    g.globalAlpha = strong ? 0.16 : 0.11;
    g.drawImage(pool, cx - rad, cz - rad, rad * 2, rad * 2);
  }
  g.globalAlpha = 1;
  // spill light from the stadium onto the plaza
  {
    const [cx, cz] = W2C(0, 0);
    const rad = (bowl.hx + dPlaza + 30) * ppm;
    const grd = g.createRadialGradient(cx, cz, rad * 0.45, cx, cz, rad);
    grd.addColorStop(0, 'rgba(255,205,170,0.16)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(cx - rad, cz - rad, rad * 2, rad * 2);
  }
  g.globalCompositeOperation = 'source-over';

  const groundTex = keep(new THREE.CanvasTexture(c));
  groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = 16;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), keep(new THREE.MeshBasicMaterial({ map: groundTex })));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02;
  group.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000), keep(new THREE.MeshBasicMaterial({ color: '#0b0c11' })));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.2; group.add(far);

  // ---------- buildings (merged, custom shader)
  const pos = [], nor = [], wall = [], seed = [], colr = [];
  const palette = ['#e9e3d6', '#d9d2c4', '#f1ece2', '#cfc6b6', '#e6dccb', '#bfb8ad', '#e8e4dc', '#d6cbb8'];
  const addBox = (x, z, w, d, h, rot) => {
    const c2 = Math.cos(rot), s2 = Math.sin(rot);
    const P = (u, v) => [x + u * c2 - v * s2, z + u * s2 + v * c2];
    const corners = [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)];
    const sd = R() * 100;
    const col = new THREE.Color(palette[Math.floor(R() * palette.length)]);
    const push = (p, n, wv) => { pos.push(...p); nor.push(...n); wall.push(...wv); seed.push(sd); colr.push(col.r, col.g, col.b); };
    for (let k = 0; k < 4; k++) {
      const a = corners[k], b = corners[(k + 1) % 4];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
      const n = [nx, 0, nz];
      const A = [a[0], 0, a[1]], B = [b[0], 0, b[1]], C = [b[0], h, b[1]], D = [a[0], h, a[1]];
      push(A, n, [0, 0]); push(C, n, [len, h]); push(B, n, [len, 0]);
      push(A, n, [0, 0]); push(D, n, [0, h]); push(C, n, [len, h]);
    }
    const T = corners.map((q) => [q[0], h, q[1]]);
    const up = [0, 1, 0];
    push(T[0], up, [T[0][0], T[0][2]]); push(T[2], up, [T[2][0], T[2][2]]); push(T[1], up, [T[1][0], T[1][2]]);
    push(T[0], up, [T[0][0], T[0][2]]); push(T[3], up, [T[3][0], T[3][2]]); push(T[2], up, [T[2][0], T[2][2]]);
  };
  const treePos = [];
  const blocked = (x, z) => bowl.sdf(x, z) < clearD || isSea(x, z) || inLot(x, z) || nearSef(x, z)
    || Math.abs(x) > SIZE / 2 - 20 || Math.abs(z) > SIZE / 2 - 20
    || (env.type === 'sea' && z > bowl.hz + 220 + Math.sin(x * 0.004) * 40);
  const dense = env.type === 'dense';
  for (let a = 0; a < us.length - 1; a++) for (let b = 0; b < vs.length - 1; b++) {
    const u0 = us[a].p + us[a].w / 2 + 2.5, u1 = us[a + 1].p - us[a + 1].w / 2 - 2.5;
    const v0 = vs[b].p + vs[b].w / 2 + 2.5, v1 = vs[b + 1].p - vs[b + 1].w / 2 - 2.5;
    if (u1 - u0 < 12 || v1 - v0 < 12) continue;
    const [bx, bz] = toWorld((u0 + u1) / 2, (v0 + v1) / 2);
    if (Math.hypot(bx, bz) > SIZE * 0.75) continue;
    if (inPark(bx, bz)) {
      for (let k = 0; k < (u1 - u0) * (v1 - v0) / 60; k++) {
        const [tx, tz] = toWorld(u0 + R() * (u1 - u0), v0 + R() * (v1 - v0));
        if (!blocked(tx, tz)) treePos.push([tx, tz, 4 + R() * 5]);
      }
      continue;
    }
    // perimeter lots ("polykatoikies")
    const depth = 14 + R() * 6;
    const lotRow = (ua, ub, vFix, dir, alongU) => {
      let t = ua;
      while (t < ub - 6) {
        const w = Math.min(ub - t, 9 + R() * 12);
        const floors = dense ? 5 + Math.floor(R() * 4) : 3 + Math.floor(R() * 5);
        const h = floors * 3.1 + 0.8 + (R() < 0.06 ? 12 : 0);
        let cu, cv, ww, dd;
        if (alongU) { cu = t + w / 2; cv = vFix + dir * depth / 2; ww = w - 0.4; dd = depth; }
        else { cv = t + w / 2; cu = vFix + dir * depth / 2; ww = depth; dd = w - 0.4; }
        const [x, z] = toWorld(cu, cv);
        const corners = [toWorld(cu - ww / 2, cv - dd / 2), toWorld(cu + ww / 2, cv + dd / 2), toWorld(cu - ww / 2, cv + dd / 2), toWorld(cu + ww / 2, cv - dd / 2)];
        if (!blocked(x, z) && !corners.some(([qx, qz]) => blocked(qx, qz))) addBox(x, z, ww, dd, h, ang);
        t += w;
      }
    };
    lotRow(u0, u1, v0, 1, true);
    if (v1 - v0 > depth * 2 + 4) {
      lotRow(u0, u1, v1, -1, true);
      lotRow(v0 + depth, v1 - depth, u0, 1, false);
      lotRow(v0 + depth, v1 - depth, u1, -1, false);
    }
    // courtyard trees
    if (R() < 0.4) {
      const [tx, tz] = toWorld((u0 + u1) / 2, (v0 + v1) / 2);
      if (!blocked(tx, tz)) treePos.push([tx, tz, 3 + R() * 3]);
    }
  }
  // trees along the plaza edge
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const L = ringBowl.len(i, dPlaza - 3);
    const n = Math.round(L / 11);
    for (let k = 0; k < n; k++) {
      const p = ringBowl.point(i, (k + 0.5) / n, dPlaza - 3);
      if (!isSea(p.x, p.z) && env.plaza > 10 && env.plazaTrees !== false) treePos.push([p.x, p.z, 3.5 + R() * 1.5]);
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  bg.setAttribute('aWall', new THREE.Float32BufferAttribute(wall, 2));
  bg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  bg.setAttribute('aColor', new THREE.Float32BufferAttribute(colr, 3));
  const bmat = keep(new THREE.ShaderMaterial({
    vertexShader: buildingVS, fragmentShader: buildingFS,
    uniforms: { fogColor: { value: fog.color }, fogNear: { value: fog.near }, fogFar: { value: fog.far }, uLit: { value: 0.2 }, uTerracotta: { value: env.terracotta || 0 } },
  }));
  const buildings = new THREE.Mesh(bg, bmat);
  group.add(buildings);

  // ---------- trees
  if (treePos.length) {
    const tg = new THREE.IcosahedronGeometry(1, 1);
    const tm = keep(new THREE.MeshLambertMaterial({ color: '#1c2a1c', flatShading: true }));
    const trees = new THREE.InstancedMesh(tg, tm, treePos.length);
    const o = new THREE.Object3D();
    treePos.forEach(([x, z, s], i) => {
      o.position.set(x, s * 0.9, z); o.scale.set(s, s * 1.05, s); o.rotation.y = R() * 6; o.updateMatrix(); trees.setMatrixAt(i, o.matrix);
      trees.setColorAt(i, new THREE.Color().setHSL(0.27 + R() * 0.08, 0.3, 0.16 + R() * 0.08));
    });
    group.add(trees);
  }

  // ---------- lamp heads (glow points)
  {
    const lg = new THREE.SphereGeometry(0.32, 8, 6);
    const lm = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc9a6').multiplyScalar(1.7), toneMapped: false }));
    const lm2 = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2c8').multiplyScalar(2.0), toneMapped: false }));
    const weak = lamps.filter((l) => !l[2]), strong = lamps.filter((l) => l[2]);
    const o = new THREE.Object3D();
    for (const [list, mat, hgt] of [[weak, lm, 8], [strong, lm2, 10]]) {
      const im = new THREE.InstancedMesh(lg, mat, list.length);
      list.forEach(([x, z], i) => { o.position.set(x, hgt, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      group.add(im);
    }
    // poles
    const pg = new THREE.CylinderGeometry(0.12, 0.16, 1, 5);
    const pm = keep(new THREE.MeshLambertMaterial({ color: '#2a2b30' }));
    const poles = new THREE.InstancedMesh(pg, pm, lamps.length);
    lamps.forEach(([x, z, s], i) => { const h = s ? 10 : 8; o.position.set(x, h / 2, z); o.scale.set(1, h, 1); o.updateMatrix(); poles.setMatrixAt(i, o.matrix); });
    group.add(poles);
  }

  // ---------- traffic
  const lanes = [];
  for (const L of [...us, ...vs]) {
    if (!L.major) continue;
    const isU = us.includes(L);
    for (const s of [-1, 1]) {
      const off = s * L.w * 0.22;
      const a = isU ? toWorld(L.p + off, -half) : toWorld(-half, L.p + off);
      const b = isU ? toWorld(L.p + off, half) : toWorld(half, L.p + off);
      lanes.push({ pts: s > 0 ? [a, b] : [b, a], dir: s, closedLoop: false });
    }
  }
  if (env.ring > 0) {
    for (const s of [-1, 1]) {
      const d = dPlaza + env.ring / 2 + s * env.ring * 0.22;
      const pts = [];
      for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) for (const f of ringBowl.samples(i)) { const p = ringBowl.point(i, f, d); pts.push([p.x, p.z]); }
      if (s < 0) pts.reverse();
      lanes.push({ pts, dir: s, closedLoop: true });
    }
  }
  if (env.type === 'sea') {
    for (const s of [-1, 1]) {
      const pts = [];
      for (let x = -SIZE / 2; x <= SIZE / 2; x += 20) pts.push([x, bowl.hz + 240 + Math.sin(x * 0.004) * 40 + s * 5]);
      if (s < 0) pts.reverse();
      lanes.push({ pts, dir: s, closedLoop: false });
    }
  }
  lanes.forEach((l) => {
    l.cum = [0];
    for (let k = 1; k < l.pts.length; k++) l.cum.push(l.cum[k - 1] + Math.hypot(l.pts[k][0] - l.pts[k - 1][0], l.pts[k][1] - l.pts[k - 1][1]));
    l.len = l.cum[l.cum.length - 1];
  });
  const cars = [];
  for (const l of lanes) {
    const n = Math.floor(l.len / (l.closedLoop ? 26 : 45));
    for (let k = 0; k < n; k++) cars.push({ lane: l, s: R() * l.len, v: 8 + R() * 7 });
  }
  const carGeo = new THREE.BoxGeometry(1.1, 0.5, 2.6);
  const head = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2dc').multiplyScalar(1.4), toneMapped: false }));
  const tail = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a2a').multiplyScalar(1.3), toneMapped: false }));
  const headCars = cars.filter((c2) => c2.lane.dir > 0), tailCars = cars.filter((c2) => c2.lane.dir < 0);
  const carMeshes = [[headCars, new THREE.InstancedMesh(carGeo, head, Math.max(1, headCars.length))], [tailCars, new THREE.InstancedMesh(carGeo, tail, Math.max(1, tailCars.length))]];
  carMeshes.forEach(([, m]) => { m.frustumCulled = false; group.add(m); });
  const o = new THREE.Object3D();
  const placeCars = (dt) => {
    for (const [list, mesh] of carMeshes) {
      list.forEach((car, i) => {
        const l = car.lane;
        car.s += car.v * dt;
        if (car.s > l.len) car.s -= l.len;
        let k = 1; while (k < l.cum.length - 1 && l.cum[k] < car.s) k++;
        const a = l.pts[k - 1], b = l.pts[k];
        const t = (car.s - l.cum[k - 1]) / Math.max(0.001, l.cum[k] - l.cum[k - 1]);
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const hidden = Math.abs(x) > SIZE / 2 || Math.abs(z) > SIZE / 2 || (!l.closedLoop && bowl.sdf(x, z) < clearD);
        o.position.set(x, hidden ? -50 : 0.6, z);
        o.rotation.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  placeCars(0);
  animated.push(placeCars);

  // ---------- distant city lights (Athens / Thessaloniki sprawl)
  {
    const n = 4000;
    const p = new Float32Array(n * 3), cl = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let x, z;
      do {
        const r = SIZE / 2 + Math.pow(R(), 0.7) * 3200, a = R() * Math.PI * 2;
        x = Math.cos(a) * r; z = Math.sin(a) * r;
      } while (env.type === 'sea' && z > bowl.hz + 210);
      p[i * 3] = x; p[i * 3 + 1] = 1 + R() * 18; p[i * 3 + 2] = z;
      const c3 = new THREE.Color().setHSL(0.06 + R() * 0.05, 0.7, 0.55 + R() * 0.3);
      cl[i * 3] = c3.r; cl[i * 3 + 1] = c3.g; cl[i * 3 + 2] = c3.b;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const sprite = keep(glowSprite());
    const pts = new THREE.Points(pg, keep(new THREE.PointsMaterial({
      size: 5, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: true,
    })));
    group.add(pts);
  }

  // ---------- sky dome with city-glow horizon, distant mountains
  {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 16), keep(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0);
        vec3 c = mix(vec3(0.085, 0.06, 0.075), vec3(0.016, 0.018, 0.028), pow(h, 0.45));
        gl_FragColor = vec4(c, 1.0); }`,
    })));
    sky.renderOrder = -1;
    group.add(sky);
    if (env.mountains) {
      const mm = keep(new THREE.MeshBasicMaterial({ color: '#141620', fog: false }));
      for (let k = 0; k < 7; k++) {
        const a = -2.4 + k * 0.62 + R() * 0.3;
        const dist = 4200 + R() * 1500;
        const hgt = 260 + R() * 420;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2000 + R() * 1200, hgt, 32, 1), mm);
        cone.position.set(Math.cos(a) * dist, hgt / 2 - 20, Math.sin(a) * dist);
        cone.scale.z = 0.5 + R() * 0.4; cone.rotation.y = R() * 3;
        group.add(cone);
      }
    }
  }

  // ---------- landmarks
  if (sefPos) {
    // Peace & Friendship Stadium next door
    const body = new THREE.Mesh(new THREE.CylinderGeometry(58, 62, 16, 64, 1), keep(new THREE.MeshStandardMaterial({ color: '#56595f', roughness: 0.8 })));
    body.scale.z = 0.78; body.position.set(sefPos.x, 8, sefPos.z); group.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(62, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.22), keep(new THREE.MeshStandardMaterial({ color: '#c9ccd2', roughness: 0.5, metalness: 0.3 })));
    dome.scale.set(1, 1.2, 0.78); dome.position.set(sefPos.x, 16 - 62 * 1.2 * Math.cos(Math.PI * 0.22), sefPos.z); group.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(61, 0.5, 6, 96), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#9ec8ff').multiplyScalar(3), toneMapped: false })));
    ring.rotation.x = Math.PI / 2; ring.scale.y = 0.78; ring.position.set(sefPos.x, 15.5, sefPos.z); group.add(ring);
  }
  if (env.lycabettus) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(320, 230, 40, 6), keep(new THREE.MeshStandardMaterial({ color: '#151a16', roughness: 1, flatShading: true })));
    const hp = hill.geometry.attributes.position;
    for (let i = 0; i < hp.count; i++) { const y = hp.getY(i); if (y < 110) { hp.setX(i, hp.getX(i) * (1 + (R() - 0.5) * 0.2)); hp.setZ(i, hp.getZ(i) * (1 + (R() - 0.5) * 0.2)); } }
    hill.geometry.computeVertexNormals();
    hill.position.set(-980, 100, 620); group.add(hill);
    const chapel = new THREE.Mesh(new THREE.BoxGeometry(8, 7, 10), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3dd').multiplyScalar(2.5), toneMapped: false })));
    chapel.position.set(-980, 218, 620); group.add(chapel);
  }

  return {
    group,
    update: (dt) => animated.forEach((f) => f(dt)),
    dispose: () => { group.traverse((o2) => o2.geometry && o2.geometry.dispose()); disposables.forEach((d) => d.dispose()); },
  };
}
