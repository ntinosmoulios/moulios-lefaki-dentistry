import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Everything a Tod's drink can be served in, built from turned profiles (like a potter's wheel):
//   cold-cup  the clear takeaway cup with the round sticker, flat lid and a pink straw
//   paper     the hot takeaway cup with a pink sleeve and a brown lid
//   glass     a tall glass for a freddo «για εδώ», with ice and a straw
//   cup       a cappuccino cup on a pink saucer
//   demi      an espresso cup on a pink saucer
// Each vessel stands with its base at y = 0; `height` and `width` are used to fit it in a frame.

const V = (x, y) => new THREE.Vector2(x, y);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function lathe(points, mat, segments = 128) {
  const geo = new THREE.LatheGeometry(points.map(([x, y]) => V(x, y)), segments);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  return m;
}

// A band of a cone, used for stickers and sleeves: u runs around, v runs up.
function band(rBottom, rTop, y0, y1, mat, thetaLength = Math.PI * 2) {
  const geo = new THREE.CylinderGeometry(rTop, rBottom, y1 - y0, 48, 1, true, -thetaLength / 2, thetaLength);
  const m = new THREE.Mesh(geo, mat);
  m.position.y = (y0 + y1) / 2;
  return m;
}

function straw(mat, length, x, z, tilt) {
  const outer = new THREE.CylinderGeometry(0.09, 0.09, length, 28, 1, true);
  const inner = new THREE.CylinderGeometry(0.066, 0.066, length, 28, 1, true);
  inner.scale(-1, 1, 1); // faces inwards
  const ring = new THREE.RingGeometry(0.066, 0.09, 28);
  ring.rotateX(-Math.PI / 2); ring.translate(0, length / 2, 0);
  const m = new THREE.Group();
  m.add(new THREE.Mesh(outer, mat), new THREE.Mesh(inner, mat), new THREE.Mesh(ring, mat));
  m.position.set(x, 0, z);
  m.rotation.z = tilt;
  return m;
}

// Condensation on a cold drink: small clear beads scattered over the outside where the
// drink is, a few running drops among them.
function droplets(rAt, y0, y1, mat, count = 170) {
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const d = new THREE.Object3D();
  let s = 7;
  const R = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < count; i++) {
    const y = y0 + (y1 - y0) * Math.pow(R(), 0.8);
    const a = R() * Math.PI * 2;
    const r = rAt(y) + 0.012;
    const size = 0.012 + Math.pow(R(), 3) * 0.04;
    d.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    d.lookAt(0, y, 0);
    d.scale.set(size, size * (1 + R() * 0.6), size * 0.45);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
  }
  return mesh;
}

// The coffee inside a clear vessel: a turned column coloured from coffee (bottom) to foam (top),
// with a marbled edge where they meet (worked out per pixel), and a bubbly disc on top.
export class Liquid {
  constructor(radiusAt, bottom, mats) {
    this.radiusAt = radiusAt;
    this.bottom = bottom;
    this.uniforms = {
      uCoffee: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
      uStart: { value: 0.5 }, uY0: { value: 0 }, uY1: { value: 1 }, uMarble: { value: 1 }
    };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.36, envMapIntensity: 0.8 });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vLocal;
          uniform vec3 uCoffee; uniform vec3 uFoam; uniform float uStart, uY0, uY1, uMarble;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float th = atan(vLocal.z, vLocal.x);
          float hh = (vLocal.y - uY0) / max(0.0001, uY1 - uY0);
          float wob = uMarble * (0.045 * sin(th * 5.0 + vLocal.y * 7.0) + 0.028 * sin(th * 11.0 - vLocal.y * 13.0) + 0.016 * sin(th * 23.0 + vLocal.y * 3.0));
          float k = smoothstep(uStart - 0.05, uStart + 0.025, hh + wob);
          float streak = 0.06 * sin(th * 37.0 + vLocal.y * 21.0) * (1.0 - k) * smoothstep(uStart - 0.3, uStart, hh);
          vec3 cell = floor(vLocal * 55.0);
          float bub = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          vec3 coffee = uCoffee * (1.0 + streak) * mix(0.72, 1.12, smoothstep(0.0, uStart, hh));
          vec3 foam = uFoam * (0.93 + 0.1 * bub) - vec3(0.05, 0.04, 0.03) * step(0.93, bub);
          diffuseColor.rgb = mix(coffee, foam, k);`);
    };
    mat.customProgramCacheKey = () => 'tods-liquid';
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.top = new THREE.Mesh(new THREE.CircleGeometry(1, 64), mats.foamTop.clone());
    this.top.rotation.x = -Math.PI / 2;
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.top);
  }
  build(spec) {
    const { fill, foamStart, coffee, foam, marble = 1 } = spec;
    const y0 = this.bottom, y1 = this.bottom + fill;
    if (Math.abs((this.level ?? -1) - y1) > 0.0005) {
      const pts = [V(0, y0)];
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const y = y0 + ((y1 - y0) * i) / N;
        pts.push(V(Math.max(0.01, this.radiusAt(y) - 0.018), y));
      }
      pts.push(V(0, y1));
      const geo = new THREE.LatheGeometry(pts, 64);
      geo.computeVertexNormals();
      this.mesh.geometry.dispose();
      this.mesh.geometry = geo;
      const r = this.radiusAt(y1) - 0.02;
      this.top.position.y = y1 + 0.002;
      this.top.scale.setScalar(Math.max(0.01, r));
    }
    const u = this.uniforms;
    u.uCoffee.value.copy(coffee); u.uFoam.value.copy(foam);
    u.uStart.value = foamStart; u.uY0.value = y0; u.uY1.value = y1; u.uMarble.value = marble;
    this.top.material.color.copy(foam).multiplyScalar(1.04);
    this.level = y1;
  }
}

export function buildVessels(mats, tex) {
  const vessels = {};

  // ── clear takeaway cup ──
  {
    const H = 3.0, rb = 0.62, rt = 0.92;
    const rAt = (y) => rb + ((rt - rb) * Math.min(H, Math.max(0, y))) / H;
    const g = new THREE.Group();
    const t = 0.05;
    const body = lathe([[0, 0], [rb - 0.05, 0], [rb, 0.045], [rt, H], [rt - t, H], [rb - t, 0.045 + t], [rb - 0.05, t], [0, t]], mats.plastic);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rt - 0.005, 0.05, 14, 128), mats.plastic);
    rim.rotation.x = Math.PI / 2; rim.position.y = H;
    const lid = lathe([[0, H + 0.15], [0.78, H + 0.15], [0.86, H + 0.12], [0.92, H + 0.08], [0.99, H + 0.06], [1.0, H - 0.03], [0.95, H - 0.03], [0.94, H + 0.03], [0.86, H + 0.07], [0.78, H + 0.1], [0, H + 0.1]], mats.plastic);
    const sticker = band(rAt(0.78) + 0.01, rAt(2.02) + 0.01, 0.78, 2.02, mats.sticker, 1.62);
    const s = straw(mats.straw, 4.4, 0.22, 0.12, -0.11);
    s.position.y = 0.5 + 2.2;
    const liquid = new Liquid((y) => rAt(y) - 0.045, 0.06 + 0.05, mats);
    const lidRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 12, 96), mats.plastic);
    lidRing.rotation.x = Math.PI / 2; lidRing.position.y = H + 0.16;
    lid.add(lidRing);
    const beads = droplets(rAt, 0.25, 2.55, mats.bead);
    g.add(liquid.group, body, rim, lid, sticker, s, beads);
    vessels['cold-cup'] = { group: g, height: H + 0.1, width: 2 * rt, tilt: 0.1, liquid, lid: true, steamY: null, lidMesh: lid, strawMesh: s };
  }

  // ── hot takeaway cup ──
  {
    const H = 2.7, rb = 0.6, rt = 0.86;
    const rAt = (y) => rb + ((rt - rb) * Math.min(H, Math.max(0, y))) / H;
    const g = new THREE.Group();
    const t = 0.04;
    const body = lathe([[0, 0], [rb - 0.04, 0], [rb, 0.035], [rt, H], [rt - t, H], [rb - t, 0.035 + t], [0, t]], mats.paper);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rt - 0.01, 0.055, 14, 128), mats.paper);
    rim.rotation.x = Math.PI / 2; rim.position.y = H;
    const y0 = 0.6, y1 = 1.85, sw = 0.035;
    const sleeve = lathe([[rAt(y0) + 0.004, y0], [rAt(y0) + sw, y0 + 0.01], [rAt(y1) + sw, y1 - 0.01], [rAt(y1) + 0.004, y1], [rAt(y0) + 0.004, y0]], mats.sleeve);
    const sticker = band(rAt(0.66) + sw + 0.008, rAt(1.79) + sw + 0.008, 0.66, 1.79, mats.sticker, 1.5);
    const lid = lathe([[0, H + 0.17], [0.34, H + 0.17], [0.42, H + 0.26], [0.74, H + 0.26], [0.83, H + 0.19], [0.91, H + 0.13], [0.95, H + 0.06], [0.95, H - 0.06], [0.9, H - 0.06], [0.89, H + 0.04], [0.8, H + 0.13], [0.42, H + 0.19], [0.34, H + 0.11], [0, H + 0.11]], mats.lid);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: 0x0d0604 }));
    hole.scale.set(1.8, 1, 1); hole.rotation.x = -Math.PI / 2; hole.position.set(0, H + 0.265, 0.6);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 12, 96), mats.lid);
    lip.rotation.x = Math.PI / 2; lip.position.y = H + 0.26;
    g.add(body, rim, sleeve, sticker, lid, hole, lip);
    vessels.paper = { group: g, height: H + 0.26, width: 2 * rt, tilt: 0.14, liquid: null, lid: true, steamY: H + 0.22, steamX: 0 };
  }

  // ── tall glass ──
  {
    const H = 3.1, rb = 0.6, rt = 0.72, base = 0.3, wall = 0.045;
    const rIn = (y) => rb - wall + ((rt - rb) * Math.min(H, Math.max(base, y))) / H;
    const g = new THREE.Group();
    const body = lathe([[0, 0], [rb - 0.03, 0], [rb, 0.04], [rt, H], [rt - wall, H], [rb - wall, base], [0, base]], mats.glass);
    const liquid = new Liquid(rIn, base + 0.005, mats);
    const s = straw(mats.straw, 4.6, -0.2, 0.1, 0.13);
    s.position.y = base + 2.25;
    const ice = new THREE.Group();
    const cube = new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.08);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(cube, mats.ice);
      const a = (i / 4) * Math.PI * 2 + 0.6;
      m.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
      m.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      m.userData.phase = i * 1.7;
      ice.add(m);
    }
    g.add(liquid.group, ice, body, s, droplets(rIn, 0.4, 2.7, mats.bead, 140));
    vessels.glass = { group: g, height: H, width: 2 * rt, tilt: 0.16, liquid, ice, lid: false, steamY: null };
  }

  // ── cappuccino cup on a saucer ──
  const saucer = (scale) => lathe([[0, 0], [0.62, 0], [0.7, 0.035], [1.22, 0.1], [1.38, 0.16], [1.42, 0.19], [1.36, 0.19], [1.18, 0.135], [0.7, 0.075], [0, 0.075]].map(([x, y]) => [x * scale, y * scale]), mats.saucer, 96);
  const handle = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), 48, r, 14, false), mats.ceramic);
  {
    const g = new THREE.Group();
    const cup = lathe([[0, 0], [0.4, 0], [0.44, 0.05], [0.62, 0.45], [0.8, 1.06], [0.825, 1.17], [0.805, 1.2], [0.775, 1.17], [0.745, 1.05], [0.57, 0.45], [0.38, 0.16], [0, 0.14]], mats.ceramic, 96);
    const h = handle([[0.7, 0.98], [1.02, 0.96], [1.14, 0.72], [1.0, 0.42], [0.6, 0.38]], 0.07);
    const surface = new THREE.Mesh(new THREE.CircleGeometry(0.728, 64), mats.surface.clone());
    surface.rotation.x = -Math.PI / 2; surface.position.y = 1.05;
    const cupG = new THREE.Group(); cupG.add(cup, h, surface); cupG.position.y = 0.075;
    g.add(saucer(1), cupG);
    vessels.cup = { group: g, height: 1.3, width: 2.84, tilt: 0.5, liquid: null, surface, lid: false, steamY: 1.35 };
  }

  // ── espresso cup on a saucer ──
  {
    const g = new THREE.Group();
    const cup = lathe([[0, 0], [0.3, 0], [0.335, 0.04], [0.47, 0.34], [0.56, 0.78], [0.575, 0.86], [0.556, 0.885], [0.532, 0.86], [0.51, 0.76], [0.43, 0.33], [0.28, 0.12], [0, 0.1]], mats.ceramic, 96);
    const h = handle([[0.5, 0.7], [0.74, 0.7], [0.82, 0.52], [0.7, 0.32], [0.44, 0.3]], 0.055);
    const surface = new THREE.Mesh(new THREE.CircleGeometry(0.505, 64), mats.surface.clone());
    surface.rotation.x = -Math.PI / 2; surface.position.y = 0.745;
    const cupG = new THREE.Group(); cupG.add(cup, h, surface); cupG.position.y = 0.06;
    g.add(saucer(0.78), cupG);
    vessels.demi = { group: g, height: 0.98, width: 2.22, tilt: 0.55, liquid: null, surface, lid: false, steamY: 1.0 };
  }

  for (const v of Object.values(vessels)) {
    v.group.visible = false;
    v.group.scale.setScalar(0.001);
  }
  return vessels;
}
