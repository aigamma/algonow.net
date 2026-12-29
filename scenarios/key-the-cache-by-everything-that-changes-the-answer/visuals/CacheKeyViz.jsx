import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './cacheKeyModel.js';

// Nine requests to the gateway, one line each: the id, the prompt, and the
// settings that the request asks for. In red, as shipped, the key of the
// cache is the prompt alone: eight requests have one prompt, and six of
// them get the answer that was made for the first request, for another
// tenant, another model, another system prompt or another limit. Then the
// text that the rule makes its key of, and in green the cache with the
// rule: three requests come from the cache, each with an answer of its
// own settings. Amber shows the practice variation, requests whose answer
// is meant to vary. Played at a reading pace. The model (cacheKeyModel.js)
// is a JavaScript port of solution.py and really serves the requests in
// the browser; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function CacheKeyViz() {
  const data = useMemo(() => JSON.parse(requestsJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="Nine requests to a gateway that keeps answers of a model in a cache. Each request has a prompt and asks for a tenant, a model, a version of the system prompt and a limit of the answer. Request 1 asks the prompt refund time for acme, model m1, system prompt s1 and 200 tokens, and is a call of the model. As shipped the key of the cache is the prompt alone. Request 2 asks the same and gets the kept answer, rightly. Requests 3, 4, 5 and 6 have the same prompt and ask for another tenant, bolt, another model, m2, another system prompt, s2, and another limit, 50: each gets from the cache the answer that was made for acme, m1, s1 and 200. Request 7 has another prompt and is a call. Requests 8 and 9 get that first answer too. So 7 of 9 requests come from the cache, 6 of them with an answer made for other settings, and the model is called 2 times. With the rule the key is made of every field that changes the answer, written as one text with the names in sorted order and hashed. Then 3 of 9 requests come from the cache, requests 2, 8 and 9, each with an answer made for its own settings, and the model is called 6 times. In the practice variation 3 of 7 requests ask for answers that vary, with a temperature above 0: as shipped 4 requests come from the cache, and with the answer 2, since an answer that is meant to vary is not kept. In motion each request drops into its line; an answer from the cache glides down from the line whose answer was kept under its key, as shipped from request 1 and with the rule from the earlier request that asks the same in every field; and rings close on the settings that differ, the fields of the key, the answers from the cache, and the counts of each result."
    />
  );
}
