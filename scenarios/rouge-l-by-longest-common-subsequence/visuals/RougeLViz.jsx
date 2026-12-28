import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import textsJson from '../python/fixtures/texts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './rougeLModel.js';

// The worked example's table for the jumbled summary, filled entry by entry,
// and the scores of the four summaries, played at a reading pace. The model
// (rougeLModel.js) runs the same functions as solution.py and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function RougeLViz() {
  const data = useMemo(() => JSON.parse(textsJson), []);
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
      ariaLabel="A table with the ten words of the reference across the top, the customer asked for a refund of the second charge, and the ten words of a jumbled summary down the side, charge refund second customer the asked of a for the. The first row and the first column are zeros. Every other entry is the number of words that the summary so far and the reference so far have in common in the same order, and the last entry is 4. Beside the table: 10 of 10 words are shared, so the word overlap is 1.00, and 4 words are in the same order, so ROUGE-L is 0.40. A list of four summaries follows with word overlap and ROUGE-L: close 0.80 and 0.80, jumbled 1.00 and 0.40, short 0.67 and 0.67, swapped 1.00 and 0.80. In the first two rows each new entry comes from the neighbor it follows from, a box marks the entry being filled, the count in the last entry goes to the panel, and the walk back goes from entry to entry"
    />
  );
}
