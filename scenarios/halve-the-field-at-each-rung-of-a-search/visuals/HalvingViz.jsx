import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import lossesJson from '../python/fixtures/losses.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './halvingModel.js';

// Eight trials of a search over the learning rate, one line each: the
// number of the trial and its loss after 1 epoch. In red, as shipped, the
// trial that leads after 1 epoch runs on alone, and the others stop. Then
// every trial is run to the end: the losses after 2, 4 and 8 epochs come
// in, and the leader of the first epoch ends third. In green, the rule:
// at each rung the better half of the field goes on, the losses that a
// rung ranks by turn bright, and the winner has the lowest loss at the
// end. Under the lines stand what the rule pays and what a run of every
// trial to the end costs. Amber shows the practice variation, a trial
// whose loss is not a number. Played at a reading pace. The model
// (halvingModel.js) is a JavaScript port of solution.py and really runs
// both searches in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function HalvingViz() {
  const data = useMemo(() => JSON.parse(lossesJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="Eight trials of a search over the learning rate of a fine-tune, each with the loss that it reports after an epoch. After 1 epoch trial 7 has the lowest loss, 0.448, before trial 6 with 0.456 and trial 8 with 0.472. As shipped every trial runs 1 epoch and the leader, trial 7, runs on alone to epoch 8: 15 epochs. Run to the end, trial 7 has a loss of 0.379 and is third of the eight: trial 6 ends at 0.345 and trial 5 at 0.351. With the rule the field is ranked at rungs after 1, 2, 4 and 8 epochs, and at each rung the better half goes on. After 1 epoch trials 7, 6, 8 and 5 go on and trials 4, 3, 2 and 1 stop. After 2 epochs trials 7 and 6 go on, and trials 8 and 5 stop. After 4 epochs trial 6 leads with 0.350 before trial 7 with 0.375, and runs to the end alone. The rule pays 8 times 1, 4 times 1, 2 times 2 and 1 times 4 epochs, 20 in all, and its winner, trial 6, ends at 0.345, the lowest loss of the eight, which a run of every trial to the end finds for 64 epochs. In the practice variation trial 8 leads after 1 epoch and from then on reports a loss that is not a number: ranked behind every number it stops at the second rung, and trial 6 wins for 20 epochs. In motion each line of a trial drops into its place as it fades in, the losses after the later rungs come in column by column, the lines of text rise in, and rings close on the leader after 1 epoch, on where the leader and the lowest trial end, on the losses that each rung ranks by, on what each rung pays, on the results side by side, and on what the practice changes."
    />
  );
}
