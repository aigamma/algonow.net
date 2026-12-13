// Render a worked draft as one portable file, including its Python download.
// No production manifest, player, telemetry, registry writes or network calls.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { SCENARIOS } from '../../src/data/engineering.js';
import { buildStoredZip, collectProjectFiles } from '../package-engineering.mjs';
import { escapeHtml } from '../scaffold-engineering.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const slug = process.argv[2];
const scenario = SCENARIOS.find(row => row.slug === slug && row.status === 'draft');
if (!scenario || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error('Supply a registered draft slug');
const dir = path.join(root, 'build', 'previews');
const project = collectProjectFiles(path.join(root, 'scenarios', slug, 'python'));
const zip = buildStoredZip(project).toString('base64');
const app = [
  "import { createRoot } from 'react-dom/client'",
  "import { flushSync } from 'react-dom'",
  "import './src/theme.css'",
  "import Page from './src/components/ScenarioPage.jsx'",
  "import { content } from './scenarios/" + slug + "/content.jsx'",
  "const scenario = " + JSON.stringify(scenario),
  "const root = createRoot(document.getElementById('root'))",
  "flushSync(() => root.render(<Page scenario={scenario} content={content}/>))",
  "for (const a of document.links) {",
  "  const url = a.getAttribute('href')",
  "  if (url.startsWith('/downloads/')) {",
  "    a.download = scenario.slug + '-project.zip'",
  "    a.href = 'data:application/zip;base64," + zip + "'",
  "  } else if (url.startsWith('/')) a.href = new URL(url, 'https://algonow.net/').href",
  "}",
].join('\n');
const { outputFiles } = await build({
  stdin: { contents: app, resolveDir: root, loader: 'jsx' },
  bundle: true, format: 'iife', write: false, outdir: dir, minify: true, jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
  plugins: [{
    name: 'local-draft',
    setup(b) {
      b.onResolve({ filter: /\?raw$/ }, a => ({
        path: path.resolve(a.resolveDir, a.path.slice(0, -4)), namespace: 'raw',
      }));
      b.onLoad({ filter: /.*/, namespace: 'raw' }, a => ({ contents: fs.readFileSync(a.path, 'utf8'), loader: 'text' }));
      b.onResolve({ filter: /\/lib\/telemetry\.js$/ }, () => ({ namespace: 'offline', path: 'telemetry' }));
      b.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({ contents: 'export function initTelemetry(){}' }));
    },
  }],
});
const source = ext => outputFiles.find(f => f.path.endsWith(ext)).text;
const page = [
  '<!doctype html><html lang="en"><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta name="robots" content="noindex,nofollow">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">',
  '<title>' + escapeHtml(scenario.title) + ' | Local draft</title>',
  '<style>' + source('.css').replace(/<\/style/gi, '<\\/style') + '</style>',
  '<body><div style="padding:8px;text-align:center;background:#18354c;color:#d8f6ff">Local draft · Python practice · Audio pending</div><div id="root"></div>',
  '<script>' + source('.js').replace(/<\/script/gi, '<\\/script') + '</script></body></html>',
].join('\n');
fs.mkdirSync(dir, { recursive: true });
const output = path.join(dir, slug + '.html');
fs.writeFileSync(output, page);
console.log(output);
