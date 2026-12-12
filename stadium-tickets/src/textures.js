import * as THREE from 'three';
import { rng } from './geo.js';

export const FONT_COND = '"Fira Sans Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';
export const FONT = '"Inter", system-ui, sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { repeat = false, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  return t;
}

export function pitchTexture(hx, hz, track = false) {
  const ppm = 14;
  const W = Math.round(hx * 2 * ppm), H = Math.round(hz * 2 * ppm);
  const [c, g] = canvas(W, H);
  const X = (x) => (x + hx) * ppm, Z = (z) => (z + hz) * ppm;
  g.fillStyle = '#467a26'; g.fillRect(0, 0, W, H);
  const oval = (r) => {
    g.beginPath();
    g.arc(X(42.195), Z(0), r * ppm, -Math.PI / 2, Math.PI / 2);
    g.arc(X(-42.195), Z(0), r * ppm, Math.PI / 2, Math.PI * 1.5);
    g.closePath();
  };
  if (track) {
    g.fillStyle = '#5a5c60'; g.fillRect(0, 0, W, H);
    oval(36.5 + 9.76 + 1.5); g.fillStyle = '#a8462f'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.06 * ppm * 2;
    for (let k = 0; k <= 8; k++) { oval(36.5 + k * 1.22); g.stroke(); }
    oval(36.5); g.save(); g.clip();
    g.fillStyle = '#4f8f22'; g.fillRect(0, 0, W, H);
  }
  // mowing stripes
  const stripes = 20;
  for (let i = 0; i < stripes; i++) {
    const x0 = -52.5 + (105 / stripes) * i;
    g.fillStyle = i % 2 ? '#4f8a2c' : '#447d25';
    g.fillRect(X(x0), Z(-34), (105 / stripes) * ppm + 1, 68 * ppm);
  }
  // cross-hatch subtlety
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
    g.fillRect(X(-52.5), Z(-34 + (68 / 12) * i), 105 * ppm, (68 / 12) * ppm);
  }
  if (track) g.restore();
  // runoff a touch darker
  g.strokeStyle = track ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.18)'; g.lineWidth = 6 * ppm;
  g.strokeRect(X(-52.5) - 3 * ppm, Z(-34) - 3 * ppm, 105 * ppm + 6 * ppm, 68 * ppm + 6 * ppm);
  // worn goalmouths and centre circle
  for (const [x, z, rx, rz] of [[-49, 0, 7, 5], [49, 0, 7, 5], [0, 0, 6, 6]]) {
    const wg = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rx * ppm);
    wg.addColorStop(0, 'rgba(120,105,60,0.35)'); wg.addColorStop(1, 'rgba(120,105,60,0)');
    g.fillStyle = wg; g.fillRect(X(x) - rx * ppm, Z(z) - rz * ppm, rx * 2 * ppm, rz * 2 * ppm);
  }
  // noise
  const r = rng(4);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.04})`;
    g.fillRect(r() * W, r() * H, 2, 2);
  }
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 0.12 * ppm * 1.4;
  const line = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.stroke(); };
  g.strokeRect(X(-52.5), Z(-34), 105 * ppm, 68 * ppm);
  line([[0, -34], [0, 34]]);
  g.beginPath(); g.arc(X(0), Z(0), 9.15 * ppm, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff';
  const spot = (x, z) => { g.beginPath(); g.arc(X(x), Z(z), 0.22 * ppm, 0, Math.PI * 2); g.fill(); };
  spot(0, 0);
  for (const s of [-1, 1]) {
    const gx = 52.5 * s;
    line([[gx, -20.16], [gx - 16.5 * s, -20.16], [gx - 16.5 * s, 20.16], [gx, 20.16]]);
    line([[gx, -9.16], [gx - 5.5 * s, -9.16], [gx - 5.5 * s, 9.16], [gx, 9.16]]);
    spot(gx - 11 * s, 0);
    // penalty arc (outside the box only)
    const a = Math.acos(5.5 / 9.15);
    g.beginPath();
    if (s > 0) g.arc(X(gx - 11), Z(0), 9.15 * ppm, Math.PI - a, Math.PI + a);
    else g.arc(X(gx + 11), Z(0), 9.15 * ppm, -a, a);
    g.stroke();
    for (const sz of [-1, 1]) {
      g.beginPath();
      const cx = X(gx), cz = Z(34 * sz);
      const start = s > 0 ? (sz > 0 ? Math.PI : Math.PI / 2) : (sz > 0 ? -Math.PI / 2 : 0);
      g.arc(cx, cz, 1 * ppm, start, start + Math.PI / 2); g.stroke();
    }
  }
  return tex(c, { aniso: 16 });
}

export function ribbonTexture(text, accent) {
  const H = 64;
  const [m, mg] = canvas(10, 10);
  mg.font = `800 40px ${FONT_COND}`;
  const parts = text.split('•').map((s) => s.trim());
  const gap = 64;
  let total = 0;
  const widths = parts.map((p) => { const w = mg.measureText(p).width; total += w + gap; return w; });
  const W = Math.min(8192, Math.pow(2, Math.ceil(Math.log2(total))));
  const scale = W / total;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#050506'; g.fillRect(0, 0, W, H);
  g.font = `800 40px ${FONT_COND}`;
  g.textBaseline = 'middle';
  let x = gap / 2;
  parts.forEach((p, i) => {
    g.fillStyle = i % 3 === 0 ? accent : '#ffd9a0';
    g.save(); g.translate(x * scale, H / 2 + 2); g.scale(scale, 1); g.fillText(p, 0, 0); g.restore();
    x += widths[i];
    g.fillStyle = '#ffd9a0';
    g.beginPath(); g.arc((x + gap / 2) * scale, H / 2, 4, 0, Math.PI * 2); g.fill();
    x += gap;
  });
  // LED pixel grid
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let yy = 0; yy < H; yy += 4) g.fillRect(0, yy, W, 1);
  for (let xx = 0; xx < W; xx += 4) g.fillRect(xx, 0, 1, H);
  const t = tex(c, { repeat: true });
  t.wrapT = THREE.ClampToEdgeWrapping;
  return { texture: t, aspect: W / H };
}

export function screenTexture(stadium) {
  // Centre-aligned scoreboard, like the real big screens
  const W = 1024, H = 448;
  const [c, g] = canvas(W, H);
  const m = stadium.match;
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#0c0e15'); grd.addColorStop(1, '#06070b');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.font = `700 30px ${FONT_COND}`;
  g.fillText(`SUPER LEAGUE · ${m.round}η ΑΓΩΝΙΣΤΙΚΗ`, W / 2, 62);
  // home | score | away, symmetric around the centre
  g.font = `800 ${m.home.length > 6 ? 64 : 88}px ${FONT_COND}`;
  g.fillStyle = '#fff';
  g.fillText(m.home, W * 0.24, 210);
  g.font = `800 ${m.away.length > 6 ? 64 : 88}px ${FONT_COND}`;
  g.fillText(m.away, W * 0.76, 210);
  g.fillStyle = m.homeColor; g.fillRect(W * 0.24 - 70, 266, 140, 8);
  g.fillStyle = m.awayColor; g.fillRect(W * 0.76 - 70, 266, 140, 8);
  g.fillStyle = '#fff';
  g.font = `900 140px ${FONT_COND}`;
  g.fillText('0 – 0', W / 2, 212);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.font = `700 32px ${FONT_COND}`;
  g.fillText(`ΣΕΝΤΡ ${m.time}`, W / 2, 360);
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  return tex(c);
}

// Exterior cladding. Returns {map, emissive, tileW, tileH} in metres.
export function facadeTextures(style, color, seed = 1) {
  const r = rng(seed);
  const W = 512, H = 512;
  const [c, g] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  let tileW = 12, tileH = 30;
  const warm = '#ffcf8f';
  if (style === 'arches') {
    // Byzantine stone wall with two levels of glowing arcades
    tileW = 9; tileH = 30;
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '60,40,20' : '255,245,225'},${0.04 + r() * 0.05})`;
      g.fillRect(r() * W, r() * H, 6 + r() * 30, 3 + r() * 6);
    }
    // stone courses + red brick bands, as on the walls of Constantinople
    g.fillStyle = 'rgba(70,50,30,0.25)';
    for (let y = 0; y < H; y += 18) g.fillRect(0, y, W, 2);
    for (const by of [30, 236, 470]) {
      g.fillStyle = '#8a4a34'; g.fillRect(0, by, W, 16);
      g.fillStyle = 'rgba(40,20,10,0.5)';
      for (let k = 0; k < 3; k++) g.fillRect(0, by + 5 * k + 4, W, 1);
    }
    const arch = (ctx, x, y, w, h, fill) => {
      ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
      ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    };
    // big lower arch + upper small pair  (canvas y=0 is top of wall)
    arch(g, 110, 250, 290, 262, '#2a1a10');
    arch(ge, 110, 250, 290, 262, '#ffb469');
    arch(g, 140, 50, 100, 150, '#21150c');
    arch(g, 272, 50, 100, 150, '#21150c');
    arch(ge, 140, 50, 100, 150, '#ffc27c');
    arch(ge, 272, 50, 100, 150, '#ffc27c');
    // arch rims
    g.strokeStyle = 'rgba(255,240,210,0.55)'; g.lineWidth = 8;
    g.beginPath(); g.arc(255, 395, 145, Math.PI, 0); g.stroke();
    g.fillStyle = 'rgba(40,25,10,0.4)'; g.fillRect(0, 225, W, 10);
    // warm uplight wash
    const grd = ge.createLinearGradient(0, H, 0, H * 0.55);
    grd.addColorStop(0, 'rgba(255,170,90,0.35)'); grd.addColorStop(1, 'rgba(255,170,90,0)');
    ge.fillStyle = grd; ge.fillRect(0, 0, W, H);
  } else if (style === 'fins') {
    tileW = 6; tileH = 28;
    g.fillStyle = '#2a0b0e'; g.fillRect(0, 0, W, H);
    // red vertical fins
    for (let i = 0; i < 4; i++) {
      const x = i * 128 + 20;
      const grd = g.createLinearGradient(x, 0, x + 88, 0);
      grd.addColorStop(0, '#7a0c15'); grd.addColorStop(0.5, color); grd.addColorStop(1, '#6a0a12');
      g.fillStyle = grd; g.fillRect(x, 0, 88, H);
    }
    // glazing bands between fins glow
    for (let i = 0; i < 4; i++) {
      const x = i * 128 + 108;
      ge.fillStyle = 'rgba(255,220,190,0.9)'; ge.fillRect(x, 40, 40, 140);
      ge.fillStyle = 'rgba(255,200,170,0.6)'; ge.fillRect(x, 300, 40, 160);
      g.fillStyle = '#3a2a28'; g.fillRect(x, 40, 40, 140); g.fillRect(x, 300, 40, 160);
    }
    ge.fillStyle = 'rgba(255,60,60,0.55)'; ge.fillRect(0, 0, W, 10);
    g.fillStyle = '#ddd'; g.fillRect(0, 0, W, 10);
  } else if (style === 'gold') {
    // AEK: champagne-gold metal cladding, lit entrances at street level
    tileW = 8; tileH = 26;
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#e2c27a'); grd.addColorStop(0.6, '#c9a352'); grd.addColorStop(1, '#a88337');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,240,200,${0.02 + r() * 0.04})`; g.fillRect(r() * W, r() * H, 2, 10 + r() * 40); }
    g.fillStyle = 'rgba(90,60,20,0.35)';
    for (let x = 0; x < W; x += 64) g.fillRect(x, 0, 2, H * 0.86);
    for (let y = 0; y < H * 0.86; y += 96) g.fillRect(0, y, W, 2);
    g.fillStyle = '#2b2418'; g.fillRect(0, H * 0.86, W, H * 0.14);
    for (let x = 16; x < W; x += 128) { g.fillStyle = '#5a4a30'; g.fillRect(x, H * 0.88, 96, H * 0.12); ge.fillStyle = 'rgba(255,210,150,0.95)'; ge.fillRect(x, H * 0.88, 96, H * 0.12); }
    ge.fillStyle = 'rgba(255,245,225,0.9)'; ge.fillRect(0, 0, W, 6);
    const up = ge.createLinearGradient(0, H, 0, H * 0.4);
    up.addColorStop(0, 'rgba(255,200,120,0.55)'); up.addColorStop(1, 'rgba(255,200,120,0.05)');
    ge.fillStyle = up; ge.fillRect(0, 0, W, H * 0.86);
  } else if (style === 'oly') {
    // Karaiskakis: pale grey cladding, red banners and band at street level
    tileW = 10; tileH = 26;
    g.fillStyle = '#c9cbcf'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = 0; x < W; x += 32) g.fillRect(x, 0, 2, H * 0.8);
    g.fillStyle = '#3a3d44'; g.fillRect(0, H * 0.18, W, H * 0.1);
    ge.fillStyle = 'rgba(255,225,200,0.6)';
    for (let x = 10; x < W; x += 52) ge.fillRect(x, H * 0.19, 36, H * 0.08);
    g.fillStyle = '#c4121f'; g.fillRect(60, H * 0.38, 150, H * 0.44); g.fillRect(300, H * 0.38, 150, H * 0.44);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `900 46px ${FONT_COND}`; g.textAlign = 'center';
    g.save(); g.translate(135, H * 0.6); g.rotate(-Math.PI / 2); g.fillText('ΘΡΥΛΟΣ', 0, 16); g.restore();
    g.save(); g.translate(375, H * 0.6); g.rotate(-Math.PI / 2); g.fillText('1925', 0, 16); g.restore();
    g.fillStyle = '#b0121d'; g.fillRect(0, H * 0.86, W, H * 0.14);
    ge.fillStyle = 'rgba(255,90,80,0.35)'; ge.fillRect(0, H * 0.86, W, H * 0.14);
    ge.fillStyle = 'rgba(255,190,180,0.22)'; ge.fillRect(60, H * 0.38, 150, H * 0.44); ge.fillRect(300, H * 0.38, 150, H * 0.44);
  } else if (style === 'concrete' || style === 'old') {
    tileW = style === 'old' ? 10 : 8; tileH = 24;
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2200; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '20,20,20' : '255,255,255'},${0.03 + r() * 0.05})`;
      g.fillRect(r() * W, r() * H, 2 + r() * 14, 2 + r() * 14);
    }
    // vertical structural ribs + stairs windows
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, 0, 26, H); g.fillRect(W - 26, 0, 26, H);
    for (let row = 0; row < 4; row++) {
      const y = 60 + row * 110;
      g.fillStyle = '#1d1d20'; g.fillRect(120, y, 270, 34);
      if (r() < 0.8) { ge.fillStyle = `rgba(255,${200 + r() * 40},${150 + r() * 50},0.85)`; ge.fillRect(120, y, 270, 34); }
    }
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, H - 40, W, 40);
    ge.fillStyle = 'rgba(255,190,140,0.25)'; ge.fillRect(0, H - 60, W, 60);
    if (style === 'old') {
      // graffiti-ish tags near street level
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `hsla(${[130, 140, 0, 200][i % 4]},70%,45%,0.5)`;
        g.font = `900 ${40 + r() * 30}px ${FONT_COND}`;
        g.fillText(['13', 'PAO', 'Θ13', '1908'][i % 4], r() * 400, 430 + r() * 50);
      }
    }
  }
  const map = tex(c, { repeat: true });
  const em = tex(e, { repeat: true });
  return { map, emissive: em, tileW, tileH };
}

// Glazed hospitality band between tiers
export function boxesTexture(seed = 3) {
  const r = rng(seed);
  const [c, g] = canvas(512, 64);
  g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 16; i++) {
    const lit = r() < 0.75;
    g.fillStyle = lit ? `rgb(255,${190 + r() * 50},${130 + r() * 60})` : '#1a1c22';
    g.fillRect(i * 32 + 2, 10, 28, 44);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(i * 32 + 2, 30, 28, 2);
  }
  g.fillStyle = '#2a2c33'; g.fillRect(0, 0, 512, 8); g.fillRect(0, 56, 512, 8);
  return tex(c, { repeat: true });
}

// Rasterise text at seat resolution. Returns sampler(col, row) -> bool
export function letterMask(text, cols, rows, scale = 0.8) {
  const [c, g] = canvas(cols, rows);
  g.fillStyle = '#000'; g.fillRect(0, 0, cols, rows);
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let size = rows * 1.25;
  g.font = `900 ${size}px ${FONT_COND}`;
  let m = g.measureText(text);
  const fitW = cols * scale;
  const sx = Math.min(1, fitW / m.width);
  const capH = (m.actualBoundingBoxAscent || size * 0.72);
  const fitH = rows * scale;
  const sy = fitH / capH;
  g.save();
  g.translate(cols / 2, rows / 2 + (capH * sy) / 2);
  g.scale(Math.max(sx, Math.min(1.6 * sx, sy)), sy);
  g.fillText(text, 0, 0);
  g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, rows * 0.035);
  g.strokeText(text, 0, 0);
  g.restore();
  const d = g.getImageData(0, 0, cols, rows).data;
  return (x, y) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
    return d[(y * cols + x) * 4] > 110;
  };
}

export function glowSprite() {
  const [c, g] = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return tex(c);
}

// Corner pylon cladding: stone with brick bands, slit windows and a lit
// double-arched opening near the top. One texture covers a whole face.
export function towerTextures(color, seed = 2) {
  const r = rng(seed);
  const W = 256, H = 800;
  const [c, g] = canvas(W, H);
  const [e, ge] = canvas(W, H);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '60,40,20' : '255,245,225'},${0.04 + r() * 0.06})`;
    g.fillRect(r() * W, r() * H, 6 + r() * 26, 3 + r() * 6);
  }
  g.fillStyle = 'rgba(70,50,30,0.22)';
  for (let y = 0; y < H; y += 14) g.fillRect(0, y, W, 2);
  for (let by = 60; by < H; by += 150) {
    g.fillStyle = '#8a4a34'; g.fillRect(0, by, W, 12);
    g.fillStyle = 'rgba(40,20,10,0.5)'; g.fillRect(0, by + 4, W, 1); g.fillRect(0, by + 8, W, 1);
  }
  // corner quoins
  g.fillStyle = 'rgba(255,240,215,0.25)'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H);
  const arch = (ctx, x, y, w, h, fill) => {
    ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  };
  // belfry: two tall arches near the top
  arch(g, 48, 40, 70, 150, '#24170d'); arch(g, 138, 40, 70, 150, '#24170d');
  arch(ge, 48, 40, 70, 150, '#ffbe78'); arch(ge, 138, 40, 70, 150, '#ffbe78');
  g.strokeStyle = 'rgba(255,240,210,0.5)'; g.lineWidth = 5;
  for (const x of [83, 173]) { g.beginPath(); g.arc(x, 75, 37, Math.PI, 0); g.stroke(); }
  // slit windows down the shaft
  for (let y = 260; y < H - 140; y += 110) {
    arch(g, 118, y, 20, 54, '#1e140c');
    if (r() < 0.8) arch(ge, 118, y, 20, 54, '#ffb468');
  }
  // gate at the foot
  arch(g, 78, H - 130, 100, 130, '#22160c'); arch(ge, 78, H - 130, 100, 130, 'rgba(255,170,100,0.9)');
  const grd = ge.createLinearGradient(0, H, 0, H * 0.6);
  grd.addColorStop(0, 'rgba(255,170,90,0.35)'); grd.addColorStop(1, 'rgba(255,170,90,0)');
  ge.fillStyle = grd; ge.fillRect(0, 0, W, H);
  return { map: tex(c), emissive: tex(e) };
}

// Underside of the AEK roof: warm-lit steel space truss (tile = 12 m)
export function trussTexture() {
  const W = 512;
  const [c, g] = canvas(W, W);
  g.fillStyle = '#5b5147'; g.fillRect(0, 0, W, W);
  const grd = g.createRadialGradient(W / 2, W / 2, 10, W / 2, W / 2, W * 0.7);
  grd.addColorStop(0, 'rgba(255,200,140,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grd; g.fillRect(0, 0, W, W);
  g.strokeStyle = '#d8d2c6'; g.lineCap = 'square';
  const step = W / 4;
  g.lineWidth = 6;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * step, 0); g.lineTo(i * step, W); g.stroke();
    g.beginPath(); g.moveTo(0, i * step); g.lineTo(W, i * step); g.stroke();
  }
  g.lineWidth = 3; g.strokeStyle = 'rgba(216,210,198,0.8)';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.beginPath();
    if ((i + j) % 2) { g.moveTo(i * step, j * step); g.lineTo((i + 1) * step, (j + 1) * step); }
    else { g.moveTo((i + 1) * step, j * step); g.lineTo(i * step, (j + 1) * step); }
    g.stroke();
  }
  // nodes
  g.fillStyle = '#f0ebe2';
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { g.beginPath(); g.arc(i * step, j * step, 6, 0, Math.PI * 2); g.fill(); }
  return tex(c, { repeat: true });
}

// Seat lettering, done properly: the canvas is laid out in metres (one seat is
// 0.5 m wide, one row ~0.88 m up the rake) so letters keep their true
// proportions, letters get real spacing, and each seat reports how much of
// its cell the glyph covers (0..1) so edges can be softened.
export function letterCoverage(text, cols, rows, { scale = 0.8, rowPitch = 0.88, seatW = 0.5, weight = 900, spacing = 0.16 } = {}) {
  const SS = 4;
  const aspect = rowPitch / seatW;
  const W = cols * SS, H = Math.round(rows * SS * aspect);
  const [c, g] = canvas(W, H);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const base = 200;
  g.font = `${weight} ${base}px ${FONT}`;
  const chars = [...text];
  const widths = chars.map((ch) => g.measureText(ch).width);
  const m = g.measureText(text);
  const capH = m.actualBoundingBoxAscent || base * 0.72;
  const gap = base * spacing;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  const k = Math.min((W * scale) / total, (H * scale) / capH);
  g.save();
  g.translate((W - total * k) / 2, (H + capH * k) / 2);
  g.scale(k, k);
  let x = 0;
  chars.forEach((ch, i) => { g.fillText(ch, x, 0); x += widths[i] + gap; });
  g.restore();
  const d = g.getImageData(0, 0, W, H).data;
  const cellH = H / rows;
  return (cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return 0;
    let sum = 0, n = 0;
    const y0 = Math.floor(cy * cellH), y1 = Math.floor((cy + 1) * cellH);
    for (let yy = y0; yy < y1; yy++) for (let xx = cx * SS; xx < cx * SS + SS; xx++) { sum += d[(yy * W + xx) * 4]; n++; }
    return n ? sum / (n * 255) : 0;
  };
}

// Supporter silhouette (head + shoulders) for the match-day crowd
export function fanTexture() {
  const [c, g] = canvas(64, 96);
  g.fillStyle = '#8a8580';
  g.beginPath(); g.arc(32, 26, 13, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(6, 96); g.quadraticCurveTo(8, 44, 32, 42); g.quadraticCurveTo(56, 44, 58, 96); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Stylised Byzantine double-headed eagle, drawn into a unit box (0..1).
// Generic heraldic shape, not a reproduction of any club crest.
export function drawEagle(g, x, y, w, h) {
  const P = (px, py) => [x + px * w, y + py * h];
  const poly = (pts) => { g.beginPath(); pts.forEach(([px, py], i) => { const [X, Y] = P(px, py); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fill(); };
  const wing = (m) => poly([
    [0.5 - m * 0.05, 0.36], [0.5 - m * 0.18, 0.2], [0.5 - m * 0.47, 0.16], [0.5 - m * 0.45, 0.36], [0.5 - m * 0.4, 0.31],
    [0.5 - m * 0.38, 0.47], [0.5 - m * 0.32, 0.41], [0.5 - m * 0.3, 0.56], [0.5 - m * 0.23, 0.49], [0.5 - m * 0.2, 0.63],
    [0.5 - m * 0.13, 0.55], [0.5 - m * 0.06, 0.62],
  ]);
  wing(1); wing(-1);
  // body
  g.beginPath(); { const [cx, cy] = P(0.5, 0.48); g.ellipse(cx, cy, 0.085 * w, 0.2 * h, 0, 0, Math.PI * 2); } g.fill();
  // necks and heads, beaks outward
  for (const m of [1, -1]) {
    poly([[0.5 - m * 0.03, 0.34], [0.5 - m * 0.1, 0.16], [0.5 - m * 0.16, 0.13], [0.5 - m * 0.1, 0.3]]);
    g.beginPath(); { const [cx, cy] = P(0.5 - m * 0.14, 0.12); g.arc(cx, cy, 0.05 * Math.min(w, h * 1.1), 0, Math.PI * 2); } g.fill();
    poly([[0.5 - m * 0.17, 0.1], [0.5 - m * 0.24, 0.13], [0.5 - m * 0.17, 0.15]]);
  }
  // crown, tail fan, talons
  poly([[0.44, 0.1], [0.46, 0.02], [0.5, 0.07], [0.54, 0.02], [0.56, 0.1]]);
  poly([[0.42, 0.64], [0.38, 0.86], [0.45, 0.8], [0.5, 0.92], [0.55, 0.8], [0.62, 0.86], [0.58, 0.64]]);
  poly([[0.4, 0.66], [0.33, 0.74], [0.37, 0.75], [0.42, 0.7]]);
  poly([[0.6, 0.66], [0.67, 0.74], [0.63, 0.75], [0.58, 0.7]]);
}

// Coverage of any drawing over the seat grid (same metric layout as lettering)
export function shapeCoverage(draw, cols, rows, { rowPitch = 0.88, seatW = 0.5, scale = 0.85 } = {}) {
  const SS = 4, aspect = rowPitch / seatW;
  const W = cols * SS, H = Math.round(rows * SS * aspect);
  const [c, g] = canvas(W, H);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  const size = Math.min(W, H * 1.25) * scale;
  draw(g, (W - size) / 2, (H - size / 1.25) / 2, size, size / 1.25);
  const d = g.getImageData(0, 0, W, H).data;
  const cellH = H / rows;
  return (cx, cy) => {
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return 0;
    let sum = 0, n = 0;
    const y0 = Math.floor(cy * cellH), y1 = Math.floor((cy + 1) * cellH);
    for (let yy = y0; yy < y1; yy++) for (let xx = cx * SS; xx < cx * SS + SS; xx++) { sum += d[(yy * W + xx) * 4]; n++; }
    return n ? sum / (n * 255) : 0;
  };
}

// Eagle decal (gold on dark) for the pylons
export function eagleDecal(color = '#d9b24c') {
  const [c, g] = canvas(256, 256);
  g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 256, 256);
  g.fillStyle = color;
  drawEagle(g, 18, 26, 220, 200);
  return tex(c);
}

// Glazed suites: one bay per 4 m, warm interiors, a few silhouettes
export function suitesTexture(seed = 5) {
  const r = rng(seed);
  const W = 1024, H = 128, bay = 128;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#0d0e12'; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += bay) {
    const lit = r() < 0.82;
    const grd = g.createLinearGradient(0, 14, 0, H - 14);
    grd.addColorStop(0, lit ? '#5a4632' : '#15171c'); grd.addColorStop(1, lit ? '#d7a46a' : '#22252c');
    g.fillStyle = grd; g.fillRect(x + 6, 14, bay - 12, H - 28);
    if (lit) {
      // ceiling downlights
      g.fillStyle = 'rgba(255,236,200,0.9)';
      for (let k = 0; k < 3; k++) g.fillRect(x + 22 + k * 38, 16, 10, 3);
      // people
      const n = Math.floor(r() * 4);
      for (let k = 0; k < n; k++) {
        const px = x + 16 + r() * (bay - 40);
        g.fillStyle = 'rgba(20,16,14,0.85)';
        g.beginPath(); g.arc(px + 8, 62, 7, 0, Math.PI * 2); g.fill();
        g.fillRect(px, 70, 16, 40);
      }
    }
    // glass reflection and mullions
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.beginPath(); g.moveTo(x + 6, H - 14); g.lineTo(x + 46, 14); g.lineTo(x + 70, 14); g.lineTo(x + 30, H - 14); g.fill();
    g.fillStyle = '#3a3d45'; g.fillRect(x, 0, 6, H); g.fillRect(x + bay / 2 - 1, 14, 2, H - 28);
  }
  g.fillStyle = '#2b2e35'; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14);
  g.fillStyle = 'rgba(214,178,76,0.9)'; g.fillRect(0, H - 16, W, 2);
  return tex(c, { repeat: true });
}

// Gate sign over each entrance
export function gateSign(lower, upper, name, accent = '#f2c200') {
  const [c, g] = canvas(512, 192);
  g.fillStyle = '#121316'; g.fillRect(0, 0, 512, 192);
  g.fillStyle = accent; g.fillRect(0, 0, 14, 192);
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.font = `700 30px ${FONT_COND}`; g.fillText('ΘΥΡΑ', 36, 46);
  g.font = `900 112px ${FONT_COND}`; g.fillText(String(lower), 34, 120);
  g.textAlign = 'right';
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `700 28px ${FONT_COND}`;
  if (name) g.fillText(name.toUpperCase(), 490, 60);
  if (upper) g.fillText(`ΑΝΩ ΔΙΑΖΩΜΑ · ${upper}`, 490, 140);
  return tex(c);
}
