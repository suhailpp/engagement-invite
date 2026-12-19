// Prepare every model in "3d assets/" for the web:   name.glb → name.min.glb
// (originals are never touched)
//
//  • removes textures/images — the ink style redraws every surface, so logos,
//    printed text and photos on the model are dropped (and so is their weight)
//  • keeps node names, hierarchy and animations (the box lid needs them)
//  • simplifies dense meshes, drops normals (recomputed in the browser), meshopt compression
//
// Usage:  npm run models            ·  keep more detail:  RATIO=0.6 npm run models
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplifyPrimitive, quantize, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const DIR = '3d assets';
const RATIO = Number(process.env.RATIO || 0.3);

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

for (const file of readdirSync(DIR).filter((f) => f.endsWith('.glb') && !f.endsWith('.min.glb'))) {
  const src = `${DIR}/${file}`, out = `${DIR}/${file.replace(/\.glb$/, '.min.glb')}`;
  const doc = await io.read(src);
  const root = doc.getRoot();

  for (const m of root.listMaterials()) {
    m.setBaseColorTexture(null).setNormalTexture(null).setOcclusionTexture(null)
      .setEmissiveTexture(null).setMetallicRoughnessTexture(null);
  }
  root.listTextures().forEach((t) => t.dispose());
  for (const ext of root.listExtensionsUsed()) if (/specular|texture_transform/i.test(ext.extensionName)) ext.dispose();
  for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
    for (const sem of p.listSemantics()) if (/TEXCOORD|TANGENT|COLOR/.test(sem)) p.setAttribute(sem, null);
  }

  await doc.transform(prune(), dedup(), weld(), resample());
  // Simplify dense parts. Foliage can take it hard; solid shapes (pots) only gently,
  // because aggressive simplification opens small holes in their surface.
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const count = prim.getAttribute('POSITION').getCount();
    if (/pot/i.test(mesh.getName())) {
      if (count > 8000) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.0004 });
    } else if (count > 12000) {
      simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: RATIO, error: 0.002 });
    }
    // the site recomputes normals where it needs them, so don't ship them
    prim.setAttribute('NORMAL', null);
  }
  await doc.transform(quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }), prune());
  await io.write(out, doc);
  console.log(`→ ${file}  →  ${out.split('/').pop()}`);
}
console.log('Done. Point js/assets.js at the .min.glb files.');
