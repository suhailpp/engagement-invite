# Interactive Engagement Card — scenes 1 & 2

Scene 1: camera glides down into an illustrated room (box, calendar, plant, lamp…).
Scene 2: tap the box → lid swings open, invitation pops out, spins to face you and floats; the room blurs
behind it (drag to tilt). Tap anywhere outside the card → it settles back into the box.
Tap the lamp → light on/off.

No build step: plain HTML + ES modules. Three.js + GSAP and fonts are bundled locally.

## Run locally
    python3 -m http.server 5173
Open http://localhost:5173  ·  debug: `?jump=ready`, `?jump=open`, `?jump=open&at=1.2`, `?intro=3` (freeze intro at 3s), `?autoopen`

## What to edit
| You want to change…          | File                                  |
|------------------------------|---------------------------------------|
| Colours (everything)         | `js/theme.js` — or try `?theme=rose`, `?theme=sage`, `?theme=navy` |
| Line thickness, dots, tiles, light direction | `js/theme.js` → `STYLE` |
| Names, date, venue           | `js/config.js`                        |
| Where props sit / add/remove | `js/layout.js`                        |
| A prop's shape               | `js/props/<prop>.js`                  |
| **Invitation card design**   | `js/invitation/design.js` — or drop finished art in `/art` and set `invitation.artwork` in `js/config.js` |
| Invitation size / aspect     | `js/invitation/index.js` → `CARD` |
| Other printed artwork (calendar, photo…) | `js/textures.js`          |
| Focus blur strength          | `js/theme.js` → `STYLE.focusBlur`, `focusWash` |
| Timing of camera / box / card | `js/main.js` (`playIntro`, `startTease`, `openBox`) |

## How the look works (`js/ink.js`)
Props ask for a colour *role* — `paper`, `wall`, `blush`, `ink`, `deep` — and a mode:
`shade` (blush on the dark side), `dots` (halftone on the dark side) or `flat`.
Outlines, silhouette hulls and floor shadows are added automatically.

## Make a prop tappable
Set `group.userData.interactive = { hitbox, onTap() { … } }` in the prop (see `js/props/lamp.js`).

## Add a new prop
1. Create `js/props/myThing.js` exporting `default function myThing(ctx) { … return group }`, built with `ink.mesh(...)`.
2. Register it in `js/props/index.js`.
3. Place it in `js/layout.js`: `{ prop: 'myThing', at: [x, z], rot: 0 }`.

## Deploy
Live: https://suhailpp.github.io/engagement-invite/
Every push to `main` runs `.github/workflows/deploy.yml`: `npm run build` bundles and minifies the
JavaScript into one file and copies only what the site needs into `dist/`, which GitHub Pages serves.
Check the production build locally with `npm run preview` (http://localhost:5173).

## 3D models
Models live in `3d assets/` and are registered in `js/assets.js` (preloaded behind the loader screen).

**Compress before using** (needs Node.js — installed in `~/.local/node`; run `npm install` once):
    npm run models          # name.glb → name.min.glb, originals untouched; strips textures/logos
    RATIO=0.5 npm run models   # keep more detail (default 0.3)
Then point `js/assets.js` at the `.min.glb` file. Only the `.min.glb` files need to be deployed.
A prop turns a model into the ink look — see `js/props/potPlant.js`: it bakes the model's transforms,
sits it on the floor at a given height, and redraws each part with `ink.mesh(...)`.
Leaf colours: `leaf` / `leafShade` in `js/theme.js`.

## Credits
- "Rose" by victorberdugo1 — https://sketchfab.com/3d-models/rose-a44611f6fb6b41fca7f194d606621812 — licensed CC-BY-4.0.
- "Nike Shoe Box" by samplemem — https://sketchfab.com/3d-models/nike-shoe-box-6eb4190c3ca847c8853226c90d1ea37a — licensed CC-BY-4.0. Logos/textures removed; geometry and lid animation used.
- "simple pot and plant" by YouniqueĪdeaStudio — https://sketchfab.com/3d-models/simple-pot-and-plant-d489a069b49c4451a0fa17130fba4c28 — licensed CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/).
