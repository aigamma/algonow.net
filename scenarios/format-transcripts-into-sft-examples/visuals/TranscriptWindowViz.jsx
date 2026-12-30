import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import turnsJson from '../python/fixtures/turns.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './transcriptWindowModel.js';

// The worked example's grouping, sort, and windowed walk, played at a reading
// pace on its own nine rows. The model (transcriptWindowModel.js) runs the
// same functions as solution.py and lays the walk on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons. After each
// rest the next run formats another export (python/fixtures/alternate-inputs.json),
// then the lesson's own. Each one's trace, which the Python tests derive from
// the same functions, is in alternate-traces.json; only the tests read it.
export default function TranscriptWindowViz() {
  const instances = useMemo(() => [JSON.parse(turnsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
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
      ariaLabel="Nine transcript rows grouped into two conversations, sorted by turn, and walked with a window of four to build fine-tuning examples. For each example, the turns of its window fly up from the lane into the example card as its context, and the target follows. After each rest it formats a home network export with a window of three, where an empty screenshot turn stays in the context of the two-word caption after it, then a card payments export with a window of two, where the empty closing turn appears in no example"
    />
  );
}
