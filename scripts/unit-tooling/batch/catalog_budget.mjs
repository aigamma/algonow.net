// Predict the size of Home's catalog chunk as more scenarios are published,
// with and without the fields that Home never reads. Measurement only.
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { parse } from '@babel/parser';
import { publishedSource, PAGE_ONLY_FIELDS } from '../../scripts/published-scenarios.mjs';
const source = readFileSync('src/data/engineering.js', 'utf8');
const want = readFileSync('build/tools/publish-list-4.txt', 'utf8').split(/\s+/).filter(Boolean);
const gz = (text) => gzipSync(Buffer.from(text), { level: 9 }).length;
const built = readdirSync('dist/assets').find((name) => name.startsWith('catalog-engineering-'));
const builtSize = gz(readFileSync(`dist/assets/${built}`, 'utf8'));
const now = gz(publishedSource(source));
console.log('built chunk now', builtSize, 'bytes gz; source form', now, 'ratio', (builtSize / now).toFixed(3));
const flip = (text, slug) => {
  const at = text.indexOf(`slug: '${slug}'`);
  if (at < 0) return text;
  const status = text.indexOf("status: 'draft'", at);
  return text.slice(0, status) + "status: 'published'" + text.slice(status + "status: 'draft'".length);
};
// The same source without the fields that Home never reads.
const drop = (text, names) => {
  let out = text;
  for (const name of names) out = out.replace(new RegExp(`\\s*${name}: (?:'[^']*'|[0-9]+),`, 'g'), '');
  return out;
};
const UNUSED = ['language', 'added', 'listenMinutes', 'authoringModel'];
let text = source;
const rows = [];
for (let k = 0; k <= want.length; k += 1) {
  if (k > 0) text = flip(text, want[k - 1]);
  const published = publishedSource(text);
  const full = gz(published) * builtSize / now;
  const lean = gz(drop(published, UNUSED)) * builtSize / now;
  rows.push([91 + k, (full / 1024).toFixed(2), (lean / 1024).toFixed(2)]);
}
console.log('live  catalog KB gz  without unused fields');
for (const row of rows) console.log(row.join('   '));
