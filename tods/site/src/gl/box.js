import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// The Cookie Club box from Tod's "new era" photos: pink card, blue print, the round
// TODS COOKIE CLUB badge with waves and stars. Drawn here so it stays sharp at any size.
// The blue is a little brighter than the print's navy: on a phone in daylight that navy, in the
// shade of the box's sides, reads as black; this one reads as the blue it is.
export const NAVY = '#2a3690';
export const BOX_PINK = '#f7b7cf';
const PINK_PRINT = '#f9a9c8';
const CREAM = '#fff1e6';

const FONT = (w, px) => `${w} ${px}px Rounded, "M PLUS Rounded 1c", system-ui, sans-serif`;

function star(g, x, y, r, fill) {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.28 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

function arcText(g, text, cx, cy, radius, centre, top, px) {
  g.font = FONT(900, px);
  const widths = [...text].map((ch) => g.measureText(ch).width + px * 0.06);
  const total = widths.reduce((a, b) => a + b, 0);
  let a = centre + (top ? -1 : 1) * (total / radius) / 2;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...text].forEach((ch, i) => {
    const step = widths[i] / radius;
    const mid = a + (top ? step / 2 : -step / 2);
    g.save();
    g.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius);
    g.rotate(mid + (top ? Math.PI / 2 : -Math.PI / 2));
    g.fillText(ch, 0, 0);
    g.restore();
    a += top ? step : -step;
  });
}

// the round badge: navy disc, TODS over the top, COOKIE CLUB under, a bitten cookie of waves inside
export function drawBadge(g, cx, cy, R) {
  g.fillStyle = NAVY;
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = PINK_PRINT; g.lineWidth = R * 0.03;
  g.beginPath(); g.arc(cx, cy, R * 0.92, 0, Math.PI * 2); g.stroke();
  g.fillStyle = PINK_PRINT;
  arcText(g, 'TODS', cx, cy, R * 0.7, -Math.PI / 2, true, R * 0.3);
  arcText(g, 'COOKIE CLUB', cx, cy, R * 0.72, Math.PI / 2, false, R * 0.16);
  // the cookie with a bite, filled with waves
  const r = R * 0.4;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.arc(cx + r * 0.78, cy - r * 0.62, r * 0.36, 0, Math.PI * 2, true); // the bite
  g.clip('evenodd');
  g.fillStyle = CREAM; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  g.strokeStyle = NAVY; g.lineWidth = r * 0.13; g.lineCap = 'round';
  for (let k = -2; k <= 2; k++) {
    g.beginPath();
    for (let x = -r; x <= r; x += r / 20) {
      const y = cy + k * r * 0.36 + Math.sin((x / r) * Math.PI * 1.6 + k) * r * 0.1;
      if (x === -r) g.moveTo(cx + x, y); else g.lineTo(cx + x, y);
    }
    g.stroke();
  }
  g.restore();
  // little dots of chocolate on the cookie, and stars either side
  g.fillStyle = PINK_PRINT;
  star(g, cx - R * 0.66, cy, R * 0.09, PINK_PRINT);
  star(g, cx + R * 0.66, cy, R * 0.09, PINK_PRINT);
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texture(c, renderer) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

// the lid seen from above: pink, the badge in the middle, navy stars around it
function lidTexture(renderer) {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = BOX_PINK; g.fillRect(0, 0, 1024, 1024);
  const stars = [[150, 170, 26], [860, 140, 20], [120, 820, 18], [880, 860, 28], [520, 92, 14], [930, 520, 16], [80, 500, 14], [520, 940, 16], [250, 330, 10], [780, 700, 12]];
  stars.forEach(([x, y, r]) => star(g, x, y, r, NAVY));
  drawBadge(g, 512, 512, 300);
  return texture(c, renderer);
}

// the sides: navy, pink waves at one end, TODS COOKIE CLUB and stars
function sideTexture(renderer) {
  const [c, g] = canvas(2048, 900);
  g.fillStyle = NAVY; g.fillRect(0, 0, 2048, 900);
  g.strokeStyle = PINK_PRINT; g.lineWidth = 34; g.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    g.beginPath();
    for (let y = -40; y <= 940; y += 12) {
      const x = 90 + k * 110 + Math.sin(y / 120) * 40;
      if (y === -40) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = PINK_PRINT;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = FONT(900, 300);
  g.fillText('TODS', 640, 520);
  g.font = FONT(900, 120);
  g.fillText('COOKIE CLUB', 650, 690);
  [[1700, 170, 38], [1880, 300, 26], [1620, 780, 30], [1930, 720, 22], [600, 160, 22]].forEach(([x, y, r]) => star(g, x, y, r, PINK_PRINT));
  return texture(c, renderer);
}

// the lid's edge: navy with a row of stars
function skirtTexture(renderer) {
  const [c, g] = canvas(2048, 256);
  g.fillStyle = NAVY; g.fillRect(0, 0, 2048, 256);
  for (let i = 0; i < 16; i++) star(g, 64 + i * 128, 128, i % 2 ? 22 : 34, PINK_PRINT);
  return texture(c, renderer);
}

// W × D inside, H tall; the lid hinges at the back
export function makeBox(renderer, { W = 2.6, D = 2.6, H = 1.18 } = {}) {
  const T = 0.045;
  const card = new THREE.MeshStandardMaterial({ color: BOX_PINK, roughness: 0.82 });
  const inside = new THREE.MeshStandardMaterial({ color: '#fbd3e2', roughness: 0.9 });
  // the printed faces glow a touch with their own colours, so a side in shade stays blue and pink
  const printed = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.13 });
  const side = printed(sideTexture(renderer));
  const lidTop = printed(lidTexture(renderer));
  const skirt = printed(skirtTexture(renderer));

  const group = new THREE.Group();
  const base = new THREE.Group();
  group.add(base);
  const bottom = new THREE.Mesh(new RoundedBoxGeometry(W + 2 * T, T, D + 2 * T, 2, 0.012), card);
  bottom.position.y = T / 2;
  base.add(bottom);
  // four walls, each with its printed face turned outwards
  const wallGeo = new RoundedBoxGeometry(W + 2 * T, H, T, 2, 0.012);
  const wallMats = [card, card, card, card, side, inside];
  [[0, D / 2 + T / 2, 0], [Math.PI / 2, W / 2 + T / 2, 0], [Math.PI, D / 2 + T / 2, 0], [-Math.PI / 2, W / 2 + T / 2, 0]].forEach(([ry, off]) => {
    const w = new THREE.Mesh(wallGeo, wallMats);
    w.rotation.y = ry;
    w.position.set(Math.sin(ry) * off, H / 2 + T, Math.cos(ry) * off);
    base.add(w);
  });

  // the lid, hinged on the back top edge
  const hinge = new THREE.Group();
  hinge.position.set(0, H + T, -(D / 2 + T));
  group.add(hinge);
  const lid = new THREE.Group();
  lid.position.set(0, 0, D / 2 + T);
  hinge.add(lid);
  const LW = W + 4 * T + 0.02, LD = D + 4 * T + 0.02, SK = 0.3;
  const plate = new THREE.Mesh(new RoundedBoxGeometry(LW, T, LD, 2, 0.012), [card, card, lidTop, inside, card, card]);
  plate.position.y = T / 2;
  lid.add(plate);
  const skirtGeo = new RoundedBoxGeometry(LW, SK, T, 2, 0.01);
  const skirtMats = [card, card, card, card, skirt, inside];
  [[0, LD / 2 - T / 2], [Math.PI / 2, LW / 2 - T / 2], [Math.PI, LD / 2 - T / 2], [-Math.PI / 2, LW / 2 - T / 2]].forEach(([ry, off]) => {
    const w = new THREE.Mesh(skirtGeo, skirtMats);
    w.rotation.y = ry;
    w.position.set(Math.sin(ry) * off, T - SK / 2, Math.cos(ry) * off);
    lid.add(w);
  });
  // 0 open (thrown back) … 1 shut
  const setLid = (k) => { hinge.rotation.x = -1.38 * (1 - k); };
  setLid(0);
  return { group, base, hinge, setLid, size: { W, D, H } };
}
