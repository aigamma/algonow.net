import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import rolloutJson from '../python/fixtures/rollout.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './readyNotAliveModel.js';

// A rolling restart of three replicas as two bands of bars over 180 seconds:
// in the upper one requests go to every replica that is alive, and a red
// tick marks each request that failed; in the lower one they go only to
// replicas that are ready, played at a reading pace. The model
// (readyNotAliveModel.js) is a JavaScript port of solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function ReadyNotAliveViz() {
  const data = useMemo(() => JSON.parse(rolloutJson), []);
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
      ariaLabel="Two bands of three rows each, one row for each of the replicas a, b, and c, over 180 seconds. In both bands a row is a bar: light where the replica is ready, dark where its process is up and its model is still loading, and empty for the 5 seconds between two processes. Replica a is restarted at second 0, is up at 5, and ready at 50; b follows at 60, 65, and 110; c at 120, 125, and 170. In the upper band, as shipped, red ticks stand in the dark part of each row, one for every third second: 15 requests failed for each replica, 45 in all. In the lower band, by the rule, the dark parts have a green frame and no ticks: 0 requests failed"
    />
  );
}
