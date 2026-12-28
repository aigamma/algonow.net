import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './requestQueueModel.js';

// The worked example's eight requests and the order in which a heap hands
// them out, as shipped and with the rule, played at a reading pace. The model
// (requestQueueModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function RequestQueueViz() {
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
      ariaLabel="Three rows of eight tiles. The top row has eight requests in the order in which they arrived: k7f, m2c, d9x, b4q, t1a, w8n, p3r, and e5w, of the kinds batch, chat, batch, chat, embed, chat, batch, and embed, each with its two keys under it. The second row is the order of service as shipped, where the key is the priority and the id: b4q, m2c, w8n, e5w, t1a, d9x, k7f, p3r. Six of the eight are marked as out of their turn inside their kind. The third row is the order with the rule, where the number of the arrival stands between the priority and the id: m2c, b4q, w8n, t1a, e5w, k7f, d9x, p3r, which is first come, first served inside every kind. Each request the heap hands out travels down from where it arrived to its turn, so the requests served out of order cross"
    />
  );
}
