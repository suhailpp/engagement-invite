// A single rose from a 3D model (js/assets.js → rose). Two poses:
//   pose: 'lean' — standing on its stem, tilted back by `lean` radians so the
//                  flower rests against something (the calendar, see layout.js)
//   pose: 'flat' — lying down on its side Petals use the ink red, stem and leaves the
// plant greens from theme.js. Nothing is drawn if the model can't load.
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';
import { getModel } from '../assets.js';
import { toFloat } from './potPlant.js';

// Find how the rose would actually rest on a table: try rolling it around its
// stem and tilting it, and keep the pose where its lowest points spread along
// the most of its length (flower AND stem touching), instead of the flower
// holding the stem up in the air.
function restingPose(parts) {
  const pts = [];
  for (const p of parts) {
    const a = p.geo.attributes.position, step = Math.max(1, Math.floor(a.count / 1500));
    for (let i = 0; i < a.count; i += step) pts.push(a.getX(i), a.getY(i), a.getZ(i));
  }
  let minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < pts.length; i += 3) { minX = Math.min(minX, pts[i]); maxX = Math.max(maxX, pts[i]); }
  const L = maxX - minX, eps = L * 0.012;
  let best = { score: -1, roll: 0, tilt: 0 };
  for (let roll = -Math.PI; roll < Math.PI; roll += 0.08) {
    const cr = Math.cos(roll), sr = Math.sin(roll);
    for (let tilt = -0.45; tilt <= 0.45; tilt += 0.01) {
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      let lo = Infinity;
      const ys = new Float32Array(pts.length / 3);
      for (let i = 0, k = 0; i < pts.length; i += 3, k++) {
        const x = pts[i], y = pts[i + 1] * cr - pts[i + 2] * sr; // roll about x (the stem)
        ys[k] = -x * st + y * ct;                                // tilt about z
        if (ys[k] < lo) lo = ys[k];
      }
      let a = Infinity, b = -Infinity, n = 0;
      for (let k = 0; k < ys.length; k++) if (ys[k] < lo + eps) { const x = pts[k * 3]; a = Math.min(a, x); b = Math.max(b, x); n++; }
      const score = (b - a) + n * 1e-4 * L;
      if (score > best.score) best = { score, roll, tilt };
    }
  }
  return new THREE.Matrix4().makeRotationZ(best.tilt).multiply(new THREE.Matrix4().makeRotationX(best.roll));
}

export default function rose(ctx, { length = 0.5, cast = true, pose = 'flat', lean = 0.4 } = {}) {
  const g = new THREE.Group();
  const gltf = getModel('rose');
  if (!gltf) return g;

  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const name = `${o.parent?.name || ''} ${o.material?.name || ''}`;
    parts.push({ geo: toFloat(o.geometry).applyMatrix4(o.matrixWorld), petal: /petal/i.test(name) });
  });

  // lay it down: longest side along x, resting on y = 0, centred
  const box = new THREE.Box3();
  parts.forEach((p) => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); });
  const size = box.getSize(new THREE.Vector3());
  const lay = new THREE.Matrix4();
  if (size.y >= size.x && size.y >= size.z) lay.makeRotationZ(Math.PI / 2);      // standing up → lying along x
  else if (size.z > size.x) lay.makeRotationY(Math.PI / 2);                      // along z → along x
  parts.forEach((p) => p.geo.applyMatrix4(lay));
  if (pose === 'lean') {
    // stand it up, flower on top, then tilt back (toward −z) so it leans
    const petals = new THREE.Box3(), all = new THREE.Box3();
    parts.forEach((p) => { p.geo.computeBoundingBox(); all.union(p.geo.boundingBox); if (p.petal) petals.union(p.geo.boundingBox); });
    const flowerAtMinX = petals.getCenter(new THREE.Vector3()).x < all.getCenter(new THREE.Vector3()).x;
    const up = new THREE.Matrix4().makeRotationZ(flowerAtMinX ? -Math.PI / 2 : Math.PI / 2);
    parts.forEach((p) => p.geo.applyMatrix4(up));
  } else {
    parts.forEach((p) => p.geo.applyMatrix4(restingPose(parts)));
  }
  const laid = new THREE.Box3();
  parts.forEach((p) => { p.geo.computeBoundingBox(); laid.union(p.geo.boundingBox); });
  const L = laid.getSize(new THREE.Vector3()), c = laid.getCenter(new THREE.Vector3());
  const s = length / (pose === 'lean' ? L.y : L.x);
  const fit = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-c.x, -laid.min.y, -c.z));

  for (const p of parts) {
    p.geo.applyMatrix4(fit);
    p.geo.computeBoundingSphere();
    g.add(p.petal
      ? ink.mesh(p.geo, { color: 'ink', shade: 'deep', mode: 'shade', hull: false, outline: false, cast })
      : ink.mesh(p.geo, { color: 'leaf', shade: 'leafShade', mode: 'shade', hull: false, outline: false, cast }));
  }
  if (pose === 'lean') g.rotation.x = -lean; // pivots at the stem's foot, which sits on the floor
  return g;
}
