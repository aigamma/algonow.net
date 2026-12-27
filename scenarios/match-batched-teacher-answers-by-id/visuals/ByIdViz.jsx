import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './byIdModel.js';

// Three calls to a teacher, four tickets in each, side by side. Beside
// every ticket stands what the teacher says about it. In the upper half
// the replies are read in order, and the labels in red belong to other
// tickets. In the lower half the same replies carry ids, and every label
// lands on its ticket. Played at a reading pace. The model (byIdModel.js)
// is a JavaScript port of solution.py and really reads the replies in the
// browser; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function ByIdViz() {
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
      ariaLabel="A picture of three calls to a teacher model, with four support tickets in each call, drawn side by side. Beside every ticket stands the label that the teacher says about it. In the upper half the replies are read in order. The first call has four lines for four tickets and every label is right. The second call has three lines: ticket t06 gets the label of t07, t07 gets the label of t08, and t08 gets none. The third call has five lines, the first of which is no answer: t09 gets that line as its label, and t10 and t12 get the labels of the tickets before them, while t11 is right only by luck. In the lower half the same replies carry the id of each ticket: every label is taken by its id and is right, t06 has no line and is asked again in a fourth call, and the line without an id is left out. A last line shows the practice variation, in which one reply gives ticket t03 two different labels"
    />
  );
}
