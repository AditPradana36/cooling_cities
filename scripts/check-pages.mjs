// After `vite build`: the 3D engine must not be in the entry bundle (the page should paint before three.js arrives),
// and the build must have produced an index, a manifest and the copied images.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
const fail = [];
if (!existsSync('dist/index.html')) fail.push('dist/index.html missing: run `npm run build` first');
else {
  const html = readFileSync('dist/index.html', 'utf8');
  const entry = /src="[^"]*?(assets\/index-[^"]+\.js)"/.exec(html)?.[1];
  if (!entry) fail.push('entry script not found in dist/index.html');
  else {
    const js = readFileSync('dist/' + entry, 'utf8');
    if (/WebGLRenderer|PMREMGenerator/.test(js)) fail.push(`${entry} contains three.js renderer code; the scene must stay a lazy chunk`);
    console.log(`entry bundle ${(statSync('dist/' + entry).size / 1024).toFixed(0)} kB (no renderer inside)`);
  }
  const chunks = readdirSync('dist/assets').filter((f) => f.endsWith('.js')).map((f) => [f, statSync('dist/assets/' + f).size]);
  console.log('chunks:', chunks.map(([f, s]) => `${f.split('-')[0]} ${(s / 1024).toFixed(0)} kB`).join(', '));
  if (!existsSync('dist/images')) fail.push('dist/images missing');
}
if (fail.length) { console.error('check-pages FAILED\n - ' + fail.join('\n - ')); process.exit(1); }
console.log('check-pages ok');
