// The hero box from a 3D model (js/assets.js → box), redrawn in the ink style.
// The lid plays the model's own animation clip, so it opens exactly as authored:
// main.js drives `lid.value` (0 closed … 1 open) and we scrub the clip with it.
// Same API as giftBox.js (the hand-built fallback).
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';
import { getModel } from '../assets.js';
import giftBox from './giftBox.js';

const OPEN_AT = 1.05; // seconds into the model's clip where the lid is fully open

// Sort the box's crease lines: the outer frame (corners, bottom, lid border) stays
// dark; lines along the rim, around notches and hand-holes are "cut edges" (white).
function classify(geo, isLid) {
  const { min, max } = geo.boundingBox;
  const rel = (v, ax) => (v[ax] - min[ax]) / Math.max(1e-6, max[ax] - min[ax]);
  const ext = (v, ax) => { const r = rel(v, ax); return r < 0.03 || r > 0.97; };
  const H = max.y - min.y, m = new THREE.Vector3();
  // 'outer' (dark frame) · 'cut' (white) · 'skip' (mesh seams that aren't real edges)
  return (a, b) => {
    m.addVectors(a, b).multiplyScalar(0.5);
    const rimY = isLid ? rel(a, 'y') < 0.03 && rel(b, 'y') < 0.03 : rel(a, 'y') > 0.97 && rel(b, 'y') > 0.97;
    if (rimY) return 'cut';
    if (isLid && rel(m, 'y') > 0.75) return 'outer';         // the lid's top border stays dark
    const nExt = ['x', 'y', 'z'].filter((ax) => ext(m, ax)).length;
    if (nExt >= 2 || ext(m, 'y')) return 'outer';            // corners, bottom, lid border
    const vertical = Math.abs(a.y - b.y) > 0.9 * a.distanceTo(b);
    if (vertical && a.distanceTo(b) > 0.12 * H) return 'skip'; // long straight seams on a wall
    return 'cut';                                             // notch / hand-hole outlines
  };
}

function splitOutlines(geo, isLid) {
  const e = new THREE.EdgesGeometry(geo, 30).attributes.position;
  const kind = classify(geo, isLid);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const outer = [], cut = [];
  for (let i = 0; i < e.count; i += 2) {
    a.fromBufferAttribute(e, i); b.fromBufferAttribute(e, i + 1);
    const k = kind(a, b);
    if (k === 'outer') outer.push([a.toArray(), b.toArray()]);
    else if (k === 'cut') cut.push([a.toArray(), b.toArray()]);
  }
  return { outer, cut };
}

// The box is made of single cardboard sheets, so its cut edges (rim, notches,
// hand-holes) are the sheet's open boundary: edges used by only one triangle.
function boundaryEdges(geo, isLid) {
  const kind = classify(geo, isLid), A = new THREE.Vector3(), B = new THREE.Vector3();
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const key = (i) => { v.fromBufferAttribute(pos, i); return `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; };
  const count = new Map();
  for (let i = 0; i < pos.count; i += 3) {
    for (const [p, q] of [[i, i + 1], [i + 1, i + 2], [i + 2, i]]) {
      const kp = key(p), kq = key(q), k = kp < kq ? `${kp}|${kq}` : `${kq}|${kp}`;
      const e = count.get(k);
      if (e) e.n++; else count.set(k, { n: 1, p, q });
    }
  }
  const pairs = [];
  for (const { n, p, q } of count.values()) {
    if (n !== 1) continue;
    A.fromBufferAttribute(pos, p); B.fromBufferAttribute(pos, q);
    if (kind(A, B) === 'cut') pairs.push([A.toArray(), B.toArray()]);
  }
  return pairs;
}

export default function modelBox(ctx, { width = 1.3 } = {}) {
  const gltf = getModel('box');
  if (!gltf || !gltf.animations.length) return giftBox(ctx);

  const model = gltf.scene;
  const root = new THREE.Group();
  const holder = new THREE.Group();
  root.add(holder);
  holder.add(model);

  // fit: `width` wide, sitting on the floor, centred
  model.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(model);
  const s = width / (bb.max.x - bb.min.x);
  holder.scale.setScalar(s);
  holder.position.set(-((bb.min.x + bb.max.x) / 2) * s, -bb.min.y * s, -((bb.min.z + bb.max.z) / 2) * s);
  root.updateMatrixWorld(true);

  // ink: theme `box` (lit) / `boxShade` (shaded) / `boxLine` (outlines) / `boxInner` / `boxEdge`
  const ws = new THREE.Vector3();
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); }); // collect first: decorate() adds child meshes
  meshes.forEach((o) => {
    o.getWorldScale(ws);
    const isLid = /top|lid/i.test(o.name);
    o.geometry.computeBoundingBox();
    const center = o.geometry.boundingBox.getCenter(new THREE.Vector3());
    o.geometry = ink.containerGeometry(o.geometry, center);
    // red box · black liner inside · white cut edges (theme: box, boxShade, boxInner, boxEdge, boxLine)
    o.material = ink.mat('box', 'shade', 'boxShade', 1 / ws.x, true, { inner: 'boxInner', edge: 'boxEdge', center });
    ink.decorate(o, { outline: false, hull: false });
    const { outer, cut } = splitOutlines(o.geometry, isLid);
    o.add(ink.lines(outer, { color: 'boxLine' }));                              // box edges & corners
    o.add(ink.lines([...cut, ...boundaryEdges(o.geometry, isLid)], { bold: true, color: 'boxEdge' })); // white cut edges
  });

  const mixer = new THREE.AnimationMixer(model);
  mixer.clipAction(gltf.animations[0]).play();
  mixer.setTime(0);

  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(size.x * 1.35, size.y * 1.9, size.z * 1.5), new THREE.MeshBasicMaterial({ visible: false }));
  hitbox.position.y = size.y * 0.7;
  root.add(hitbox);

  const lid = { value: 0 };
  let last = -1;
  return {
    root, base: holder, hitbox, lid,
    open: { duration: OPEN_AT, ease: 'none' }, // 'none' = the clip's own timing
    update() {
      if (lid.value === last) return;
      last = lid.value;
      mixer.setTime(Math.max(0, lid.value) * OPEN_AT);
    },
  };
}
