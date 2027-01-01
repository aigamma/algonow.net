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
      ariaLabel="Twelve requests for two prompts on a clock of seven seconds, drawn in two panels. As shipped, nine of them start a model call of three seconds each, shown as nine red bars, and three are answered from the cache. With the rule, only the first request for each prompt starts a call, shown as two green bars; seven requests wait for those calls, shown as thin lines that end where the call ends, and three are answered from the cache. Nine model calls and 27 seconds of waiting become two model calls and 17.4 seconds. In motion, the requests rise into their rows with the marks of their arrival, the bars and the thin lines grow, and the small squares, the counts and the practice line rise in; red rings close around the first call for the refund policy and the five calls that start before it is done, a red ring closes on the count as shipped and white rings around the three answers from the cache as shipped, green rings close around the two calls with the rule, a white ring closes around the wait that is answered the most sooner than its call as shipped and then a red ring around that call, and with the totals a red ring closes on the count as shipped and a green ring on the count with the rule."
    />
  );
}
