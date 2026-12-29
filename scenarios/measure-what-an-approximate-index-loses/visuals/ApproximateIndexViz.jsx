import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import vectorsJson from '../python/fixtures/vectors.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './approximateIndexModel.js';

// Sixteen chunks as dots in the plane of their vectors, sorted into four
// cells around four centers. For one query, exact search measures every
// chunk; the search as shipped measures only the cell of the query and
// misses a neighbor that lies just across a border; with two probes it
// finds all three. A table gives the same for five queries, and bars give
// the recall with each number of probes. Played at a reading pace. The model
// (approximateIndexModel.js) is a JavaScript port of solution.py and really
// runs the searches in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function ApproximateIndexViz() {
  const data = useMemo(() => JSON.parse(vectorsJson), []);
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
      ariaLabel="A picture of sixteen chunks as dots in a plane, sorted into four cells around four centers, with dotted borders between the cells, and one query. Exact search measures all sixteen chunks and finds the three nearest: c7, c1, and c6. The search as shipped measures only the five chunks of the cell of the query: c1 lies just across a border and is never measured, and c8, which is further away, is returned in its place. A table shows the same for five queries: with one probe the searches find nine of fifteen true neighbors, a recall of 0.60, and with two probes fourteen of fifteen, 0.93. Bars give the recall with one, two, three, and four probes, 0.60, 0.93, 1.00, and 1.00, against a target of 0.90, with 4.2, 8.0, 12.8, and 16 chunks measured for a query. In motion, the frame of the plane closes in and its dots grow, the lines of each search grow out of its query, the circles close in on the true neighbors, the rows of the table rise in one after another, the bars grow, a red ring closes on the name of the true neighbor that one probe misses and a green one once two probes find it, red rings close on the counts under three, and every text rises in."
    />
  );
}
