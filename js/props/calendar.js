// Desk tent calendar with a stack of tear-off pages. Page artwork:
// textures.js → calendarPage (shows the date from config.js).
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function calendar({ tex }) {
  const g = new THREE.Group();
  const BW = 0.52, BH = 0.64, BT = 0.012, lean = 0.3;
  const board = (opts, z, rx) => {
    const b = ink.at(ink.mesh(new THREE.BoxGeometry(BW, BH, BT), opts), 0, BH / 2 - 0.02, z);
    b.rotation.x = rx;
    g.add(b);
    return b;
  };
  board({ color: 'ink', shade: 'deep', mode: 'shade' }, -0.095, lean); // back stand: solid red
  board({ mode: 'shade' }, 0.082, -lean);             // pages underneath
  board({ mode: 'shade' }, 0.088, -lean);
  board({ faceTex: { 4: tex.calendarPage } }, 0.095, -lean); // today's page
  const ringGeo = new THREE.TorusGeometry(0.032, 0.006, 6, 18, Math.PI * 1.4);
  for (let i = 0; i < 4; i++) {
    const r = ink.at(ink.mesh(ringGeo, { color: 'ink', mode: 'flat', outline: false, hull: false, cast: false }), -0.16 + i * 0.107, BH - 0.04, 0);
    r.rotation.set(0, Math.PI / 2, -Math.PI / 3);
    g.add(r);
  }
  return g;
}
