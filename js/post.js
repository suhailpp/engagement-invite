// Focus mode. Normally the scene renders straight to the screen, crisp.
// While the invitation is open (`amount` > 0) the room is rendered,
// blurred at half resolution and washed slightly toward paper. Then the
// objects on the FOCUS layer (the invitation card) are drawn sharp on top.
import * as THREE from '../vendor/three.module.min.js';
import { THEME, STYLE } from './theme.js';

export const FOCUS_LAYER = 2;

const vert = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const blurFrag = /* glsl */`
  uniform sampler2D tColor; uniform vec2 uStep;
  varying vec2 vUv;
  void main() {
    vec3 acc = vec3(0.0); float wsum = 0.0;
    for (int i = -6; i <= 6; i++) {
      float fi = float(i);
      float w = exp(-fi * fi / 18.0);
      acc += texture2D(tColor, vUv + uStep * fi).rgb * w;
      wsum += w;
    }
    gl_FragColor = vec4(acc / wsum, 1.0);
    #include <colorspace_fragment>
  }`;

const compositeFrag = /* glsl */`
  uniform sampler2D tSharp; uniform sampler2D tBlur; uniform float uAmount; uniform float uWash; uniform vec3 uPaper;
  varying vec2 vUv;
  void main() {
    vec3 sharp = texture2D(tSharp, vUv).rgb;
    vec3 soft = texture2D(tBlur, vUv).rgb;
    vec3 col = mix(sharp, soft, smoothstep(0.0, 0.35, uAmount));
    col = mix(col, uPaper, uAmount * uWash);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export function createPost(renderer) {
  const rt = (opts) => { const t = new THREE.WebGLRenderTarget(1, 1, opts); t.texture.colorSpace = THREE.SRGBColorSpace; return t; };
  const sceneRT = rt({ samples: 4 });
  const halfA = rt(), halfB = rt();

  const step = { value: new THREE.Vector2() };
  const blurH = new THREE.ShaderMaterial({ uniforms: { tColor: { value: sceneRT.texture }, uStep: step }, vertexShader: vert, fragmentShader: blurFrag, depthTest: false, depthWrite: false });
  const blurV = new THREE.ShaderMaterial({ uniforms: { tColor: { value: halfA.texture }, uStep: { value: new THREE.Vector2() } }, vertexShader: vert, fragmentShader: blurFrag, depthTest: false, depthWrite: false });
  const composite = new THREE.ShaderMaterial({
    uniforms: {
      tSharp: { value: sceneRT.texture }, tBlur: { value: halfB.texture },
      uAmount: { value: 0 }, uWash: { value: STYLE.focusWash }, uPaper: { value: new THREE.Color(THEME.paper) },
    },
    vertexShader: vert, fragmentShader: compositeFrag, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurH);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let px = new THREE.Vector2(1, 1), dprNow = 1, direct = true;

  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };

  return {
    /** sceneDpr: resolution for the room (adaptive). canvasDpr: the screen's own (card is drawn at this). */
    setSize(w, h, dpr, canvasDpr = dpr) {
      dprNow = dpr;
      direct = dpr >= canvasDpr - 0.01;
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      sceneRT.setSize(W, H);
      halfA.setSize(Math.ceil(W / 2), Math.ceil(H / 2));
      halfB.setSize(Math.ceil(W / 2), Math.ceil(H / 2));
      px.set(1 / Math.ceil(W / 2), 1 / Math.ceil(H / 2));
    },
    /** amount: 0 = everything crisp, 1 = full focus on the FOCUS layer */
    render(scene, camera, amount) {
      camera.layers.enable(FOCUS_LAYER);
      if (amount < 0.001) {
        if (direct) {                       // room at full screen resolution: draw straight to screen
          renderer.setRenderTarget(null);
          renderer.render(scene, camera);
          return;
        }
        // room at a lower (adaptive) resolution, scaled up to the screen
        renderer.setRenderTarget(sceneRT);
        renderer.render(scene, camera);
        composite.uniforms.uAmount.value = 0;
        pass(composite, null);
        return;
      }
      // 1) room without the focused objects
      camera.layers.disable(FOCUS_LAYER);
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);
      // 2) blur at half resolution (radius in half-res texels)
      const r = (STYLE.focusBlur * dprNow * amount) / 2 / 6;
      step.value.set(px.x * r, 0);
      pass(blurH, halfA);
      blurV.uniforms.uStep.value.set(0, px.y * r);
      pass(blurV, halfB);
      // 3) composite to screen
      composite.uniforms.uAmount.value = amount;
      pass(composite, null);
      // 4) focused objects, sharp, on top
      const bg = scene.background;
      scene.background = null;
      camera.layers.set(FOCUS_LAYER);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
      scene.background = bg;
      camera.layers.enable(0);
      camera.layers.enable(FOCUS_LAYER);
    },
  };
}
