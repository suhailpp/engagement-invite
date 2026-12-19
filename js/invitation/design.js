// ─────────────────────────────────────────────────────────────
//  INVITATION DESIGN — the artwork printed on the card.
//
//  This file only draws. Restyle freely: fonts, layout, colours
//  (THEME tokens or your own hex values). Size is set in index.js.
//  Prefer a finished design from Figma? Skip this file entirely:
//  set `artwork` in js/config.js (see index.js).
// ─────────────────────────────────────────────────────────────
import { THEME } from '../theme.js';
import { make, toTex, spaced, fit, halftone, SERIF, SANS } from '../textures.js';

export function drawFront(cfg) {
  const W = 1024, H = 1434, inv = cfg.invitation, T = THEME;
  const { c, ctx } = make(W, H);
  ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);

  // frame + halftone corners
  ctx.strokeStyle = T.ink;
  ctx.lineWidth = 7; ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 3; ctx.strokeRect(62, 62, W - 124, H - 124);
  for (const [x, y] of [[62, 62], [W - 182, 62], [62, H - 182], [W - 182, H - 182]]) halftone(ctx, x, y, 120, 120, 14, 3.2, T.blush);

  const cx = W / 2, maxW = W - 230;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = T.ink; ctx.font = `600 26px ${SANS}`;
  spaced(ctx, inv.eyebrow.toUpperCase(), cx, 270, 8);

  ctx.fillStyle = T.deep; ctx.textAlign = 'center';
  fit(ctx, inv.name1, (s) => `400 ${s}px ${SERIF}`, 196, maxW);
  ctx.fillText(inv.name1, cx, 500);
  ctx.fillStyle = T.ink; ctx.font = `italic 400 120px ${SERIF}`;
  ctx.fillText('&', cx, 630);
  ctx.fillStyle = T.deep;
  fit(ctx, inv.name2, (s) => `400 ${s}px ${SERIF}`, 196, maxW);
  ctx.fillText(inv.name2, cx, 800);

  ctx.fillStyle = T.ink; ctx.font = `600 30px ${SANS}`;
  spaced(ctx, inv.headline.toUpperCase(), cx, 905, 10);

  ctx.strokeStyle = T.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 180, 985); ctx.lineTo(cx - 26, 985); ctx.moveTo(cx + 26, 985); ctx.lineTo(cx + 180, 985); ctx.stroke();
  ctx.fillStyle = T.ink; ctx.beginPath(); ctx.arc(cx, 985, 6, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = T.deep; ctx.textAlign = 'center';
  fit(ctx, inv.dateLine, (s) => `400 ${s}px ${SERIF}`, 70, maxW);
  ctx.fillText(inv.dateLine, cx, 1095);
  ctx.fillStyle = T.ink; ctx.font = `400 30px ${SANS}`;
  ctx.fillText(inv.timeLine, cx, 1150);

  ctx.fillStyle = T.deep;
  fit(ctx, inv.venue, (s) => `italic 400 ${s}px ${SERIF}`, 60, maxW);
  ctx.fillText(inv.venue, cx, 1255);
  ctx.fillStyle = T.ink; ctx.font = `600 24px ${SANS}`;
  spaced(ctx, inv.city.toUpperCase(), cx, 1305, 7);
  return toTex(c);
}

export function drawBack(cfg) {
  const W = 1024, H = 1434, inv = cfg.invitation, T = THEME;
  const { c, ctx } = make(W, H);
  ctx.fillStyle = T.paper; ctx.fillRect(0, 0, W, H);
  halftone(ctx, 0, 0, W, H, 18, 3, T.blush);
  ctx.fillStyle = T.paper;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 190, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = T.ink; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 190, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = T.deep; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `italic 400 150px ${SERIF}`;
  ctx.fillText(`${[...inv.name1][0] || ''}&${[...inv.name2][0] || ''}`, W / 2, H / 2 + 8);
  return toTex(c);
}

