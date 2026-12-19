// The room: a tiled floor (which also draws the shadows), two walls meeting
// in a corner behind the box, and a window on the left wall.
import * as THREE from '../../vendor/three.module.min.js';
import * as ink from '../ink.js';
import potPlant from './potPlant.js';
import { STYLE } from '../theme.js';

// Wallpaper UVs in world units, so the tiles are the same size on every wall
// (the wallpaper texture holds 4×4 tiles).
function wallUVs(geo, ox = 0, oy = 0) {
  const pos = geo.attributes.position, uv = geo.attributes.uv, k = 1 / (STYLE.wallpaperTile * 4);
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + ox) * k, (pos.getY(i) + oy) * k);
  uv.needsUpdate = true;
  return geo;
}

export default function room({ tex, shadows }, { wallDistance = 1.9 } = {}) {
  const g = new THREE.Group();
  g.add(ink.floor(shadows));

  const D = wallDistance;
  const WW = 1.0, WH = 1.2, F = 0.05;          // window opening
  const WIN = { along: 0.55, y: 1.45 };         // window centre on the left wall (along = −world z)

  // walls: encaustic-tile wallpaper (receives shadows like everything else)
  const paper = ink.texMat(tex.wallpaper);
  const back = ink.at(new THREE.Mesh(wallUVs(new THREE.PlaneGeometry(30, 10), 15 - D, 5), paper), 0, 5, -D);
  // the left wall has a real opening for the window, so the view outside shows through
  const shape = new THREE.Shape();
  shape.moveTo(-15, 0); shape.lineTo(15, 0); shape.lineTo(15, 10); shape.lineTo(-15, 10); shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(WIN.along - WW / 2, WIN.y - WH / 2); hole.lineTo(WIN.along + WW / 2, WIN.y - WH / 2);
  hole.lineTo(WIN.along + WW / 2, WIN.y + WH / 2); hole.lineTo(WIN.along - WW / 2, WIN.y + WH / 2); hole.closePath();
  shape.holes.push(hole);
  const left = ink.at(new THREE.Mesh(wallUVs(new THREE.ShapeGeometry(shape), -D, 0), paper), -D, 0, 0);
  left.rotation.y = Math.PI / 2;
  g.add(back, left);
  g.add(ink.lines([
    [[-D, 0.004, -D + 0.004], [15, 0.004, -D + 0.004]],   // back skirting line
    [[-D + 0.004, 0.004, -D], [-D + 0.004, 0.004, 15]],   // left skirting line
    [[-D + 0.004, 0, -D + 0.004], [-D + 0.004, 6, -D + 0.004]], // corner
  ], { bold: true }));

  // window on the left wall, facing into the room
  const win = new THREE.Group();
  win.position.set(-D + 0.01, WIN.y, -WIN.along);
  win.rotation.y = Math.PI / 2;
  g.add(win);

  // the view outside: a real photo some distance behind the wall, so the window
  // works like a real opening — parallax comes from the camera moving, plus a slow drift
  const view = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.8),
    new THREE.MeshBasicMaterial({ map: tex.windowView, toneMapped: false }),
  );
  view.position.set(0, -0.15, -1.5);
  win.add(view);

  // the wall's thickness around the opening (reveal), then a soft glass sheen
  const reveal = 0.16;
  const side = (w, h, x, y) => win.add(ink.at(ink.mesh(new THREE.BoxGeometry(w, h, reveal), { cast: false, outline: false }), x, y, -reveal / 2));
  side(WW, 0.01, 0, WH / 2); side(WW, 0.01, 0, -WH / 2); side(0.01, WH, -WW / 2, 0); side(0.01, WH, WW / 2, 0);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), ink.texMat(tex.glassSheen, { transparent: true }));
  glass.position.z = -0.02;
  glass.material.depthWrite = false;
  glass.renderOrder = 2;
  win.add(glass);

  const bar = (w, h, d, x, y, z, mode = 'shade') => win.add(ink.at(ink.mesh(new THREE.BoxGeometry(w, h, d), { cast: false, mode }), x, y, z));
  bar(WW + 2 * F, F, 0.08, 0, WH / 2 + F / 2, 0.03);
  bar(F, WH, 0.08, -WW / 2 - F / 2, 0, 0.03);
  bar(F, WH, 0.08, WW / 2 + F / 2, 0, 0.03);
  bar(WW + 0.2, 0.05, 0.22, 0, -WH / 2 - 0.025, 0.11);

  // curtain: two soft strings that sway gently (g.userData.update is called every frame)
  const strings = [
    { x: -0.3, phase: 0, line: null },
    { x: -0.2, phase: 1.7, line: null },
  ];
  const stringPoints = (x, t, phase) => {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const k = i / 20, y = 0.56 - k * 1.06;                    // top → bottom
      const sway = Math.sin(t * 1.3 + phase + k * 2.2) * 0.035 * k * k + Math.sin(k * 5 + phase) * 0.02;
      pts.push([x + sway, y, 0.02 + Math.sin(t * 0.9 + phase + k * 3) * 0.015 * k]);
    }
    return pts;
  };
  for (const st of strings) { st.line = ink.stroke(stringPoints(st.x, 0, st.phase), 20); win.add(st.line); }
  g.userData.update = (t) => {
    view.position.x = Math.sin(t * 0.07) * 0.12;          // a very slow drift outside
    view.position.y = -0.15 + Math.sin(t * 0.05) * 0.03;
    for (const st of strings) {
      const pts = stringPoints(st.x, t, st.phase), flat = [];
      for (let i = 0; i < pts.length - 1; i++) flat.push(...pts[i], ...pts[i + 1]);
      st.line.geometry.setPositions(flat);
    }
  };

  // outer trim + inner glass edge, drawn on the wall
  const ox = WW / 2 + F + 0.07, oy = WH / 2 + F + 0.07, ix = WW / 2, iy = WH / 2;
  win.add(ink.lines([
    [[-ox, -oy, 0.004], [ox, -oy, 0.004]], [[ox, -oy, 0.004], [ox, oy, 0.004]],
    [[ox, oy, 0.004], [-ox, oy, 0.004]], [[-ox, oy, 0.004], [-ox, -oy, 0.004]],
    [[-ix, -iy, 0.006], [ix, -iy, 0.006]], [[ix, -iy, 0.006], [ix, iy, 0.006]],
    [[ix, iy, 0.006], [-ix, iy, 0.006]], [[-ix, iy, 0.006], [-ix, -iy, 0.006]],
  ], { bold: true }));

  // the same 3D pot plant as on the floor, smaller, on the sill
  const sillPlant = potPlant({}, { height: 0.42, cast: false });
  sillPlant.position.set(0.2, -WH / 2, 0.12);
  win.add(sillPlant);
  return g;
}
