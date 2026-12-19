// ─────────────────────────────────────────────────────────────
//  ASSETS — 3D models (.glb) used by props. They are preloaded
//  while the loader screen shows, so nothing pops in later.
//  Add a model: give it a key here, then use getModel(key) in a prop.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/libs/meshopt_decoder.module.js';

export const MODELS = {
  // "simple pot and plant" by YouniqueĪdeaStudio — CC-BY-4.0
  // https://sketchfab.com/3d-models/simple-pot-and-plant-d489a069b49c4451a0fa17130fba4c28
  // compressed copy (5.6 MB → ~0.3 MB) made with `npm run models` — original kept alongside
  potPlant: '3d assets/simple_pot_and_plant.min.glb',
  // "Nike Shoe Box" by samplemem — CC-BY-4.0 (textures/logos stripped; geometry + lid animation kept)
  // https://sketchfab.com/3d-models/nike-shoe-box-6eb4190c3ca847c8853226c90d1ea37a
  box: '3d assets/nike_shoe_box.min.glb',
  // "Rose" by victorberdugo1 — CC-BY-4.0
  // https://sketchfab.com/3d-models/rose-a44611f6fb6b41fca7f194d606621812
  rose: '3d assets/rose.min.glb',
};

const loaded = {};
export async function preloadModels(timeoutMs = 15000) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const jobs = Object.entries(MODELS).map(([key, url]) =>
    loader.loadAsync(encodeURI(url)).then((g) => { loaded[key] = g; })
      .catch((e) => console.warn(`[assets] could not load ${url}`, e)));
  await Promise.race([Promise.allSettled(jobs), new Promise((r) => setTimeout(r, timeoutMs))]);
}

// Images used as textures, preloaded alongside the models so they're ready
// (and decoded) before the scene is shown.
const images = {};
export async function preloadImages(urls, timeoutMs = 15000) {
  const loader = new THREE.TextureLoader();
  const jobs = urls.map((url) => loader.loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; images[url] = t; })
    .catch((e) => console.warn(`[assets] could not load ${url}`, e)));
  await Promise.race([Promise.allSettled(jobs), new Promise((r) => setTimeout(r, timeoutMs))]);
}
export const getImage = (url) => images[url] || null;

/** The loaded glTF for a key, or null if it failed / isn't loaded. */
export const getModel = (key) => loaded[key] || null;
