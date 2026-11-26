import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Tod's Cookie Club cookies, modelled in 3D like the ones in the shop window:
//   variant 0: soft domed cookie, cracked golden top, melted dark chocolate drizzled over
//              and dripping down the sides, crushed hazelnuts and chocolate chunks
//   variant 1: the same dough with a swirl of cream, pink jam on top and a crumble
// Radius is about 1 unit.

const rng = (seed) => { let s = seed * 9301 + 49297; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the height of the cookie's top at (x, z), shared by the dough and everything on it
function surface(x, z, seed = 0) {
  const r = Math.hypot(x, z);
  const t = Math.min(1, r / 0.97);
  let y = 0.42 + 0.3 * (1 - Math.pow(t, 2.0));
  y += 0.018 * Math.sin(x * 9 + seed) * Math.sin(z * 8 - seed) + 0.012 * Math.sin(x * 21 + z * 17);
  return y;
}
// thin crooked cracks across the baked top
function crack(x, z, seed) {
  const a = Math.abs(Math.sin(6.3 * x + 2.1 * z + seed) * Math.sin(4.7 * z - 3.2 * x + seed * 0.7));
  const b = Math.abs(Math.sin(9.1 * x - 5.3 * z + seed * 1.3));
  return Math.max(1 - smooth(0, 0.07, a), 0.6 * (1 - smooth(0, 0.04, b)));
}

function doughGeometry(seed) {
  const pts = [new THREE.Vector2(0, 0)];
  const ring = [[0.82, 0], [0.91, 0.03], [0.965, 0.1], [0.995, 0.2], [0.995, 0.31], [0.97, 0.42]];
  ring.forEach(([x, y]) => pts.push(new THREE.Vector2(x, y)));
  const N = 28;
  for (let i = 1; i <= N; i++) { const r = 0.97 * (1 - i / N); pts.push(new THREE.Vector2(Math.max(r, 0.0001), 0.42)); }
  pts[pts.length - 1].x = 0;
  const geo = new THREE.LatheGeometry(pts, 160);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const gold = new THREE.Color('#c98f4c'), deep = new THREE.Color('#7f4a1f'), inner = new THREE.Color('#ecc994'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const th = Math.atan2(z, x);
    const wob = 1 + 0.035 * Math.sin(3 * th + seed) + 0.022 * Math.sin(7 * th + seed * 2) + 0.01 * Math.sin(15 * th);
    x *= wob; z *= wob;
    const r = Math.hypot(x, z) / wob;
    let k = 0;
    if (y >= 0.419) {
      y = surface(x, z, seed);
      k = crack(x, z, seed) * smooth(0.05, 0.3, r) * (1 - smooth(0.8, 0.95, r));
      y -= 0.05 * k;
    } else if (y > 0.001) {
      y += 0.01 * Math.sin(th * 11 + seed);
    }
    pos.setXYZ(i, x, y, z);
    // golden middle, darker baked rim and base, pale dough inside the cracks
    const bake = smooth(0.6, 1.0, r) * 0.55 + (y < 0.22 ? 0.5 : 0);
    c.copy(gold).lerp(deep, Math.min(1, bake + 0.08 * Math.sin(x * 40) * Math.sin(z * 37)));
    c.lerp(inner, k * 0.85);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

// melted chocolate: crooked lines poured over the top, running down the edge as drips
function drizzleGeometry(seed) {
  const R = rng(seed + 3);
  const parts = [];
  const lines = 5;
  for (let l = 0; l < lines; l++) {
    const ang = 0.35 + (R() - 0.5) * 0.35;
    const off = (l / (lines - 1) - 0.5) * 1.35 + (R() - 0.5) * 0.08;
    const dir = new THREE.Vector2(Math.cos(ang), Math.sin(ang));
    const nrm = new THREE.Vector2(-dir.y, dir.x);
    const p = [];
    for (let i = 0; i <= 26; i++) {
      const s = (i / 26 - 0.5) * 2.4;
      const wig = Math.sin(i * 0.38 + l * 1.9) * 0.07 + (R() - 0.5) * 0.012;
      let x = dir.x * s + nrm.x * (off + wig), z = dir.y * s + nrm.y * (off + wig);
      const r = Math.hypot(x, z);
      let y;
      if (r < 0.93) y = surface(x, z, seed) + 0.018;
      else {
        // over the rim: hug the side and drip
        const k = Math.min(1, (r - 0.93) / 0.25);
        x *= 0.97 / r * (1 + 0.04 * k); z *= 0.97 / r * (1 + 0.04 * k);
        y = 0.42 - 0.32 * k + 0.02;
      }
      p.push(new THREE.Vector3(x, y, z));
    }
    // only keep the part that is on the cookie
    const on = p.filter((v, i) => Math.hypot(v.x, v.z) < 1.05 || (i > 0 && i < p.length - 1 && Math.random() < 0.3));
    if (on.length < 4) continue;
    const curve = new THREE.CatmullRomCurve3(on);
    parts.push(new THREE.TubeGeometry(curve, 160, 0.048 + R() * 0.018, 14, false));
  }
  // a few heavier drops at the rim
  for (let d = 0; d < 5; d++) {
    const a = R() * Math.PI * 2;
    const drop = new THREE.SphereGeometry(0.06 + R() * 0.025, 16, 12);
    drop.scale(1, 1.5, 1);
    drop.translate(Math.cos(a) * 1.0, 0.12 + R() * 0.1, Math.sin(a) * 1.0);
    parts.push(drop);
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

// broken chocolate chunks and crushed hazelnuts, sitting in the top
function bitsGeometry(seed, count, size, spread, jitter) {
  const R = rng(seed + 11);
  const parts = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.IcosahedronGeometry(size * (0.6 + R() * 0.8), 0);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) pos.setXYZ(k, pos.getX(k) * (1 + (R() - 0.5) * jitter), pos.getY(k) * (0.7 + (R() - 0.5) * jitter), pos.getZ(k) * (1 + (R() - 0.5) * jitter));
    g.rotateX(R() * 6); g.rotateY(R() * 6);
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * spread;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    g.translate(x, surface(x, z, seed) + size * 0.35, z);
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const m = mergeGeometries(parts);
  m.computeVertexNormals();
  return m;
}

// a piped swirl of cream with a spoon of jam on top
function creamGeometry(seed) {
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const r = 0.55 * (1 - Math.pow(t, 1.6)) + 0.02;
    pts.push(new THREE.Vector2(r * (1 + 0.06 * Math.sin(t * 30)), t * 0.4));
  }
  pts.push(new THREE.Vector2(0, 0.4));
  const g = new THREE.LatheGeometry(pts, 96);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const th = Math.atan2(z, x);
    const ridge = 1 + 0.07 * Math.sin(th * 8 + y * 40);
    pos.setXYZ(i, x * ridge, y + surface(0, 0, seed) - 0.03, z * ridge);
  }
  g.computeVertexNormals();
  return g;
}
function jamGeometry(seed) {
  const g = new THREE.SphereGeometry(0.32, 48, 32);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + 0.12 * Math.sin(x * 14 + seed) * Math.sin(z * 12);
    pos.setXYZ(i, x * n * 1.15, Math.max(-0.02, y * 0.5), z * n);
  }
  g.translate(0.05, surface(0, 0, seed) + 0.36, 0.02);
  g.computeVertexNormals();
  return g;
}

function grain() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  const R = rng(5);
  for (let i = 0; i < 9000; i++) { const v = Math.floor(90 + R() * 120); g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.beginPath(); g.arc(R() * S, R() * S, R() * 2.6 + 0.4, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}

export function cookieMaterials() {
  const bump = grain();
  return {
    dough: new THREE.MeshPhysicalMaterial({ vertexColors: true, bumpMap: bump, bumpScale: 2.5, roughness: 0.85, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd7a0'), envMapIntensity: 0.9 }),
    chocolate: new THREE.MeshPhysicalMaterial({ color: '#2e140a', roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 1.1 }),
    nut: new THREE.MeshStandardMaterial({ color: '#c58d50', roughness: 0.7 }),
    chunk: new THREE.MeshStandardMaterial({ color: '#3b1b0c', roughness: 0.45 }),
    cream: new THREE.MeshPhysicalMaterial({ color: '#f6ead9', roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#ffffff') }),
    jam: new THREE.MeshPhysicalMaterial({ color: '#c71f52', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transmission: 0, envMapIntensity: 1.3 }),
    crumble: new THREE.MeshStandardMaterial({ color: '#e2bb7c', roughness: 0.85 })
  };
}

const cache = new Map();
function geometriesFor(variant) {
  if (cache.has(variant)) return cache.get(variant);
  const seed = variant === 0 ? 1.3 : 4.1;
  const g = { dough: doughGeometry(seed) };
  if (variant === 0) {
    g.chocolate = drizzleGeometry(seed);
    g.nut = bitsGeometry(seed, 34, 0.065, 0.62, 0.5);
    g.chunk = bitsGeometry(seed + 5, 10, 0.1, 0.75, 0.3);
  } else {
    g.cream = creamGeometry(seed);
    g.jam = jamGeometry(seed);
    g.crumble = bitsGeometry(seed + 2, 22, 0.04, 0.3, 0.6);
    g.crumble.translate(0, 0.34, 0);
  }
  cache.set(variant, g);
  return g;
}

export function makeCookie(variant, mats) {
  const group = new THREE.Group();
  const g = geometriesFor(variant);
  for (const [key, geo] of Object.entries(g)) group.add(new THREE.Mesh(geo, mats[key]));
  return group;
}
