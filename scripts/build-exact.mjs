import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildRecords } from './embed-atlas.mjs';
import { manifest } from '../netlify/retrieval/reuse.mjs';
import { exactIndex, publicRows } from '../netlify/retrieval/exact.mjs';

const records = buildRecords();
const rows = publicRows(records);
const summary = JSON.parse(readFileSync('src/data/atlas-summary.json', 'utf8'));
if (rows.length !== summary.total || new Set(rows.map(row => row.algorithm)).size !== summary.algorithms) {
  throw new Error('Published atlas totals disagree with the exact search catalog');
}
const index = exactIndex(rows);
mkdirSync('build', { recursive: true });
writeFileSync('build/atlas-manifest.json', JSON.stringify(manifest(records)) + '\n');
writeFileSync('build/atlas-exact.json', JSON.stringify(rows) + '\n');
console.log('Exact lookup ready for ' + rows.length + ' records and ' + index.size + ' names and aliases.');
