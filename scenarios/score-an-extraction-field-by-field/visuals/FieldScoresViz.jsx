import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './fieldScoresModel.js';

// The worked example's six extracted records as a grid, one row for a record
// and one column for a field, colored by whether each field is right, wrong,
// or missing, with the counts under every column, played at a reading pace.
// The model (fieldScoresModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function FieldScoresViz() {
  const data = useMemo(() => JSON.parse(recordsJson), []);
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
      ariaLabel="A grid of six extracted records with five fields each. The vendor and the currency are right in all six. The date is right in two records and wrong in four. The total is right in five and wrong in one. The order number is right in four and missing in two. One record has a field that nobody expects. No record matches in every field, which is what shipped: 0 of 6. Field by field, 23 fields are right, 5 are wrong, and 2 are missing. The records drop into their rows one after another, a box runs down the records as each is asked whether every field matches and then across the fields as they take their colors, the counts drop into place under their columns, the wrong dates are outlined one after another, and the made-up field slides in beside record 4"
    />
  );
}
