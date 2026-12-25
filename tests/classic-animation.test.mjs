// Every classic figure has to be an animation a reader can follow, on the page
// as that reader meets it: the calm motion level, where a figure plays one
// burst of motion and then holds its finished picture for two minutes.
//
// The floor (scripts/unit-tooling/audit_animation.mjs, ANIMATION_FLOOR) was
// set on 2026-12-25 after an audit found 58 of the 205 figures under it: an
// alpha-beta search over in half a second, a Sudoku solve in 0.6, a spanning
// tree drawn in 0.7. Each of those is a figure that exists and that nobody
// sees move. This test keeps the catalog above the floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { ANIMATION_FLOOR, auditAnimation, judge, vizPathsByPuzzle } from '../scripts/unit-tooling/audit_animation.mjs';
import { LIVE_PUZZLES } from '../src/data/puzzles.js';

const workers = Math.max(1, Math.min(12, os.availableParallelism() - 2));
const failures = (report) => report.figures.filter((figure) => figure.problems.length)
  .map((figure) => `${figure.number} ${figure.slug}: ${figure.problems.join(' | ')}`);

test('every registered classic puzzle wires exactly one figure', () => {
  const rows = vizPathsByPuzzle();
  assert.equal(rows.length, LIVE_PUZZLES.length);
  assert.deepEqual(rows.filter((row) => row.imports.length !== 1 || !row.wired).map((row) => row.slug), []);
  const paths = rows.map((row) => row.imports[0].path);
  assert.equal(new Set(paths).size, paths.length, 'no two puzzles share a figure module');
});

test('the opening run of every classic figure is long enough to watch, on four instances each', async () => {
  const report = await auditAnimation({ cycles: 4, depth: 'first', workers, quiet: true, output: null });
  assert.equal(report.summary.measured, LIVE_PUZZLES.length, 'every figure was measured on every instance');
  assert.deepEqual(failures(report), []);
  assert.ok(report.summary.shortestOpeningBurstSeconds >= ANIMATION_FLOOR.firstBurstSeconds);
});

test('every act, every rest, the replay, and the still picture hold for every classic figure', async () => {
  const report = await auditAnimation({ cycles: 1, depth: 'full', workers, quiet: true, output: null });
  assert.equal(report.summary.measured, LIVE_PUZZLES.length);
  assert.deepEqual(failures(report), []);
  for (const figure of report.figures) {
    const [run] = figure.runs;
    assert.ok(run.restartAtSeconds !== null, `${figure.slug} replays`);
    assert.equal(run.restFrameMatchesStill, true, `${figure.slug}: the still picture is the frame the animation rests on`);
    for (const rest of [...run.rests, run.finalRestSeconds]) {
      assert.ok(rest >= run.restSecondsPromised - 0.5, `${figure.slug} rests ${rest}s of the ${run.restSecondsPromised}s promised`);
    }
  }
});

test('the judge names each way a figure can fail the floor', () => {
  const healthy = {
    stillDone: true, bursts: [{ index: 0, seconds: 9, frames: 40, changes: 39, pauseSeconds: 0.4 }], rests: [], finalRestSeconds: 120,
    restSecondsPromised: 120, restartAtSeconds: 129, endedAt: -1, replayFrames: 30, restFrameMatchesStill: true, firstChangeSeconds: 0.05, nonfiniteArguments: 0, suspiciousText: [],
  };
  assert.deepEqual(judge(healthy), []);
  const names = (run) => judge({ ...healthy, ...run }).join(' ; ');
  assert.match(names({ bursts: [{ ...healthy.bursts[0], seconds: 0.5 }] }), /opening burst lasts 0\.5s/);
  assert.match(names({ firstChangeSeconds: 4.05 }), /sits on its first picture for 4\.05s/);
  assert.match(names({ bursts: [{ ...healthy.bursts[0], frames: 5 }] }), /opening burst shows 5 distinct pictures/);
  assert.match(names({ bursts: [{ ...healthy.bursts[0], changes: 0 }] }), /never changes on arrival/);
  assert.match(names({ bursts: [{ ...healthy.bursts[0], pauseSeconds: 9 }] }), /stops for 9s and then resumes/);
  assert.match(names({ bursts: [healthy.bursts[0], { index: 1, seconds: 1, frames: 9, changes: 8, pauseSeconds: 0 }], rests: [120] }), /burst 2 lasts 1s/);
  // A single caption settling after a rest is not an act and is not judged as one.
  assert.deepEqual(judge({ ...healthy, bursts: [healthy.bursts[0], { index: 1, seconds: 0, frames: 1, changes: 0, pauseSeconds: 0 }], rests: [120] }), []);
  assert.match(names({ rests: [3], bursts: [healthy.bursts[0], { index: 1, seconds: 8, frames: 20, changes: 19, pauseSeconds: 0 }] }), /rest after burst 1 is 3s/);
  assert.match(names({ finalRestSeconds: 118 }), /finished picture rests 118s/);
  assert.match(names({ restartAtSeconds: null }), /never rests and replays/);
  assert.match(names({ endedAt: 40 }), /stops for good/);
  assert.match(names({ replayFrames: 1 }), /replay shows only 1/);
  assert.match(names({ restFrameMatchesStill: false }), /still picture differs/);
  assert.match(names({ stillDone: false }), /still picture never finishes/);
});
