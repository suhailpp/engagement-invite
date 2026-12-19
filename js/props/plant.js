// Potted plant: round "pilea" leaves and a few long leaves, each on its own
// curved stem growing out of the soil, plus a couple of berries.
// Options: { size, cast, seed } — the window sill uses a small one.
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';

function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

function longLeafGeometry(len, wid) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(wid, len * 0.25, wid * 0.8, len * 0.75, 0, len);
  s.bezierCurveTo(-wid * 0.8, len * 0.75, -wid, len * 0.25, 0, 0);
  return new THREE.ShapeGeometry(s, 16);
}

export default function plant(ctx, { size = 1, cast = true, seed = 7 } = {}) {
  const rand = rng(seed);
  const g = new THREE.Group();
  const P = new THREE.Group();
  P.scale.setScalar(size);
  g.add(P);

  // pot: soft bowl with a rolled rim
  const prof = [[0, 0], [0.12, 0], [0.165, 0.03], [0.195, 0.1], [0.21, 0.19], [0.212, 0.25], [0.198, 0.25], [0.19, 0.22], [0, 0.22]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  P.add(ink.mesh(new THREE.LatheGeometry(prof, 40), { mode: 'round', hull: true, threshold: 50, cast }));
  const rim = ink.at(ink.mesh(new THREE.TorusGeometry(0.206, 0.014, 8, 40), { hull: true, outline: false, cast }), 0, 0.25, 0);
  rim.rotation.x = Math.PI / 2;
  P.add(rim);
  P.add(ink.at(ink.mesh(new THREE.CircleGeometry(0.19, 32).rotateX(-Math.PI / 2), { color: 'deep', mode: 'flat', outline: false, cast: false }), 0, 0.235, 0));

  const stemMat = { color: 'ink', mode: 'flat', outline: false, hull: false, cast };
  const stem = (to, bend = 0.35) => {
    const from = new THREE.Vector3((rand() - 0.5) * 0.06, 0.235, (rand() - 0.5) * 0.06);
    const mid = new THREE.Vector3(to.x * bend, from.y + (to.y - from.y) * 0.55, to.z * bend);
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
    P.add(ink.mesh(new THREE.TubeGeometry(curve, 14, 0.0075, 5), stemMat));
    return curve;
  };

  // round leaves (attached at their centre, facing out and up)
  const disc = new THREE.CircleGeometry(1, 28);
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rand() * 0.4;
    const reach = 0.12 + rand() * 0.16;
    const h = 0.45 + rand() * 0.45;
    const end = new THREE.Vector3(Math.cos(a) * reach, h, Math.sin(a) * reach);
    const curve = stem(end);
    const r = 0.055 + rand() * 0.035;
    const tone = i % 3 === 0 ? 'deep' : 'ink';
    const leaf = ink.at(ink.mesh(disc, { color: tone, mode: 'flat', outline: false, cast }), end.x, end.y, end.z);
    leaf.scale.setScalar(r);
    // face mostly toward the viewer (local +z) and up, leaning outward a little
    const dir = new THREE.Vector3(Math.cos(a) * 0.35, 0.55, 0.85 + Math.sin(a) * 0.2).normalize();
    leaf.lookAt(end.clone().add(dir));
    P.add(leaf);
    // small paper highlight where the stem meets the leaf
    const dot = ink.at(ink.mesh(disc, { color: 'paper', mode: 'flat', outline: false, cast: false }), 0, 0, 0.02);
    dot.scale.setScalar(0.18);
    dot.position.set(0.28, 0.28, 0.02);
    leaf.add(dot);
  }

  // long leaves near the base, blush with an ink midrib
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.7;
    const len = 0.34 + rand() * 0.1;
    const leaf = ink.mesh(longLeafGeometry(len, 0.07), { color: 'blush', mode: 'flat', cast });
    leaf.add(ink.lines([[[0, 0.02, 0.001], [0, len * 0.9, 0.001]]]));
    leaf.position.set(Math.cos(a) * 0.08, 0.24, Math.sin(a) * 0.08);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.set(-0.55, -a + Math.PI / 2, 0);
    P.add(leaf);
  }

  // berries
  const berry = new THREE.SphereGeometry(1, 14, 10);
  for (const [x, y, z] of [[0.05, 0.98, 0.02], [-0.04, 0.9, -0.05]]) {
    const end = new THREE.Vector3(x, y, z);
    stem(end, 0.1);
    const b = ink.at(ink.mesh(berry, { color: 'deep', mode: 'flat', outline: false, hull: true, cast }), x, y, z);
    b.scale.setScalar(0.028);
    P.add(b);
  }
  return g;
}
