import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import exportJson from '../python/fixtures/export.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './csvJsonlModel.js';

// The worked example's parse and decisions, played at a reading pace on its
// own five rows. The model (csvJsonlModel.js) runs the same decisions as
// solution.py over a small field walker that agrees with csv.DictReader, and
// lays the rows on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the next run converts another
// export (python/fixtures/alternate-inputs.json), then the lesson's own. Each
// one's trace, which the Python tests derive from the same functions, is in
// alternate-traces.json; only the tests read it.
export default function CsvJsonlViz() {
  const instances = useMemo(() => [JSON.parse(exportJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="The CSV export parsed row by row into JSONL training examples, with the rows that are skipped and why. After each rest it converts an export from the deploy desk, then one from the billing desk"
    />
  );
}
