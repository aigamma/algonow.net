import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import queriesJson from '../python/fixtures/queries.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './queryGlossaryModel.js';

// The worked example's eight queries, each with the long form that the
// glossary adds, the pages found as typed, and the pages found with the
// glossary, then the points of two pages for one query, played at a reading
// pace. The model (queryGlossaryModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function QueryGlossaryViz() {
  const data = useMemo(() => JSON.parse(queriesJson), []);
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
      ariaLabel="A table of eight queries. Beside seven of them stands the long form that the glossary adds, such as paid time off for pto. The next column gives the pages found as typed: three queries find nothing, one has another page first in a red box, and four have their page first in a green box. The last column gives the pages found with the glossary: all eight have their page first in a green box. Below, the points of two pages for the query pto rules are added up: 1.0 for the page that holds pto, and 1.5 for the page that holds rules and the phrase paid time off. In motion, each row of a column drops into its place as it fades in, every line at the bottom rises in, and rings close on the abbreviations, on the queries that fail as typed and those the glossary puts right, on the phrase that earns the half point, and on each column in turn, and then fade"
    />
  );
}
