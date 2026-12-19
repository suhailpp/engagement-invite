// Printed artwork drawn on canvas in the same two-colour ink style.
// Every colour comes from the theme. To use real Figma artwork instead,
// replace a function body with:  return loadTexture('art/invitation.png')
import * as THREE from '../vendor/three.module.min.js';
import { THEME } from './theme.js';
import { getImage } from './assets.js';

export const SERIF = '"Instrument Serif", Georgia, serif';
export const SANS = '"Inter Tight", "Helvetica Neue", Arial, sans-serif';

export function make(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, ctx: c.getContext('2d') };
}
export function toTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function loadTexture(url) {
  const cached = getImage(url); // preloaded in js/assets.js
  if (cached) return cached;
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function spaced(ctx, text, x, y, spacing) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((ch, i) => { ctx.fillText(ch, cx, y); cx += widths[i] + spacing; });
}
export function fit(ctx, text, fontFn, size, maxW) {
  let s = size; ctx.font = fontFn(s);
  while (ctx.measureText(text).width > maxW && s > 12) { s -= 2; ctx.font = fontFn(s); }
}
export function halftone(ctx, x, y, w, h, step, r, colour) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = colour;
  for (let j = 0, yy = y; yy < y + h + step; yy += step, j++) {
    for (let xx = x + (j % 2) * step / 2; xx < x + w + step; xx += step) {
      ctx.beginPath(); ctx.arc(xx, yy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
/* ---------- desk props ---------- */
export function calendarPage(cfg) {
  const W = 512, H = 640, T = THEME;
  const { c, ctx } = make(W, H);
  const [yy, mm, dd] = cfg.invitation.date.split('-').map(Number);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H); // border = the 3D outline (uniform weight)
  ctx.strokeStyle = T.ink;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = T.ink;
  ctx.font = `400 170px ${SERIF}`;
  ctx.fillText(months[mm - 1], W / 2, 230);
  ctx.font = `400 340px ${SERIF}`;
  ctx.fillText(String(dd).padStart(2, '0'), W / 2, 545);
  ctx.fillStyle = T.ink; ctx.font = `600 26px ${SANS}`;
  spaced(ctx, String(yy), W / 2, 600, 10);
  // perforated tear-off edge
  ctx.fillStyle = T.ink;
  for (let x = 24; x < W - 16; x += 22) { ctx.beginPath(); ctx.arc(x, 24, 4, 0, Math.PI * 2); ctx.fill(); }
  return toTex(c);
}

export function photo(cfg) {
  const W = 400, H = 480, T = THEME;
  const { c, ctx } = make(W, H);
  ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H); // outer border = the 3D outline
  ctx.strokeStyle = T.ink; ctx.lineWidth = 4; ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.fillStyle = T.deep; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lines = cfg.message.split('\n');
  const font = cfg.messageFont || `italic 400 46px ${SERIF}`;
  ctx.font = font;
  // shrink to fit the inner frame if a line is too wide
  let size = parseFloat(font.match(/(\d+)px/)[1]);
  while (lines.some((l) => ctx.measureText(l).width > W - 110) && size > 14) { size -= 1; ctx.font = font.replace(/\d+px/, `${size}px`); }
  const lh = size * 1.55, top = H / 2 - ((lines.length - 1) * lh) / 2;   // vertically centred
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, top + i * lh));
  return toTex(c);
}

export function envelope() {
  const W = 512, H = 340, T = THEME;
  const { c, ctx } = make(W, H);
  ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = T.ink; ctx.lineWidth = 4; // outer edge = the 3D outline
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W / 2, 185); ctx.lineTo(W, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W / 2, 175); ctx.lineTo(W, H); ctx.stroke();
  return toTex(c);
}

export function notebookCover() {
  const W = 512, H = 400, T = THEME;
  const { c, ctx } = make(W, H);
  ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = T.ink; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(300, 40); ctx.lineTo(360, 40); ctx.lineTo(360, 50);
  ctx.moveTo(430, 330); ctx.lineTo(470, 330); ctx.lineTo(470, 300);
  ctx.stroke();
  ctx.fillStyle = T.ink;
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(40, 40 + i * 40, 7, 0, Math.PI * 2); ctx.fill(); }
  return toTex(c);
}

export function lidEmblem(cfg) {
  // a small, quiet blush stamp — present, but it doesn't compete with the reveal
  const S = 256, T = THEME, inv = cfg.invitation;
  const { c, ctx } = make(S, S);
  ctx.strokeStyle = T.blush; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 100, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = T.blush; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `italic 400 96px ${SERIF}`;
  ctx.fillText(`${[...inv.name1][0] || ''}&${[...inv.name2][0] || ''}`, S / 2, S / 2 + 4);
  return toTex(c);
}

export function windowGlass() {
  const W = 256, H = 512, T = THEME;
  const { c, ctx } = make(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, T.wall); g.addColorStop(0.45, T.wall); g.addColorStop(1, T.blush);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  return toTex(c);
}

export function sparkle() {
  const S = 64; const { c, ctx } = make(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  return toTex(c);
}

/* ---------- wallpaper: encaustic tiles with a light Islamic/Moroccan touch ---------- */
// A 4×4 sheet of 6 tile designs, alternating light and darker grounds.
// Colours: theme `wall` (ground), `tile` (darker ground), `motif` (pattern).
export function wallpaper() {
  const T = THEME, S = 256, N = 4;
  const { c, ctx } = make(S * N, S * N);
  const ground = T.wall, dark = T.tile || '#EBDFC9', ink = T.motif || '#D9C6A6';
  const P = (fn) => { ctx.beginPath(); fn(); };
  const petal = (cx, cy, a, len, w) => {
    const x = cx + Math.cos(a) * len, y = cy + Math.sin(a) * len;
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = cx + Math.cos(a) * len * 0.5, my = cy + Math.sin(a) * len * 0.5;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(mx + nx, my + ny, x, y);
    ctx.quadraticCurveTo(mx - nx, my - ny, cx, cy);
    ctx.fill();
  };
  const ring = (cx, cy, r, n, fn) => { for (let i = 0; i < n; i++) fn(cx, cy, (i / n) * Math.PI * 2); };
  const poly = (cx, cy, r, n, rot = 0) => P(() => { for (let i = 0; i <= n; i++) { const a = rot + (i / n) * Math.PI * 2; i ? ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } });

  const designs = [
    // 1 · rosette in an octagon
    (x, y, h) => {
      poly(x, y, h * 0.86, 8, Math.PI / 8); ctx.stroke();
      ring(x, y, 0, 12, (cx, cy, a) => petal(cx, cy, a, h * 0.66, h * 0.12));
      ctx.fillStyle = ground; P(() => ctx.arc(x, y, h * 0.12, 0, Math.PI * 2)); ctx.fill(); ctx.fillStyle = ink;
      P(() => ctx.arc(x, y, h * 0.06, 0, Math.PI * 2)); ctx.fill();
    },
    // 2 · quatrefoil lattice
    (x, y, h) => {
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P(() => ctx.arc(x + dx * h * 0.5, y + dy * h * 0.5, h * 0.5, 0, Math.PI * 2)); ctx.stroke(); }
      ring(x, y, 0, 4, (cx, cy, a) => petal(cx, cy, a + Math.PI / 4, h * 0.42, h * 0.16));
      poly(x, y, h * 0.16, 4); ctx.fill();
    },
    // 3 · diamond with fleur corners
    (x, y, h) => {
      poly(x, y, h * 0.72, 4); ctx.stroke(); poly(x, y, h * 0.56, 4); ctx.stroke();
      ring(x, y, 0, 8, (cx, cy, a) => petal(cx, cy, a, h * 0.42, h * 0.1));
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = x + dx * h * 0.82, cy = y + dy * h * 0.82, base = Math.atan2(-dy, -dx);
        petal(cx, cy, base, h * 0.34, h * 0.1); petal(cx, cy, base + 0.6, h * 0.26, h * 0.08); petal(cx, cy, base - 0.6, h * 0.26, h * 0.08);
      }
    },
    // 4 · eight-point star (khatam) medallion
    (x, y, h) => {
      poly(x, y, h * 0.8, 4); ctx.stroke(); poly(x, y, h * 0.8, 4, Math.PI / 4); ctx.stroke();
      P(() => ctx.arc(x, y, h * 0.46, 0, Math.PI * 2)); ctx.stroke();
      ring(x, y, 0, 16, (cx, cy, a) => petal(cx, cy, a, h * 0.4, h * 0.06));
      P(() => ctx.arc(x, y, h * 0.1, 0, Math.PI * 2)); ctx.fill();
    },
    // 5 · quarter-circle blooms (they join into full circles across tiles)
    (x, y, h) => {
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = x + dx * h, cy = y + dy * h;
        P(() => ctx.arc(cx, cy, h * 0.5, 0, Math.PI * 2)); ctx.stroke();
        ring(cx, cy, 0, 8, (px, py, a) => petal(px, py, a, h * 0.42, h * 0.08));
      }
      ring(x, y, 0, 8, (cx, cy, a) => petal(cx, cy, a + Math.PI / 8, h * 0.36, h * 0.12));
      ctx.fillStyle = ground; P(() => ctx.arc(x, y, h * 0.09, 0, Math.PI * 2)); ctx.fill(); ctx.fillStyle = ink;
    },
    // 6 · petal cross
    (x, y, h) => {
      ring(x, y, 0, 4, (cx, cy, a) => petal(cx, cy, a, h * 0.86, h * 0.22));
      ring(x, y, 0, 4, (cx, cy, a) => petal(cx, cy, a + Math.PI / 4, h * 0.6, h * 0.12));
      ctx.fillStyle = ground; ring(x, y, 0, 4, (cx, cy, a) => petal(cx, cy, a, h * 0.5, h * 0.08)); ctx.fillStyle = ink;
      P(() => ctx.arc(x, y, h * 0.07, 0, Math.PI * 2)); ctx.fill();
    },
  ];

  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x0 = i * S, y0 = j * S, cx = x0 + S / 2, cy = y0 + S / 2, h = S * 0.42;
      const darkTile = (i + j * 2) % 3 === 0;
      ctx.fillStyle = darkTile ? dark : ground; ctx.fillRect(x0, y0, S, S);
      ctx.save();
      ctx.beginPath(); ctx.rect(x0 + 6, y0 + 6, S - 12, S - 12); ctx.clip();
      ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.lineJoin = 'round';
      designs[(i + j * 3) % designs.length](cx, cy, h);
      ctx.restore();
      ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.strokeRect(x0 + 1.5, y0 + 1.5, S - 3, S - 3); // grout
    }
  }
  const t = toTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Soft glass sheen over the window opening. */
export function glassSheen() {
  const { c, ctx } = make(64, 256);
  const g = ctx.createLinearGradient(0, 0, 64, 256);
  g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.45, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(255,255,255,0.14)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
  return toTex(c);
}
