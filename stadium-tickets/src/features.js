import * as THREE from 'three';

// Signature structures of each ground, built from reference photos.

const o3 = new THREE.Object3D();
const unitBox = new THREE.BoxGeometry(1, 1, 1);

// A straight structural member between two points, as an instance matrix.
function member(p, q, w, out) {
  const len = p.distanceTo(q);
  o3.position.copy(p).add(q).multiplyScalar(0.5);
  o3.scale.set(1, 1, 1); o3.rotation.set(0, 0, 0);
  o3.lookAt(q);
  o3.scale.set(w, w, len);
  o3.updateMatrix();
  out.push(o3.matrix.clone());
}
function instanced(group, mat, mats, shadow = true) {
  const m = new THREE.InstancedMesh(unitBox, mat, Math.max(1, mats.length));
  mats.forEach((mm, i) => m.setMatrixAt(i, mm));
  m.count = mats.length; m.castShadow = shadow;
  group.add(m);
  return m;
}
const roofY = (c, d) => c.H + c.rise * THREE.MathUtils.clamp((d - c.dIn) / (c.dOut - c.dIn), 0, 1);

// AEK: four slender pylons at the middle of each side, stays down to the roof
export function midPylons(c) {
  const { cfg, bowl, group, keep } = c;
  const mat = keep(new THREE.MeshStandardMaterial({ color: '#cfccc5', roughness: 0.6, metalness: 0.15 }));
  const cable = keep(new THREE.LineBasicMaterial({ color: '#a9a69e', transparent: true, opacity: 0.85 }));
  const h = cfg.pylons.height;
  const pts = [];
  const mats = [];
  for (const i of [0, 2, 4, 6]) {
    const p = bowl.point(i, 0.5, c.dFacade + 1.6);
    const g = new THREE.CylinderGeometry(0.75, 1.9, h, 4, 1); g.rotateY(Math.PI / 4);
    const m = new THREE.Mesh(g, mat);
    m.position.set(p.x, h / 2, p.z); m.rotation.y = Math.atan2(p.nx, p.nz); m.castShadow = true;
    group.add(m);
    // crosshead the stays hang from
    const tx = -p.nz, tz = p.nx;
    member(new THREE.Vector3(p.x - tx * 3, h - 5, p.z - tz * 3), new THREE.Vector3(p.x + tx * 3, h - 5, p.z + tz * 3), 0.7, mats);
    const L = bowl.len(i, c.dIn);
    for (const off of [-16, -8, 8, 16]) {
      const f = 0.5 + off / L;
      if (f < 0.02 || f > 0.98) continue;
      for (const d of [c.dIn + 5, (c.dIn + c.dOut) * 0.55]) {
        const q = bowl.point(i, f, d);
        pts.push(p.x + tx * Math.sign(off) * 2.6, h - 5, p.z + tz * Math.sign(off) * 2.6, q.x, roofY(c, d) + 0.4, q.z);
      }
    }
  }
  instanced(group, mat, mats);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  group.add(new THREE.LineSegments(lg, cable));
}

// AEK: grey stair/entrance cores breaking up the gold facade
export function facadeCores(c) {
  const { cfg, bowl, group, keep } = c;
  const mat = keep(new THREE.MeshStandardMaterial({ color: '#c8c6c1', roughness: 0.85 }));
  const glow = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd7a0').multiplyScalar(1.6), toneMapped: false }));
  const mats = [], gl = [];
  for (const i of [0, 2, 4, 6, 1, 3, 5, 7]) {
    const L = bowl.len(i, c.dFacade);
    const n = bowl.segs[i].type === 'arc' ? 1 : Math.max(1, Math.round(L / cfg.cores.every));
    for (let k = 0; k < n; k++) {
      const f = bowl.segs[i].type === 'arc' ? 0.5 : (k + 0.5) / n;
      if (bowl.segs[i].type === 'line' && Math.abs(f - 0.5) < 0.08) continue; // pylon sits there
      const p = bowl.point(i, f, c.dFacade + 1.6);
      const h = c.hFacade + 0.8;
      o3.position.set(p.x, h / 2, p.z); o3.rotation.set(0, Math.atan2(p.nx, p.nz), 0);
      o3.scale.set(8, h, 4); o3.updateMatrix(); mats.push(o3.matrix.clone());
      const e = bowl.point(i, f, c.dFacade + 3.65);
      o3.position.set(e.x, 2.2, e.z); o3.scale.set(4.5, 3.6, 0.1); o3.updateMatrix(); gl.push(o3.matrix.clone());
    }
  }
  instanced(group, mat, mats);
  instanced(group, glow, gl, false);
}

// Karaiskakis: red triangular trusses standing on the white roof
export function aFrames(c) {
  const { bowl, group, keep } = c;
  const mat = keep(new THREE.MeshStandardMaterial({ color: '#d3121f', roughness: 0.45, metalness: 0.35 }));
  const mats = [];
  const dA = c.dIn + 2.5, dB = c.dOut - 0.8, dC = (c.dIn + c.dOut) / 2 + 1.5;
  for (let i = 0; i < 8; i++) {
    const seg = bowl.segs[i];
    const fs = seg.type === 'arc' ? [0.5] : (() => {
      const n = Math.max(1, Math.round(bowl.len(i, dC) / 25));
      return Array.from({ length: n }, (_, k) => (k + 0.5) / n);
    })();
    for (const f of fs) {
      const frames = [];
      for (const s of [-1, 1]) {
        const at = (d, y) => {
          const p = bowl.point(i, f, d);
          return new THREE.Vector3(p.x + -p.nz * s * 3, y, p.z + p.nx * s * 3);
        };
        const A = at(dA, roofY(c, dA) + 0.3), B = at(dB, roofY(c, dB) + 0.3), C = at(dC, roofY(c, dC) + 11);
        member(A, C, 0.55, mats); member(B, C, 0.55, mats); member(A, B, 0.4, mats);
        // vertical web
        const M = A.clone().lerp(B, 0.5); member(M, C, 0.3, mats);
        frames.push({ A, B, C });
      }
      const [a, b] = frames;
      member(a.C, b.C, 0.5, mats); member(a.A, b.C, 0.28, mats); member(b.B, a.C, 0.28, mats);
    }
  }
  instanced(group, mat, mats);
}

// Toumba: four corner floodlight masts
export function floodMasts(c) {
  const { cfg, bowl, group, keep } = c;
  const poleMat = keep(new THREE.MeshStandardMaterial({ color: '#8e9096', roughness: 0.5, metalness: 0.6 }));
  const lampMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#fffaf0').multiplyScalar(5), toneMapped: false }));
  const h = cfg.floodMasts.height;
  for (const i of [1, 3, 5, 7]) {
    const p = bowl.point(i, 0.5, c.dFacade + 7);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, h, 10), poleMat);
    pole.position.set(p.x, h / 2, p.z); pole.castShadow = true; group.add(pole);
    const head = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.5, 5, 0.8), poleMat);
    const lamps = new THREE.Mesh(new THREE.PlaneGeometry(7, 4.5), lampMat);
    lamps.position.z = 0.45;
    head.add(frame, lamps);
    head.position.set(p.x, h + 1.5, p.z);
    head.lookAt(0, 0, 0);
    group.add(head);
  }
}

// Toumba: the white shell canopy over the main stand
export function shellRoof(c) {
  const { bowl, group, fadeMat } = c;
  const mat = fadeMat(new THREE.MeshStandardMaterial({
    color: '#eceae6', roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false,
  }), 0.62);
  const pos = [], idx = [];
  const NU = 60, NV = 14;
  for (let a = 0; a <= NU; a++) {
    const f = -0.12 + 1.24 * (a / NU);
    const fc = THREE.MathUtils.clamp(f, 0, 1);
    const over = f < 0 ? -f : f > 1 ? f - 1 : 0;
    const end = Math.pow(Math.abs(2 * (a / NU) - 1), 4);
    for (let b = 0; b <= NV; b++) {
      const v = b / NV;
      const d = c.dIn + (c.dOut - c.dIn) * v;
      const p = bowl.point(0, fc, d);
      const x = p.x + (f < 0 ? -1 : 1) * over * bowl.len(0, 0);
      const y = c.H + 4.5 * Math.sin(Math.PI * 0.85 * v) + c.rise * v - 9 * end * (0.3 + 0.7 * v);
      pos.push(x, y, p.z);
    }
  }
  for (let a = 0; a < NU; a++) for (let b = 0; b < NV; b++) {
    const q = a * (NV + 1) + b;
    idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.renderOrder = 2;
  group.add(m);
  c.roofMats.push(mat);
}

// OAKA: Calatrava's twin tubular arches with the roof hung from them
export function calatrava(c) {
  const { cfg, bowl, group, keep } = c;
  const white = keep(new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.35, metalness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.12 }));
  const cable = keep(new THREE.LineBasicMaterial({ color: '#d8dde2', transparent: true, opacity: 0.55 }));
  const span = cfg.arches.span, top = cfg.arches.height;
  const pts = [];
  for (const s of [-1, 1]) {
    const z = s * (bowl.hz + c.dOut + 4);
    const curvePts = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, x = (t - 0.5) * span;
      curvePts.push(new THREE.Vector3(x, top * (1 - Math.pow(2 * t - 1, 2)), z));
    }
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 1.9, 14, false), white);
    tube.castShadow = true; group.add(tube);
    for (const sx of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 8), white);
      foot.position.set(sx * span / 2, 1.5, z); group.add(foot);
      // the white raking struts near each foot
      for (const k of [0.62, 0.78]) {
        const a = new THREE.Vector3(sx * span * 0.5 * k, 0, z - s * 24), b = new THREE.Vector3(sx * span * 0.5 * k, top * (1 - k * k) * 0.42, z);
        const mats = []; member(a, b, 1.1, mats);
        const m = new THREE.Mesh(unitBox, white); m.matrixAutoUpdate = false; m.matrix.copy(mats[0]); group.add(m);
      }
    }
    // stays from the arch to the outer roof edge
    const segI = s > 0 ? 0 : 4;
    for (let x = -span * 0.42; x <= span * 0.42; x += 7) {
      const t = x / span + 0.5;
      const ay = top * (1 - Math.pow(2 * t - 1, 2));
      const zz = s * (bowl.hz + c.dOut - 1);
      const halfLine = bowl.hx - bowl.r;
      if (Math.abs(x) > halfLine + bowl.r * 0.7) continue;
      const roofEdgeY = c.H + c.rise;
      pts.push(x, ay, z, x, roofEdgeY, Math.abs(x) <= halfLine ? zz : zz * (1 - (Math.abs(x) - halfLine) / (bowl.r * 2.2)));
    }
    void segI;
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  group.add(new THREE.LineSegments(lg, cable));
}
