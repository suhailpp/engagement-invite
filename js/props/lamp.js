// Arc floor lamp, switched on: a warm bulb under a clean paper shade, and a
// soft pool of light on the floor. (Static — not tappable.
// To make a prop tappable, see "Make a prop tappable" in README.md.)
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';
import { THEME } from '../theme.js';

const glowMat = (shape) => new THREE.ShaderMaterial({
  uniforms: { uGlow: { value: new THREE.Color(THEME.glow) }, uOn: { value: 1 } },
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: /* glsl */`varying vec2 vUv; varying float vFacing;
    void main() {
      vUv = uv;
      vec3 n = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vFacing = abs(dot(n, normalize(-mv.xyz)));
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`uniform vec3 uGlow; uniform float uOn; varying vec2 vUv; varying float vFacing;
    void main() {
      float a;
      ${shape === 'cone'
        ? 'a = mix(0.08, 0.7, pow(vUv.y, 1.6)) * pow(vFacing, 1.5);'
        : 'float d = length(vUv - 0.5) * 2.0; a = (1.0 - smoothstep(0.0, 1.0, d)) * 0.85;'}
      gl_FragColor = vec4(uGlow, a * uOn);
      #include <colorspace_fragment>
    }`,
});

export default function lamp() {
  const g = new THREE.Group();
  const H = 2.45, R = 0.34, tube = 0.017;
  g.add(ink.at(ink.mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 48), { threshold: 40 }), 0, 0.025, 0));
  const foot = ink.at(ink.mesh(new THREE.CircleGeometry(0.11, 28).rotateX(-Math.PI / 2), { color: 'deep', mode: 'flat', outline: false, cast: false }), 0, 0.052, 0);
  foot.scale.set(1.3, 1, 0.8);
  g.add(foot);

  const metal = { color: 'ink', mode: 'flat', outline: false, hull: false }; // solid ink rod, no extra outline
  g.add(ink.at(ink.mesh(new THREE.CylinderGeometry(tube, tube, H, 10), metal), 0, H / 2 + 0.05, 0));
  g.add(ink.at(ink.mesh(new THREE.TorusGeometry(R, tube, 8, 40, Math.PI), metal), -R, H + 0.05, 0));
  const drop = 0.1;
  g.add(ink.at(ink.mesh(new THREE.CylinderGeometry(tube, tube, drop, 8), metal), -2 * R, H + 0.05 - drop / 2, 0));

  const SR = 0.27, sx = -2 * R;
  const rimY = H + 0.05 - drop - SR * 1.05;
  const shade = ink.at(ink.mesh(new THREE.SphereGeometry(SR, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), { mode: 'flat', hull: true, threshold: 70, receive: false }), sx, rimY, 0); // clean paper shade
  shade.scale.set(1, 1.05, 1);
  g.add(shade);
  // light: a warm bulb peeking out under the shade, and a soft pool on the floor.
  // (No volumetric cone: in this flat print style it read as a smudge on the wall.)
  const bulb = ink.at(new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), ink.mat('glow', 'flat', 'blush', 1, false, null, false)), sx, rimY - 0.045, 0);
  bulb.scale.set(1, 0.8, 1);
  const pool = ink.at(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), glowMat('pool')), sx, 0.006, 0);
  pool.rotation.x = -Math.PI / 2;
  g.add(bulb, pool);

  // pull cord
  const cord = new THREE.Group();
  cord.position.set(sx + 0.12, rimY, 0);
  cord.add(ink.lines([[[0, 0, 0], [0, -0.42, 0]]]));
  cord.add(ink.at(ink.mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 8), { color: 'deep', mode: 'flat', outline: false }), 0, -0.45, 0));
  g.add(cord);

  return g;
}
