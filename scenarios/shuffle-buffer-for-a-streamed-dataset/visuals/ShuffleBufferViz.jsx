import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shuffleBufferModel.js';

// The worked example's twelve tickets on their way from the stream through
// the buffer into batches, played at a reading pace. The model
// (shuffleBufferModel.js) runs the same generators as solution.py, with the
// random draws of the lesson's seed read from the fixture, and lays the steps
// on a timeline. After each rest it plays two further inputs
// (alternate-inputs.json), each with the draws of its seed and traced by the
// Python suite. The shared driver handles the canvas, the caption, the step
// buttons, and the change of input.
export default function ShuffleBufferViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Twelve tickets in three rows. The top row is the stream in the order of the files: four billing tickets, four outage tickets, four refund tickets, cut into three batches of one label each. In the middle is a buffer of four spots. A ticket leaves a spot that was drawn at random, and the next ticket of the stream takes that spot. The third row is what came out: b4 o1 b1 b3, then o2 r1 o4 r2, then b2 o3 r4 r3, three batches that hold two, two, and three labels. No ticket came out more than three places early. A last row shows the practice variation: with the files read in turn, every batch holds all three labels. In motion, the tickets drop into their rows, a ring marks each batch as its labels appear, and for the limit, lines are drawn from the stream down to where b4, o1, and r1 came out, three places early, before a ring marks the first batch, which has no refund ticket. After each rest the figure plays a further input: the tickets of a bank, three files of four card, loan, and fraud tickets through a buffer of five, with the draws of the seed 3. c1 stays in the buffer from the start to the end, the batches come out holding two, three, and two labels, none of them one label only, and l3 comes out four places early, the most a buffer of five allows; the first batch has no fraud ticket. Then the tickets of a telecom, three files of three network, plan, and device tickets through a buffer of four, with the draws of the seed 2. Spot 0 is drawn for each of the first three tickets that come in, so p2 and then p3 each go out one place after they came in, while p1 stays from the start to the end; the batches hold two, two, and one labels, so the last batch still holds device tickets only, and p2 and p3 come out three places early. In both, read in turn, every batch holds all three labels"
    />
  );
}
