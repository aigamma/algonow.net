import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './modelFallbackModel.js';

// The worked example's four requests going down a chain of three models, as
// shipped and with the rule, played at a reading pace. The model
// (modelFallbackModel.js) runs the same functions as solution.py and lays the
// steps on a timeline. After each rest it plays two further chains and their
// requests (alternate-inputs.json), each traced by the Python suite. The
// shared driver handles the canvas, the caption, the step buttons, and the
// change of input.
export default function ModelFallbackViz() {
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
      ariaLabel="A chain of three models, large, medium, and small, and four requests with what each model does with each of them. Under every request two rows of marks show the calls that were made, as shipped and with the rule. r1: the large model answers, one call either way. r2: the large model times out and the medium one answers, two calls either way. r3, in which a field is missing: the large and the medium model refuse it; as shipped the small model answers after three calls, and with the rule the refusal is passed on after one call. r4: the large model is busy, the medium one times out, and the small one answers after three calls either way. In all, nine calls as shipped and seven with the rule. Each request travels down the chain as a dot that stops at every model it calls. After each rest the figure replays two further chains. Pro, standard, and lite: pro answers q1, though lite is busy; q2: pro is busy and standard answers; q3, without its messages field, times out at pro and is refused by standard, so as shipped lite answers after three calls, and with the rule the refusal is passed on after two; q4: pro times out, standard is busy, and lite answers after three calls either way; nine calls as shipped and eight with the rule. Primary, backup, and local: primary answers a1, though the other two are down; a2: primary times out and backup answers; a3 is refused by primary, so as shipped backup is busy and local answers after three calls, and with the rule the refusal is passed on after one; a4: primary is busy, backup times out, and local answers after three calls either way; nine calls as shipped and seven with the rule"
    />
  );
}
