// The hero box. The lid hangs from a hinge on its back edge, so opening
// is one rotation.x tween on `lidPivot` (see main.js).
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function giftBox({ tex }) {
  // Archive-style box: short face (with hand-hole) toward the viewer's left.
  const W = 0.95, H = 0.6, D = 1.25, T = 0.03;
  const box = (w, h, d, o) => ink.mesh(new THREE.BoxGeometry(w, h, d), o);
  const root = new THREE.Group();

  const base = new THREE.Group();
  root.add(base);
  base.add(ink.at(box(W, T, D), 0, T / 2, 0));
  base.add(ink.at(box(W, H, T), 0, H / 2, D / 2 - T / 2));
  base.add(ink.at(box(W, H, T), 0, H / 2, -D / 2 + T / 2));
  base.add(ink.at(box(T, H, D - 2 * T), W / 2 - T / 2, H / 2, 0));
  base.add(ink.at(box(T, H, D - 2 * T), -W / 2 + T / 2, H / 2, 0));

  // hand-holes on the two short faces
  const hole = new THREE.CircleGeometry(0.1, 28);
  for (const s of [1, -1]) {
    const h = ink.at(ink.mesh(hole, { color: 'deep', mode: 'flat', cast: false }), 0.05 * s, H * 0.52, s * (D / 2 + 0.002));
    h.scale.set(1.25, 0.5, 1);
    if (s < 0) h.rotation.y = Math.PI;
    base.add(h);
  }

  const LW = W + 2 * T + 0.014, LD = D + 2 * T + 0.014, LH = 0.17, SH = LH - T;
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, H + 0.015, -LD / 2);
  root.add(lidPivot);
  const lid = new THREE.Group();
  lid.position.set(0, -LH, LD / 2);
  lidPivot.add(lid);
  const skirt = { mode: 'dots' }; // halftone on the lid's shaded side
  lid.add(ink.at(box(LW, T, LD), 0, LH - T / 2, 0));
  lid.add(ink.at(box(LW, SH, T, skirt), 0, SH / 2, LD / 2 - T / 2));
  lid.add(ink.at(box(LW, SH, T, skirt), 0, SH / 2, -LD / 2 + T / 2));
  lid.add(ink.at(box(T, SH, LD - 2 * T, skirt), LW / 2 - T / 2, SH / 2, 0));
  lid.add(ink.at(box(T, SH, LD - 2 * T, skirt), -LW / 2 + T / 2, SH / 2, 0));


  // generous invisible hit area for fingers (≈40% padding)
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 1.75), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = 0.45;
  root.add(hitbox);

  // Shared box API (see modelBox.js): lid.value 0 = closed … 1 = open
  const lidState = { value: 0 };
  return {
    root, base, hitbox, lid: lidState,
    open: { duration: 1.05, ease: 'back.out(1.35)' },
    update() { lidPivot.rotation.x = -1.95 * lidState.value; },
  };
}
