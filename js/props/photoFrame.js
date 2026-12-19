import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

export default function photoFrame({ tex }) {
  const g = new THREE.Group();
  g.add(ink.at(ink.mesh(new THREE.BoxGeometry(0.5, 0.11, 0.18)), 0, 0.055, 0));
  const frame = ink.at(ink.mesh(new THREE.BoxGeometry(0.42, 0.5, 0.016), { faceTex: { 4: tex.photo } }), 0, 0.375, 0.0);
  frame.rotation.x = -0.12;
  g.add(frame);
  return g;
}
