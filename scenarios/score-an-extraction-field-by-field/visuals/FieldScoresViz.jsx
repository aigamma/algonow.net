import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './fieldScoresModel.js';

// The worked example's six extracted records as a grid, one row for a record
// and one column for a field, colored by whether each field is right, wrong,
// or missing, with the counts under every column, played at a reading pace.
// The model (fieldScoresModel.js) runs the same functions as solution.py and
// lays the steps on a timeline. After each rest it plays two further batches
// of invoices (alternate-inputs.json), each traced by the Python suite. The
// shared driver handles the canvas, the caption, the step buttons, and the
// change of input.
export default function FieldScoresViz() {
  const instances = useMemo(() => [JSON.parse(recordsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A grid of six extracted records with five fields each. The vendor and the currency are right in all six. The date is right in two records and wrong in four. The total is right in five and wrong in one. The order number is right in four and missing in two. One record has a field that nobody expects. No record matches in every field, which is what shipped: 0 of 6. Field by field, 23 fields are right, 5 are wrong, and 2 are missing. The records drop into their rows one after another, a box runs down the records as each is asked whether every field matches and then across the fields as they take their colors, the counts drop into place under their columns, the wrong dates are outlined one after another, and the made-up field slides in beside record 4. After each rest the figure replays two further batches of six invoices that the same extractor read. First, six invoices from November, where only two days could be read as a month: the date is wrong in two records and the total in one, the order number is missing in two, and record 6 has a field that nobody expects; one record matches in every field, so what shipped is 1 of 6, while field by field 25 fields are right. Then six invoices from July, where five days could be read as a month: the date is wrong in five records and the total in two, the order number is missing in three, and record 2 has a field that nobody expects; no record matches in every field, and field by field 20 fields are right."
    />
  );
}
