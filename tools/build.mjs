// Production build → dist/ (what GitHub Pages serves).
//  • bundles + minifies all JavaScript into one file (one download instead of ~40)
//  • copies the static files the site needs (only the compressed .min.glb models)
// Usage: npm run build      (GitHub Actions runs this on every push to main)
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/3d assets', { recursive: true });

// the bundle's file name carries a content hash, so phones never run a stale cached copy
const result = await build({
  entryPoints: ['js/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020', 'safari15'],
  outdir: 'dist/js',
  entryNames: '[name]-[hash]',
  metafile: true,
  legalComments: 'none',
});
const bundle = Object.keys(result.metafile.outputs).find((f) => f.endsWith('.js')).replace(/^dist\//, '');

for (const p of ['og-image.jpg', '.nojekyll', 'css', 'fonts', 'art', 'vendor/gsap.min.js']) {
  cpSync(p, `dist/${p}`, { recursive: true });
}
writeFileSync('dist/index.html', readFileSync('index.html', 'utf8').replace('js/main.js', bundle));
// also publish the bundle under the old fixed name, so a page cached before an update still works
cpSync(`dist/${bundle}`, 'dist/js/main.js');
for (const f of readdirSync('3d assets').filter((f) => f.endsWith('.min.glb'))) cpSync(`3d assets/${f}`, `dist/3d assets/${f}`);
console.log('Built dist/');
