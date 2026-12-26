// Two tools edit one record of src/data/engineering.js as text: the chunk
// measurement marks a draft published for the length of a build, and the
// publication script flips its status for good. Both find the record by its
// slug and cut it at its closing line. A summary is free text and may hold a
// brace and a comma of its own (a line of Python, for one), so the cut must not
// stop there: on 2026-12-25 it did, and a draft could not be measured.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCENARIOS } from '../src/data/engineering.js';

const read = (relative) => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');
const registry = read('../src/data/engineering.js');
// The cut that the tools make: from the slug of a record to its closing line.
const cut = (slug) => {
  const start = registry.indexOf(`slug: '${slug}'`);
  return start < 0 ? null : registry.slice(start, registry.indexOf('\n  },', start));
};

test('every record of the registry can be cut out by its slug, whole and alone', () => {
  assert.ok(SCENARIOS.length > 80);
  for (const scenario of SCENARIOS) {
    const record = cut(scenario.slug);
    assert.ok(record, `${scenario.slug} is found by its slug`);
    assert.equal(record.split("slug: '").length - 1, 1, `${scenario.slug}: the cut holds one record`);
    assert.equal(record.split(/\n    status: '/).length - 1, 1, `${scenario.slug}: and its one status line`);
    assert.ok(record.includes(`status: '${scenario.status}',`), `${scenario.slug}: with the status the module reports`);
    assert.ok(record.includes('authoringModel: ') || scenario.authoringModel === undefined, `${scenario.slug}: up to its last field`);
  }
});

test('a record whose text holds a brace and a comma is still cut at its closing line', () => {
  const braced = SCENARIOS.filter((scenario) => /\},/.test([scenario.title, scenario.description, scenario.summary].join(' ')));
  assert.ok(braced.length >= 1, 'the registry has such a record, so this test has something to hold on to');
  for (const scenario of braced) {
    const record = cut(scenario.slug);
    const naive = registry.slice(registry.indexOf(`slug: '${scenario.slug}'`), registry.indexOf('},', registry.indexOf(`slug: '${scenario.slug}'`)));
    assert.ok(!naive.includes('status: '), `${scenario.slug}: cut at the first brace and comma, the record ends inside its summary`);
    assert.ok(record.includes(`status: '${scenario.status}',`), `${scenario.slug}: cut at its closing line, it has its status`);
  }
});

test('the two tools that edit a record cut it at its closing line', () => {
  for (const tool of ['../scripts/unit-tooling/measure_chunk_for.py', '../scripts/unit-tooling/ship_scenario.sh']) {
    const source = read(tool);
    assert.ok(source.includes('.index("\\n  },", i)'), `${tool} cuts at the closing line of the record`);
    assert.ok(!/\.index\("\},", i\)/.test(source), `${tool} does not cut at the first brace and comma`);
  }
});
