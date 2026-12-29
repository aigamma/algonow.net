import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './slotBackModel.js';

// A gateway with three slots and ten requests one after another, twice:
// as shipped, where a call that fails leaves its slot taken, and with the
// rule, where finally gives it back. A column for each request shows what
// became of it and the slots that are taken after it. Played at a reading
// pace. The model (slotBackModel.js) is a JavaScript port of solution.py
// and really runs the requests in the browser; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function SlotBackViz() {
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
      ariaLabel="A picture of a gateway that lets at most three calls to a model run at once, and of ten requests that come one after another; the calls of the second, the fifth, and the seventh request fail. There are two rows, one for the gateway as shipped and one with the rule. Each row has a column for every request, with what became of it and three small boxes for the slots. As shipped, each call that fails leaves one more box red: one after the second request, two after the fifth, three after the seventh, and the last three requests are refused with no call running. With the rule every box is free again after every request, a green mark stands under the three calls that failed, and all ten requests get their call: seven are answered and three fail. Under the rows, four lines for each version walk through the second request: take a slot, the call raises an error, then the line that gives the slot back is skipped as shipped and runs in finally with the rule, and the error goes on to the caller. A last line gives the practice variation, which counts the calls that ran out of time. In motion the names drop into their places, each column rises in as its call starts, and rings close on the counts of slots, on the requests whose calls fail, on each slot that a failed call leaves taken, on each request refused, on the slots still taken at the end, on each green mark as it grows, on the line that is skipped and the line that finally runs, on where the error goes, and on what the practice counts"
    />
  );
}
