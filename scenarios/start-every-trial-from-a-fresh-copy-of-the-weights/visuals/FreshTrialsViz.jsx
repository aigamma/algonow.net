import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import trialsJson from '../python/fixtures/trials.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './freshTrialsModel.js';

// Two charts of validation loss against steps. On the left the sweep as it
// shipped: one line through five trials in a row, since each trains the list
// that the trial before it left behind. On the right the rule: five lines
// from the same start, one for every rate. A dot is the loss that a sweep
// reports for a rate, and a ring marks its pick. Under the charts, boxes show
// the lists of the practice variation. Played at a reading pace. The model
// (freshTrialsModel.js) is a JavaScript port of solution.py and really trains
// every trial in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function FreshTrialsViz() {
  const data = useMemo(() => JSON.parse(trialsJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace), [trace]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A picture of a sweep of five learning rates, twenty steps each, as two charts of validation loss. On the left is the sweep as it shipped: one line runs through all five trials. The first trial, at a rate of 3.0, begins at the start, where the loss is 0.727, jumps up and down, and ends at 0.947. Every later trial begins where the one before it stopped, so the line falls to 0.487 and then barely moves: 0.480, 0.478, and 0.477. The lowest loss is at 0.03, the rate that was tried last. On the right is the rule: five lines fan out from the same start, one for every rate, and end at 0.947, 0.371, 0.331, 0.404, and 0.555. The lowest is at 0.3, and the rate that shipped reaches only 0.555. Tried in the opposite order, what shipped picks 3.0 and the rule still picks 0.3. Under the charts, boxes show a list of two lists: a copy made with list has a new outer list that leads to the same two inner lists, and the answer of the practice variation has inner lists of its own"
    />
  );
}
