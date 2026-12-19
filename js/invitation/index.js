// ─────────────────────────────────────────────────────────────
//  INVITATION — a self-contained, swappable component.
//
//  Three ways to change the card:
//   1. Edit the drawing in ./design.js (layout, fonts, colours).
//   2. Use finished artwork: put PNG/JPG files in /art and set
//        invitation.artwork = { front: 'art/front.png', back: 'art/back.png' }
//      in js/config.js. Size your art to the CARD aspect ratio below.
//   3. Replace this whole folder with your own `createInvitation()`
//      that returns { root, mesh } — main.js only uses those.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';
import { loadTexture } from '../textures.js';
import { drawFront, drawBack } from './design.js';

export const CARD = {
  width: 0.72,     // world units — sized so it lies flat inside the box, lengthwise
  height: 1.08,    // keep width:height = your artwork's aspect (here 2:3)
  thickness: 0.012,
};

export function createInvitation(config) {
  const art = config.invitation.artwork || {};
  const front = art.front ? loadTexture(art.front) : drawFront(config);
  // back + edges: plain white when using your own artwork (or a drawn back otherwise)
  const white = solid(art.paper || '#FFFFFF');
  const back = art.back ? loadTexture(art.back) : (art.front ? white : drawBack(config));
  front.anisotropy = back.anisotropy = 8;

  const faces = { 0: white, 1: white, 2: white, 3: white, 4: front, 5: back };
  const mesh = ink.mesh(new THREE.BoxGeometry(CARD.width, CARD.height, CARD.thickness), { faceTex: faces, outline: false, hull: false });
  const root = new THREE.Group();
  root.add(mesh);
  return { root, mesh };
}

function solid(colour) {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colour; ctx.fillRect(0, 0, 4, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
