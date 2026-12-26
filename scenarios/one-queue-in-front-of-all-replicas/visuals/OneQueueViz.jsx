import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './oneQueueModel.js';

// Twelve requests on three replicas, drawn twice on one axis of seconds: in
// turn, and from one queue. A bar is the work on a request and a line before
// it is its wait, played at a reading pace. The model (oneQueueModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function OneQueueViz() {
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
      ariaLabel="Two charts of the same twelve requests on three replicas over 48 seconds. In each chart a bar is the work on one request, on the row of its replica, and a line before a bar is the wait of that request. In turn, replica 0 and replica 2 each hold a long request of 30 seconds, and five short requests wait 18 to 24 seconds behind them while replica 1 is idle most of the time: a mean wait of 9.00 seconds. From one queue, two replicas hold the long requests and the third takes all the rest, with waits of 1 to 5 seconds: a mean wait of 1.25 seconds"
    />
  );
}
