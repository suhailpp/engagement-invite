// Production build → dist/ (what GitHub Pages serves).
//  • bundles + minifies all JavaScript into one file (one download instead of ~40)
//  • copies the static files the site needs (only the compressed .min.glb models)
// Usage: npm run build      (GitHub Actions runs this on every push to main)
import { build } from 'esbuild';
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/3d assets', { recursive: true });

await build({
  entryPoints: ['js/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: ['es2020', 'safari15'],
  outfile: 'dist/js/main.js',
  legalComments: 'none',
});

for (const p of ['index.html', 'og-image.jpg', '.nojekyll', 'css', 'fonts', 'art', 'vendor/gsap.min.js']) {
  cpSync(p, `dist/${p}`, { recursive: true });
}
for (const f of readdirSync('3d assets').filter((f) => f.endsWith('.min.glb'))) cpSync(`3d assets/${f}`, `dist/3d assets/${f}`);
console.log('Built dist/');
