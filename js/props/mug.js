import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function mug() {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.13, 0], [0.14, 0.02], [0.145, 0.26], [0.13, 0.26], [0.125, 0.03], [0, 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(ink.mesh(new THREE.LatheGeometry(prof, 40), { mode: 'round', hull: true, threshold: 50 }));
  g.add(ink.at(ink.mesh(new THREE.CircleGeometry(0.127, 28).rotateX(-Math.PI / 2), { color: 'deep', mode: 'flat', outline: false, cast: false }), 0, 0.22, 0));
  const handle = ink.at(ink.mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 18, Math.PI), { hull: true, outline: false }), 0.145, 0.14, 0);
  handle.rotation.z = -Math.PI / 2;
  g.add(handle);
  return g;
}
