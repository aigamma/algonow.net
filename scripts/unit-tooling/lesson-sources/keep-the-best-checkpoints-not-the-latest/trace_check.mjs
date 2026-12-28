import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene } from './repo/scenarios/keep-the-best-checkpoints-not-the-latest/visuals/bestCheckpointsModel.js';
const read = (name) => JSON.parse(fs.readFileSync(new URL(`./repo/scenarios/keep-the-best-checkpoints-not-the-latest/python/fixtures/${name}`, import.meta.url), 'utf8'));
const data = read('checkpoints.json');
const trace = buildTrace(data);
let same = true;
try { assert.deepEqual(trace, read('expected-trace.json')); } catch (error) { same = false; console.log(String(error.message).slice(0, 1500)); }
console.log('trace equals the Python fixture:', same);
const timeline = buildTimeline(trace);
console.log('duration', timeline.duration.toFixed(1));
for (const beat of timeline.beats) console.log(beat.kind.padEnd(9), beat.duration, '|', beat.caption);
const widest = [];
const ctx = new Proxy({}, { get: (target, key) => (key === 'canvas' ? {} : (...args) => { if (key === 'fillText') { const width = String(args[0]).length * 6.3 * 1.1 * (String(target.font).startsWith('13') ? 13 / 10.5 : 1); widest.push([args[1] + (target.textAlign === 'center' ? width / 2 : (target.textAlign === 'right' ? 0 : width)), String(args[0])]); } return undefined; }), set: (target, key, value) => { target[key] = value; return true; } });
for (let t = 0; t <= timeline.duration; t += 0.5) drawScene(ctx, sceneAt(timeline, trace, data, t));
widest.sort((one, other) => other[0] - one[0]);
console.log('rightmost text at a width of 1.1:', Math.round(widest[0][0]), 'px |', widest[0][1]);
const end = sceneAt(timeline, trace, data, timeline.duration);
console.log('end: shipped on', end.shipped.filter((e) => e.on === 1).map((e) => e.step).join(' '), '| gone', end.shipped.filter((e) => e.gone === 1).map((e) => e.step).join(' '), '| rule on', end.rule.filter((e) => e.on === 1).map((e) => e.step).join(' '), '| gone', end.rule.filter((e) => e.gone === 1).map((e) => e.step).join(' '));
