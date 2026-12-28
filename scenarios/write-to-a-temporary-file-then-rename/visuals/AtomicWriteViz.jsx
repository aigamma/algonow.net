import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './atomicWriteModel.js';

// The worked example's nightly write, as shipped and with the rule: what the
// file and the temporary file beside it hold while a run fails, runs again,
// and ends with one rename, played at a reading pace. The model
// (atomicWriteModel.js) runs the same functions as solution.py against files
// held in memory and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function AtomicWriteViz() {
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
      ariaLabel="Three files drawn as boxes of records. As shipped there is one file: after a run whose source went away it holds 3 of tonight's 8 records, where yesterday it held 6. With the rule there are two: the file, which holds yesterday's 6 records until one rename puts tonight's 8 in their place, and a temporary file beside it, which holds 3 records after the run that failed and is gone after the run that ended. Yesterday's records drop into the files row by row; when the file that shipped is opened its six records shrink away together; each record that is written drops into its row; a red mark grows across the row where the source went away; the run again first empties the temporary file, its records shrinking away; and the rename carries all eight records across in one move"
    />
  );
}
