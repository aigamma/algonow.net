import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './modelFallbackModel.js';

// The worked example's four requests going down a chain of three models, as
// shipped and with the rule, played at a reading pace. The model
// (modelFallbackModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function ModelFallbackViz() {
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
      ariaLabel="A chain of three models, large, medium, and small, and four requests with what each model does with each of them. Under every request two rows of marks show the calls that were made, as shipped and with the rule. r1: the large model answers, one call either way. r2: the large model times out and the medium one answers, two calls either way. r3, in which a field is missing: the large and the medium model refuse it; as shipped the small model answers after three calls, and with the rule the refusal is passed on after one call. r4: the large model is busy, the medium one times out, and the small one answers after three calls either way. In all, nine calls as shipped and seven with the rule. Each request travels down the chain as a dot that stops at every model it calls"
    />
  );
}
