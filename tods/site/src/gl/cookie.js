import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { simplex3, rng, GLSL_NOISE } from './noise.js';

// Tod's Cookie Club cookies, built in 3D: thick, soft, New York style, the way they sit on the counter.
//   · the dough is two halves that meet in the middle, so the cookie can break open and show its soft
//     inside, with melted chocolate stretching between the halves
//   · the baked crust, the cracks across the top and the crumb inside are drawn per pixel
//   · toppings from the shop: chocolate & hazelnut, Lotus (biscuit cream + a biscuit), red velvet
// Units: radius about 1, the bottom at y = 0, about 0.63 tall in the middle.

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const noise = simplex3(7.3);
const R_TOP = 0.88;
const dome = (r) => 0.392 + 0.238 * (1 - Math.pow(Math.min(1, r / 0.9), 2.2));
// the outline wobbles a little, the same all the way round, so the two halves meet
const wob = (phi) => 1 + 0.028 * Math.sin(3 * phi + 0.7) + 0.017 * Math.sin(5 * phi + 2.1) + 0.008 * Math.sin(11 * phi + 0.4);
// soft lumps across the top
const lumps = (x, z) => 0.048 * noise(x * 2.0 + 5.2, 0.3, z * 2.0 - 1.7) + 0.024 * noise(x * 4.6, 1.9, z * 4.6) + 0.011 * noise(x * 9.8, 4.1, z * 9.8);

// height of the top of the cookie at (x, z): toppings sit on this
export function topAt(x, z) {
  const w = wob(Math.atan2(x, z));
  const x0 = x / w, z0 = z / w;
  return dome(Math.hypot(x0, z0)) + lumps(x0, z0);
}

function profile() {
  const pts = [[0, 0], [0.45, 0], [0.74, 0], [0.83, 0.006], [0.895, 0.022], [0.945, 0.05], [0.977, 0.095], [0.995, 0.15], [1.0, 0.205], [0.992, 0.26], [0.972, 0.31], [0.94, 0.352], [0.9, 0.384]];
  const N = 52;
  for (let i = 1; i <= N; i++) { const r = R_TOP * (1 - i / N); pts.push([Math.max(r, 0.00001), dome(r)]); }
  return pts;
}
const PROFILE = profile();

// where a point of the plain profile ends up once the dough has its lumps and wobble
function shape(x, y, z) {
  const w = wob(Math.atan2(x, z));
  const rim = smooth(0.0, 0.03, y) * (1 - smooth(0.36, 0.4, y));
  const top = smooth(0.3, 0.4, y);
  const rr = 1 + rim * 0.022 * noise(x * 3.1, y * 3.1, z * 3.1);
  return { x: x * w * rr, y: y + top * lumps(x, z), z: z * w * rr };
}

const GOLD = new THREE.Color('#dcb077'), DEEP = new THREE.Color('#93562a'), BOTTOM = new THREE.Color('#6c401d');

// one half of the dough: side +1 is x ≥ 0, side -1 is x ≤ 0
function bodyHalf(side, segments = 112) {
  const pts = PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments, side > 0 ? 0 : Math.PI, Math.PI);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const s = shape(x, y, z);
    pos.setXYZ(i, s.x, s.y, s.z);
    const r0 = Math.hypot(x, z);
    let bake;
    if (y <= 0.002) bake = 1;
    else if (y < 0.37) bake = 0.42 + 0.3 * smooth(0.3, 0.05, y);
    else bake = smooth(0.35, 0.92, r0) * 0.62 + Math.max(0, s.y - y - 0.01) * 7 + 0.16 * Math.max(0, noise(x * 1.6, 7.7, z * 1.6));
    c.copy(GOLD).lerp(DEEP, Math.min(1, bake));
    if (y <= 0.002) c.lerp(BOTTOM, 0.6);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// the outline of the break (the x = 0 plane), as (z, y) points round the edge
function cutOutline() {
  const right = [], left = [];
  for (const [r, y] of PROFILE) {
    const a = shape(0, y, r), b = shape(0, y, -r);
    right.push([a.z, a.y]);
    left.push([b.z, b.y]);
  }
  return right.concat(left.reverse());
}

// the soft inside where the cookie breaks: crumb, a darker crust at the edge, and chocolate
const CRUMB = new THREE.Color('#d9a35f'), CRUMB_LIGHT = new THREE.Color('#efc98a'), CRUST = new THREE.Color('#9c5f2c'), STAIN = new THREE.Color('#7a4a26');
export const BLOBS = [[0.42, 0.29, 0.13], [-0.2, 0.37, 0.14], [-0.62, 0.21, 0.1], [0.06, 0.16, 0.1], [0.72, 0.18, 0.08], [0.2, 0.47, 0.075], [-0.4, 0.12, 0.07]];
// how the break is torn: a rough surface, the same for both halves so they fit back together
export const tearAt = (z, y) => 0.075 * noise(z * 2.1 + 3.3, y * 2.4, 8.1) + 0.034 * noise(z * 5.3, y * 6.1, 2.2) + 0.014 * noise(z * 13, y * 15, 5.5);

function cutFace(side) {
  const outline = cutOutline();
  let zmin = Infinity, zmax = -Infinity;
  for (const [z] of outline) { zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
  const K = 130, M = 46;
  const span = (z) => {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < outline.length; i++) {
      const [z1, y1] = outline[i], [z2, y2] = outline[(i + 1) % outline.length];
      if ((z1 - z) * (z2 - z) > 0 || z1 === z2) continue;
      const y = y1 + (y2 - y1) * ((z - z1) / (z2 - z1));
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    return lo <= hi ? [lo, hi] : [0, 0];
  };
  const positions = [], colors = [], index = [];
  const c = new THREE.Color();
  for (let i = 0; i <= K; i++) {
    const z = lerp(zmin + 0.002, zmax - 0.002, i / K);
    const [lo, hi] = span(z);
    for (let j = 0; j <= M; j++) {
      const y = lerp(lo, hi, j / M);
      const edge = Math.min(y - lo, hi - y, (z - zmin) * 0.6, (zmax - z) * 0.6); // distance to the crust, roughly
      const inside = smooth(0.0, 0.06, edge);
      // melted chocolate has soaked into the crumb round each piece
      let stain = 0;
      const wob2 = 1 + 0.25 * noise(z * 7, y * 7, 1.7);
      for (const [bz, by, br] of BLOBS) stain = Math.max(stain, 1 - smooth(br * 0.7 * wob2, br * 1.45 * wob2, Math.hypot(z - bz, (y - by) * 1.2)));
      stain *= inside;
      const n = noise(z * 9, y * 9, 3.3) * 0.5 + 0.5;
      c.copy(CRUMB).lerp(CRUMB_LIGHT, n * 0.55).lerp(CRUST, 1 - smooth(0.0, 0.045, edge)).lerp(STAIN, stain * 0.55);
      // torn, not cut: the surface rises and dips (the crust round the edge stays put)
      const x = inside * tearAt(z, y) - side * inside * 0.006 * Math.max(0, noise(z * 22, y * 22, 7.1));
      positions.push(x, y, z);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < K; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + M + 1;
    if (side > 0) index.push(a, b, a + 1, b, b + 1, a + 1);
    else index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// pieces of melted chocolate sitting in the break: soft, glossy, slightly slumped domes
function moltenFor(side) {
  const parts = [];
  BLOBS.forEach(([bz, by, br], i) => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 4));
    const n = simplex3(11.3 + i * 3.7);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const f = 1 + 0.2 * n(x * 1.2, y * 1.2, z * 1.2) + 0.05 * n(x * 3.5, y * 3.5, z * 3.5);
      // flattened towards the break, sagging a little downwards like something warm
      const sag = y < 0 ? 1.12 : 0.92;
      pos.setXYZ(k, x * f * 0.5, y * f * sag, z * f * 1.15);
    }
    g.scale(br, br, br);
    g.translate(tearAt(bz, by) - side * br * 0.08, by, bz);
    g.computeVertexNormals();
    parts.push(g);
  });
  return mergeGeometries(parts);
}

// rounded, irregular chunks of dark chocolate
function chunkShape(seed) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3));
  const n = simplex3(seed);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 1 + 0.28 * n(x * 1.3, y * 1.3, z * 1.3) + 0.08 * n(x * 4, y * 4, z * 4);
    pos.setXYZ(i, x * k, y * k * 0.62, z * k);
  }
  g.computeVertexNormals();
  return g;
}
export const CHUNKS = [1.1, 2.7, 4.4, 6.9].map(chunkShape);

function chunksFor(side, seed) {
  const R = rng(seed);
  const tops = [], sides = [];
  let parts = tops;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const add = (x, y, z, size, rx, ry, rz, order = 'XYZ') => {
    if (side * x < size + 0.03) x = side * (size + 0.03 + Math.abs(x) * 0.2);
    e.set(rx, ry, rz, order); q.setFromEuler(e);
    s.set(size * (0.85 + R() * 0.3), size, size * (0.85 + R() * 0.3));
    p.set(x, y, z);
    m.compose(p, q, s);
    parts.push(CHUNKS[Math.floor(R() * CHUNKS.length)].clone().applyMatrix4(m));
  };
  // on the top, half sunk into the dough
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI + R() * 0.4 + (side > 0 ? 0 : Math.PI), r = 0.18 + R() * 0.6;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    const size = 0.085 + R() * 0.06;
    add(x, topAt(x, z) - size * 0.25, z, size, (R() - 0.5) * 0.5, R() * 6, (R() - 0.5) * 0.5);
  }
  // in the sides, facing out
  parts = sides;
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5 + (R() - 0.5) * 0.5) / 4 * Math.PI + (side > 0 ? 0 : Math.PI);
    const y = 0.1 + R() * 0.2;
    const size = 0.07 + R() * 0.05;
    const r = (0.985 - size * 0.35) * wob(a);
    add(Math.sin(a) * r, y, Math.cos(a) * r, size, Math.PI / 2 + (R() - 0.5) * 0.4, a, (R() - 0.5) * 0.4, 'YXZ');
  }
  return { top: mergeGeometries(tops), side: mergeGeometries(sides) };
}

// the dough: baked crust with a few deep fissures across the top, a fine grain and sugar that catches
// the light, all drawn per pixel. The soft inside (crumb) shows glossy melted chocolate.
function doughMaterial({ crumb = false, lite = false } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: crumb ? 0.86 : 0.74,
    sheen: crumb ? 0.22 : 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(crumb ? '#ffe2b4' : '#ffd29a'),
    envMapIntensity: 0.85
  });
  if (lite) mat.defines = { TN_LITE: '' };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCrack = { value: crumb ? 0 : 1 };
    sh.uniforms.uBump = { value: crumb ? 0.9 : 1.2 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\nvObjN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;\nuniform float uCrack;\nuniform float uBump;\n' + GLSL_NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float topness = uCrack * smoothstep(0.45, 0.8, normalize(vObjN).y) * smoothstep(0.33, 0.42, vObj.y) * (1.0 - smoothstep(0.8, 0.9, length(vObj.xz)));
        vec2 warp = vec2(tn_snoise(vObj * 2.3), tn_snoise(vObj * 2.3 + 17.0)) * 0.24;
        vec2 F = tn_cellular(vObj.xz * 2.5 + warp + vec2(4.7, 1.3));
        float edgeD = F.y - F.x;
        // only some of the cell borders open up, mostly away from the middle
        float mask = smoothstep(-0.15, 0.4, tn_snoise(vec3(vObj.xz * 1.35, 3.1))) * smoothstep(0.15, 0.5, length(vObj.xz));
        float crack = (1.0 - smoothstep(0.05, 0.15, edgeD + 0.035 * tn_snoise(vObj * 18.0))) * topness * mask;
        float toast = (1.0 - smoothstep(0.1, 0.26, edgeD)) * topness * mask * (1.0 - crack);
        float g1 = tn_snoise(vObj * 5.0), g2 = tn_snoise(vObj * 24.0), g3 = tn_snoise(vObj * 2.4 + 9.0);
        diffuseColor.rgb *= 0.9 + 0.13 * g1 + 0.06 * g2;
        // toasted patches on the outer top and round the rim
        float browned = uCrack * smoothstep(0.15, 0.7, g3) * smoothstep(0.35, 0.85, length(vObj.xz));
        diffuseColor.rgb *= 1.0 - 0.18 * browned;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.62, 0.37) * diffuse, crack * 0.8);
        diffuseColor.rgb *= 1.0 - 0.28 * toast;
        float choc = (1.0 - uCrack) * (1.0 - smoothstep(0.12, 0.3, dot(vColor.rgb, vec3(0.3333))));
        // the soft inside: an airy crumb with little pockets, pulled into streaks where it tore,
        // a moist darker centre and glossy pools of melted chocolate
        float crumbK = (1.0 - uCrack) * (1.0 - choc);
        vec2 P = tn_cellular(vec2(vObj.z * 30.0, vObj.y * 34.0) + tn_snoise(vObj * 9.0) * 0.4);
        float pocket = (1.0 - smoothstep(0.0, 0.24, P.x)) * crumbK * smoothstep(-0.2, 0.5, tn_snoise(vObj * 4.0));
        float rim = smoothstep(0.34, 0.5, P.x) * (1.0 - smoothstep(0.5, 0.7, P.x)) * crumbK;
        float streak = tn_snoise(vec3(vObj.z * 22.0, vObj.y * 9.0, 2.0)) * crumbK;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.66, 0.5), pocket);
        diffuseColor.rgb *= 1.0 + 0.1 * rim + 0.07 * streak;
        float core = crumbK * (1.0 - smoothstep(0.05, 0.42, length(vec2(vObj.z * 0.8, vObj.y - 0.26))));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.96, 0.84, 0.64), core * 0.5);

        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.065, 0.025), choc * 0.6);
        #ifdef TN_LITE
        float sugar = 0.0;
        #else
        float sugar = uCrack * smoothstep(0.62, 0.95, tn_snoise(vObj * 46.0)) * (1.0 - crack);
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.22, sugar * 0.7);
        roughnessFactor = mix(roughnessFactor, 0.14, choc);
        roughnessFactor = mix(roughnessFactor, 0.5, core);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef TN_LITE
        float hb = 0.5 * tn_snoise(vObj * 8.0) + 0.42 * tn_snoise(vObj * 19.0) - crack * 2.6 + toast * 0.5;
        #else
        float hb = 0.5 * tn_snoise(vObj * 8.0) + 0.38 * tn_snoise(vObj * 14.0) + 0.24 * tn_snoise(vObj * 31.0) + 0.12 * tn_snoise(vObj * 70.0) - crack * 2.6 + toast * 0.5;
        #endif
        hb += -pocket * 1.4 + streak * 0.7;
        normal = tn_perturb(-vViewPosition, normal, vec2(dFdx(hb), dFdy(hb)) * uBump * 0.045, faceDirection);`);
  };
  return mat;
}

// ── toppings ──

// melted chocolate poured across the top, uneven like a spoon drizzle, running down the edge
function drizzle(seed) {
  const R = rng(seed + 3);
  const parts = [];
  const P = new THREE.Vector3(), V = new THREE.Vector3();
  const lines = 5;
  for (let l = 0; l < lines; l++) {
    const ang = 0.3 + (R() - 0.5) * 0.8;
    const off = (l / (lines - 1) - 0.5) * 1.25 + (R() - 0.5) * 0.12;
    const dir = new THREE.Vector2(Math.cos(ang), Math.sin(ang)), nrm = new THREE.Vector2(-dir.y, dir.x);
    const freq = 0.28 + R() * 0.2, amp = 0.05 + R() * 0.05;
    const p = [];
    for (let i = 0; i <= 28; i++) {
      const s = (i / 28 - 0.5) * 2.5;
      const wig = Math.sin(i * freq * 1.4 + l * 1.9) * amp + (R() - 0.5) * 0.014;
      let x = dir.x * s + nrm.x * (off + wig), z = dir.y * s + nrm.y * (off + wig);
      const r = Math.hypot(x, z);
      let y;
      if (r < 0.86) y = topAt(x, z) + 0.014;
      else {
        // over the rim: it hugs the side and runs down
        const k = Math.min(1, (r - 0.86) / 0.3);
        const rr = lerp(0.88, 1.012, Math.min(1, k * 2)) * wob(Math.atan2(x, z));
        x *= rr / r; z *= rr / r;
        y = lerp(topAt(x * 0.86 / rr, z * 0.86 / rr) + 0.01, 0.17 + R() * 0.06, k);
      }
      p.push(new THREE.Vector3(x, y, z));
    }
    const curve = new THREE.CatmullRomCurve3(p);
    const SEG = 180, RAD = 12;
    const base = 0.044 + R() * 0.016;
    const tube = new THREE.TubeGeometry(curve, SEG, base, RAD, false);
    const pos = tube.attributes.position;
    const ph = R() * 6;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      curve.getPointAt(t, P);
      const f = 0.72 + 0.5 * Math.pow(0.5 + 0.5 * Math.sin(t * Math.PI * (3 + (l % 2)) + ph), 2) + 0.12 * Math.sin(t * 41 + ph);
      const onTop = Math.hypot(P.x, P.z) < 0.86;
      for (let j = 0; j <= RAD; j++) {
        const k = i * (RAD + 1) + j;
        V.fromBufferAttribute(pos, k).sub(P).multiplyScalar(f);
        if (onTop) { V.y *= 0.6; V.x *= 1.12; V.z *= 1.12; }
        pos.setXYZ(k, P.x + V.x, P.y + V.y, P.z + V.z);
      }
    }
    tube.computeVertexNormals();
    parts.push(tube);
    // a drop hanging from each end that ran over the rim
    [p[0], p[p.length - 1]].forEach((e) => {
      if (Math.hypot(e.x, e.z) < 0.95) return;
      const drop = new THREE.SphereGeometry(base * 1.4, 18, 14);
      drop.scale(1, 1.35, 1);
      drop.translate(e.x * 1.01, e.y - base * 0.4, e.z * 1.01);
      parts.push(drop);
    });
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// crumbs, nuts, red velvet crumble: little irregular bits scattered over a surface
function bits({ seed, count, size, at, flat = 0.7, detail = 1, jitter = 0.35 }) {
  const R = rng(seed);
  const parts = [];
  for (let i = 0; i < count; i++) {
    let g = new THREE.IcosahedronGeometry(size * (0.55 + R() * 0.9), detail);
    if (detail > 0) g = mergeVertices(g);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) * (1 + (R() - 0.5) * jitter), pos.getY(k) * (flat + (R() - 0.5) * jitter), pos.getZ(k) * (1 + (R() - 0.5) * jitter));
    g.rotateX(R() * 6); g.rotateY(R() * 6);
    const [x, y, z] = at(R, size);
    g.translate(x, y, z);
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const m = mergeGeometries(parts);
  m.computeVertexNormals();
  return m;
}

// a smooth layer of spread (biscuit cream) lying on the top, with a soft rounded edge
const SPREAD_R = 0.76, SPREAD_T = 0.085;
const spreadAt = (x, z) => SPREAD_T * Math.pow(Math.max(0, 1 - Math.pow(Math.hypot(x, z) / SPREAD_R, 7)), 0.55);
function spread(seed = 4) {
  const n = simplex3(seed);
  const RINGS = 26, SEG = 120;
  const positions = [], index = [];
  const edgeR = (a) => SPREAD_R * (1 + 0.06 * Math.sin(3 * a + seed) + 0.03 * Math.sin(7 * a + 1.3 * seed));
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;
    for (let j = 0; j < SEG; j++) {
      const a = (j / SEG) * Math.PI * 2;
      const r = edgeR(a) * t;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      const h = SPREAD_T * Math.pow(Math.max(0, 1 - Math.pow(t, 7)), 0.55) * (1 + 0.12 * n(x * 3, 0, z * 3));
      positions.push(x, topAt(x, z) + 0.004 + h, z);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG), c = a + SEG, d = b + SEG;
    index.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// a caramelised biscuit with a scalloped edge and a pressed border (no brand marks)
function biscuit() {
  const W = 0.92, H = 0.6, rad = 0.09;
  const hw = W / 2 - rad, hh = H / 2 - rad;
  const segs = [W - 2 * rad, Math.PI * rad / 2, H - 2 * rad, Math.PI * rad / 2, W - 2 * rad, Math.PI * rad / 2, H - 2 * rad, Math.PI * rad / 2];
  const per = segs.reduce((a, b) => a + b, 0);
  const pts = [];
  const N = 140;
  for (let i = 0; i < N; i++) {
    const t = i / N;
    let d = t * per, k = 0;
    while (k < 7 && d > segs[k]) { d -= segs[k]; k++; }
    let x, y;
    switch (k) {
      case 0: x = -hw + d; y = -H / 2; break;
      case 1: { const a = -Math.PI / 2 + d / rad; x = hw + Math.cos(a) * rad; y = -hh + Math.sin(a) * rad; break; }
      case 2: x = W / 2; y = -hh + d; break;
      case 3: { const a = d / rad; x = hw + Math.cos(a) * rad; y = hh + Math.sin(a) * rad; break; }
      case 4: x = hw - d; y = H / 2; break;
      case 5: { const a = Math.PI / 2 + d / rad; x = -hw + Math.cos(a) * rad; y = hh + Math.sin(a) * rad; break; }
      case 6: x = -W / 2; y = hh - d; break;
      default: { const a = Math.PI + d / rad; x = -hw + Math.cos(a) * rad; y = -hh + Math.sin(a) * rad; }
    }
    const s = 1 + 0.022 * Math.cos(t * Math.PI * 2 * 28); // scallops
    pts.push(new THREE.Vector2(x * s, y * s));
  }
  const shapeOut = new THREE.Shape(pts);
  const g = new THREE.ExtrudeGeometry(shapeOut, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3, curveSegments: 8 });
  g.center();
  // the pressed border and a little grain, as a bump map
  const c = document.createElement('canvas'); c.width = 512; c.height = 340;
  const x2 = c.getContext('2d');
  x2.fillStyle = '#7a7a7a'; x2.fillRect(0, 0, 512, 340);
  x2.strokeStyle = '#d8d8d8'; x2.lineWidth = 14; x2.lineJoin = 'round';
  x2.beginPath(); x2.roundRect(38, 38, 436, 264, 30); x2.stroke();
  x2.lineWidth = 5; x2.strokeStyle = '#bdbdbd';
  for (let i = 0; i < 22; i++) { const xx = 70 + i * 17.5; x2.beginPath(); x2.moveTo(xx, 62); x2.lineTo(xx, 74); x2.stroke(); x2.beginPath(); x2.moveTo(xx, 266); x2.lineTo(xx, 278); x2.stroke(); }
  const R = rng(9);
  for (let i = 0; i < 1600; i++) { const v = 100 + R() * 70; x2.fillStyle = `rgba(${v},${v},${v},0.6)`; x2.fillRect(R() * 512, R() * 340, 2, 2); }
  const tex = new THREE.CanvasTexture(c);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (W * 1.06) + 0.5, uv.getY(i) / (H * 1.06) + 0.5);
  return { geo: g, bump: tex };
}

// piped cream cheese frosting: a thick star-tipped ribbon spiralling up
function frosting() {
  const pts = [];
  const TURNS = 2.6, N = 140;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = t * TURNS * Math.PI * 2;
    const r = lerp(0.5, 0.06, Math.pow(t, 0.9));
    pts.push(new THREE.Vector3(Math.sin(a) * r, lerp(0.07, 0.42, Math.pow(t, 0.85)), Math.cos(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const SEG = 320, RAD = 32;
  const tube = new THREE.TubeGeometry(curve, SEG, 0.15, RAD, false);
  const pos = tube.attributes.position;
  const P = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG;
    curve.getPointAt(t, P);
    const taper = lerp(1, 0.45, Math.pow(t, 1.4)) * (t > 0.97 ? Math.max(0.15, (1 - t) / 0.03) : 1) * Math.min(1, 0.55 + t * 12);
    for (let j = 0; j <= RAD; j++) {
      const k = i * (RAD + 1) + j;
      const ridge = 1 + 0.2 * Math.cos((j / RAD) * Math.PI * 2 * 8);
      V.fromBufferAttribute(pos, k).sub(P).multiplyScalar(taper * ridge);
      V.y *= 0.8;
      pos.setXYZ(k, P.x + V.x, P.y + V.y, P.z + V.z);
    }
  }
  tube.computeVertexNormals();
  const lift = topAt(0, 0) - 0.06;
  tube.translate(0, lift, 0);
  return { geo: tube, curve, lift };
}

export function cookieKit({ lite = false } = {}) {
  const mats = {
    dough: doughMaterial({ lite }),
    crumb: doughMaterial({ crumb: true, lite }),
    chocolate: new THREE.MeshPhysicalMaterial({ color: '#3b1d10', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: new THREE.Color('#7a4a33'), envMapIntensity: 1.0 }),
    strand: new THREE.MeshPhysicalMaterial({ color: '#3a1b0c', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 }),
    molten: new THREE.MeshPhysicalMaterial({ color: '#2f1508', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.25, sheenColor: new THREE.Color('#8a5638'), envMapIntensity: 1.25 }),
    nut: new THREE.MeshStandardMaterial({ color: '#b98049', roughness: 0.62 }),
    caramel: new THREE.MeshPhysicalMaterial({ color: '#93582f', roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#d9a273'), envMapIntensity: 1.0 }),
    crumbs: new THREE.MeshStandardMaterial({ color: '#8a4f24', roughness: 0.95 }),
    biscuit: new THREE.MeshStandardMaterial({ color: '#a7612d', roughness: 0.85 }),
    frosting: new THREE.MeshPhysicalMaterial({ color: '#f4ece1', roughness: 0.62, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), envMapIntensity: 0.9 }),
    velvet: new THREE.MeshStandardMaterial({ color: '#8a2531', roughness: 1 })
  };

  const halves = [1, -1].map((side) => ({ side, body: bodyHalf(side), cut: cutFace(side), molten: moltenFor(side), chunks: chunksFor(side, side > 0 ? 3 : 8) }));

  // the toppings, built once and shared
  const top = {};
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(drizzle(1.3), mats.chocolate));
    g.add(new THREE.Mesh(bits({ seed: 21, count: 26, size: 0.075, flat: 0.55, at: (R, s) => { const a = R() * 6.283, r = Math.sqrt(R()) * 0.7; const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, topAt(x, z) + s * 0.3, z]; } }), mats.nut));
    top.choco = g;
  }
  {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(spread(4), mats.caramel));
    g.add(new THREE.Mesh(bits({ seed: 31, count: 70, size: 0.035, flat: 0.75, detail: 0, jitter: 0.6, at: (R, s) => { const a = -0.4 + R() * 3.2, r = 0.12 + Math.sqrt(R()) * 0.55; const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, topAt(x, z) + 0.004 + spreadAt(x, z) + s * 0.35, z]; } }), mats.crumbs));
    const b = biscuit();
    const bm = mats.biscuit.clone();
    bm.bumpMap = b.bump; bm.bumpScale = 5;
    const biscuitMesh = new THREE.Mesh(b.geo, bm);
    biscuitMesh.rotation.set(-0.78, 0.42, 0.08, 'YXZ');
    biscuitMesh.position.set(0.06, topAt(0, -0.28) + 0.16, -0.3);
    g.add(biscuitMesh);
    top.caramel = g;
  }
  {
    const g = new THREE.Group();
    const f = frosting();
    g.add(new THREE.Mesh(f.geo, mats.frosting));
    const P = new THREE.Vector3();
    g.add(new THREE.Mesh(bits({ seed: 41, count: 80, size: 0.042, flat: 0.85, detail: 1, jitter: 0.55, at: (R) => { const t = 0.25 + R() * 0.75; f.curve.getPointAt(t, P); return [P.x + (R() - 0.5) * 0.12, P.y + f.lift + 0.12 + R() * 0.03, P.z + (R() - 0.5) * 0.12]; } }), mats.velvet));
    g.add(new THREE.Mesh(bits({ seed: 43, count: 18, size: 0.035, flat: 0.85, detail: 1, jitter: 0.55, at: (R, s) => { const a = R() * 6.283, r = 0.55 + R() * 0.25; const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, topAt(x, z) + s * 0.3, z]; } }), mats.velvet));
    top.velvet = g;
  }

  // a cookie: two halves that can break apart, chocolate strands between them, a place for toppings
  function makeCookie() {
    const root = new THREE.Group();
    const dough = doughMaterial({ lite });
    const chunkMat = mats.chocolate.clone();
    const topChunks = [];
    const parts = halves.map((h) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(h.body, dough));
      const cut = new THREE.Mesh(h.cut, mats.crumb);
      cut.visible = false; // only seen when the cookie is broken
      g.add(cut);
      const molten = new THREE.Mesh(h.molten, mats.molten);
      molten.visible = false;
      g.add(molten);
      cut.userData.molten = molten;
      const tc = new THREE.Mesh(h.chunks.top, chunkMat);
      topChunks.push(tc);
      g.add(tc);
      g.add(new THREE.Mesh(h.chunks.side, chunkMat));
      root.add(g);
      return { g, cut, side: h.side };
    });
    // melted chocolate pulling between the halves
    const strands = [0, 1, 3].map((b) => {
      const geo = new THREE.CylinderGeometry(1, 1, 1, 10, 24, true);
      const m = new THREE.Mesh(geo, mats.strand);
      m.visible = false;
      m.frustumCulled = false;
      root.add(m);
      const [bz, by, br] = BLOBS[b];
      return { m, geo, base: Float32Array.from(geo.attributes.position.array), z: bz, y: by, tip: tearAt(bz, by), br, r: Math.min(0.055, br * 0.5), droop: 0.14 + b * 0.03, ph: b * 1.7 };
    });
    const toppings = new THREE.Group();
    root.add(toppings);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    // s: 0 whole … 1 broken wide open
    const setBreak = (s) => {
      const open = Math.min(1, Math.max(0, s));
      const apart = 0.9 * open, turn = 0.8 * open;
      parts.forEach(({ g, cut, side }) => {
        g.position.set(side * apart, 0.05 * open, 0);
        g.rotation.set(0, side * turn, side * -0.08 * open);
        g.updateMatrix();
        cut.visible = open > 0.001;
        cut.userData.molten.visible = cut.visible;
      });
      strands.forEach((st) => {
        const show = open > 0.02 && open < 0.9;
        st.m.visible = show;
        if (!show) return;
        // the same point of the break on each half
        A.set(st.tip - st.br * 0.38, st.y, st.z).applyMatrix4(parts[0].g.matrix);
        B.set(st.tip + st.br * 0.38, st.y, st.z).applyMatrix4(parts[1].g.matrix);
        D.subVectors(B, A);
        const len = D.length();
        D.normalize();
        U.crossVectors(D, UP).normalize();
        W.crossVectors(U, D).normalize();
        const thin = Math.max(0.16, 0.62 - open * 0.55);
        const sag = st.droop * len + 0.06 * open;
        const arr = st.geo.attributes.position.array, base = st.base;
        for (let v = 0; v < arr.length; v += 3) {
          const t = base[v + 1] + 0.5; // 0 … 1 along the strand
          const k = thin + (1 - thin) * Math.pow(Math.abs(2 * t - 1), 2.4);
          C.lerpVectors(A, B, t);
          C.y -= sag * 4 * t * (1 - t);
          // not a perfect line: warm chocolate twists a little as it stretches
          const w = Math.sin(Math.PI * t) * len * 0.035;
          C.x += U.x * w * Math.sin(t * 9 + st.ph); C.z += U.z * w * Math.sin(t * 9 + st.ph);
          C.y += w * 0.6 * Math.sin(t * 6.5 + st.ph * 1.3);
          const rr = st.r * k;
          arr[v] = C.x + (U.x * base[v] + W.x * base[v + 2] * 0.8) * rr;
          arr[v + 1] = C.y + (U.y * base[v] + W.y * base[v + 2] * 0.8) * rr;
          arr[v + 2] = C.z + (U.z * base[v] + W.z * base[v + 2] * 0.8) * rr;
        }
        st.geo.attributes.position.needsUpdate = true;
        st.geo.computeVertexNormals();
      });
    };
    setBreak(0);
    return { root, parts, strands, toppings, setBreak, dough, chunkMat, topChunks };
  }

  return { mats, top, makeCookie, topAt, chunks: CHUNKS };
}
