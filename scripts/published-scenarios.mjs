// A runtime filter keeps draft cards off Home, but still ships their text to
// every visitor. Omit the private rows from the built browser registry itself.
import { parse } from '@babel/parser';
import { fileURLToPath } from 'node:url';
import { normalizePath } from 'vite';

const registry = normalizePath(fileURLToPath(new URL('../src/data/engineering.js', import.meta.url)));

export function publishedSource(source) {
  const body = parse(source, { sourceType: 'module' }).program.body;
  const decl = body.find(n => n.type === 'ExportNamedDeclaration' &&
    n.declaration?.declarations?.[0]?.id?.name === 'SCENARIOS');
  const list = decl?.declaration.declarations[0].init.arguments?.[0]?.callee?.object;
  if (list?.type !== 'ArrayExpression') throw Error('Expected a literal SCENARIOS array inside Object.freeze');
  const live = [];
  for (const row of list.elements) {
    if (row?.type !== 'ObjectExpression' || row.properties.some(p => p.type !== 'ObjectProperty' || p.computed)) {
      throw Error('Scenario entries must be explicit objects');
    }
    const fields = row.properties.filter(p => (p.key.name ?? p.key.value) === 'status');
    const status = fields.length === 1 && fields[0].value.value;
    if (status === 'published') live.push(source.slice(row.start, row.end));
    else if (status !== 'draft') throw Error('Each scenario must declare one literal status');
  }
  return source.slice(0, list.start) + '[' + live.join(',\n') + ']' + source.slice(list.end);
}

export function publishedScenariosPlugin() {
  return {
    name: 'published-scenarios-only',
    enforce: 'pre',
    apply: 'build',
    transform(source, id) {
      if (normalizePath(id.split('?')[0]) !== registry) return;
      return { code: publishedSource(source), map: null };
    },
  };
}
