import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import costsJson from '../python/fixtures/costs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './breakEvenModel.js';

// The worked example's two bills over time, for two features: the bill with
// the teacher alone starts at nothing, and the bill with the student starts at
// the cost of the project and grows more slowly; the month in which they meet
// is the break-even. Played at a reading pace. The model (breakEvenModel.js)
// runs the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function BreakEvenViz() {
  const data = useMemo(() => JSON.parse(costsJson), []);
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
      ariaLabel="Two charts of dollars against months. In each, one line is the bill with the teacher alone, rising from zero, and the other is the bill with the student, which starts at the cost of the project, 4,886.80 dollars, and rises more slowly. For ticket routing, with 40,000 requests a month, the lines meet after 65.6 months. For the spam filter, with 2,000,000 requests a month, they meet after 1.2 months. A line of text says that legal review, which hands 97 percent of its requests to the teacher, is never repaid"
    />
  );
}
