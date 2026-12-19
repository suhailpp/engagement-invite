// ─────────────────────────────────────────────────────────────
//  THEME — every colour in the experience comes from here.
//  Change a value, refresh, and the whole scene (3D objects,
//  outlines, shadows, invitation card, page background) follows.
//
//  Try a preset without editing code:  ?theme=rose  ?theme=sage  ?theme=navy
// ─────────────────────────────────────────────────────────────

export const PRESETS = {
  // Default: sampled from the reference — cream paper + one red-orange ink.
  terracotta: {
    paper:  '#F6F2DD', // background, floor, lit faces of objects
    wall:   '#F6F2DF', // walls (base of the wallpaper)
    tile:   '#EBDFC9', // wallpaper: darker tiles
    motif:  '#D9C6A6', // wallpaper: pattern colour
    blush:  '#E5B4AB', // faces turned away from the light
    ink:    '#D73318', // outlines, halftone dots, floor grid, text
    deep:   '#991802', // small solid accents: wax seal, hand-hole, berries
    shadow: '#D25244', // cast shadows (solid near the object, fading away from it)
    glow:   '#FBE3D2', // lamp light (a warm blush, stays in the palette)
    box:      '#D73318', // the gift box, lit side
    boxShade: '#A8230F', // the gift box, shaded side
    boxLine:  '#6E1208', // the gift box outlines
    boxInner: '#161112', // inside liner of the box (seen through the openings and when open)
    boxEdge:  '#FFFDF6', // cut cardboard edges: hand-holes, notches, wall tops
    leaf:   '#22660F', // plant leaves, lit side — the 3D model's own green
    leafShade: '#174A09', // plant leaves, shaded side
    shadowOpacity: 1,
    gridOpacity: 0.3,
  },
  rose: {
    paper: '#FBF3EF', wall: '#FBF3EF', blush: '#EFC9C4', ink: '#B0384F',
    deep: '#6E1A2C', shadow: '#C25A6E', glow: '#FDE6E2', box: '#D73318', boxShade: '#A8230F', boxLine: '#6E1208', boxInner: '#161112', boxEdge: '#FFFDF6', leaf: '#B0384F', leafShade: '#6E1A2C', shadowOpacity: 1, gridOpacity: 0.28,
  },
  sage: {
    paper: '#F3F2E6', wall: '#F3F2E6', blush: '#CFD8C2', ink: '#4F6B45',
    deep: '#2D4228', shadow: '#6B8760', glow: '#EEF0DE', box: '#D73318', boxShade: '#A8230F', boxLine: '#6E1208', boxInner: '#161112', boxEdge: '#FFFDF6', leaf: '#4F6B45', leafShade: '#2D4228', shadowOpacity: 1, gridOpacity: 0.3,
  },
  navy: {
    paper: '#F4F1E8', wall: '#F4F1E8', blush: '#C9D0DE', ink: '#2F4A8A',
    deep: '#182A57', shadow: '#4A66A6', glow: '#E8ECF5', box: '#D73318', boxShade: '#A8230F', boxLine: '#6E1208', boxInner: '#161112', boxEdge: '#FFFDF6', leaf: '#2F4A8A', leafShade: '#182A57', shadowOpacity: 1, gridOpacity: 0.3,
  },
};

// Line + texture style (not colours, but part of the look).
export const STYLE = {
  lineWidth: 1.5,      // every ink line: edges, creases, details (CSS px) — one weight everywhere
  outlineWidth: 1.5,   // silhouettes of curved shapes and drawn lines (keep equal to lineWidth for a unified look)
  dotSize: 0.028,      // halftone dot spacing, printed on the surface (world units)
  tileSize: 1.1,       // floor tile size in world units
  lightDir: [0.45, 0.75, -0.75], // where the "sun" comes from — drives shading + shadows
  shadowFade: [1.6, 5.0],      // shadow solid up to 1.6 units below its caster, gone by 5
  shadowSoftness: 4,           // edge softness of shadows (shadow-map texels)
  objectShadow: 0.55,          // how strongly shadows tint objects they fall on (0–1)
  wallpaperTile: 0.34, // size of one wallpaper tile on the wall (world units)
  focusBlur: 9,        // background blur (CSS px) while the invitation is open
  focusWash: 0.4,      // how much the background washes toward paper while open
};

const requested = new URLSearchParams(location.search).get('theme');
export const THEME = { ...PRESETS[requested in PRESETS ? requested : 'terracotta'] };

// Mirror the palette into CSS variables so HTML overlays match.
export function applyCssTheme(t = THEME) {
  const s = document.documentElement.style;
  for (const [k, v] of Object.entries(t)) if (typeof v === 'string') s.setProperty(`--${k}`, v);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.paper);
}
