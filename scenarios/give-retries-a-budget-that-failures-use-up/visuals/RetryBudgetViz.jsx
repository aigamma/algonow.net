import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './retryBudgetModel.js';

// Two rows of calls in the order they were made: a box for each call, low
// for a retry and red for a call that fails. The upper row is the gateway
// as it shipped, with three calls for every request of the outage. The
// lower row is the gateway with the rule, and under it a bar for the
// budget after each call, green while a retry may be sent. Played at a
// reading pace. The model (retryBudgetModel.js) is a JavaScript port of
// solution.py and really makes the calls in the browser; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function RetryBudgetViz() {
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
      ariaLabel="A picture with two rows of boxes, one box for each call that the gateway makes, in the order of the calls. A low box is a retry, and a red box is a call that fails. The upper row is the gateway as it shipped: 38 calls for 20 requests. A line over the row marks the outage, where every one of 8 requests has three red boxes, 24 calls in all. The lower row is the gateway with the rule: 22 calls. Under it a bar for each call shows the budget after that call, from 4 tokens down to none: the bar is green while the budget is over half and a retry may be sent, and gray when it is not. In the outage the budget falls to 2 after two calls, and from there every request has one red box: 9 calls for 8 requests. After the outage the bars grow by half a token a call, and one call that fails by chance is not tried again. Three lines at the bottom give the results, and a last line gives the practice variation. In motion, the calls rise into their rows one after another, the line over the outage grows with them, and the line at half and the bars of the budget grow; white rings close around the two calls of r03, on the word half, and around the call after which no retry is sent, and red rings around the calls of the outage both ways and around r18 and its bar."
    />
  );
}
