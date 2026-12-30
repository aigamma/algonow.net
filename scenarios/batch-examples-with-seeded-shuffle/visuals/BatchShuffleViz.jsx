import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import traceJson from '../python/fixtures/expected-trace.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './batchShuffleModel.js';

// The worked example's batching, played at a reading pace on its own ten
// examples. The model (batchShuffleModel.js) slices, counts, and drops exactly
// as solution.py and practice_answer.py do; the shuffled order of each epoch
// is taken from the trace the Python suite derives from the real
// random.Random(seed).shuffle. The shared driver handles the canvas, the
// caption, and the step buttons. After each rest the next run plays another
// set of examples with its own batch size and seed
// (python/fixtures/alternate-inputs.json, each with its Python trace), then
// the lesson's own.
export default function BatchShuffleViz() {
  const instances = useMemo(() => [{ input: JSON.parse(examplesJson), trace: JSON.parse(traceJson) }, ...JSON.parse(alternatesJson)].map(({ input, trace: pinned }) => {
    const trace = buildTrace(input, pinned);
    const timeline = buildTimeline(trace, input);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, input, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Ten training examples shuffled with a seed and sliced into batches of four, epoch by epoch, from the worked example, and after each rest eight examples in batches of three, then ten tickets with another seed"
    />
  );
}
