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
      ariaLabel="Four examples, each shown as two lines of words, with the words of the prompt in grey and the words of the answer after them. On the upper line, as shipped, the words after the fourteenth are struck out. For wrong invoice nothing is struck out, and 7 of 7 answer tokens are kept. For old address the last word of the prompt and the whole answer are struck out: 0 of 6. For logged out the answer is struck out after clear the saved: 3 of 9. For export the last six words of the answer are struck out: 10 of 16. On the lower line, by the rule, the oldest words of the prompt are struck out and the answer is whole and green: old address loses i moved house last month and the, and logged out loses its first six words. The example called export is struck out as a whole and marked dropped. In motion, each example drops in by its name, one after another, and once it is whole its words drop in one after another, from the first to the last. The mark of the limit glides from the start of each long line to its fifteenth word. As shipped, the cut reaches one example after another: its count drops in, each strike runs across its word from the mark to the end of the line, and a red ring closes on each count of an answer that is cut. The second lines drop in whole, one after another. By the rule, the mark glides back from the end of each line to the first word that is kept, then the strikes run over the oldest words from the left, and green rings close on the answer of old address, now whole, and on the example that is dropped. As the results rise in, rings close on the whole answers of each way, and in the practice variation an amber ring closes on the five words of its prompt that logged out keeps, fewer than the six it needs"
    />
  );
}
