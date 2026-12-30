import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import transcriptsJson from '../python/fixtures/transcripts.json?raw';
import traceJson from '../python/fixtures/expected-trace.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './stableSplitModel.js';

// The worked example's bucket rule, played at a reading pace on its own eight
// transcript ids. The model (stableSplitModel.js) hashes the ids in the browser
// exactly as solution.py does and lays the placements on a timeline; the
// seeded shuffle shown for comparison comes from the Python run (the trace
// fixture), because Python's shuffle is not replayed here. After each rest the
// next run plays another set of ids with its own shares and seed
// (python/fixtures/alternate-inputs.json, each traced by the Python tests from
// the same functions, its shuffle included), then the lesson's own. The shared
// driver supplies the canvas loop, the live caption, the step buttons, and the
// ?viz-t=SECONDS#visual deep link.
export default function StableSplitViz() {
  const instances = useMemo(() => [
    { data: JSON.parse(transcriptsJson), shuffle: JSON.parse(traceJson).shuffle },
    ...JSON.parse(alternatesJson).map((alternate) => ({ data: alternate.input, shuffle: alternate.trace.shuffle })),
  ].map(({ data, shuffle }) => {
    const trace = buildTrace(data, shuffle);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Eight transcript ids hashed into one hundred buckets at a reading pace, with the seeded shuffle that shipped shown for comparison, and two further sets of ids with their own shares after each rest"
    />
  );
}
