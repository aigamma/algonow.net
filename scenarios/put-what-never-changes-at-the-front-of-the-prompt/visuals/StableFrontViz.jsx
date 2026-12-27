import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './stableFrontModel.js';

// The prompts of eight requests, block by block, drawn twice: as shipped,
// with the time of day in front, where every front is written and none is
// read; and with the rule, with the three stable blocks in front, where six
// of eight fronts are read from the cache; then the three bills as bars,
// played at a reading pace. The model (stableFrontModel.js) is a JavaScript
// port of solution.py and really bills the requests in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function StableFrontViz() {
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
      ariaLabel="Two pictures of the prompts of eight requests, each prompt a row of six blocks with a mark that ends its front. As shipped, the time of day is the first block and the mark stands after the examples: every row has another time of day, so all eight fronts are written to the cache and none is read. With the rule, the rules, the tools, and the examples come first and the mark stands after them: the front is written at minutes 0 and 12 and read six times. Bars compare the bills: without a cache 25,394 plain tokens, as shipped 31,410, and with the rule 10,694"
    />
  );
}
