// Cheap particle effects: a one-shot burst when the box opens,
// and slow gold dust that drifts around the floating invitation.
import * as THREE from '../vendor/three.module.min.js';
import { THEME } from './theme.js';

const GOLD = [new THREE.Color(THEME.ink), new THREE.Color(THEME.deep), new THREE.Color(THEME.blush)];

function points(count, sprite, size) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) GOLD[i % GOLD.length].toArray(col, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size, map: sprite, vertexColors: true, transparent: true, opacity: 0,
    depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  p.visible = false;
  return p;
}

export function makeBurst(sprite, count = 70) {
  const obj = points(count, sprite, 0.05);
  const pos = obj.geometry.attributes.position.array;
  const vel = new Float32Array(count * 3);
  let t0 = -1;
  return {
    object: obj,
    fire(now, y = 0.45) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 0.3;
        pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(a) * r;
        const out = 0.3 + Math.random() * 0.9;
        vel[i * 3] = Math.cos(a) * out; vel[i * 3 + 1] = 1.3 + Math.random() * 1.6; vel[i * 3 + 2] = Math.sin(a) * out;
      }
      t0 = now; obj.visible = true; obj.material.opacity = 1;
    },
    update(now, dt) {
      if (t0 < 0) return;
      const age = now - t0;
      for (let i = 0; i < count; i++) {
        vel[i * 3 + 1] -= 1.5 * dt;
        const drag = 1 - 1.4 * dt;
        vel[i * 3] *= drag; vel[i * 3 + 1] *= drag; vel[i * 3 + 2] *= drag;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      obj.geometry.attributes.position.needsUpdate = true;
      obj.material.opacity = Math.max(0, 1 - age / 2.4);
      if (age > 2.5) { t0 = -1; obj.visible = false; }
    },
  };
}

export function makeDust(sprite, count = 36) {
  const obj = points(count, sprite, 0.03);
  const pos = obj.geometry.attributes.position.array;
  const speed = new Float32Array(count), phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 2.2;
    pos[i * 3 + 1] = 0.5 + Math.random() * 2.2;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    speed[i] = 0.04 + Math.random() * 0.08; phase[i] = Math.random() * 6.28;
  }
  return {
    object: obj,
    show() { obj.visible = true; },
    update(now, dt) {
      if (!obj.visible) return;
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] += speed[i] * dt;
        pos[i * 3] += Math.sin(now * 0.6 + phase[i]) * 0.02 * dt;
        if (pos[i * 3 + 1] > 2.8) pos[i * 3 + 1] = 0.5;
      }
      obj.geometry.attributes.position.needsUpdate = true;
    },
  };
}
