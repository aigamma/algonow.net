// Load a lesson figure the way its page does, without a browser or React.
//
// A lesson page renders one figure component from scenarios/<slug>/visuals/.
// The component reads its fixtures, builds a trace and a timeline, and hands
// the shared player (src/viz/LessonTimelineViz.jsx) a size, a timeline, a
// sceneAt and a drawScene. This module bundles that component with esbuild,
// puts a stub in place of the player and of React (its hooks run at once), and
// calls the component: what comes back is exactly what the page's player is
// given, whatever the component does to get there (one fixture or several, a
// wrapper around drawScene, a timeline built another way).
//
// The player draws a frame as drawScene(ctx, sceneAt(seconds)), and so does
// frameAt below, so an audit built on this module sees what a reader sees.
// A figure that replays further inputs hands the player instances, a list of
// { timeline, sceneAt } with the lesson's own input first; instances below is
// that list (or the one input), each with its frameAt, so an audit can judge
// every input a reader may see.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const STUBS = {
  player: 'export default function LessonTimelineViz(props) { return props; }\nLessonTimelineViz.isLessonPlayer = true;',
  react: [
    'export const useMemo = (make) => make();',
    'export const useCallback = (fn) => fn;',
    'export const useRef = (value) => ({ current: value });',
    'export const useState = (value) => [typeof value === "function" ? value() : value, () => {}];',
    'export const useEffect = () => {};',
    'export const useLayoutEffect = () => {};',
    'export default { useMemo, useCallback, useRef, useState, useEffect, useLayoutEffect };',
  ].join('\n'),
  jsx: 'export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const jsxDEV = jsx; export const Fragment = "Fragment";',
};

const plugin = {
  name: 'lesson-figure',
  setup(build) {
    build.onResolve({ filter: /LessonTimelineViz\.jsx$/ }, () => ({ path: 'player', namespace: 'stub' }));
    build.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'stub' }));
    build.onResolve({ filter: /^react\/jsx-(dev-)?runtime$/ }, () => ({ path: 'jsx', namespace: 'stub' }));
    build.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({ contents: STUBS[args.path], loader: 'js' }));
    build.onResolve({ filter: /\?raw$/ }, (args) => ({ path: path.resolve(args.resolveDir, args.path.slice(0, -'?raw'.length)), namespace: 'raw' }));
    build.onLoad({ filter: /.*/, namespace: 'raw' }, (args) => ({ contents: `export default ${JSON.stringify(fs.readFileSync(args.path, 'utf8'))};`, loader: 'js' }));
  },
};

// The figure component that a lesson page renders: the one its content.jsx imports from visuals/.
export function figureComponent(slug) {
  const content = path.join(ROOT, 'scenarios', slug, 'content.jsx');
  if (!fs.existsSync(content)) return null;
  const imported = [...fs.readFileSync(content, 'utf8').matchAll(/from '\.\/visuals\/([^']+\.jsx)'/g)].map((match) => match[1]);
  return imported.length === 1 ? path.join(ROOT, 'scenarios', slug, 'visuals', imported[0]) : null;
}

// The scenarios that have a content.jsx, in name order.
export function lessonSlugs() {
  const scenarios = path.join(ROOT, 'scenarios');
  return fs.readdirSync(scenarios).filter((slug) => fs.existsSync(path.join(scenarios, slug, 'content.jsx'))).sort();
}

// The player element inside what a component returns, wherever it stands in the tree.
function findPlayer(element) {
  if (!element || typeof element !== 'object') return null;
  if (element.type && element.type.isLessonPlayer) return element;
  const children = element.props ? element.props.children : null;
  for (const child of Array.isArray(children) ? children : [children]) {
    const found = findPlayer(child);
    if (found) return found;
  }
  return null;
}

// { slug, component, W, H, stepMs, timeline, sceneAt(seconds), frameAt(ctx, seconds), instances }, the
// first three of the lesson's own input; or { slug, skipped } / { slug, failed }.
export async function loadLessonFigure(slug) {
  const component = figureComponent(slug);
  if (!component) return { slug, skipped: 'content.jsx imports no single figure component from visuals/' };
  let built;
  try {
    built = await esbuild.build({ entryPoints: [component], bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', plugins: [plugin], logLevel: 'silent' });
  } catch (error) {
    return { slug, failed: `bundling ${path.basename(component)}: ${error.message.split('\n')[0]}` };
  }
  const module = await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`);
  const player = findPlayer(module.default({}));
  if (!player) return { slug, failed: `${path.basename(component)} renders no LessonTimelineViz` };
  const { width, height, stepMs, timeline, sceneAt, drawScene, instances } = player.props;
  const inputs = instances && instances.length ? instances : [{ timeline, sceneAt }];
  for (const [name, value] of Object.entries({ width, height, drawScene })) {
    if (value === undefined) return { slug, failed: `${path.basename(component)} gives the player no ${name}` };
  }
  for (const [index, input] of inputs.entries()) {
    for (const name of ['timeline', 'sceneAt']) {
      if (input[name] === undefined) return { slug, failed: `${path.basename(component)} gives the player no ${name}${inputs.length > 1 ? ` for input ${index + 1}` : ''}` };
    }
  }
  const framed = inputs.map((input) => ({ timeline: input.timeline, sceneAt: input.sceneAt, frameAt: (ctx, seconds) => drawScene(ctx, input.sceneAt(seconds)) }));
  return { slug, component: path.basename(component), W: width, H: height, stepMs, ...framed[0], instances: framed };
}
