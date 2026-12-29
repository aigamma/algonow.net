import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import partsJson from '../python/fixtures/parts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './contextBudgetModel.js';

// The parts of one prompt as bars on an axis of tokens, with a line at the
// limit: all the parts, what the cut as shipped leaves of them, and the prompt
// by the rule, in which the question has its room first and the chunks are
// whole, played at a reading pace. The model (contextBudgetModel.js) runs the
// same functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function ContextBudgetViz() {
  const data = useMemo(() => JSON.parse(partsJson), []);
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
      ariaLabel="Four rows of bars on one axis of tokens, with a line after the sixtieth token. The first row has all the parts of the prompt: the instructions with 8 tokens, five chunks with 17, 22, 9, 14, and 5, and the question with 7, which is 82 in all. The second row is the prompt as shipped: everything up to the line is filled, the fourth chunk is filled for 4 of its 14 tokens, and the rest of it, the fifth chunk, and the question are outlines. The third row is the rule: the instructions, the first two chunks, a gap of 6 tokens, and the question at the end of the room, with the other three chunks as outlines past the line. The fourth row is the practice variation, where the fifth chunk fills the gap. In motion, the bars past the line draw back to it as the cut is made, the question glides to the end of the room, and each chunk grows into its place as it is packed."
    />
  );
}
