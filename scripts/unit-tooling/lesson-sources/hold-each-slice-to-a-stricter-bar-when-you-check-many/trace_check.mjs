import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTrace, buildTimeline, sceneAt, drawScene } from './repo/scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/visuals/stricterBarModel.js';
const read = (name) => JSON.parse(fs.readFileSync(new URL(`./repo/scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/python/fixtures/${name}`, import.meta.url), 'utf8'));
const data = read('slices.json');
const trace = buildTrace(data);
let same = true;
try { assert.deepEqual(trace, read('expected-trace.json')); } catch (error) { same = false; console.log(String(error.message).slice(0, 1800)); }
console.log('trace equals the Python fixture:', same);
const timeline = buildTimeline(trace, data);
console.log('duration', timeline.duration.toFixed(1));
for (const beat of timeline.beats) console.log(beat.kind.padEnd(14), beat.duration, '|', beat.caption);
const widest = [];
const ctx = new Proxy({}, { get: (target, key) => (key === 'canvas' ? {} : (...args) => { if (key === 'fillText') { const width = String(args[0]).length * 6.3 * 1.1 * (String(target.font).startsWith('13') ? 13 / 10.5 : 1); widest.push([args[1] + (target.textAlign === 'center' ? width / 2 : (target.textAlign === 'right' ? 0 : width)), String(args[0])]); } return undefined; }), set: (target, key, value) => { target[key] = value; return true; } });
for (let t = 0; t <= timeline.duration; t += 0.5) drawScene(ctx, sceneAt(timeline, trace, data, t));
widest.sort((one, other) => one[0] - other[0]);
for (const [right, text] of [...new Map(widest.map((entry) => [entry[1], entry])).values()].sort((one, other) => other[0] - one[0]).slice(0, 7)) console.log('rightmost text at a width of 1.1:', Math.round(right), 'px |', text);
