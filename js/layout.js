// ─────────────────────────────────────────────────────────────
//  LAYOUT — where everything sits, described the way you see it
//  on screen once the intro settles:
//
//    at:  [ across, depth ]   across: − left / + right of the box
//    attach: { to, at }       place it relative to another prop instead (see the rose)
//                             depth:  − behind / + in front of the box
//    rot: turn in radians     0 = facing you, + turns it to the left
//
//  The box is at the centre. Add, remove or move props freely.
// ─────────────────────────────────────────────────────────────

// Camera viewing angle around the room (radians). The room corner sits
// directly behind the box along this view, like the reference.
export const VIEW = { azimuth: Math.PI / 4 };

export const ROOM = { wallDistance: 2.15 };

export const PROPS = [
  { prop: 'calendar',   at: [-1.1, -0.8],  rot: 0.35 },  // tucked behind the box: the date is only a teaser
  { prop: 'photoFrame', at: [-0.3, 1.2],   rot: 0.08 },  // the message, front and centre-left
  { prop: 'pencil',     at: [0.3, 1.65],   rot: -0.55, scale: 0.68 },
  { prop: 'envelope',   at: [0.72, 1.1],   rot: -0.3 },
  { prop: 'potPlant',   at: [0.98, 0.42],  rot: 0.4, scale: 0.88 },   // 3D model (js/assets.js)
  { prop: 'lamp',       at: [1.05, -0.95], rot: 0, scale: 0.78 },  // scale lowers the shade into view
  // the rose stands on the floor just in front of the calendar's page and leans back on it.
  // attach.at = [sideways, height, out-front] in the calendar's own space; options.lean tilts it.
  { prop: 'rose', attach: { to: 'calendar', at: [0.15, 0, 0.3] }, rot: 0.15, options: { pose: 'lean', length: 0.62, lean: 0.41 } },
  // also available: { prop: 'mug', … }, { prop: 'notebook', … }, { prop: 'plant', … }
];
