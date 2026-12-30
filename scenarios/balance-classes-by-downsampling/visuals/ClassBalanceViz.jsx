import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import traceJson from '../python/fixtures/expected-trace.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import alternateTracesJson from '../python/fixtures/alternate-traces.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './classBalanceModel.js';

// The worked example's cap and sample, played at a reading pace on its own
// twelve records. The model (classBalanceModel.js) runs the same grouping,
// cap, order restoration, and floor as the Python files; the ids the seeded
// sample chose come from the trace the Python suite derives from the real
// functions, since the browser cannot reproduce random.Random. The shared
// driver handles the canvas, the caption, and the step buttons. After each
// rest the next run caps another support export
// (python/fixtures/alternate-inputs.json), then the lesson's own; its sampled
// ids and repeats come in the same way from alternate-traces.json, which the
// Python tests derive from the same functions.
export default function ClassBalanceViz() {
  const instances = useMemo(() => {
    const fixtures = [JSON.parse(traceJson), ...JSON.parse(alternateTracesJson)];
    return [JSON.parse(recordsJson), ...JSON.parse(alternatesJson)].map((data, index) => {
      const trace = buildTrace(data, { sampled: fixtures[index].sampled, repeats: fixtures[index].practice.repeats });
      const timeline = buildTimeline(trace, data);
      return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
    });
  }, []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Capping each label at three records with a seeded sample, label by label, then restoring input order and lifting the smallest label to the floor. In motion, the cards drop into their columns, the counts drop into the headers and the cap draws across, a ring checks each count against the cap, each card's border closes in as it is decided, the seeded picks first and then the cards left out, the kept ids glide into the strip, the panel drops in, and the repeat slides down out of the record it repeats before its chip glides to the end of the strip. After each rest it caps an account export at two per label, where two labels each gain a repeat, then a product export at three, where a one-record label is repeated twice"
    />
  );
}
