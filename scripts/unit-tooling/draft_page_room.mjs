// How much room each draft scenario's page chunk would have under the 20 KB budget (20480 bytes gzipped, as
// scripts/check.mjs measures) once the draft is published. A draft's page is never built, so no check sees it grow:
// an animated figure adds 1.5 to 2 KB to a page that already carries the whole Python package of its lesson.
//
// The estimate bundles scenarios/<slug>/main.jsx with esbuild as the build makes the page chunk: its own record in
// place of the registry (as scripts/published-scenarios.mjs does, with the record marked published and given the two
// fields a published record has, as measure_chunk_for.py does), its content, its figure and its raw Python and
// fixtures, minified; every shared module under src/, every package and every lazy import left out, as Vite puts them
// in chunks of their own. It is calibrated on every scenario chunk in dist/assets (2026-12-29: 104 chunks, the real
// size 63 to 159 bytes over the estimate), and the room it reports counts the largest of those differences against
// the draft. For one draft, python scripts/unit-tooling/measure_chunk_for.py <slug> gives the real size (it writes
// dist, so build again after it).
//
// Usage: node scripts/unit-tooling/draft_page_room.mjs [<slug> ...]   (no slug: every draft in the registry)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(path.join(root, 'package.json'));
const esbuild = require('esbuild');
const { parse } = require('@babel/parser');
const BUDGET = 20 * 1024;

const registrySource = fs.readFileSync(path.join(root, 'src', 'data', 'engineering.js'), 'utf8');
const nameOf = (property) => property.key.name ?? property.key.value;
const list = parse(registrySource, { sourceType: 'module' }).program.body
  .find((n) => n.type === 'ExportNamedDeclaration' && n.declaration?.declarations?.[0]?.id?.name === 'SCENARIOS').declaration.declarations[0].init.arguments[0].callee.object;
const rows = list.elements.map((row) => ({ row, slug: row.properties.find((p) => nameOf(p) === 'slug').value.value, status: row.properties.find((p) => nameOf(p) === 'status').value.value }));
// The record as the page of a published scenario carries it.
const recordOf = (slug) => {
  const found = rows.find((one) => one.slug === slug);
  if (!found) throw Error(`no record for ${slug}`);
  const text = registrySource.slice(found.row.start, found.row.end);
  return found.status === 'draft' ? text.replace("status: 'draft',", "status: 'published', added: '2026-12-29', listenMinutes: 10,") : text;
};

const page = (slug) => ({
  name: 'page-chunk',
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, (args) => ({ path: path.resolve(args.resolveDir, args.path.replace(/\?raw$/, '')), namespace: 'raw' }));
    build.onLoad({ filter: /.*/, namespace: 'raw' }, (args) => ({ contents: `export default ${JSON.stringify(fs.readFileSync(args.path, 'utf8'))};`, loader: 'js' }));
    build.onResolve({ filter: /(^|\/)engineering\.js$/ }, (args) => (args.importer.replace(/\\/g, '/').endsWith(`/scenarios/${slug}/main.jsx`) ? { path: slug, namespace: 'record' } : undefined));
    build.onLoad({ filter: /.*/, namespace: 'record' }, (args) => ({ contents: `export { scenarioPaths } from "engineering-meta";\nexport const SCENARIOS = Object.freeze([Object.freeze(${recordOf(args.path)})]);\n`, loader: 'js' }));
    build.onResolve({ filter: /.*/ }, (args) => {
      if (args.kind === 'entry-point') return undefined;
      if (args.kind === 'dynamic-import' || !args.path.startsWith('.')) return { path: args.path, external: true };
      if (path.resolve(args.resolveDir, args.path).replace(/\\/g, '/').includes('/src/')) return { path: args.path, external: true };
      return undefined;
    });
  },
});
const estimate = async (slug) => {
  const result = await esbuild.build({
    entryPoints: [path.join(root, 'scenarios', slug, 'main.jsx')],
    bundle: true, minify: true, write: false, format: 'esm', jsx: 'automatic', loader: { '.js': 'jsx', '.jsx': 'jsx' }, plugins: [page(slug)], logLevel: 'silent',
  });
  return zlib.gzipSync(result.outputFiles[0].contents).length;
};

// Calibration: the real chunk of every published scenario that dist holds, against its estimate.
const assets = path.join(root, 'dist', 'assets');
const built = fs.existsSync(assets) ? fs.readdirSync(assets).filter((f) => /^scenario-.+-[A-Za-z0-9_-]{8}\.js$/.test(f)) : [];
const differences = [];
for (const file of built) {
  const slug = file.replace(/^scenario-/, '').replace(/-[A-Za-z0-9_-]{8}\.js$/, '');
  if (rows.find((one) => one.slug === slug)?.status !== 'published') continue;
  differences.push(zlib.gzipSync(fs.readFileSync(path.join(assets, file))).length - await estimate(slug));
}
differences.sort((a, b) => a - b);
const margin = differences.length ? Math.max(0, differences.at(-1)) : 160;
console.log(differences.length
  ? `calibrated on ${differences.length} built scenario chunks: the real size is ${differences[0]} to ${differences.at(-1)} bytes over the estimate (median ${differences[Math.floor(differences.length / 2)]})`
  : 'no built scenario chunk in dist/assets to calibrate on: counting 160 bytes over the estimate (npm run build gives a calibration)');

const slugs = process.argv.slice(2).length ? process.argv.slice(2) : rows.filter((one) => one.status === 'draft').map((one) => one.slug);
const results = [];
for (const slug of slugs) {
  try {
    const guess = await estimate(slug);
    results.push({ slug, guess, room: BUDGET - guess - margin });
  } catch (error) { results.push({ slug, error: error.message.split('\n')[0] }); }
}
results.sort((a, b) => (a.room ?? -Infinity) - (b.room ?? -Infinity));
for (const one of results) {
  if (one.error) console.log(`ERROR ${one.slug}: ${one.error}`);
  else console.log(`${one.room < 0 ? 'OVER ' : (one.room < 300 ? 'NEAR ' : 'ok   ')} ${one.slug}: estimate ${one.guess} bytes, at most ${one.guess + margin}, room ${one.room}`);
}
