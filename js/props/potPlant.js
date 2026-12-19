// Pot + plant from a real 3D model (js/assets.js → potPlant), redrawn in the
// ink style: the pot is paper with seamless halftone on its shaded side, the
// leaves use the theme's `leaf` / `leafShade` colours, and everything gets
// ink outlines and a floor shadow. Falls back to the hand-built plant if the
// model can't load.
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';
import { getModel } from '../assets.js';
import plant from './plant.js';
import { mergeVertices } from '../../vendor/utils/BufferGeometryUtils.js';

// Compressed models store positions/normals as small integers; expand them to
// plain floats so transforms can be baked in.
export function toFloat(src) {
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const a = src.attributes[name];
    if (!a) continue;
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
    geo.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  if (src.index) geo.setIndex(src.index.clone());
  if (!geo.attributes.normal) geo.computeVertexNormals();
  return geo;
}

export default function potPlant(ctx, { height = 1.05, cast = true } = {}) {
  const gltf = getModel('potPlant');
  if (!gltf) return plant(ctx, { size: height, cast });

  // 1) bake every mesh's transform into its geometry
  gltf.scene.updateMatrixWorld(true);
  const parts = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const geo = toFloat(o.geometry).applyMatrix4(o.matrixWorld);
    parts.push({ geo, isPot: /pot/i.test(o.name) });
  });

  // 2) sit it on the floor, centred on the pot, scaled to `height`
  const all = new THREE.Box3(), pot = new THREE.Box3();
  for (const p of parts) {
    p.geo.computeBoundingBox();
    all.union(p.geo.boundingBox);
    if (p.isPot) pot.union(p.geo.boundingBox);
  }
  const base = pot.isEmpty() ? all : pot;
  const s = height / (all.max.y - all.min.y);
  const fit = new THREE.Matrix4().makeScale(s, s, s)
    .multiply(new THREE.Matrix4().makeTranslation(-(base.min.x + base.max.x) / 2, -all.min.y, -(base.min.z + base.max.z) / 2));

  // 3) redraw in ink (units are now world units, so dots/outlines size correctly)
  const g = new THREE.Group();
  for (const p of parts) {
    p.geo.applyMatrix4(fit);
    p.geo.computeBoundingSphere();
    if (p.isPot) {
      // the inside of the pot is dark (deep red), like the box liner
      // weld + smooth the surface so the halftone tone flows evenly around the pot
      p.geo.deleteAttribute('normal');
      const smooth = mergeVertices(p.geo, 1e-4);
      smooth.computeVertexNormals();
      smooth.computeBoundingBox();
      const geo = ink.containerGeometry(smooth, smooth.boundingBox.getCenter(new THREE.Vector3()), { round: true });
      const dotScale = Math.min(1, height / 1.05); // smaller pots get proportionally smaller dots
      const pot = new THREE.Mesh(geo, ink.mat('paper', 'round', 'blush', dotScale, false, { inner: 'deep', edge: 'deep', center: new THREE.Vector3() }, false) /* no leaf-shadow specks */);
      g.add(ink.decorate(pot, { hull: true, outline: false, cast })); // silhouette only: the model's mesh creases aren't real edges
      continue;
    }
    g.add(ink.mesh(p.geo, { color: 'leaf', shade: 'leafShade', mode: 'shade', hull: false, outline: false, cast })); // clean green, no red outline
  }
  return g;
}
