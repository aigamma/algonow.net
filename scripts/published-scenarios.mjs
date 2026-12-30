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
//
// 2026-12-29: at 104 published scenarios Home's catalog stood at 19.7 KB of
// its 20 KB and the homepage at 23.4 KB of its 24 KB, both growing by about
// 0.2 KB a scenario, with 114 drafts waiting. The remedy is structural (the
// owner's call, made in the session's instruction to fix every open concern):
//
//   3. Home no longer imports the registry. It imports src/data/catalog.js,
//      and the build answers with a module written here from the registry:
//      the count of published scenarios in all and in each practice area,
//      the first FIRST_CARDS records, and a loader that imports the records
//      of one area from a chunk of their own (catalogModule, areaModule).
//      The homepage carries the first cards, and the others load when a
//      reader picks an area, searches, or asks for every card. Every record
//      carries its place in the registry, so the cards of several areas show
//      in the order of the registry again.
import { parse } from '@babel/parser';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizePath } from 'vite';
import { ENGINEERING_TRACKS } from '../src/data/engineering-meta.js';
import { FIRST_CARDS } from '../src/data/catalog.js';

const registry = normalizePath(fileURLToPath(new URL('../src/data/engineering.js', import.meta.url)));
const meta = normalizePath(fileURLToPath(new URL('../src/data/engineering-meta.js', import.meta.url)));
const catalogFile = normalizePath(fileURLToPath(new URL('../src/data/catalog.js', import.meta.url)));
const RECORD = '\0scenario-record:';
// Home's catalog, and the records of one practice area, as the build writes them.
export const CATALOG_MODULE = '\0scenario-catalog';
export const AREA_MODULE = '\0scenario-catalog-area:';
const AREA_IMPORT = 'virtual:scenario-catalog-area/';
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

// The published rows as Home's catalog gets them: without the page-only
// fields, each with its practice area and its place among the published rows.
function placedRows(source) {
  const areas = new Set(ENGINEERING_TRACKS.map((area) => area.id));
  return registryRows(source).rows.filter(({ status }) => status === 'published').map(({ row }, place) => {
    const kept = row.properties.filter(p => !PAGE_ONLY_FIELDS.includes(nameOf(p)));
    const tracks = kept.filter(p => nameOf(p) === 'track');
    const track = tracks.length === 1 && tracks[0].value.type === 'StringLiteral' ? tracks[0].value.value : null;
    // A card without a practice area of its own would load with no area: refuse the registry.
    if (!areas.has(track)) throw Error(`A published scenario needs one literal practice area, found ${track}`);
    if (kept.some(p => nameOf(p) === 'place')) throw Error('A scenario record may not set place: the build gives it');
    return { track, code: '{ ' + kept.map(p => source.slice(p.start, p.end)).join(', ') + `, place: ${place} }` };
  });
}

// The module Home gets in place of src/data/catalog.js: the same two names,
// with the first records only and a loader for the records of each area.
export function catalogModule(source, metaPath = meta) {
  const placed = placedRows(source);
  const byTrack = Object.fromEntries(ENGINEERING_TRACKS.map((area) => [area.id, placed.filter((row) => row.track === area.id).length]));
  const loaders = ENGINEERING_TRACKS.filter((area) => byTrack[area.id] > 0)
    .map((area) => `${JSON.stringify(area.id)}: () => import(${JSON.stringify(AREA_IMPORT + area.id)})`);
  return `import { publishedScenarios } from ${JSON.stringify(metaPath)};\n`
    + `const areas = { ${loaders.join(', ')} };\n`
    + `export const FIRST_CARDS = ${FIRST_CARDS};\n`
    + `export const CATALOG = Object.freeze({ total: ${placed.length}, byTrack: Object.freeze(${JSON.stringify(byTrack)}),\n`
    + `  first: publishedScenarios([${placed.slice(0, FIRST_CARDS).map((row) => row.code).join(',\n')}]),\n`
    + `  load: (track) => (areas[track] ? areas[track]().then((area) => area.SCENARIOS) : Promise.resolve(Object.freeze([]))) });\n`;
}

// The module of one practice area: every published record of that area.
export function areaModule(source, track, metaPath = meta) {
  if (!ENGINEERING_TRACKS.some((area) => area.id === track)) throw Error(`No practice area ${track}`);
  const rows = placedRows(source).filter((row) => row.track === track);
  return `import { publishedScenarios } from ${JSON.stringify(metaPath)};\n`
    + `export const SCENARIOS = publishedScenarios([${rows.map((row) => row.code).join(',\n')}]);\n`;
}

export function publishedScenariosPlugin() {
  return {
    name: 'published-scenarios-only',
    enforce: 'pre',
    apply: 'build',
    async resolveId(source, importer) {
      if (source.startsWith(AREA_IMPORT)) return AREA_MODULE + source.slice(AREA_IMPORT.length);
      if (importer && /(^|\/)catalog\.js$/.test(source)) {
        const resolved = await this.resolve(source, importer, { skipSelf: true });
        if (resolved && normalizePath(resolved.id.split('?')[0]) === catalogFile) return CATALOG_MODULE;
        return null;
      }
      const page = importer && ENTRY.exec(normalizePath(importer.split('?')[0]));
      if (!page || !/(^|\/)engineering\.js$/.test(source)) return null;
      const resolved = await this.resolve(source, importer, { skipSelf: true });
      if (!resolved || normalizePath(resolved.id.split('?')[0]) !== registry) return null;
      return RECORD + page[1];
    },
    load(id) {
      if (id === CATALOG_MODULE) { this.addWatchFile(registry); return catalogModule(readFileSync(registry, 'utf8')); }
      if (id.startsWith(AREA_MODULE)) { this.addWatchFile(registry); return areaModule(readFileSync(registry, 'utf8'), id.slice(AREA_MODULE.length)); }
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
