// ─────────────────────────────────────────────────────────────
//  INK — the illustration look, as a reusable toolkit.
//
//  Every object is drawn like a two-colour print:
//    • faces lit by the light  → paper colour
//    • faces turned away       → blush fill, or halftone ink dots
//                                (dots are printed ON the surface, so they
//                                 move, turn and scale with the object)
//    • crease edges            → crisp ink outlines, one width everywhere
//    • curved silhouettes      → ink outline "hull" (same width)
//    • floor shadows           → solid near the object, fading with distance
//
//  Props never pick colours themselves — they ask for a token
//  ('paper' | 'wall' | 'blush' | 'ink' | 'deep') and a mode
//  ('flat' | 'shade' | 'dots'). Colours come from theme.js.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../vendor/three.module.min.js';
import { LineSegments2 } from '../vendor/lines/LineSegments2.js';
import { LineSegmentsGeometry } from '../vendor/lines/LineSegmentsGeometry.js';
import { LineMaterial } from '../vendor/lines/LineMaterial.js';
import { THEME, STYLE } from './theme.js';

const color = (k) => ({ value: new THREE.Color(THEME[k]) });

// Shared uniforms: one source of truth, referenced by every material.
const U = {
  paper: color('paper'), wall: color('wall'), blush: color('blush'), ink: color('ink'), deep: color('deep'), glow: color('glow'),
  leaf: color('leaf'), leafShade: color('leafShade'),
  box: color('box'), boxShade: color('boxShade'), boxInner: color('boxInner'), boxEdge: color('boxEdge'),
  shadow: color('shadow'),
  // shadow map, filled in by createShadows(); read by the floor AND every object
  tShadow: { value: null }, lightMat: { value: new THREE.Matrix4() }, depthRange: { value: 1 },
  texel: { value: 1 / 2048 }, soft: { value: STYLE.shadowSoftness },
  fade: { value: new THREE.Vector2(...STYLE.shadowFade) }, objShadow: { value: STYLE.objectShadow },
  light: { value: new THREE.Vector3(...STYLE.lightDir).normalize() },
  dot: { value: STYLE.dotSize },
  res: { value: new THREE.Vector2(1, 1) },
  lineW: { value: STYLE.lineWidth },
  outlineW: { value: STYLE.outlineWidth },
};
export const LIGHT_DIR = U.light.value;
export const CAST_LAYER = 1; // meshes on this layer cast floor shadows

/* ---------- shaded surface ---------- */
// dots: for flat faces (boxes) · round: for turned shapes (cups, pots, shades) — seamless
const MODE = { flat: 0, shade: 1, dots: 2, round: 3 };
const surfaceVert = /* glsl */`
  varying vec3 vN; varying vec3 vP; varying vec3 vLN; varying vec3 vW;
  attribute float aOutward; varying float vOutward; varying vec3 vOrigin;
  void main() {
    vOutward = aOutward;
    vOrigin = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vW = (modelMatrix * vec4(position, 1.0)).xyz;
    vLN = normal;
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
// Soft, fading shadow lookup shared by the floor and all surfaces.
const SHADOW_GLSL = /* glsl */`
  uniform sampler2D tShadow; uniform mat4 uLightMat; uniform float uDepthRange; uniform float uTexel;
  uniform float uSoft; uniform vec2 uFade;
  float shadowTap(vec2 uv, float recv, float bias) {
    float occ = texture2D(tShadow, uv).x;
    float gap = (recv - occ) * uDepthRange;           // distance from the caster, world units
    if (occ >= 0.9999 || gap < bias) return 0.0;
    return 1.0 - smoothstep(uFade.x, uFade.y, gap);   // solid near, fading away
  }
  float softShadow(vec3 w, float bias) {
    vec4 lp = uLightMat * vec4(w, 1.0);
    vec2 uv = lp.xy * 0.5 + 0.5;
    if (uv.x <= 0.0 || uv.x >= 1.0 || uv.y <= 0.0 || uv.y >= 1.0) return 0.0;
    float recv = lp.z * 0.5 + 0.5;
    float r = uTexel * uSoft, s = shadowTap(uv, recv, bias);
    for (int i = 0; i < 15; i++) {
      float a = float(i) * 2.39996;
      s += shadowTap(uv + vec2(cos(a), sin(a)) * sqrt(float(i + 1) / 15.0) * r, recv, bias);
    }
    return s / 16.0;
  }`;
const shadowUniforms = () => ({
  tShadow: U.tShadow, uLightMat: U.lightMat, uDepthRange: U.depthRange, uTexel: U.texel, uSoft: U.soft, uFade: U.fade,
});

const surfaceFrag = /* glsl */`
  ${SHADOW_GLSL}
  uniform vec3 uShadow; uniform float uObjShadow; uniform vec3 uPaper;
  uniform vec3 uLit; uniform vec3 uBlush; uniform vec3 uInk; uniform vec3 uLight;
  uniform float uMode; uniform float uDot; uniform float uFaceN;
  uniform float uInnerOn; uniform vec3 uInnerCol; uniform vec3 uEdgeCol; uniform vec3 uCenter;
  varying vec3 vN; varying vec3 vP; varying vec3 vLN; varying vec3 vW;
  varying float vOutward; varying vec3 vOrigin; uniform float uReceive;
  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    if (uFaceN > 0.5) {
      // true face direction from the geometry itself (ignores bad stored normals)
      n = normalize(cross(dFdx(vW), dFdy(vW)));
      if (dot(n, cameraPosition - vW) < 0.0) n = -n;
    }
    float d = dot(n, uLight);
    vec3 col = uLit;
    if (uMode > 1.5) {
      // halftone: dots grow smoothly as the surface turns away from the light
      float tone = smoothstep(0.05, -0.55, d);
      if (tone > 0.001) {
        vec2 uv;
        if (uMode > 2.5) {
          // wrap around the object's vertical axis (by position, so faceted meshes stay even);
          // the seam sits on the lit side, where there are no dots
          vec2 around = vW.xz - vOrigin.xz;
          float a = mod(atan(around.y, around.x) - atan(uLight.z, uLight.x), 6.2831853);
          uv = vec2(a * max(length(vP.xz), 0.03), vP.y);
        } else {
          // printed in object space: pick the plane the face lies in
          vec3 an = abs(normalize(vLN));
          uv = (an.x > an.y && an.x > an.z) ? vP.zy : ((an.y > an.z) ? vP.xz : vP.xy);
        }
        vec2 g = uv / uDot;
        g.x += step(1.0, mod(floor(g.y), 2.0)) * 0.5;
        float r = length(fract(g) - 0.5);
        float aa = max(fwidth(r) * 0.75, 0.01);
        float rad = 0.27 * sqrt(tone);
        col = mix(uLit, uInk, 1.0 - smoothstep(rad - aa, rad + aa, r));
      }
    } else if (uMode > 0.5 && d < -0.2) {
      col = uBlush;
    }
    // containers: cut edges in one colour, inside liner in another
    // aOutward: 1 if the triangle's front side faces away from the container's centre
    if (uInnerOn > 0.5 && (gl_FrontFacing != (vOutward > 0.5))) col = uInnerCol;
    // shadows cast by other objects (e.g. the plant onto the box); lit faces only, to avoid self-shadow noise
    if (d > 0.0 && uReceive > 0.5) {
      // on paper-coloured things the shadow is the red print colour (like the floor);
      // on coloured things (the purple box) it darkens their own colour instead
      float paperish = 1.0 - clamp(distance(col, uPaper) * 3.0, 0.0, 1.0);
      vec3 sc = mix(col * vec3(0.66, 0.62, 0.7), uShadow, paperish);
      col = mix(col, sc, softShadow(vW, 0.035) * uObjShadow * (1.0 + 0.6 * (1.0 - paperish)));
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

const cache = new Map();
// dotScale: for models whose local units aren't world units (1 / local→world scale)
// container: { inner: token, edge: token, center: Vector3 (object space) } — see modelBox.js
export function mat(token = 'paper', mode = 'shade', shadeToken = 'blush', dotScale = 1, faceNormals = false, container = null, receive = true) {
  const key = `${token}|${mode}|${shadeToken}|${dotScale.toFixed(4)}|${faceNormals}|${container ? container.center.toArray().join(',') : ''}|${receive}`;
  if (!cache.has(key)) {
    cache.set(key, new THREE.ShaderMaterial({
      uniforms: {
        uLit: U[token], uBlush: U[shadeToken], uInk: U.ink, uLight: U.light, uMode: { value: MODE[mode] },
        uDot: dotScale === 1 ? U.dot : { value: STYLE.dotSize * dotScale },
        uFaceN: { value: faceNormals ? 1 : 0 },
        uShadow: U.shadow, uObjShadow: U.objShadow, uPaper: U.paper, ...shadowUniforms(),
        uInnerOn: { value: container ? 1 : 0 }, uReceive: { value: receive ? 1 : 0 },
        uInnerCol: container ? U[container.inner] : U.deep, uEdgeCol: container ? U[container.edge] : U.paper,
        uCenter: { value: container ? container.center.clone() : new THREE.Vector3() },
      },
      vertexShader: surfaceVert,
      fragmentShader: surfaceFrag,
      side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, // let outlines win
    }));
  }
  return cache.get(key);
}

// Printed artwork (calendar page, photo, envelope, card…): the texture as-is,
// plus shadows from other objects (e.g. the rose on the envelope).
export function texMat(map, { transparent = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uLight: U.light, uShadow: U.shadow, uObjShadow: U.objShadow, uPaper: U.paper, ...shadowUniforms() },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main() {
        vUv = uv;
        vN = normalize(mat3(modelMatrix) * normal);
        vW = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${SHADOW_GLSL}
      uniform sampler2D map; uniform vec3 uLight; uniform vec3 uShadow; uniform float uObjShadow; uniform vec3 uPaper;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main() {
        vec4 tex = texture2D(map, vUv);
        vec3 col = tex.rgb;
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        if (dot(n, uLight) > 0.0) {
          float paperish = 1.0 - clamp(distance(col, uPaper) * 3.0, 0.0, 1.0);
          vec3 sc = mix(col * vec3(0.66, 0.62, 0.7), uShadow, paperish);
          col = mix(col, sc, softShadow(vW, 0.02) * uObjShadow);
        }
        gl_FragColor = vec4(col, tex.a);
        #include <colorspace_fragment>
      }`,
    transparent, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
}

/* ---------- outlines ---------- */
const LINE_BIAS = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
export const lineMat = new LineMaterial({ color: THEME.ink, linewidth: STYLE.lineWidth, worldUnits: false, ...LINE_BIAS });
// lines drawn on top of surfaces (floor skirting, window trim, cords) use the bolder weight
export const boldLineMat = new LineMaterial({ color: THEME.ink, linewidth: STYLE.outlineWidth, worldUnits: false, ...LINE_BIAS });

// Silhouette: back faces pushed out along smoothed normals by a fixed
// number of screen pixels, so every object gets the same bold outline.
const hullMat = new THREE.ShaderMaterial({
  uniforms: { uInk: U.ink, uRes: U.res, uLineW: U.outlineW, uInnerW: U.lineW },
  side: THREE.BackSide,
  vertexShader: /* glsl */`
    uniform vec2 uRes; uniform float uLineW; uniform float uInnerW;
    attribute vec3 smoothNormal;
    void main() {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec4 cn = projectionMatrix * vec4(normalize(normalMatrix * smoothNormal), 0.0);
      vec2 dir = normalize(cn.xy + vec2(1e-5));
      clip.xy += dir * (uLineW - 0.5 * uInnerW) * clip.w * 2.0 / uRes;
      gl_Position = clip;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uInk;
    void main() { gl_FragColor = vec4(uInk, 1.0);
      #include <colorspace_fragment>
    }`,
});

const noRaycast = () => {};

// Average the normals of vertices that share a position, so the silhouette
// stays closed at hard corners (boxes, cylinders).
const smoothCache = new WeakMap();
function withSmoothNormals(geo) {
  if (smoothCache.has(geo)) return geo;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const sum = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = key(i), v = sum.get(k) || [0, 0, 0];
    v[0] += nor.getX(i); v[1] += nor.getY(i); v[2] += nor.getZ(i);
    sum.set(k, v);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = sum.get(key(i)), l = Math.hypot(x, y, z) || 1;
    out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  geo.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
  smoothCache.set(geo, true);
  return geo;
}
// The silhouette hull is only for curved shapes. Flat-sided objects use their edge
// lines alone, so every side (including the one on the floor) has the same weight.
const CURVED_TYPES = new Set(['LatheGeometry', 'SphereGeometry', 'TorusGeometry', 'CapsuleGeometry']);

// Lines in other colours (e.g. the purple box): one material per colour, resized with the rest.
const tintedLines = new Map();
function tintedLineMat(token, bold = false) {
  if (!token || token === 'ink') return bold ? boldLineMat : lineMat;
  const key = `${token}|${bold}`;
  if (!tintedLines.has(key)) {
    const base = bold ? boldLineMat : lineMat;
    const m = new LineMaterial({ color: THEME[token], linewidth: base.linewidth, worldUnits: false, resolution: base.resolution.clone(), ...LINE_BIAS });
    m.userData.bold = bold;
    tintedLines.set(key, m);
  }
  return tintedLines.get(key);
}

export function edges(geo, threshold = 25, lineColor) {
  const g = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, threshold));
  const l = new LineSegments2(g, tintedLineMat(lineColor));
  l.raycast = noRaycast;
  return l;
}

/** Free-form ink lines: pass [[x,y,z],[x,y,z]] pairs. { bold: true } for the outline weight. */
export function lines(pairs, { bold = false, color } = {}) {
  // Long segments are split into short pieces: a very long screen-space line whose far end
  // gets clipped near the camera would otherwise get the wrong depth and draw over objects.
  const MAX = 0.25, flat = [];
  for (const [a, b] of pairs) {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / MAX));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      flat.push(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, a[2] + (b[2] - a[2]) * t0,
                a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, a[2] + (b[2] - a[2]) * t1);
    }
  }
  const g = new LineSegmentsGeometry().setPositions(flat);
  const l = new LineSegments2(g, tintedLineMat(color, bold));
  l.raycast = noRaycast;
  return l;
}

/** Smooth ink stroke through points (curtains, stems, cords). */
export function stroke(points, segments = 24, opts) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const pts = curve.getPoints(segments);
  const pairs = [];
  for (let i = 0; i < pts.length - 1; i++) pairs.push([pts[i].toArray(), pts[i + 1].toArray()]);
  return lines(pairs, opts);
}

/**
 * The one call props use.
 *   color    token for lit faces          ('paper' default)
 *   mode     'shade' | 'dots' | 'flat'
 *   faceTex  { [boxFaceIndex]: texture } — print artwork on specific faces
 *   outline  crease edges (default true)  ·  hull: silhouette for curved shapes
 *   cast     casts a floor shadow (default true)
 */
export function mesh(geo, { color = 'paper', mode = 'shade', shade = 'blush', tex = null, faceTex = null, outline = true, hull, threshold = 25, cast = true, receive = true } = {}) {
  if (hull === undefined) hull = CURVED_TYPES.has(geo.type);
  let material = tex ? texMat(tex) : mat(color, mode, shade, 1, false, null, receive);
  if (faceTex) {
    const base = mat(color, mode, shade);
    material = Array.from({ length: geo.groups.length || 6 }, (_, i) => (faceTex[i] ? texMat(faceTex[i]) : base));
  }
  return decorate(new THREE.Mesh(geo, material), { outline, hull, threshold, cast });
}

/** Give an existing mesh (e.g. from a loaded model) ink outlines, silhouette and shadow. */
export function decorate(m, { outline = true, hull = true, threshold = 25, cast = true, lineColor } = {}) {
  const geo = m.geometry;
  if (cast) m.layers.enable(CAST_LAYER);
  if (outline) m.add(edges(geo, threshold, lineColor));
  if (hull) { const h = new THREE.Mesh(withSmoothNormals(geo), hullMat); h.raycast = noRaycast; m.add(h); }
  return m;
}

export function at(obj, x = 0, y = 0, z = 0) { obj.position.set(x, y, z); return obj; }

/**
 * Prepare a container mesh (box, pot) for an inside colour: returns a
 * non-indexed copy whose `aOutward` marks, per triangle, whether its front
 * side faces away from `center`. Decided once here, so it never flickers.
 */
export function containerGeometry(src, center, { round = false } = {}) {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  const pos = geo.attributes.position, out = new Float32Array(pos.count);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, H = bb.max.y - bb.min.y;
  const R = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.addVectors(a, b).add(c).divideScalar(3).sub(center);
    let outward = n.dot(m) >= 0;
    if (round) {
      // pots: judge by the vertical axis. Inside = wall facing the axis or the floor of the
      // bowl facing up, above the foot. The curved foot is always outside.
      n.normalize();
      const y = m.y + center.y - bb.min.y, r = Math.hypot(m.x, m.z);
      const facesAxis = n.x * m.x + n.z * m.z < 0;
      const bowlFloor = n.y > 0.7 && r < R * 0.85;
      outward = !((facesAxis || bowlFloor) && y > H * 0.4); // grooves around the foot stay outside
    }
    out[i] = out[i + 1] = out[i + 2] = outward ? 1 : 0;
  }
  geo.setAttribute('aOutward', new THREE.BufferAttribute(out, 1));
  geo.computeBoundingBox();
  return geo;
}

/* ---------- shadows: a light-space depth pass + a floor that reads it ---------- */
export function createShadows(size = 2048, extent = 4.5) {
  const cam = new THREE.OrthographicCamera(-extent, extent, extent, -extent, 0.5, 30);
  cam.position.copy(LIGHT_DIR).multiplyScalar(12);
  cam.lookAt(0, 0, 0);
  cam.layers.set(CAST_LAYER);
  cam.updateMatrixWorld();
  const target = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size) });
  // The fade is measured from the occluding surface: low objects get solid
  // shadows, tall things (lamp arc) fade out toward the tip, like the reference.
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  U.lightMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  U.tShadow.value = target.depthTexture;
  U.depthRange.value = cam.far - cam.near;
  U.texel.value = 1 / size;
  return {
    render(renderer, scene) {
      const bg = scene.background;
      scene.background = null;
      scene.overrideMaterial = depthOnly;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, cam);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      scene.background = bg;
    },
  };
}

export function floor(shadows) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShaderMaterial({
      uniforms: {
        uPaper: U.paper, uInk: U.ink, uShadow: U.shadow,
        uShadowOpacity: { value: THEME.shadowOpacity },
        uTile: { value: STYLE.tileSize }, uAlpha: { value: THEME.gridOpacity },
        ...shadowUniforms(),
      },
      vertexShader: /* glsl */`
        varying vec3 vW;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        ${SHADOW_GLSL}
        uniform vec3 uPaper; uniform vec3 uInk; uniform vec3 uShadow;
        uniform float uShadowOpacity; uniform float uTile; uniform float uAlpha;
        varying vec3 vW;

        void main() {
          // tiles
          vec2 p = vW.xz / uTile;
          vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
          float line = 1.0 - min(min(g.x, g.y) / 1.1, 1.0);
          float far = 1.0 - smoothstep(2.5, 9.0, length(vW.xz));
          vec3 col = mix(uPaper, uInk, line * uAlpha * far);

          col = mix(col, uShadow, softShadow(vW, 0.006) * uShadowOpacity);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ---------- runtime ---------- */
export function setViewport(width, height) {
  U.res.value.set(width, height);
  const scale = THREE.MathUtils.clamp(Math.min(width, height) / 420, 0.9, 1.35);
  lineMat.linewidth = STYLE.lineWidth * scale;
  boldLineMat.linewidth = STYLE.outlineWidth * scale;
  U.lineW.value = STYLE.lineWidth * scale;
  U.outlineW.value = STYLE.outlineWidth * scale;
  lineMat.resolution.set(width, height);
  boldLineMat.resolution.set(width, height);
  for (const m of tintedLines.values()) { m.linewidth = (m.userData.bold ? boldLineMat : lineMat).linewidth; m.resolution.set(width, height); }
}
