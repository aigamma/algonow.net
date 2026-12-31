import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './requestQueueModel.js';

// The worked example's eight requests and the order in which a heap hands
// them out, as shipped and with the rule, played at a reading pace. The model
// (requestQueueModel.js) runs the same functions as solution.py and lays the
// steps on a timeline. After each rest it plays two further bursts of requests
// (alternate-inputs.json), each traced by the Python suite. The shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function RequestQueueViz() {
  const instances = useMemo(() => [JSON.parse(requestsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Three rows of eight tiles. The top row has eight requests in the order in which they arrived: k7f, m2c, d9x, b4q, t1a, w8n, p3r, and e5w, of the kinds batch, chat, batch, chat, embed, chat, batch, and embed, each with its two keys under it. The second row is the order of service as shipped, where the key is the priority and the id: b4q, m2c, w8n, e5w, t1a, d9x, k7f, p3r. Six of the eight are marked as out of their turn inside their kind. The third row is the order with the rule, where the number of the arrival stands between the priority and the id: m2c, b4q, w8n, t1a, e5w, k7f, d9x, p3r, which is first come, first served inside every kind. Each request the heap hands out travels down from where it arrived to its turn, so the requests served out of order cross. After each rest the figure replays two further bursts of requests. First, seven requests that a gateway numbers in the order they come, r7 to r13, of the kinds batch, chat, chat, embed, chat, embed, and batch. The ids are compared as text, so as shipped r11 is served before r8 and r9, and r13 before r7: the order is r11, r8, r9, r10, r12, r13, r7, and five of the seven are out of their turn, all but r10 and r12 of embed. With the rule the order is r8, r9, r11, r10, r12, r7, r13, and with r12 on the paid plan the practice serves r8, r9, r11, r12, r10, r7, r13. Then eight requests, x2f, q6r, c8a, v4k, m5d, j3t, d7n, and h1q, of the kinds chat, batch, chat, embed, chat, batch, embed, and chat. The first chat request, x2f, has the largest id of the four, so as shipped it waits for c8a, h1q, and m5d, which came after it: the order is c8a, h1q, m5d, x2f, d7n, v4k, j3t, q6r, and seven of the eight are out of their turn, all but m5d. With the rule the order is x2f, c8a, m5d, h1q, v4k, d7n, q6r, j3t, and with h1q and m5d on the paid plan the practice serves m5d, h1q, x2f, c8a, v4k, d7n, q6r, j3t, the two paid chat requests first in the order they came"
    />
  );
}
