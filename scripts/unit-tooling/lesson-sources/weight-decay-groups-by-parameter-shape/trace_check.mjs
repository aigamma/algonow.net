import fs from 'node:fs';
import assert from 'node:assert/strict';
const root = 'file:///D:/domains/algonow.net/scenarios/weight-decay-groups-by-parameter-shape/';
const model = await import(root + 'visuals/decayGroupsModel.js');
const read = (name) => JSON.parse(fs.readFileSync(new URL(root + 'python/fixtures/' + name), 'utf8'));
const data = read('parameters.json');
const trace = model.buildTrace(data);
let same = true;
try { assert.deepEqual(trace, read('expected-trace.json')); } catch (error) { same = false; console.log(String(error.message).slice(0, 1500)); }
console.log('trace equals the Python fixture:', same);
const timeline = model.buildTimeline(trace);
console.log('duration', timeline.duration.toFixed(1));
for (const beat of timeline.beats) console.log(beat.kind.padEnd(9), beat.duration, '|', beat.caption);
