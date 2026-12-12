import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Bowl, segsFor, sweep, cap, rng } from './geo.js';
import { CORNER_NAMES } from './data.js';
import { midPylons, facadeCores, aFrames, floodMasts, shellRoof, calatrava } from './features.js';
import {
  pitchTexture, ribbonTexture, screenTexture, facadeTextures, boxesTexture, letterMask, towerTextures, trussTexture, letterCoverage, fanTexture, shapeCoverage, drawEagle, eagleDecal, suitesTexture, gateSign,
} from './textures.js';

const SEAT_W = 0.5;
const AISLE = 1.2;

function seatGeometry() {
  const pan = new THREE.BoxGeometry(0.45, 0.07, 0.4); pan.translate(0, 0.43, 0.03);
  const back = new THREE.BoxGeometry(0.45, 0.44, 0.06); back.rotateX(-0.14); back.translate(0, 0.68, -0.18);
  return mergeGeometries([pan, back]);
}

// Lambert: matte, no specular glints, and far cheaper per pixel on phones
function Mat(o) {
  delete o.roughness; delete o.metalness;
  return new THREE.MeshLambertMaterial(o);
}

export function buildStadium(cfg) {
  const group = new THREE.Group();
  const bowl = new Bowl(cfg.bowl);
  const R = rng(cfg.env.seed * 97 + 5);
  const disposables = [];
  const animated = [];
  const keep = (o) => { disposables.push(o); return o; };

  const tiers = cfg.tiers.map((t, ti) => {
    const dBack = t.d0 + t.rows * t.depth;
    const yTop = t.y0 + (t.rows - 1) * t.riser;
    return { ...t, ti, dBack, yTop, segs: segsFor(bowl, cfg.bowl.corners, t.sides) };
  });
  const maxBack = Math.max(...tiers.map((t) => t.dBack));
  const maxTop = Math.max(...tiers.map((t) => t.yTop));
  const dFacade = maxBack + 1.4;
  const hFacade = maxTop + 1.6;

  // ---------- materials
  const concrete = keep(Mat({ color: '#6c6f77', roughness: 0.92, side: THREE.DoubleSide }));
  const concreteDark = keep(Mat({ color: '#3a3c42', roughness: 0.95, side: THREE.DoubleSide }));

  // ---------- pitch
  const pitchTex = keep(pitchTexture(cfg.bowl.hx + 1, cfg.bowl.hz + 1, !!cfg.track));
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry((cfg.bowl.hx + 1) * 2, (cfg.bowl.hz + 1) * 2),
    keep(Mat({
      map: pitchTex, roughness: 0.95, emissive: '#ffffff', emissiveMap: pitchTex, emissiveIntensity: 0.14,
    })),
  );
  pitch.rotation.x = -Math.PI / 2; pitch.position.y = 0.02; pitch.receiveShadow = true;
  group.add(pitch);

  // goals
  const goalMat = keep(Mat({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.4 }));
  for (const s of [-1, 1]) {
    const parts = [];
    for (const z of [-3.66, 3.66]) { const p = new THREE.CylinderGeometry(0.06, 0.06, 2.44, 8); p.translate(52.5 * s, 1.22, z); parts.push(p); }
    const bar = new THREE.CylinderGeometry(0.06, 0.06, 7.32, 8); bar.rotateX(Math.PI / 2); bar.translate(52.5 * s, 2.44, 0); parts.push(bar);
    const g = new THREE.Mesh(mergeGeometries(parts), goalMat); g.castShadow = true; group.add(g);
    const net = new THREE.Mesh(new THREE.BoxGeometry(2, 2.4, 7.3),
      keep(Mat({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false })));
    net.position.set((52.5 + 1) * s, 1.2, 0); group.add(net);
  }

  // ---------- stands (stepped concrete solids)
  tiers.forEach((t) => {
    const fascia = t.ti === 0 ? t.y0 : 1.6;
    const prof = [[t.d0, t.y0 - fascia], [t.d0, t.y0]];
    for (let i = 0; i < t.rows; i++) {
      const d = t.d0 + (i + 1) * t.depth, y = t.y0 + i * t.riser;
      prof.push([d, y]);
      if (i < t.rows - 1) prof.push([d, y + t.riser]);
    }
    prof.push([t.dBack, t.yTop + 1.1], [t.dBack + 0.4, t.yTop + 1.1]);
    const under = t.ti === 0 ? 0 : t.y0 - fascia + (t.yTop - t.y0) * 0.55;
    prof.push([t.dBack + 0.4, under]);
    const geos = [sweep(bowl, t.segs, prof, { closed: true })];
    // caps where a stand ends
    for (const i of t.segs) {
      const prev = (i + 7) % 8, next = (i + 1) % 8;
      if (!t.segs.includes(prev)) geos.push(cap(bowl, i, 0, prof));
      if (!t.segs.includes(next)) geos.push(cap(bowl, i, 1, prof));
    }
    const m = new THREE.Mesh(mergeGeometries(geos), concrete);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  });

  // hospitality glass band between tiers
  if (tiers.length > 1) {
    const lo = tiers[0], hi = tiers[1];
    const btex = keep(boxesTexture(cfg.env.seed));
    btex.repeat.set(1 / 16, 1);
    const yA = lo.yTop + 1.1, yB = hi.y0 - 1.6;
    const suiteSegs = cfg.suites ? hi.segs.filter((i) => cfg.suites.includes(bowl.segs[i].key)) : hi.segs;
    const plainSegs = hi.segs.filter((i) => !suiteSegs.includes(i));
    const stex = cfg.suites ? keep(suitesTexture(cfg.env.seed)) : btex;
    if (cfg.suites) stex.repeat.set(1 / 32, 1);
    if (suiteSegs.length) {
      const g = sweep(bowl, suiteSegs, [[lo.dBack + 0.35, yA], [lo.dBack + 0.35, yB]]);
      const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / (yB - yA));
      group.add(new THREE.Mesh(g, keep(Mat({
        map: stex, emissive: '#ffffff', emissiveMap: stex, emissiveIntensity: cfg.suites ? 0.55 : 0.32, side: THREE.DoubleSide,
      }))));
    }
    if (plainSegs.length) {
      group.add(new THREE.Mesh(sweep(bowl, plainSegs, [[lo.dBack + 0.35, yA], [lo.dBack + 0.35, yB]]), concreteDark));
    }
  }

  // ---------- facade
  const fac = facadeTextures(cfg.facade.style, cfg.facade.color, cfg.env.seed);
  keep(fac.map); keep(fac.emissive);
  for (const t of [fac.map, fac.emissive]) t.repeat.set(1 / fac.tileW, 1 / hFacade);
  const facadeSegs = cfg.bowl.corners ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 2, 4, 6];
  const facadeMat = keep(Mat({
    map: fac.map, emissive: '#ffffff', emissiveMap: fac.emissive, emissiveIntensity: 0.65, roughness: 0.85, side: THREE.DoubleSide,
  }));
  // Facade + concourse follow each side's own stand height (e.g. Toumba's
  // main stand is taller than the rest of the bowl).
  const localOf = (i) => {
    const ts = tiers.filter((t) => t.segs.includes(i));
    const back = Math.max(...ts.map((t) => t.dBack)), top = Math.max(...ts.map((t) => t.yTop));
    return { back, dF: back + 1.4, hF: top + 1.6 };
  };
  const facGeos = [], concGeos = [];
  for (const i of facadeSegs) {
    const L = localOf(i);
    const g = sweep(bowl, [i], [[L.dF, 0], [L.dF, L.hF]]);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * (hFacade / L.hF));
    facGeos.push(g);
    concGeos.push(sweep(bowl, [i], [[L.back - 0.2, L.hF], [L.dF, L.hF]]));
    // step where a taller neighbour meets this side
    for (const [j, f] of [[(i + 7) % 8, 0], [(i + 1) % 8, 1]]) {
      if (!facadeSegs.includes(j)) continue;
      const N = localOf(j);
      if (N.hF > L.hF + 0.5 || N.dF > L.dF + 0.5) {
        const prof = [[L.back, 0], [N.dF, 0], [N.dF, N.hF], [L.back, N.hF]];
        const cg = cap(bowl, i, f, prof); facGeos.push(cg.toNonIndexed ? cg : cg);
      }
    }
  }
  const facade = new THREE.Mesh(mergeGeometries(facGeos), facadeMat);
  facade.castShadow = true; facade.receiveShadow = true;
  group.add(facade);
  group.add(new THREE.Mesh(mergeGeometries(concGeos), concreteDark));
  if (!cfg.bowl.corners) {
    for (const i of facadeSegs) {
      const L = localOf(i), t0 = tiers[0];
      for (const f of [0, 1]) {
        const capProf = [[t0.dBack, 0], [L.dF, 0], [L.dF, L.hF], [t0.dBack, L.hF]];
        group.add(new THREE.Mesh(cap(bowl, i, f, capProf), facadeMat));
      }
    }
  }

  // ---------- roof
  const H = cfg.roof.height;
  const rise = cfg.roof.rise ?? 3.2;
  const dIn = cfg.roof.inner;
  const dOut = dFacade + (cfg.roof.overhang ?? 2.5);
  const style = cfg.roof.style;
  const membrane = style === 'membrane';
  // roof "parts": a segment and the fraction of it the roof covers
  const roofParts = cfg.roof.parts
    ? cfg.roof.parts
    : segsFor(bowl, cfg.bowl.corners, cfg.roof.sides).map((i) => ({ seg: i, fa: 0, fb: 1 }));
  const bayW = style === 'truss' ? 5 : style === 'glass' ? 4.5 : membrane ? 10 : 9;
  const baysOf = (pt) => Math.max(1, Math.round((bowl.len(pt.seg, (dIn + dOut) / 2) * (pt.fb - pt.fa)) / bayW));
  const roofProf = [[dIn, H], [dOut, H + rise], [dOut, H + rise - (style === 'glass' ? 0.5 : 1.2)], [dIn, H - (style === 'glass' ? 0.5 : 1.3)]];
  const fadeMat = (mat, over) => { mat.userData.over = over; mat.userData.inside = 0.97; return keep(mat); };
  const roofMats = [];
  const roofMat = fadeMat(Mat({
    color: cfg.roof.color, roughness: membrane ? 0.6 : 0.5, metalness: style === 'steel' ? 0.4 : 0.1,
    side: THREE.DoubleSide, transparent: true, opacity: 0.32, depthWrite: false,
  }), cfg.roof.over ?? 0.1);
  if (style === 'glass') { roofMat.userData.inside = 0.55; roofMat.roughness = 0.2; roofMat.metalness = 0.3; }
  if (membrane) {
    const tt = keep(trussTexture()); tt.repeat.set(1 / 12, 1 / 12);
    roofMat.map = tt; roofMat.color.set('#ffffff'); roofMat.roughness = 0.8;
  }
  const tmp = new THREE.Object3D();
  const ctx = {
    cfg, bowl, group, keep, fadeMat, animated, roofMats, dFacade, hFacade, dIn, dOut, H, rise,
  };
  if (style !== 'shell') {
    roofMats.push(roofMat);
    const roofGeos = roofParts.map((pt) => sweep(bowl, [pt.seg], roofProf, { closed: true, fRange: [pt.fa, pt.fb] }));
    const roof = new THREE.Mesh(mergeGeometries(roofGeos), roofMat);
    roof.castShadow = true; roof.renderOrder = 2;
    group.add(roof);
  } else {
    shellRoof(ctx);
  }

  // AEK: white cushion membrane: each bay between two ribs swells into
  // pillows, three across the roof depth
  if (membrane) {
    const memMat = fadeMat(Mat({
      color: cfg.roof.membrane || '#e9e6df', roughness: 0.85, emissive: '#fff1dc', emissiveIntensity: 0.03,
      side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false,
    }), cfg.roof.over ?? 0.5);
    roofMats.push(memMat);
    const pos = [], idx = [];
    const bulge = cfg.roof.dome ?? 1.2, across = cfg.roof.across ?? 3;
    for (const pt of roofParts) {
      const nb = baysOf(pt), SU = 8, NU = nb * SU, NV = across * 8;
      const base = pos.length / 3;
      for (let a2 = 0; a2 <= NU; a2++) {
        const f = pt.fa + (pt.fb - pt.fa) * (a2 / NU), uu = (a2 % SU) / SU;
        for (let b2 = 0; b2 <= NV; b2++) {
          const v = b2 / NV;
          const d = dIn + (dOut - dIn) * v;
          const p = bowl.point(pt.seg, f, d);
          const y = H + rise * v + 0.1 + bulge * Math.pow(Math.sin(Math.PI * uu), 0.7) * Math.pow(Math.abs(Math.sin(Math.PI * v * across)), 0.7);
          pos.push(p.x, y, p.z);
        }
      }
      for (let a2 = 0; a2 < NU; a2++) for (let b2 = 0; b2 < NV; b2++) {
        const q = base + a2 * (NV + 1) + b2;
        idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2);
      }
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    mg.setIndex(idx); mg.computeVertexNormals();
    const mem = new THREE.Mesh(mg, memMat); mem.renderOrder = 2; mem.castShadow = true;
    group.add(mem);
  }

  // ribs on the roof + floodlight strip under the inner edge
  const lightM = [];
  const rafterGeo = keep(new THREE.BoxGeometry(1, 1, 1));
  if (style !== 'shell') {
    const rafterMat = fadeMat(Mat({
      color: cfg.roof.truss || (membrane ? '#d6d2ca' : '#2a2c31'), roughness: 0.5, metalness: 0.4,
      transparent: true, opacity: 1,
    }), cfg.roof.ribOver ?? 1);
    rafterMat.userData.inside = 1;
    roofMats.push(rafterMat);
    const rafterM = [];
    for (const pt of roofParts) {
      const n = baysOf(pt);
      for (let k = 0; k <= n; k++) {
        const f = pt.fa + (pt.fb - pt.fa) * (k / n);
        const a = bowl.point(pt.seg, f, dIn), b = bowl.point(pt.seg, f, dOut);
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const ang = Math.atan2(b.x - a.x, b.z - a.z);
        const th = style === 'truss' ? 0.9 : style === 'glass' ? 0.35 : membrane ? 0.35 : 0.9;
        tmp.position.set((a.x + b.x) / 2, H + rise / 2 + th / 2 - 0.1, (a.z + b.z) / 2);
        tmp.rotation.set(-Math.atan2(rise, len), ang, 0, 'YXZ');
        tmp.scale.set(style === 'truss' ? 0.5 : 0.35, th, len);
        tmp.updateMatrix(); rafterM.push(tmp.matrix.clone());
      }
    }
    const rm = new THREE.InstancedMesh(rafterGeo, rafterMat, rafterM.length);
    rafterM.forEach((mm, i) => rm.setMatrixAt(i, mm)); rm.castShadow = true; group.add(rm);
  }
  if (cfg.roof.strip !== false) {
    for (const pt of roofParts) {
      const L = bowl.len(pt.seg, dIn) * (pt.fb - pt.fa);
      const nl = Math.max(2, Math.round(L / 4.2));
      for (let k = 0; k < nl; k++) {
        const f = pt.fa + (pt.fb - pt.fa) * ((k + 0.5) / nl);
        const p = bowl.point(pt.seg, f, dIn + 0.4);
        tmp.position.set(p.x, H - 1.45, p.z);
        tmp.rotation.set(0, Math.atan2(p.nx, p.nz), 0);
        tmp.scale.set(1.6, 0.35, 0.6); tmp.updateMatrix(); lightM.push(tmp.matrix.clone());
      }
    }
    const floodMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3e0').multiplyScalar(1.5), toneMapped: false }));
    const fm = new THREE.InstancedMesh(rafterGeo, floodMat, lightM.length);
    lightM.forEach((mm, i) => fm.setMatrixAt(i, mm)); group.add(fm);
  }

  // signature structures
  if (cfg.pylons) midPylons(ctx);
  if (cfg.cores) facadeCores(ctx);
  if (cfg.aframes) aFrames(ctx);
  if (cfg.floodMasts) floodMasts(ctx);
  if (cfg.arches) calatrava(ctx);

  // AEK: the four corner pylons (40 m) that carry the roof, clad like the
  // towers of the Theodosian walls of Constantinople
  if (cfg.towers) {
    const th = cfg.towers.height, ts = cfg.towers.size;
    const tt = towerTextures(cfg.facade.color, cfg.env.seed + 1);
    keep(tt.map); keep(tt.emissive);
    const towerMat = keep(Mat({
      map: tt.map, emissive: '#ffffff', emissiveMap: tt.emissive, emissiveIntensity: 1.1, roughness: 0.92,
    }));
    const stoneMat = keep(Mat({ color: cfg.facade.color, roughness: 0.9 }));
    const redMat = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b30').multiplyScalar(4), toneMapped: false }));
    for (const i of [1, 3, 5, 7]) {
      const p = bowl.point(i, 0.5, dFacade + ts * 0.18);
      const rotY = Math.atan2(p.nx, p.nz);
      const body = new THREE.Mesh(new THREE.BoxGeometry(ts, th - 1.6, ts), towerMat);
      body.position.set(p.x, (th - 1.6) / 2, p.z); body.rotation.y = rotY; body.castShadow = true;
      group.add(body);
      // cornice + crenellations
      const parts = [];
      const cor = new THREE.BoxGeometry(ts + 0.8, 0.6, ts + 0.8); cor.translate(0, th - 1.6, 0); parts.push(cor);
      const nM = 4, mw = ts / (nM * 2 - 1);
      for (let s2 = 0; s2 < 4; s2++) {
        for (let k = 0; k < nM; k++) {
          const g = new THREE.BoxGeometry(mw, 1.4, 0.6);
          g.translate(-ts / 2 + mw / 2 + k * mw * 2, th - 0.7, ts / 2 + 0.1);
          g.rotateY((s2 * Math.PI) / 2);
          parts.push(g);
        }
      }
      const crown = new THREE.Mesh(mergeGeometries(parts), stoneMat);
      crown.position.set(p.x, 0, p.z); crown.rotation.y = rotY; crown.castShadow = true;
      group.add(crown);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), redMat);
      beacon.position.set(p.x, th + 0.3, p.z); group.add(beacon);
      animated.push((dt, t) => { beacon.visible = (t % 1.6) < 0.8; });
    }
  }

  // ---------- LED ribbons
  const m = cfg.match;
  const rib = ribbonTexture(
    `${m.home} – ${m.away} • SUPER LEAGUE • ${m.round}η ΑΓΩΝΙΣΤΙΚΗ • ${cfg.venue} • ΑΠΟΨΕ ${m.time} • ΚΑΛΩΣ ΗΡΘΑΤΕ ${cfg.venueDative}`,
    cfg.accent === '#ffffff' ? '#ffffff' : cfg.accent,
  );
  keep(rib.texture);
  const ribMat = (height) => {
    const t = rib.texture.clone(); keep(t);
    t.repeat.set(1 / (rib.aspect * height), 1); t.needsUpdate = true;
    const mat = keep(new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.1, 1.1, 1.1), toneMapped: false, side: THREE.BackSide }));
    animated.push((dt) => { t.offset.x += dt * 0.045; });
    return mat;
  };
  if (tiers.length > 1) {
    const hi = tiers[1];
    const g = sweep(bowl, hi.segs, [[hi.d0 - 0.03, hi.y0 - 1.45], [hi.d0 - 0.03, hi.y0 - 0.2]], { flipU: true });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 1.25);
    group.add(new THREE.Mesh(g, ribMat(1.25)));
  }
  {
    const boards = new Bowl({ hx: 52.5 + 4.8, hz: 34 + 3.6, r: 0.01 });
    const g = sweep(boards, [0, 2, 4, 6], [[0, 0.05], [0, 0.95]], { flipU: true });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 0.9);
    group.add(new THREE.Mesh(g, ribMat(0.9)));
  }

  // ---------- big screens: hung from the roof at two corners (AEK) or on top of the end stands
  const scr = keep(screenTexture(cfg));
  const screenMat = keep(new THREE.MeshBasicMaterial({ map: scr, color: new THREE.Color(0.95, 0.95, 0.95), toneMapped: false }));
  const sh = 7.5, sw = sh * (1024 / 448);
  const screenSpots = cfg.screens === 'corners-high'
    ? [1, 5].map((i) => { const p = bowl.point(i, 0.5, dIn + 1.5); return { x: p.x, z: p.z, y: H - 1.7 - sh / 2, rot: Math.atan2(-p.x, -p.z), nx: p.nx, nz: p.nz, hang: true }; })
    : cfg.screens === 'ends-hanging'
    ? [2, 6].map((i) => { const p = bowl.point(i, 0.5, dIn + 5); return { x: p.x, z: p.z, y: H - 2.4 - sh / 2, rot: Math.atan2(-p.nx, -p.nz), nx: p.nx, nz: p.nz, hang: true }; })
    : cfg.screens === 'hanging'
    ? [1, 5].map((i) => { const p = bowl.point(i, 0.5, dIn + 7); return { x: p.x, z: p.z, y: H - 2.2 - sh / 2, rot: Math.atan2(-p.x, -p.z), nx: p.nx, nz: p.nz, hang: true }; })
    : [2, 6].map((i) => {
      const top = tiers.filter((t) => t.segs.includes(i)); const t = top[top.length - 1];
      const p = bowl.point(i, 0.5, t.dBack - 1);
      return { x: p.x, z: p.z, y: Math.min(t.yTop + 1.1 + sh / 2 + 0.8, H - 2 - sh / 2), rot: Math.atan2(-p.nx, -p.nz), nx: p.nx, nz: p.nz };
    });
  const screenPlanes = [];
  for (const sp of screenSpots) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screenMat);
    screenPlanes.push({ c: new THREE.Vector3(sp.x, sp.y, sp.z), n: new THREE.Vector3(Math.sin(sp.rot), 0, Math.cos(sp.rot)), r: new THREE.Vector3(Math.cos(sp.rot), 0, -Math.sin(sp.rot)) });
    s.position.set(sp.x, sp.y, sp.z); s.rotation.y = sp.rot;
    group.add(s);
    const back = new THREE.Vector3(-Math.sin(sp.rot), 0, -Math.cos(sp.rot)).multiplyScalar(0.35);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.8, sh + 0.8, 0.6), concreteDark);
    frame.position.copy(s.position).add(back); frame.rotation.y = sp.rot; group.add(frame);
    if (sp.hang) {
      for (const sx of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4), concreteDark);
        c.position.set(sp.x + Math.cos(sp.rot) * sx * sw * 0.4, sp.y + sh / 2 + 1.4, sp.z - Math.sin(sp.rot) * sx * sw * 0.4);
        group.add(c);
      }
    }
  }

  // ---------- sections + seats
  const sections = [];
  const seats = [];
  const G = cfg.gates;
  const cornerName = (k) => (cfg.corners && cfg.corners[k]) || CORNER_NAMES[k];
  tiers.forEach((t) => {
    let idx = 0;
    const order = G ? [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k + G.startSeg) % 8).filter((i) => t.segs.includes(i)) : t.segs;
    for (const i of order) {
      const seg = bowl.segs[i];
      const dMid = (t.d0 + t.dBack) / 2;
      const n = G ? G.perSeg[seg.key] : seg.type === 'arc'
        ? (cfg.arcSections || 2)
        : Math.max(1, Math.round(bowl.len(i, dMid) / (cfg.sectionWidth || 15)));
      for (let k = 0; k < n; k++) {
        const key = seg.key;
        const stand = seg.type === 'arc' ? cornerName(key) : cfg.sides[key];
        const sideMul = seg.type === 'arc' ? cfg.prices.corner : cfg.prices.side[key];
        const fa = k / n, fb = (k + 1) / n;
        const centrality = seg.type === 'line' ? 1 - Math.abs((fa + fb) / 2 - 0.5) * 2 : 0;
        const price = Math.round((cfg.prices.base[t.ti] * sideMul * (1 + 0.22 * centrality)) / 5) * 5;
        const ultras = key === cfg.ultras;
        const id = G ? G.tiers[t.ti][idx] : (t.ti + 1) * 100 + idx + 1;
        const away = !!(G && G.away && G.away.includes(id));
        idx++;
        sections.push({
          id, tier: t.ti, tierName: t.name, seg: i, key, stand, fa, fb, price, away,
          gateName: G && G.names ? G.names[id] || '' : '',
          avail: away ? 0 : ultras ? 0.04 + R() * 0.06 : 0.1 + R() * 0.32,
          seats: [], free: 0, minPrice: price, maxPrice: price,
        });
      }
    }
  });

  // lettering masks
  const masks = (cfg.lettering || []).map((L) => {
    const segI = bowl.segs.findIndex((s) => s.key === L.side);
    const t = tiers[L.tier];
    if (!t || !t.segs.includes(segI)) return null;
    const cols = Math.round(bowl.len(segI, 0) / SEAT_W);
    const rowPitch = Math.hypot(t.depth, t.riser);
    const fn = L.shape === 'eagle'
      ? shapeCoverage(drawEagle, cols, t.rows, { scale: L.scale, rowPitch })
      : letterCoverage(L.text, cols, t.rows, { scale: L.scale, rowPitch, spacing: L.spacing ?? 0.16 });
    return { ...L, segI, tier: L.tier, cols, rows: t.rows, col: new THREE.Color(L.color), fn };
  }).filter(Boolean);

  const baseCol = new THREE.Color(cfg.seat.base);
  const stripeCols = (cfg.seat.stripes || []).map((c2) => new THREE.Color(c2));
  sections.forEach((s2, k) => { s2.stripe = k % 2; });
  const tmpCol = new THREE.Color();
  const _e = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Vector3();
  const FADED = new THREE.Color(cfg.seat.faded || '#cdbb8a');
  const VIPCOL = new THREE.Color('#1b1b1e'), BLACK = new THREE.Color('#151516');
  for (const s of sections) {
    const t = tiers[s.tier];
    const segLenAt = (d) => bowl.len(s.seg, d);
    const rowPrices = [];
    for (let row = 0; row < t.rows; row++) {
      const d = t.d0 + row * t.depth + t.depth * 0.5;
      const y = t.y0 + row * t.riser;
      const L = segLenAt(d) * (s.fb - s.fa);
      const count = Math.max(0, Math.floor((L - AISLE) / SEAT_W));
      const margin = (L - count * SEAT_W) / 2;
      // first rows slightly cheaper (low view), middle rows premium
      const rowFactor = 1 + 0.12 * Math.sin((row / Math.max(1, t.rows - 1)) * Math.PI) - (row < 3 ? 0.08 : 0);
      const rowPrice = Math.max(10, Math.round((s.price * rowFactor) / 5) * 5);
      rowPrices.push(rowPrice);
      for (let k = 0; k < count; k++) {
        const f = s.fa + (margin + (k + 0.5) * SEAT_W) / segLenAt(d);
        const p = bowl.point(s.seg, f, d);
        // colour: lettering, else base with variation
        let cov = 0, col = null;
        for (const mk of masks) {
          if (mk.segI === s.seg && mk.tier === s.tier) {
            const c2 = mk.fn(Math.floor((1 - f) * mk.cols), t.rows - 1 - row);
            if (c2 > cov) { cov = c2; col = mk.col; }
          }
        }
        const v = 1 + (R() - 0.5) * cfg.seat.vary * 2;
        const vip = !!(cfg.vip && s.tier === cfg.vip.tier && cfg.vip.gates.includes(s.id) && row >= cfg.vip.rowsFrom);
        let secBase = cfg.seat.stripes ? stripeCols[s.stripe] : baseCol;
        if (vip) secBase = VIPCOL;
        else if (cfg.seat.blackFront && t.ti === 1 && row < cfg.seat.blackFront) secBase = BLACK;
        tmpCol.copy(secBase);
        if (col) tmpCol.lerp(col, THREE.MathUtils.smoothstep(cov, 0.3, 0.7));
        // shading: rows further back and seats under the upper tier sit in shadow;
        // a few seats are sun-faded, like any real stand
        const rowFrac = row / Math.max(1, t.rows - 1);
        let shade = 1 - 0.16 * rowFrac;
        if (t.ti === 0 && tiers[1] && tiers[1].segs.includes(s.seg) && d > tiers[1].d0) shade *= 0.8;
        if (!vip && secBase === baseCol && R() < 0.12) tmpCol.lerp(FADED, 0.3);
        tmpCol.multiplyScalar(v * shade);
        // availability, slightly clustered by row
        const free = R() < s.avail * (0.6 + 0.8 * Math.abs(Math.sin(row * 1.7 + s.id)));
        const seat = {
          section: s, row: row + 1, num: count - k, d, x: p.x, y, z: p.z, nx: p.nx, nz: p.nz,
          free, price: vip ? Math.round((rowPrice * 2.2) / 5) * 5 : rowPrice, vip, color: tmpCol.clone(), index: seats.length,
        };
        s.seats.push(seat); seats.push(seat);
        if (free) s.free++;
      }
    }
    // seats whose line of sight to the centre spot crosses a big screen
    for (const st of s.seats) {
      const eye = _e.set(st.x, st.y + 1.2, st.z);
      for (const sp of screenPlanes) {
        const dir = _d.set(-eye.x, -eye.y, -eye.z);
        const den = dir.dot(sp.n);
        if (Math.abs(den) < 1e-6) continue;
        const t2 = _q.copy(sp.c).sub(eye).dot(sp.n) / den;
        if (t2 <= 0 || t2 >= 1) continue;
        const hit = _q.copy(eye).addScaledVector(dir, t2).sub(sp.c);
        if (Math.abs(hit.dot(sp.r)) < sw / 2 && Math.abs(hit.y) < sh / 2) {
          st.restricted = true; st.price = Math.max(10, Math.round((st.price * 0.7) / 5) * 5);
        }
      }
    }
    s.vip = s.seats.some((x) => x.vip);
    s.minPrice = Math.min(...s.seats.map((x) => x.price)); s.maxPrice = Math.max(...s.seats.map((x) => x.price));
    // section centre (for labels / camera)
    const fm = (s.fa + s.fb) / 2;
    const dm = (t.d0 + t.dBack) / 2;
    const pm = bowl.point(s.seg, fm, dm);
    s.center = new THREE.Vector3(pm.x, (t.y0 + t.yTop) / 2 + 0.8, pm.z);
    s.normal = new THREE.Vector3(pm.nx, 0, pm.nz);
    const pt = bowl.point(s.seg, fm, t.dBack);
    s.top = new THREE.Vector3(pt.x, t.yTop + 2.2, pt.z);
    s.rows = t.rows;
  }

  const seatGeo = keep(seatGeometry());
  const seatMat = keep(Mat({ roughness: 0.48, metalness: 0.0 }));
  const seatMesh = new THREE.InstancedMesh(seatGeo, seatMat, seats.length);
  seatMesh.receiveShadow = true;
  for (const s of seats) {
    tmp.position.set(s.x, s.y, s.z);
    tmp.rotation.set(0, Math.atan2(-s.nx, -s.nz), 0);
    tmp.scale.set(1, 1, 1);
    tmp.updateMatrix();
    seatMesh.setMatrixAt(s.index, tmp.matrix);
    seatMesh.setColorAt(s.index, s.color);
  }
  seatMesh.instanceMatrix.needsUpdate = true;
  seatMesh.instanceColor.needsUpdate = true;
  seatMesh.computeBoundingSphere();
  group.add(seatMesh);

  // ---------- match-day crowd on sold seats (toggled from the UI)
  const fanTex = keep(fanTexture());
  const sold = seats.filter((x) => !x.free);
  const crowd = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.46, 0.72)),
    keep(new THREE.MeshBasicMaterial({ map: fanTex, alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(0.62, 0.62, 0.62) })), sold.length);
  const shirts = (cfg.crowd || ['#f2c200', '#f2c200', '#f2c200', '#141414', '#141414', '#e9e9e9']).map((c2) => new THREE.Color(c2));
  const skin = new THREE.Color();
  sold.forEach((x, i) => {
    x.crowdIndex = i;
    const sc = 0.9 + R() * 0.2;
    tmp.position.set(x.x - x.nx * 0.02, x.y + 0.78 * sc, x.z - x.nz * 0.02);
    tmp.rotation.set(0, Math.atan2(-x.nx, -x.nz), 0);
    tmp.scale.set(sc, sc, 1);
    tmp.updateMatrix(); crowd.setMatrixAt(i, tmp.matrix);
    crowd.setColorAt(i, skin.copy(shirts[Math.floor(R() * shirts.length)]).multiplyScalar(0.85 + R() * 0.3));
  });
  crowd.visible = false;
  group.add(crowd);

  // ---------- entrance gates (nearest one is shown for each seat)
  const gates = [];
  for (let i = 0; i < 8; i++) {
    const fs = bowl.segs[i].type === 'arc' ? [0.5] : (cfg.pylons ? [0.25, 0.75] : [0.5]);
    for (const f of fs) { const p = bowl.point(i, f, dFacade + 2); gates.push({ name: `Πύλη ${gates.length + 1}`, x: p.x, z: p.z }); }
  }

  // ---------- players' tunnel and dugouts (main stand, halfway line)
  if (cfg.tunnel) {
    const t0 = tiers[0];
    const mid = bowl.point(0, 0.5, 0);
    const toPitch = new THREE.Vector3(-mid.nx, 0, -mid.nz);
    const rot = Math.atan2(toPitch.x, toPitch.z);
    const dark = keep(new THREE.MeshBasicMaterial({ color: '#07080a' }));
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.8), dark);
    mouth.position.set(mid.x + toPitch.x * 0.06, 1.4, mid.z + toPitch.z * 0.06); mouth.rotation.y = rot; group.add(mouth);
    // extendable tunnel: half-cylinder in club colours
    const tunMat = keep(Mat({ color: '#1a1a1c', side: THREE.DoubleSide }));
    const tun = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 5, 18, 1, true, -Math.PI / 2, Math.PI), tunMat);
    tun.rotation.set(Math.PI / 2, 0, 0); // axis along z
    const tg = new THREE.Group(); tg.add(tun);
    for (const z of [-2.2, 0, 2.2]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.72, 0.35, 18, 1, true, -Math.PI / 2, Math.PI), keep(Mat({ color: cfg.accent, side: THREE.DoubleSide })));
      band.rotation.set(Math.PI / 2, 0, 0); band.position.z = z; tg.add(band);
    }
    tg.position.set(mid.x + toPitch.x * 2.5, 0.05, mid.z + toPitch.z * 2.5); tg.rotation.y = rot;
    group.add(tg);
    // dugouts either side
    const shell = keep(Mat({ color: '#d9d7d2', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    const bench = keep(Mat({ color: '#141414' }));
    for (const sx of [-1, 1]) {
      const g2 = new THREE.Group();
      const roofP = new THREE.Mesh(new THREE.BoxGeometry(10, 0.08, 2.2), shell); roofP.position.set(0, 2.2, 0); g2.add(roofP);
      const back = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 0.08), shell); back.position.set(0, 1.1, -1.05); g2.add(back);
      for (const ex of [-5, 5]) { const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 2.2), shell); side.position.set(ex, 1.1, 0); g2.add(side); }
      const seatsRow = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.5, 0.6), bench); seatsRow.position.set(0, 0.45, -0.6); g2.add(seatsRow);
      const backRow = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.7, 0.12), bench); backRow.position.set(0, 0.95, -0.88); g2.add(backRow);
      const along = new THREE.Vector3(mid.nz, 0, -mid.nx);
      const p = new THREE.Vector3(mid.x, 0, mid.z).addScaledVector(toPitch, 3.7).addScaledVector(along, sx * 12);
      g2.position.copy(p); g2.rotation.y = rot;
      group.add(g2);
    }
  }

  // ---------- gate signs on the facade, one per lower-tier gate
  if (cfg.gates) {
    const signGeo = keep(new THREE.PlaneGeometry(5.2, 1.95));
    for (const s of sections.filter((x) => x.tier === 0)) {
      const upper = sections.find((x) => x.tier === 1 && x.seg === s.seg && Math.abs((x.fa + x.fb) - (s.fa + s.fb)) < 1e-6);
      const tx = keep(gateSign(s.id, upper && upper.id, s.gateName, cfg.accent));
      const m = new THREE.Mesh(signGeo, keep(new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(0.85, 0.85, 0.85) })));
      const p = bowl.point(s.seg, (s.fa + s.fb) / 2, dFacade + 0.12);
      m.position.set(p.x, 5.2, p.z); m.rotation.y = Math.atan2(p.nx, p.nz);
      group.add(m);
    }
  }

  // ---------- eagle emblems on the pylons
  if (cfg.pylons && cfg.emblem) {
    const et = keep(eagleDecal('#e0b94e'));
    const em = keep(new THREE.MeshBasicMaterial({ map: et, transparent: true, color: new THREE.Color(0.9, 0.9, 0.9), side: THREE.DoubleSide, depthWrite: false }));
    for (const i of [0, 2, 4, 6]) {
      const p = bowl.point(i, 0.5, dFacade + 1.6);
      for (const sgn of [1, -1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), em);
        m.position.set(p.x + p.nx * sgn * 1.45, cfg.pylons.height - 13, p.z + p.nz * sgn * 1.45);
        m.rotation.y = Math.atan2(p.nx * sgn, p.nz * sgn);
        group.add(m);
      }
    }
  }

  // ---------- section hit / highlight surfaces
  const accent = new THREE.Color(cfg.accent === '#ffffff' ? '#9fd8ff' : cfg.accent);
  for (const s of sections) {
    const t = tiers[s.tier];
    const g = sweep(bowl, [s.seg], [[t.d0 + 0.15, t.y0 + 1.05], [t.dBack - 0.1, t.yTop + 1.05]], { fRange: [s.fa + 0.002, s.fb - 0.002] });
    const mat = new THREE.MeshBasicMaterial({
      color: accent, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.AdditiveBlending,
    });
    keep(mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = 3;
    mesh.userData.section = s;
    s.mesh = mesh; s.hover = 0; s.hoverTarget = 0;
    group.add(mesh);
  }

  // dispose
  const dispose = () => {
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    disposables.forEach((d) => d.dispose && d.dispose());
  };

  return {
    group, bowl, tiers, sections, seats, seatMesh, crowd, gates, roofMat, roofMats, dFacade, hFacade, roofHeight: H, dOut, roofInner: dIn,
    update: (dt, t) => animated.forEach((f) => f(dt, t)),
    dispose,
  };
}
