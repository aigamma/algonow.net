import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shuffleBufferModel.js';

// The worked example's twelve tickets on their way from the stream through
// the buffer into batches, played at a reading pace. The model
// (shuffleBufferModel.js) runs the same generators as solution.py, with the
// random draws of the lesson's seed read from the fixture, and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function ShuffleBufferViz() {
  const data = useMemo(() => JSON.parse(ticketsJson), []);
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
      ariaLabel="Twelve tickets in three rows. The top row is the stream in the order of the files: four billing tickets, four outage tickets, four refund tickets, cut into three batches of one label each. In the middle is a buffer of four spots. A ticket leaves a spot that was drawn at random, and the next ticket of the stream takes that spot. The third row is what came out: b4 o1 b1 b3, then o2 r1 o4 r2, then b2 o3 r4 r3, three batches that hold two, two, and three labels. No ticket came out more than three places early. A last row shows the practice variation: with the files read in turn, every batch holds all three labels. In motion, the tickets drop into their rows, a ring marks each batch as its labels appear, and for the limit, lines are drawn from the stream down to where b4, o1, and r1 came out, three places early, before a ring marks the first batch, which has no refund ticket"
    />
  );
}
