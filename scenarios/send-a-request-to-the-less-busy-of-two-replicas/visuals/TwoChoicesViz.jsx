import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import burstJson from '../python/fixtures/burst.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './twoChoicesModel.js';

// Two halves with a column of boxes for each of four replicas: as shipped
// on the left, with the rule on the right. A gray box is a request of the
// report, and a box with a number is a request of the burst. As shipped the
// eight requests all stack on the replica that the report calls the least
// busy. With the rule a bar marks the two replicas drawn for each request,
// and its box goes on the less busy of the two. Played at a reading pace.
// The model (twoChoicesModel.js) is a JavaScript port of solution.py and
// really sends the burst both ways in the browser, with the numbers that the
// seeded generator of the lesson gives; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function TwoChoicesViz() {
  const data = useMemo(() => JSON.parse(burstJson), []);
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
      ariaLabel="A picture in two halves, each with four columns of boxes, one for each replica: r1, r2, r3, and r4. Gray boxes are the requests of the report: two for r1, none for r2, three for r3, and one for r4. The left half is as shipped. Eight red boxes, numbered 1 to 8, stack on r2, the replica that the report calls the least busy, until its column holds 8. The right half is with the rule. For each request a bar marks the two replicas that were drawn for it, and a green box with its number goes on the less busy of the two. In the end r1 holds 5, r2 holds 5, r3 holds 3, and r4 holds 1. A number over every column gives what the replica holds after the burst. Three lines at the bottom give the results, and a last line gives the practice variation. In motion, each request falls into its place, the two bars glide to the two replicas drawn for the next request, and a ring closes on r2 in each half, on each replica that the rule sends nothing to, and on each request that the balancer of the practice sends elsewhere."
    />
  );
}
