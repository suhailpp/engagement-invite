import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function notebook({ tex }) {
  const g = new THREE.Group();
  const W = 0.62, D = 0.48;
  g.add(ink.at(ink.mesh(new THREE.BoxGeometry(W, 0.05, D), { mode: 'shade' }), 0, 0.025, 0));
  g.add(ink.at(ink.mesh(new THREE.BoxGeometry(W, 0.012, D), { faceTex: { 2: tex.notebookCover } }), 0, 0.056, 0));
  const ring = new THREE.TorusGeometry(0.035, 0.005, 6, 16);
  for (let i = 0; i < 9; i++) {
    const r = ink.at(ink.mesh(ring, { mode: 'flat', outline: false, hull: true, cast: false }), -W / 2 + 0.01, 0.035, -D / 2 + 0.05 + i * 0.047);
    r.rotation.y = Math.PI / 2;
    g.add(r);
  }
  return g;
}
