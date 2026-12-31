import * as THREE from '../vendor/three.module.min.js';
import { CONFIG } from './config.js';
import { THEME, applyCssTheme } from './theme.js';
import { ROOM, VIEW, PROPS } from './layout.js';
import * as ink from './ink.js';
import * as TX from './textures.js';
import * as Props from './props/index.js';
import { createInvitation } from './invitation/index.js';
import { makeBurst, makeDust } from './effects.js';
import { createPost, FOCUS_LAYER } from './post.js';
import { preloadModels, preloadImages } from './assets.js';

const gsap = window.gsap;
const $ = (id) => document.getElementById(id);
const stage = $('stage');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

applyCssTheme();

/* ------------------------------------------------------------------ */
/* Boot                                                                 */
/* ------------------------------------------------------------------ */
function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

window.__booted = true; // the code loaded: the safety net in index.html can stand down
try { sessionStorage.removeItem('invite-reloaded'); } catch {}

function showFallback() {
  $('fallback').hidden = false;   // the invitation image (see index.html)
  $('loader').classList.add('done');
}

async function waitForFonts() {
  if (!document.fonts) return;
  const loads = ['400 30px "Gloria Hallelujah"', '400 80px "Instrument Serif"', 'italic 400 80px "Instrument Serif"', '600 30px "Inter Tight"', '400 30px "Inter Tight"']
    .map((f) => document.fonts.load(f));
  await Promise.race([Promise.allSettled(loads), new Promise((r) => setTimeout(r, 3000))]);
}

(async function boot() {
  if (!webglOK() || !gsap) return showFallback();
  const art = CONFIG.invitation.artwork || {};
  await Promise.all([
    waitForFonts(), preloadModels(),
    preloadImages(['art/window-view.jpg', art.front, art.back].filter(Boolean)),
  ]);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch { return showFallback(); }
  try {
    start(renderer);
  } catch (e) {
    console.error('[boot] scene failed, showing the simple card instead', e);
    renderer.setAnimationLoop(null);
    renderer.domElement.remove();
    showFallback();
  }
})();

/* ------------------------------------------------------------------ */
/* Scene                                                                */
/* ------------------------------------------------------------------ */
function start(renderer) {
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
  // The screen itself is always drawn at the device's full resolution (up to 3×), so
  // the invitation card stays razor sharp on phones. The room behind it uses `dpr`,
  // which can be lowered for speed (and is blurred anyway while the card is open).
  const screenDpr = Math.min(window.devicePixelRatio || 1, 3);
  let dpr = Math.min(screenDpr, lowEnd ? 1.5 : 2);
  renderer.setPixelRatio(screenDpr);
  renderer.toneMapping = THREE.NoToneMapping; // flat print colours, exactly as in theme.js
  stage.prepend(renderer.domElement);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(THEME.paper);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  camera.layers.enable(FOCUS_LAYER);

  const shadows = ink.createShadows(lowEnd ? 1024 : 2048);
  const post = createPost(renderer);

  const tex = {
    calendarPage: TX.calendarPage(CONFIG), photo: TX.photo(CONFIG), envelope: TX.envelope(),
    notebookCover: TX.notebookCover(), lidEmblem: TX.lidEmblem(CONFIG), windowGlass: TX.windowGlass(),
    wallpaper: TX.wallpaper(), glassSheen: TX.glassSheen(), windowView: TX.loadTexture('art/window-view.jpg'),
  };
  const ctx = { tex, config: CONFIG, shadows };

  scene.add(Props.room(ctx, ROOM));

  const gift = Props.modelBox(ctx); // falls back to the hand-built giftBox if the model can't load
  scene.add(gift.root);

  // layout.js speaks in "as seen on screen" terms; convert to room space.
  const AZ = VIEW.azimuth;
  const right = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ));
  const toward = new THREE.Vector3(Math.sin(AZ), 0, Math.cos(AZ));
  const interactives = []; // props that respond to taps
  const placed = {};        // prop name → object (the intro looks at the photo frame)
  for (const p of PROPS) {
    const make = Props[p.prop];
    if (!make) { console.warn(`[layout] unknown prop "${p.prop}"`); continue; }
    const obj = make(ctx, p.options);
    if (p.scale) obj.scale.setScalar(p.scale);
    if (p.attach && placed[p.attach.to]) {
      // positioned in another prop's own space (e.g. the rose leaning on the calendar)
      const host = placed[p.attach.to];
      const wrap = new THREE.Group();
      wrap.position.set(...p.attach.at);
      wrap.rotation.y = p.rot || 0;
      wrap.add(obj);
      host.add(wrap);
    } else {
      const [across, depth] = p.at;
      obj.position.copy(right.clone().multiplyScalar(across).addScaledVector(toward, depth));
      obj.position.y = p.y || 0; // e.g. resting on top of another prop
      obj.rotation.y = AZ + (p.rot || 0);
      scene.add(obj);
    }
    if (obj.userData.interactive) interactives.push(obj.userData.interactive);
    placed[p.prop] = obj;
  }
  // anything with userData.update(t) animates every frame (e.g. the curtain strings)
  const animated = [];
  scene.traverse((o) => { if (typeof o.userData.update === 'function') animated.push(o.userData.update); });

  // The invitation: a swappable component (js/invitation/). It lives on the
  // FOCUS layer so it stays sharp while the room blurs behind it.
  const invitation = createInvitation(CONFIG);
  const card = invitation.root;
  card.traverse((o) => o.layers.set(FOCUS_LAYER));
  invitation.mesh.layers.enable(ink.CAST_LAYER);
  card.rotation.order = 'YXZ';
  card.position.set(0, 0.09, 0);
  card.rotation.set(-Math.PI / 2, 0, Math.PI / 2); // lying flat, lengthwise in the box (full size, never scaled)
  card.visible = false;                  // only shown while the box is open
  scene.add(card);

  const sprite = TX.sparkle();
  const burst = makeBurst(sprite);
  const dust = makeDust(sprite);
  scene.add(burst.object, dust.object);

  /* ---------------------------------------------------------------- */
  /* Camera rig: orbit around a target; distance is solved every frame */
  /* so the framing (fitW × fitH world units) holds on any screen.     */
  /* ---------------------------------------------------------------- */
  // the photo frame with the message — the intro's first stop
  const frame = placed.photoFrame;
  const frameAt = frame ? frame.position : new THREE.Vector3();
  const POSE = {
    start: { az: AZ + 0.3, el: 0.62, fitW: 5.6, fitH: 5.8, tx: 0, ty: 0.7, tz: 0 },          // wide
    message: { az: frame ? frame.rotation.y : AZ, el: 0.16, fitW: 0.8, fitH: 0.95,             // the photo frame
      tx: frameAt.x, ty: 0.37, tz: frameAt.z },
    room:  { az: AZ, el: 0.33, fitW: 2.55, fitH: 2.9, tx: 0, ty: 0.38, tz: 0 },                // the reference view
    card:  { az: AZ, el: 0.12, fitW: 1.05, fitH: 1.52, tx: 0, ty: 1.62, tz: 0 },     // framed to the card's size
  };
  const cam = { ...POSE.start };
  const view = { focus: 0 }; // 0 = all crisp, 1 = room blurred, card in focus
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  let width = 1, height = 1;

  function resize() {
    const r = stage.getBoundingClientRect();
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 34 : 28;
    camera.updateProjectionMatrix();
    ink.setViewport(width, height);
    post.setSize(width, height, dpr, screenDpr);
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // Pinch / wheel zoom and pan, on top of the scripted camera (1 = no zoom).
  const zoom = { z: 1, tz: 1, px: 0, py: 0, tpx: 0, tpy: 0, visW: 1, visH: 1 };
  const MAX_ZOOM = 4;
  function resetZoom() { zoom.tz = 1; zoom.tpx = 0; zoom.tpy = 0; }
  if (params.has('zoom')) zoom.tz = zoom.z = parseFloat(params.get('zoom')) || 1; // debug: start zoomed

  function updateCamera(now) {
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitH = cam.fitH * (camera.aspect > 1 ? 1.18 : 1) / zoom.z; // wide screens: a little more headroom
    const fitW = cam.fitW / zoom.z;
    const d = Math.max(fitH / 2 / tanH, fitW / 2 / (tanH * camera.aspect));
    zoom.visH = 2 * d * tanH; zoom.visW = zoom.visH * camera.aspect;
    const drift = reduced ? 0 : 1;
    const az = cam.az + Math.sin(now * 0.23) * 0.02 * drift + parallax.x * 0.04;
    const el = cam.el + Math.sin(now * 0.31) * 0.01 * drift - parallax.y * 0.025;
    // pan along the screen's own right / up directions
    const rx = Math.cos(az), rz = -Math.sin(az);
    const ux = -Math.sin(el) * Math.sin(az), uy = Math.cos(el), uz = -Math.sin(el) * Math.cos(az);
    const tx = cam.tx + rx * zoom.px + ux * zoom.py, ty = cam.ty + uy * zoom.py, tz = cam.tz + rz * zoom.px + uz * zoom.py;
    camera.position.set(
      tx + d * Math.cos(el) * Math.sin(az),
      ty + d * Math.sin(el),
      tz + d * Math.cos(el) * Math.cos(az),
    );
    camera.lookAt(tx, ty, tz);
  }

  /* ---------------------------------------------------------------- */
  /* State + timelines                                                  */
  /* ---------------------------------------------------------------- */
  let state = 'intro';
  let introTl = null, teaseTl = null, openTl = null;
  let floating = false, floatStart = 0;
  const clock = new THREE.Clock();
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const CARD = { y: 1.62, rx: -0.12, ry: AZ + Math.PI * 2 };

  // HD invitation art: downloaded in the background once the scene is showing, and
  // uploaded to the GPU while the camera holds still on the message (no visible hitch).
  const hd = { tex: null, uploaded: false };
  const hdUrl = CONFIG.invitation.artwork?.frontHD;
  function uploadHD() {
    if (!hd.tex || hd.uploaded) return;
    hd.uploaded = true;
    renderer.initTexture(hd.tex);
    invitation.setFront(hd.tex);
  }
  function loadHD() {
    if (!hdUrl) return;
    new THREE.TextureLoader().loadAsync(hdUrl).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      hd.tex = t;
      if (state !== 'intro') uploadHD();      // intro already done: upload right away
    }).catch(() => {});
  }

  // 1) Intro — a gentle settle: from slightly above and to the side, down into the room.
  function playIntro() {
    loadHD();
    $('loader').classList.add('done');
    introTl = gsap.timeline({
      onComplete: () => {
        state = 'ready';
        startTease();
        if (params.has('autoopen')) setTimeout(openBox, 600);
        if (params.get('jump') === 'open') openBox();
      },
    });
    introTl
      .to(cam, { ...POSE.message, duration: 2.6, ease: 'power2.inOut' }, 0.3)   // zoom into the message
      .call(uploadHD, null, 3.2)                                              // camera is still: upload HD art now
      .to(cam, { ...POSE.room, duration: 2.8, ease: 'power2.inOut' }, '+=1.6'); // hold, then pull back to the room
    if (reduced) introTl.timeScale(2.5);
    if (params.has('intro')) { $('loader').style.display = 'none'; introTl.pause(); introTl.seek(parseFloat(params.get('intro'))); }
    else if (params.get('jump')) { $('loader').style.display = 'none'; introTl.progress(1); }
  }

  // 2) Waiting — the lid gives a little "something's inside" hop.
  function startTease() {
    if (reduced) return;
    teaseTl = gsap.timeline({ repeat: -1, repeatDelay: 1.9, delay: 0.4 });
    teaseTl
      .to(gift.lid, { value: 0.24, duration: 0.18, ease: 'power2.out' })
      .to(gift.lid, { value: 0, duration: 0.55, ease: 'bounce.out' })
      .to(gift.root.scale, { y: 0.975, x: 1.01, z: 1.01, duration: 0.1, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 0.66);
  }

  // 3) Open — lid swings back, card pops out, spins to face you, room blurs, card floats.
  let openedDuringIntro = false, camTween = null;
  function openBox() {
    if (state !== 'ready' && state !== 'intro') return;
    openedDuringIntro = state === 'intro'; // the camera was still mid-intro when the box was tapped
    state = 'opening';
    resetZoom();
    uploadHD();
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch {} }
    introTl?.kill();
    teaseTl?.kill();
    gsap.set(gift.lid, { value: 0 });
    gsap.set(gift.root.scale, { x: 1, y: 1, z: 1 });
    canvas.style.cursor = '';

    card.visible = true;
    const tl = gsap.timeline({
      onComplete: () => { state = 'open'; showClose(true); },
      onReverseComplete: () => { state = 'ready'; card.visible = false; startTease(); },
    });
    openTl = tl;
    tl
      .to(gift.root.scale, { x: 1.04, y: 0.93, z: 1.04, duration: 0.14, ease: 'power2.out' })
      .to(gift.root.scale, { x: 1, y: 1, z: 1, duration: 0.7, ease: 'elastic.out(1, 0.45)' })
      .to(gift.lid, { value: 1, duration: gift.open.duration, ease: gift.open.ease }, 0.18)
      .add(camTween = gsap.to(cam, { ...POSE.card, duration: 2.6, ease: 'power2.inOut' }), 0.15)
      .call(() => { if (!tl.reversed()) burst.fire(clock.getElapsedTime()); }, null, 0.42)
      // One continuous rise at full size: the card lifts flat out of the box (fast at first,
      // so it's clear of the rim quickly), then turns upright and spins to face you while
      // it keeps rising — no stop in between, and it never passes through the walls.
      .to(card.position, { y: CARD.y, duration: 1.85, ease: 'back.out(1.1)' }, 0.72)
      .to(card.rotation, { x: CARD.rx, y: CARD.ry, z: 0, duration: 1.55, ease: 'power2.inOut' }, 1.15)
      .to(view, { focus: 1, duration: 1.2, ease: 'power2.inOut' }, 1.6)
      .call(() => {
        if (tl.reversed()) { floating = false; return; }
        floating = true; floatStart = clock.getElapsedTime(); dust.show();
      }, null, 2.6)
      .to(dust.object.material, { opacity: 0.8, duration: 1.5 }, 2.6);
    if (reduced) tl.timeScale(1.6);
    if (params.get('jump') === 'open') {
      if (params.has('at')) { tl.pause(); tl.seek(parseFloat(params.get('at'))); }
      else { tl.progress(1); burst.object.visible = false; }
    }
  }

  // Close button (index.html): fades in once the card is floating.
  const closeBtn = $('close');
  function showClose(on) {
    if (on) { closeBtn.hidden = false; requestAnimationFrame(() => closeBtn.classList.add('show')); }
    else { closeBtn.classList.remove('show'); setTimeout(() => { if (state !== 'open') closeBtn.hidden = true; }, 380); }
  }
  closeBtn.addEventListener('click', (e) => { e.stopPropagation(); closeBox(); });

  // 4) Close — the close button: the card settles back into the box, room comes back.
  function closeBox() {
    if (state !== 'open' || !openTl) return;
    state = 'closing';
    showClose(false);
    resetZoom();
    floating = false;
    // Reverse from where the visible motion ends (the timeline's tail is only the slow
    // dust fade, which would otherwise be a second of nothing happening).
    const MOTION_END = 2.8;
    gsap.to(card.position, { y: CARD.y, duration: 0.15, ease: 'power2.out' });
    gsap.to(card.rotation, {
      x: CARD.rx, y: CARD.ry, z: 0, duration: 0.15, ease: 'power2.out',
      onComplete: () => {
        if (openTl.time() > MOTION_END) openTl.time(MOTION_END, true);
        const speed = reduced ? 2.4 : 1.5;
        if (openedDuringIntro) {
          // opened mid-intro: don't rewind to that half-way camera — settle on the full room view
          camTween.kill();
          gsap.to(cam, { ...POSE.room, duration: 2.6 / speed, delay: 0.1, ease: 'power2.inOut' });
          openedDuringIntro = false;
        }
        openTl.timeScale(speed).reverse();
      },
    });
    gsap.to(dust.object.material, { opacity: 0, duration: 0.4 });
  }

  /* ---------------------------------------------------------------- */
  /* Input: tap (not hover) with padded hit areas; drag tilts the card  */
  /* ---------------------------------------------------------------- */
  const ray = new THREE.Raycaster();
  ray.layers.enableAll();
  const ndc = new THREE.Vector2();
  function hit(e, object) { return !!pick(e, object); }
  function pick(e, object) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(object, false)[0] || null;
  }
  const venueUnder = (e) => { const h = pick(e, invitation.mesh); return h ? invitation.linkAt(h.uv) : null; };
  const tappable = () => state === 'ready' || state === 'intro';

  let down = null, dragging = false, misses = 0;
  const pointers = new Map();          // active touches / mouse, for pinch + pan
  let pinch = null, gestured = false, lastTap = 0;
  const zoomed = () => zoom.tz > 1.03;
  const worldPerPx = () => zoom.visH / height;
  const midAndDist = () => {
    const [a, b] = [...pointers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  // zoom toward a screen point, keeping that point under the finger / cursor
  function zoomAt(factor, sx, sy) {
    const nz = THREE.MathUtils.clamp(zoom.tz * factor, 1, MAX_ZOOM);
    const r = canvas.getBoundingClientRect();
    const ox = sx - r.left - width / 2, oy = sy - r.top - height / 2;
    const k = (1 / zoom.tz - 1 / nz) * zoom.tz;   // fraction of the offset the view moves toward
    zoom.tpx += ox * worldPerPx() * k;
    zoom.tpy -= oy * worldPerPx() * k;
    zoom.tz = nz;
    if (nz <= 1.001) { zoom.tpx = 0; zoom.tpy = 0; }
  }

  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture?.(e.pointerId);
    if (pointers.size === 2) {           // second finger: start pinching
      pinch = midAndDist(); gestured = true; release(); down = null;
      return;
    }
    if (pointers.size > 2) return;
    gestured = false;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (state === 'open' && !zoomed() && hit(e, invitation.mesh)) dragging = true;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
  }, { passive: false });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    const p = pointers.get(e.pointerId);
    if (p) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pointers.size >= 2 && pinch) {        // pinch: zoom around the fingers, and pan with them
        const now = midAndDist();
        zoomAt(now.d / Math.max(1, pinch.d), now.x, now.y);
        zoom.tpx -= (now.x - pinch.x) * worldPerPx();
        zoom.tpy += (now.y - pinch.y) * worldPerPx();
        pinch = now;
        return;
      }
      if (zoomed() && down && !dragging) {      // zoomed in: one finger pans
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) gestured = true;
        zoom.tpx -= dx * worldPerPx();
        zoom.tpy += dy * worldPerPx();
        return;
      }
    }
    if (e.pointerType === 'mouse') {
      parallax.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      parallax.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      const over = (tappable() && (hit(e, gift.hitbox) || interactives.some((i) => hit(e, i.hitbox))))
        || (state === 'open' && !!venueUnder(e));
      canvas.style.cursor = over ? 'pointer' : '';
    }
    if (dragging && down) {
      tilt.ty = THREE.MathUtils.clamp(((e.clientX - down.x) / r.width) * 1.4, -0.5, 0.5);
      tilt.tx = THREE.MathUtils.clamp(((e.clientY - down.y) / r.height) * 1.0, -0.3, 0.3);
    }
  });
  const release = () => { dragging = false; tilt.tx = 0; tilt.ty = 0; };
  canvas.addEventListener('pointerup', (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    const wasDragging = dragging;
    release();
    if (!down || gestured) { down = null; return; }   // pinches and pans are not taps
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 700;
    down = null;
    if (moved > 12 || !quick) return;

    // double-tap: back to the normal view
    const nowT = performance.now();
    if (nowT - lastTap < 320 && zoomed()) { resetZoom(); lastTap = 0; return; }
    lastTap = nowT;

    if (state === 'open') {
      const url = venueUnder(e);
      if (url) { window.open(url, '_blank', 'noopener'); return; } // tap the venue → open the map
      return; // closing is done with the close button
    }
    if (!tappable()) return;
    if (hit(e, gift.hitbox)) { openBox(); return; }
    const prop = interactives.find((i) => hit(e, i.hitbox));
    if (prop) { prop.onTap(); return; }
    if (++misses >= 2 && state === 'ready') { misses = 0; teaseTl?.restart(true); }
  });
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); pinch = null; release(); down = null; });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { parallax.tx = 0; parallax.ty = 0; } });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') state === 'open' ? closeBox() : openBox();
    if (e.key === 'Escape') closeBox();
  });

  /* ---------------------------------------------------------------- */
  /* Loop                                                               */
  /* ---------------------------------------------------------------- */
  let last = 0;
  const paperPrev = { y: card.position.y, ry: card.rotation.y };
  // Adaptive quality: after the reveal, watch real frame times for a few seconds.
  // If this phone is struggling (< ~40 fps), lower the render resolution a step —
  // up to twice. Fast phones never change; slow ones stay smooth instead of lagging.
  const quality = { samples: [], steps: 0, from: Infinity };
  function adaptQuality(now, dt) {
    if (quality.steps >= 2 || now < quality.from) return;
    quality.samples.push(dt);
    if (quality.samples.length < 90) return;
    const sorted = [...quality.samples].sort((a, b) => a - b);
    const typical = sorted[Math.floor(sorted.length * 0.5)];
    quality.samples.length = 0;
    if (typical > 1 / 40 && dpr > 1) {
      dpr = Math.max(1, dpr * 0.75);   // only the room gets softer — the card stays sharp
      quality.steps++;
      resize();
      quality.from = now + 1; // let it settle before measuring again
    } else {
      quality.steps = 2;      // running well: stop measuring
    }
  }

  renderer.setAnimationLoop(() => {
    const now = clock.getElapsedTime();
    const rawDt = now - last;
    const dt = Math.min(0.05, rawDt); last = now;
    adaptQuality(now, rawDt);
    const k = 1 - Math.exp(-dt * 4);

    // ease zoom + pan toward their targets; keep the pan inside the picture
    const kz = 1 - Math.exp(-dt * 12);
    zoom.z += (zoom.tz - zoom.z) * kz;
    const limX = (zoom.visW * (zoom.tz - 1)) / 2, limY = (zoom.visH * (zoom.tz - 1)) / 2;
    zoom.tpx = THREE.MathUtils.clamp(zoom.tpx, -limX, limX);
    zoom.tpy = THREE.MathUtils.clamp(zoom.tpy, -limY, limY);
    zoom.px += (zoom.tpx - zoom.px) * kz;
    zoom.py += (zoom.tpy - zoom.py) * kz;

    parallax.x += (parallax.tx - parallax.x) * k;
    parallax.y += (parallax.ty - parallax.y) * k;
    tilt.x += (tilt.tx - tilt.x) * (1 - Math.exp(-dt * 7));
    tilt.y += (tilt.ty - tilt.y) * (1 - Math.exp(-dt * 7));

    if (floating) {
      const t = now - floatStart;
      const amp = Math.min(1, t / 1.2) * (reduced ? 0.3 : 1);
      card.position.y = CARD.y + Math.sin(t * 1.15) * 0.04 * amp;
      card.rotation.x = CARD.rx + Math.sin(t * 0.8) * 0.04 * amp + tilt.x;
      card.rotation.y = CARD.ry + Math.sin(t * 0.55) * 0.06 * amp + tilt.y;
      card.rotation.z = Math.sin(t * 0.67) * 0.025 * amp;
    }

    gift.update();
    // let the paper respond to how the card is actually moving
    if (card.visible && dt > 0) {
      const vy = (card.position.y - paperPrev.y) / dt, spin = (card.rotation.y - paperPrev.ry) / dt;
      invitation.update(dt, { vy, spin, floating });
    }
    paperPrev.y = card.position.y; paperPrev.ry = card.rotation.y;
    for (const update of animated) update(now);
    burst.update(now, dt);
    dust.update(now, dt);
    updateCamera(now);
    shadows.render(renderer, scene);
    post.render(scene, camera, view.focus);
  });

  // Warm-up, still behind the loading screen: compile every shader, upload every
  // texture and render each effect once — so nothing stutters the first time it
  // appears (the room, the card, the focus blur).
  (async () => {
    updateCamera(0);
    card.visible = true;
    try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
    scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) for (const v of Object.values(m.uniforms || {})) if (v && v.value && v.value.isTexture) renderer.initTexture(v.value);
      for (const m of mats) if (m.map) renderer.initTexture(m.map);
    });
    shadows.render(renderer, scene);
    post.render(scene, camera, 1);   // focus/blur passes
    post.render(scene, camera, 0);   // normal pass
    card.visible = false;
    quality.from = clock.getElapsedTime() + 0.5; // start measuring just after the reveal
    requestAnimationFrame(playIntro);
  })();
}
