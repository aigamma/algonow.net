import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './atomicWriteModel.js';

// The worked example's nightly write, as shipped and with the rule: what the
// file and the temporary file beside it hold while a run fails, runs again,
// and ends with one rename, played at a reading pace. The model
// (atomicWriteModel.js) runs the same functions as solution.py against files
// held in memory and lays the steps on a timeline. After each rest it plays
// two further nights (alternate-inputs.json), each traced by the Python
// suite. The shared driver handles the canvas, the caption, the step buttons,
// and the change of input.
export default function AtomicWriteViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Three files drawn as boxes of records. As shipped there is one file: after a run whose source went away it holds 3 of tonight's 8 records, where yesterday it held 6. With the rule there are two: the file, which holds yesterday's 6 records until one rename puts tonight's 8 in their place, and a temporary file beside it, which holds 3 records after the run that failed and is gone after the run that ended. Yesterday's records drop into the files row by row; when the file that shipped is opened its six records shrink away together; each record that is written drops into its row; a red mark grows across the row where the source went away; the run again first empties the temporary file, its records shrinking away; and the rename carries all eight records across in one move. After each rest the figure replays two further nights of the same export. First, the returns queue: yesterday's file holds 5 tickets, tonight's export 8, and the source goes away after 6, so as shipped the file holds 6 records, one more than yesterday's, and nothing says that 2 are missing; with the rule the file holds yesterday's 5 until one rename puts all 8 in their place. Then the sign-in queue: yesterday's file holds 4 tickets, tonight's export 7, and the source goes away after 4, so as shipped the file holds the same 4 records that yesterday's did, and nothing says that 3 are missing; with the rule the file holds yesterday's 4 until one rename puts all 7 in their place"
    />
  );
}
