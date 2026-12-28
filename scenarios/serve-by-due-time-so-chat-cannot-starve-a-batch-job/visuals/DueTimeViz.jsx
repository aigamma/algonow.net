import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './dueTimeModel.js';

// Ten requests come to one model slot, each on a lane of its own along an
// axis of seconds: eight chat requests that keep the slot busy, an embedding
// job and a batch job. A mark shows when a request comes. In red, as shipped,
// a thin line runs while the request waits and a bar while it has the slot:
// the kind decides, and the batch job starts at second 18, after every chat
// request. Then each request gets its due time, the second it comes plus the
// patience of its kind, and in green the slot serves whoever is due first:
// the batch job starts at second 12. The wait of each request stands at the
// right, both ways. Three lines give the longest waits and what happens when
// more requests come later. Amber shows the practice variation. Played at a
// reading pace. The model (dueTimeModel.js) is a JavaScript port of
// solution.py and really serves the requests in the browser; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function DueTimeViz() {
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
      ariaLabel="Ten requests come to one model slot within fourteen seconds: eight chat requests that need two seconds each and come every two seconds, an embedding job of two seconds that comes at second 3, and a batch job of four seconds that comes at second 1. As shipped the kind decides who is next: every chat request goes first, the embedding job starts at second 16 and the batch job at second 18, so they wait 13 and 17 seconds, and no chat request waits. With the rule every request is due at the second it comes plus the patience of its kind, which is 0 seconds for chat, 4 for an embedding job and 8 for a batch job, and the request that is due first goes next. The embedding job, due at second 7, starts at second 8 and waits 5 seconds. The batch job, due at second 9, starts at second 12 and waits 11 seconds. The three chat requests that come from second 10 on wait 6 seconds each. With eight more chat requests after these the batch job waits 33 seconds as shipped and still 11 seconds with the rule. In the practice variation two requests carry a patience of their own: the batch job, with 2 seconds, then waits 3 seconds, and a chat request with 20 seconds waits 14."
    />
  );
}
