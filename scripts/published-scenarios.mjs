// What the browser gets of the scenario registry (src/data/engineering.js).
//
// A runtime filter keeps draft cards off Home, but still ships their text to
// every visitor. Omit the private rows from the built browser registry itself.
//
// 2026-12-25: at 54 published scenarios the built registry crossed the 20 KB
// chunk budget (20.1 KB gz), and every scenario page was downloading it to
// read one record. Two changes keep it in budget without touching a ceiling:
//
//   1. A scenario page no longer imports the registry at all. Its entry
//      (scenarios/<slug>/main.jsx) asks for SCENARIOS and scenarioPaths; the
//      build answers with a module that holds that page's own complete record
//      and nothing else. The entry files are unchanged, and the dev server
//      and the tests go on reading the real registry.
//   2. The registry that is left is Home's catalog, and it leaves out the two
//      texts that only a scenario's own page shows: summary (the lead of the
//      page) and pageTitle (the HTML title). Home's cards carry the short
//      description instead of the summary (src/pages/Home.jsx).
//
// scripts/check.mjs holds the oracles for both: a summary ships in its own
// page's chunk and nowhere else, and no scenario page references a chunk that
// carries another scenario's record.
import { parse } from '@babel/parser';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizePath } from 'vite';

const registry = normalizePath(fileURLToPath(new URL('../src/data/engineering.js', import.meta.url)));
const meta = normalizePath(fileURLToPath(new URL('../src/data/engineering-meta.js', import.meta.url)));
const RECORD = '\0scenario-record:';
const ENTRY = /\/scenarios\/([a-z0-9]+(?:-[a-z0-9]+)*)\/main\.jsx$/;

// The fields of a record that only the scenario's own page reads.
export const PAGE_ONLY_FIELDS = Object.freeze(['summary', 'pageTitle']);

const nameOf = (property) => property.key.name ?? property.key.value;

// The literal SCENARIOS array and its rows, each with its one literal status.
// A registry of any other shape is refused: it could expose a draft.
function registryRows(source) {
  const body = parse(source, { sourceType: 'module' }).program.body;
  const decl = body.find(n => n.type === 'ExportNamedDeclaration' &&
    n.declaration?.declarations?.[0]?.id?.name === 'SCENARIOS');
  const list = decl?.declaration.declarations[0].init.arguments?.[0]?.callee?.object;
  if (list?.type !== 'ArrayExpression') throw Error('Expected a literal SCENARIOS array inside Object.freeze');
  const rows = [];
  for (const row of list.elements) {
    if (row?.type !== 'ObjectExpression' || row.properties.some(p => p.type !== 'ObjectProperty' || p.computed)) {
      throw Error('Scenario entries must be explicit objects');
    }
    const fields = row.properties.filter(p => nameOf(p) === 'status');
    const status = fields.length === 1 && fields[0].value.value;
    if (status !== 'published' && status !== 'draft') throw Error('Each scenario must declare one literal status');
    rows.push({ row, status });
  }
  return { list, rows };
}

// The registry as Home's bundle gets it: published rows only, without the
// fields that only a scenario's own page reads.
export function publishedSource(source) {
  const { list, rows } = registryRows(source);
  const live = rows.filter(({ status }) => status === 'published').map(({ row }) => {
    const kept = row.properties.filter(p => !PAGE_ONLY_FIELDS.includes(nameOf(p)));
    return kept.length === row.properties.length
      ? source.slice(row.start, row.end)
      : '{ ' + kept.map(p => source.slice(p.start, p.end)).join(', ') + ' }';
  });
  return source.slice(0, list.start) + '[' + live.join(',\n') + ']' + source.slice(list.end);
}

// The complete record of one published scenario, as its object literal.
export function recordSource(source, slug) {
  const found = registryRows(source).rows.filter(({ row }) => row.properties.some(p => nameOf(p) === 'slug' && p.value.value === slug));
  if (found.length !== 1) throw Error(`Expected one registry record for ${slug}, found ${found.length}`);
  if (found[0].status !== 'published') throw Error(`${slug} is not published: its record does not ship`);
  return source.slice(found[0].row.start, found[0].row.end);
}

// The module a scenario page's entry gets in place of the registry: the two
// names it imports, with a list that holds its own record only.
export function scenarioRecordModule(source, slug, metaPath = meta) {
  return `export { scenarioPaths } from ${JSON.stringify(metaPath)};\n`
    + `export const SCENARIOS = Object.freeze([Object.freeze(${recordSource(source, slug)})]);\n`;
}

export function publishedScenariosPlugin() {
  return {
    name: 'published-scenarios-only',
    enforce: 'pre',
    apply: 'build',
    async resolveId(source, importer) {
      const page = importer && ENTRY.exec(normalizePath(importer.split('?')[0]));
      if (!page || !/(^|\/)engineering\.js$/.test(source)) return null;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      if (!resolved || normalizePath(resolved.id.split('?')[0]) !== registry) return null;
      return RECORD + page[1];
    },
    load(id) {
      if (!id.startsWith(RECORD)) return null;
      this.addWatchFile(registry);
      return scenarioRecordModule(readFileSync(registry, 'utf8'), id.slice(RECORD.length));
    },
    transform(source, id) {
      if (normalizePath(id.split('?')[0]) !== registry) return;
      return { code: publishedSource(source), map: null };
    },
  };
}
