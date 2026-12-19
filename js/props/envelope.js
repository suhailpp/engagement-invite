import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function envelope({ tex }) {
  const g = new THREE.Group();
  g.add(ink.at(ink.mesh(new THREE.BoxGeometry(0.62, 0.01, 0.41), { faceTex: { 2: tex.envelope }, threshold: 30 }), 0, 0.006, 0));
  g.add(ink.at(ink.mesh(new THREE.CylinderGeometry(0.045, 0.047, 0.014, 22), { color: 'deep', mode: 'flat', outline: false, hull: true }), 0, 0.016, 0.0));
  return g;
}
