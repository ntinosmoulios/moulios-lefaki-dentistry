import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Rounded-rectangle path around the pitch, split into 8 segments
// (4 straights + 4 corner arcs). point(seg, f, d) gives the point at fraction f
// along a segment, pushed outwards by d metres, so rows at different d stay
// radially aligned.
export class Bowl {
  constructor({ hx, hz, r }) {
    this.hx = hx; this.hz = hz; this.r = r;
    const a = hx - r, b = hz - r;
    const P = Math.PI;
    this.segs = [
      { type: 'line', key: 'S', p0: [-a, hz], p1: [a, hz], n: [0, 1] },
      { type: 'arc', key: 'SE', c: [a, b], a0: P / 2, a1: 0 },
      { type: 'line', key: 'E', p0: [hx, b], p1: [hx, -b], n: [1, 0] },
      { type: 'arc', key: 'NE', c: [a, -b], a0: 0, a1: -P / 2 },
      { type: 'line', key: 'N', p0: [a, -hz], p1: [-a, -hz], n: [0, -1] },
      { type: 'arc', key: 'NW', c: [-a, -b], a0: -P / 2, a1: -P },
      { type: 'line', key: 'W', p0: [-hx, -b], p1: [-hx, b], n: [-1, 0] },
      { type: 'arc', key: 'SW', c: [-a, b], a0: P, a1: P / 2 },
    ];
  }
  point(i, f, d) {
    const s = this.segs[i];
    if (s.type === 'line') {
      return {
        x: s.p0[0] + (s.p1[0] - s.p0[0]) * f + s.n[0] * d,
        z: s.p0[1] + (s.p1[1] - s.p0[1]) * f + s.n[1] * d,
        nx: s.n[0], nz: s.n[1],
      };
    }
    const ang = s.a0 + (s.a1 - s.a0) * f;
    const R = this.r + d, c = Math.cos(ang), sn = Math.sin(ang);
    return { x: s.c[0] + R * c, z: s.c[1] + R * sn, nx: c, nz: sn };
  }
  len(i, d) {
    const s = this.segs[i];
    if (s.type === 'line') return Math.hypot(s.p1[0] - s.p0[0], s.p1[1] - s.p0[1]);
    return Math.abs(s.a1 - s.a0) * Math.max(0.001, this.r + d);
  }
  samples(i) {
    if (this.segs[i].type === 'line') return [0, 1];
    const n = 14, out = [];
    for (let k = 0; k <= n; k++) out.push(k / n);
    return out;
  }
  // signed distance to the d=0 outline (positive outside)
  sdf(x, z) {
    const qx = Math.abs(x) - (this.hx - this.r), qz = Math.abs(z) - (this.hz - this.r);
    const ox = Math.max(qx, 0), oz = Math.max(qz, 0);
    return Math.hypot(ox, oz) + Math.min(Math.max(qx, qz), 0) - this.r;
  }
}

export function segsFor(bowl, corners, sideKeys) {
  const all = corners ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 2, 4, 6];
  if (!sideKeys) return all;
  return all.filter((i) => sideKeys.includes(bowl.segs[i].key));
}

// Sweep a 2D profile [[d, y], ...] along the given segments.
// UV: u = arc length in metres (continuous across the listed segments),
//     v = distance along the profile in metres.
export function sweep(bowl, segIdxs, profile, opts = {}) {
  const { closed = false, fRange = null, flipU = false } = opts;
  const pos = [], uv = [];
  const vAcc = [0];
  for (let j = 1; j < profile.length; j++) {
    vAcc.push(vAcc[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  }
  const pairs = [];
  for (let j = 0; j < profile.length - 1; j++) pairs.push([j, j + 1]);
  if (closed) pairs.push([profile.length - 1, 0]);

  const sOff = profile.map(() => 0);
  for (const i of segIdxs) {
    let fs = bowl.samples(i);
    if (fRange) {
      const [fa, fb] = fRange;
      const n = bowl.segs[i].type === 'line' ? 1 : Math.max(2, Math.ceil((fb - fa) * 14));
      fs = []; for (let k = 0; k <= n; k++) fs.push(fa + (fb - fa) * (k / n));
    }
    const pts = fs.map((f) => profile.map(([d, y], j) => {
      const p = bowl.point(i, f, d);
      const u = (sOff[j] + f * bowl.len(i, d)) * (flipU ? -1 : 1);
      return [p.x, y, p.z, u, j === profile.length - 1 && closed ? vAcc[j] : vAcc[j]];
    }));
    for (let k = 0; k < fs.length - 1; k++) {
      for (const [j0, j1] of pairs) {
        const A = pts[k][j0], B = pts[k + 1][j0], C = pts[k + 1][j1], D = pts[k][j1];
        const vC = j1 === 0 ? vAcc[profile.length - 1] + Math.hypot(profile[0][0] - profile[j0][0], profile[0][1] - profile[j0][1]) : C[4];
        const vD = j1 === 0 ? vC : D[4];
        for (const [P, v] of [[A, A[4]], [B, B[4]], [C, vC], [A, A[4]], [C, vC], [D, vD]]) {
          pos.push(P[0], P[1], P[2]); uv.push(P[3], v);
        }
      }
    }
    profile.forEach(([d], j) => { sOff[j] += bowl.len(i, d); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Closed profile polygon placed at the end of a segment (caps open stand ends).
export function cap(bowl, i, f, profile) {
  const contour = profile.map(([d, y]) => new THREE.Vector2(d, y));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const pos = [], uv = [];
  for (const t of tris) {
    for (const k of t) {
      const [d, y] = profile[k];
      const p = bowl.point(i, f, d);
      pos.push(p.x, y, p.z); uv.push(0, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export const ease = {
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutQuint: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  // smooth start, long glide in: feels like a camera operator, not a robot
  flight: (t) => {
    const a = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const b = 1 - Math.pow(1 - t, 4);
    return a * 0.55 + b * 0.45;
  },
};

export function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}
