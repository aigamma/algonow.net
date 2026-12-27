import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import examplesJson from '../python/fixtures/examples.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './cutPromptModel.js';

// Four examples, each as two lines of words: the prompt in grey and the
// answer in white. On the upper line the words after the first 14 are struck
// out, as shipped; on the lower line the oldest words of the prompt are
// struck out and the answer stays whole, by the rule, played at a reading
// pace. The model (cutPromptModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function CutPromptViz() {
  const data = useMemo(() => JSON.parse(examplesJson), []);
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
      ariaLabel="Four examples, each shown as two lines of words, with the words of the prompt in grey and the words of the answer after them. On the upper line, as shipped, the words after the fourteenth are struck out. For wrong invoice nothing is struck out, and 7 of 7 answer tokens are kept. For old address the last word of the prompt and the whole answer are struck out: 0 of 6. For logged out the answer is struck out after clear the saved: 3 of 9. For export the last six words of the answer are struck out: 10 of 16. On the lower line, by the rule, the oldest words of the prompt are struck out and the answer is whole and green: old address loses i moved house last month and the, and logged out loses its first six words. The example called export is struck out as a whole and marked dropped"
    />
  );
}
