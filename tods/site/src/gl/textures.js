import * as THREE from 'three';

// Textures painted in code: the Tod's Coffee Spot sticker, latte art, crema, chocolate,
// the foam of a freddo and a soft shade. Colours follow the page (brown, pink, milk).

const canvas = (size) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
};

const toTexture = (c, renderer, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
};

const rand = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();

function arcText(g, text, cx, cy, r, centre, outward, px, spacing) {
  g.save();
  g.font = `700 ${px}px Literata, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = [...text];
  const widths = chars.map((ch) => g.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let a = centre - (outward ? 1 : -1) * (total / r) / 2;
  chars.forEach((ch, i) => {
    const step = widths[i] / r;
    const mid = a + (outward ? 1 : -1) * (step - spacing / r) / 2;
    g.save();
    g.translate(cx + Math.cos(mid) * r, cy + Math.sin(mid) * r);
    g.rotate(mid + (outward ? Math.PI / 2 : -Math.PI / 2));
    g.fillText(ch, 0, 0);
    g.restore();
    a += (outward ? 1 : -1) * step;
  });
  g.restore();
}

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * 0.34 : r;
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
}

// The round sticker on every Tod's cup: «TODS» over the top, «COFFEE SPOT» under the bottom,
// a pink middle with a little iced cup and a star.
export function stickerTexture(renderer) {
  const S = 1024;
  const [c, g] = canvas(S);
  const R = S / 2;
  g.clearRect(0, 0, S, S);
  g.fillStyle = '#fff7f4';
  g.beginPath(); g.arc(R, R, R * 0.995, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a2218';
  g.beginPath(); g.arc(R, R, R * 0.955, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f2b4c9';
  g.beginPath(); g.arc(R, R, R * 0.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff7f4';
  arcText(g, 'TODS', R, R, R * 0.78, -Math.PI / 2, true, R * 0.27, R * 0.03);
  arcText(g, 'COFFEE SPOT', R, R, R * 0.8, Math.PI / 2, false, R * 0.15, R * 0.012);
  star(g, R + R * 0.79, R + R * 0.02, R * 0.07);
  star(g, R - R * 0.79, R + R * 0.02, R * 0.07);

  // the iced cup in the middle
  g.fillStyle = '#3a2218';
  const cw = R * 0.42, ch = R * 0.56, top = R - ch * 0.42;
  g.beginPath();
  g.moveTo(R - cw / 2, top);
  g.lineTo(R + cw / 2, top);
  g.lineTo(R + cw * 0.36, top + ch);
  g.lineTo(R - cw * 0.36, top + ch);
  g.closePath();
  g.fill();
  g.beginPath();
  g.roundRect(R - cw * 0.58, top - R * 0.07, cw * 1.16, R * 0.08, R * 0.03);
  g.fill();
  g.lineWidth = R * 0.045;
  g.lineCap = 'round';
  g.strokeStyle = '#3a2218';
  g.beginPath(); g.moveTo(R + cw * 0.08, top - R * 0.06); g.lineTo(R + cw * 0.3, top - R * 0.3); g.stroke();
  g.fillStyle = '#f2b4c9';
  [[-0.18, 0.62], [0.05, 0.72], [0.2, 0.58], [-0.05, 0.5], [0.12, 0.86], [-0.15, 0.84]].forEach(([dx, dy]) => {
    g.beginPath(); g.arc(R + cw * dx, top + ch * dy, R * 0.035, 0, Math.PI * 2); g.fill();
  });
  g.fillStyle = '#fff7f4';
  star(g, R + cw * 0.62, top + ch * 0.22, R * 0.05);
  return toTexture(c, renderer);
}

// cappuccino: crema with a white heart poured in
export function latteTexture(renderer) {
  const S = 512; const [c, g] = canvas(S); const R = S / 2;
  let grd = g.createRadialGradient(R, R, R * 0.1, R, R, R);
  grd.addColorStop(0, '#d9ab7c'); grd.addColorStop(0.62, '#b67f4f'); grd.addColorStop(0.9, '#7f4a29'); grd.addColorStop(1, '#5c321b');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.25;
  for (let i = 0; i < 260; i++) { g.fillStyle = rand() > 0.5 ? '#f2dcc0' : '#6e3d21'; g.beginPath(); g.arc(rand() * S, rand() * S, rand() * 2.2 + 0.4, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  g.save();
  g.translate(R, R * 1.04);
  g.shadowColor = 'rgba(120,70,40,0.55)'; g.shadowBlur = 14;
  g.fillStyle = '#fbf4ea';
  g.beginPath();
  const k = R * 0.62;
  g.moveTo(0, k * 0.62);
  g.bezierCurveTo(-k * 1.15, -k * 0.05, -k * 0.62, -k * 0.98, 0, -k * 0.42);
  g.bezierCurveTo(k * 0.62, -k * 0.98, k * 1.15, -k * 0.05, 0, k * 0.62);
  g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = 'rgba(182,127,79,0.55)'; g.lineWidth = 5;
  for (let i = 1; i <= 3; i++) { g.beginPath(); g.ellipse(0, -k * 0.12, k * 0.18 * i, k * 0.11 * i, 0, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
  g.restore();
  return toTexture(c, renderer);
}

// espresso: tiger-striped crema
export function cremaTexture(renderer) {
  const S = 512; const [c, g] = canvas(S); const R = S / 2;
  const grd = g.createRadialGradient(R * 0.92, R * 0.9, R * 0.05, R, R, R);
  grd.addColorStop(0, '#d29355'); grd.addColorStop(0.55, '#a8682f'); grd.addColorStop(0.88, '#6b3a17'); grd.addColorStop(1, '#3f210d');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * R;
    g.fillStyle = rand() > 0.55 ? 'rgba(70,35,12,0.35)' : 'rgba(236,190,130,0.35)';
    g.beginPath(); g.arc(R + Math.cos(a) * r, R + Math.sin(a) * r, rand() * 2.4 + 0.5, 0, 7); g.fill();
  }
  return toTexture(c, renderer);
}

// hot chocolate with a dusting of cocoa
export function chocolateTexture(renderer) {
  const S = 512; const [c, g] = canvas(S); const R = S / 2;
  const grd = g.createRadialGradient(R, R, R * 0.1, R, R, R);
  grd.addColorStop(0, '#7a4428'); grd.addColorStop(0.8, '#5a2f1a'); grd.addColorStop(1, '#3d1f10');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(160,100,70,0.35)'; g.lineWidth = 9;
  g.beginPath(); for (let a = 0; a < Math.PI * 5; a += 0.05) { const r = 8 + a * 15; g.lineTo(R + Math.cos(a) * r, R + Math.sin(a) * r); } g.stroke();
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rand() > 0.5 ? '45,20,8' : '150,95,60'},${0.25 + rand() * 0.3})`; g.fillRect(rand() * S, rand() * S, 2, 2); }
  return toTexture(c, renderer);
}

// the bubbly foam on top of a freddo
export function foamTexture(renderer) {
  const S = 512; const [c, g] = canvas(S);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const r = Math.pow(rand(), 3) * 9 + 1.2;
    const x = rand() * S, y = rand() * S;
    g.fillStyle = 'rgba(150,120,95,0.16)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.55, 0, 7); g.fill();
  }
  return toTexture(c, renderer);
}

// a soft round shade, used on the wall behind the cup
export function shadeTexture(renderer) {
  const S = 256; const [c, g] = canvas(S); const R = S / 2;
  const grd = g.createRadialGradient(R, R, 0, R, R, R);
  grd.addColorStop(0, 'rgba(60,30,20,0.75)'); grd.addColorStop(0.45, 'rgba(60,30,20,0.32)'); grd.addColorStop(1, 'rgba(60,30,20,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  return toTexture(c, renderer);
}
