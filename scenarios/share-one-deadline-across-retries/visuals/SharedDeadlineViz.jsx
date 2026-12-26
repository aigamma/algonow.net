import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sharedDeadlineModel.js';

// The worked example's four requests on a time axis, each as shipped and with
// the shared deadline, played at a reading pace. The model
// (sharedDeadlineModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function SharedDeadlineViz() {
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
      ariaLabel="Four requests on a time axis from 0 to 9.4 seconds, with a line at 3 seconds where the caller stops waiting. Each request has two rows of attempts, as shipped and with the deadline. A healthy request is answered at 600 ms in both rows. A request whose first attempt times out is answered at 2,900 ms in both rows. A request that is slow twice is answered at 5,100 ms as shipped, after 1,700 ms of work past the deadline, and gives up at 3,000 ms with the deadline. With the model down, the request as shipped makes four attempts until 9,400 ms, with 5,200 ms of work past the deadline, and gives up at 3,000 ms with the deadline. In all, 2 of 4 answers come in time either way, and the work after the deadline is 6,900 ms as shipped and 0 ms with the deadline"
    />
  );
}
