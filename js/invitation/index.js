// ─────────────────────────────────────────────────────────────
//  INVITATION — a self-contained, swappable component.
//
//  Three ways to change the card:
//   1. Edit the drawing in ./design.js (layout, fonts, colours).
//   2. Use finished artwork: put PNG/JPG files in /art and set
//        invitation.artwork = { front: 'art/front.png', back: 'art/back.png' }
//      in js/config.js. Size your art to the CARD aspect ratio below.
//   3. Replace this whole folder with your own `createInvitation()`
//      that returns { root, mesh, update } — main.js only uses those.
//
//  The card is a flexible sheet of paper: it bends against its motion as it
//  rises, twists a little as it spins, and breathes gently while it floats.
//  Tune it with PAPER below.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHT_DIR } from '../ink.js';
import { loadTexture } from '../textures.js';
import { drawFront, drawBack } from './design.js';

export const CARD = {
  width: 0.72,     // world units — sized so it lies flat inside the box, lengthwise
  height: 1.08,    // keep width:height = your artwork's aspect (here 2:3)
};

// How the paper moves. Bigger = floppier.
export const PAPER = {
  bendFromLift: 0.1,    // how much the card bows against its upward motion
  twistFromSpin: 0.035, // how much it twists while spinning
  swayFromSpin: 0.022,  // small extra tilt while spinning
  stiffness: 55,        // spring back speed
  damping: 6.5,         // how quickly the wobble settles
  breathe: 0.035,       // gentle curl while floating
  ripple: 0.006,        // faint travelling ripple while floating
};

export function createInvitation(config) {
  const art = config.invitation.artwork || {};
  const front = art.front ? loadTexture(art.front) : drawFront(config);
  const back = art.back ? loadTexture(art.back) : (art.front ? null : drawBack(config));
  front.anisotropy = 8;
  if (back) back.anisotropy = 8;

  // a finely divided sheet, so it can bend smoothly
  const W = CARD.width, H = CARD.height;
  const geo = new THREE.PlaneGeometry(W, H, 16, 24);
  const rest = geo.attributes.position.array.slice();

  const material = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: front }, backMap: { value: back }, useBackMap: { value: back ? 1 : 0 },
      backColor: { value: new THREE.Color(art.paper || '#FFFFFF') }, uLight: { value: LIGHT_DIR },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN;
      void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; uniform sampler2D backMap; uniform float useBackMap; uniform vec3 backColor; uniform vec3 uLight;
      varying vec2 vUv; varying vec3 vN;
      void main() {
        vec3 col = gl_FrontFacing ? texture2D(map, vUv).rgb
                                  : (useBackMap > 0.5 ? texture2D(backMap, vec2(1.0 - vUv.x, vUv.y)).rgb : backColor);
        // soft light across the curve of the paper
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        col *= 0.9 + 0.1 * clamp(dot(n, uLight) * 0.5 + 0.5, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);

  const root = new THREE.Group();
  const sway = new THREE.Group(); // small spring-driven tilt, separate from the scripted motion
  sway.add(mesh);
  root.add(sway);

  // springs: value + velocity, pulled toward a target
  const S = { bend: [0, 0], twist: [0, 0], swayX: [0, 0], swayZ: [0, 0] };
  const spring = (k, target, dt) => {
    const v = S[k];
    v[1] += (PAPER.stiffness * (target - v[0]) - PAPER.damping * v[1]) * dt;
    v[0] += v[1] * dt;
  };
  const clamp = THREE.MathUtils.clamp;
  let t = 0;

  /** Call every frame. vy = upward speed, spin = turning speed (rad/s). */
  function update(dt, { vy = 0, spin = 0, floating = false } = {}) {
    if (!root.visible || dt <= 0) return;
    t += dt;
    const breathe = floating ? 1 : 0;
    spring('bend', clamp(-vy * PAPER.bendFromLift, -0.35, 0.35) + breathe * Math.sin(t * 0.9) * PAPER.breathe, dt);
    spring('twist', clamp(spin * PAPER.twistFromSpin, -0.3, 0.3) + breathe * Math.sin(t * 0.7 + 1.3) * PAPER.breathe * 0.6, dt);
    spring('swayZ', clamp(spin * PAPER.swayFromSpin, -0.12, 0.12), dt);
    spring('swayX', clamp(-vy * 0.05, -0.1, 0.1), dt);
    sway.rotation.set(S.swayX[0], 0, S.swayZ[0]);

    const bend = S.bend[0], twist = S.twist[0];
    const ripple = breathe * PAPER.ripple;
    const pos = geo.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      const x = rest[i], y = rest[i + 1];
      const nx = x / (W / 2), ny = y / (H / 2);           // −1 … 1 across the card
      pos[i + 2] = bend * (ny * ny - 0.33) * H * 0.3      // bow along the length
                 + twist * nx * ny * W * 0.35              // twist corner to corner
                 + ripple * Math.sin(ny * 3.2 + t * 2.1) * (0.6 + 0.4 * nx);
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }

  return { root, mesh, update };
}
