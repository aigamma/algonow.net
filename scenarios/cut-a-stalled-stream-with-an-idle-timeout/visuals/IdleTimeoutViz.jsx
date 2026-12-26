import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import streamsJson from '../python/fixtures/streams.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './idleTimeoutModel.js';

// Five streams as rows on a line of 120 seconds, with a tick for each chunk.
// Above each line a bar shows how long the client waits as shipped, and under
// it a bar shows how long it waits by the rule, with an idle limit of 10
// seconds, played at a reading pace. The model (idleTimeoutModel.js) runs the
// same functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function IdleTimeoutViz() {
  const data = useMemo(() => JSON.parse(streamsJson), []);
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
      ariaLabel="Five streams as rows on a line of seconds from 0 to 120, with a tick for each chunk. The short answer has four chunks within its first second. The long answer has eleven chunks, nine seconds apart, up to second 90. The slow start has four chunks from second 8 on. The stalled stream has three chunks within its first two seconds and then nothing. The stream that never started has none. Above each line a bar shows the wait as shipped: for the three healthy streams it ends with the last chunk, and for the two broken ones it runs in red to second 120. Under each line a bar shows the wait by the rule: the same for the healthy streams, and for the broken ones a short green piece of ten seconds, to second 11.4 and to second 10.0. At the right stand the outcomes: finished at 1.0, 90.0, and 9.5 both ways; timed out at 120.0 as shipped, and stalled at 11.4 and at 10.0 by the rule"
    />
  );
}
