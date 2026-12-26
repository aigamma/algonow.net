import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './singleFlightModel.js';

// The worked example's twelve requests on one clock, drawn twice: as shipped,
// where every request that misses the cache makes a model call of its own,
// and with the rule, where a request waits for the call that is in flight,
// played at a reading pace. The model (singleFlightModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function SingleFlightViz() {
  const data = useMemo(() => JSON.parse(requestsJson), []);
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
      ariaLabel="Twelve requests for two prompts on a clock of seven seconds, drawn in two panels. As shipped, nine of them start a model call of three seconds each, shown as nine red bars, and three are answered from the cache. With the rule, only the first request for each prompt starts a call, shown as two green bars; seven requests wait for those calls, shown as thin lines that end where the call ends, and three are answered from the cache. Nine model calls and 27 seconds of waiting become two model calls and 17.4 seconds"
    />
  );
}
