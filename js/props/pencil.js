// Hexagonal pencil: faceted body (the facet edges draw the stripes),
// sharpened wood tip, lead point, metal ferrule bands and a rounded eraser.
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function pencil() {
  const g = new THREE.Group();
  const R = 0.022, L = 0.62;
  const along = (m, x) => { m.position.set(x, R, 0); m.rotation.z = -Math.PI / 2; g.add(m); return m; };
  along(ink.mesh(new THREE.CylinderGeometry(R, R, L, 6), { threshold: 20 }), 0);
  along(ink.mesh(new THREE.CylinderGeometry(R * 0.32, R, 0.09, 6), { threshold: 20 }), L / 2 + 0.045);
  along(ink.mesh(new THREE.ConeGeometry(R * 0.32, 0.03, 6), { color: 'deep', mode: 'flat', outline: false }), L / 2 + 0.105);
  const ferrule = along(ink.mesh(new THREE.CylinderGeometry(R * 1.04, R * 1.04, 0.06, 16), { mode: 'shade', threshold: 40 }), -L / 2 - 0.03);
  ferrule.add(ink.lines([
    [[R * 1.05, -0.01, 0], [-R * 1.05, -0.01, 0]],
    [[R * 1.05, 0.01, 0], [-R * 1.05, 0.01, 0]],
  ]));
  const eraser = along(ink.mesh(new THREE.CapsuleGeometry(R, 0.03, 4, 12), { color: 'blush', mode: 'flat', outline: false, hull: false }), -L / 2 - 0.075);
  eraser.scale.set(1, 1, 1);
  return g;
}
