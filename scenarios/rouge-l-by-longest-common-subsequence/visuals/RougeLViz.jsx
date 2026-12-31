import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import textsJson from '../python/fixtures/texts.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './rougeLModel.js';

// The worked example's table for the jumbled summary, filled entry by entry,
// and the scores of the four summaries, played at a reading pace. The model
// (rougeLModel.js) runs the same functions as solution.py and lays the steps
// on a timeline. After each rest it plays two further sets of texts
// (alternate-inputs.json), each traced by the Python suite. The shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function RougeLViz() {
  const instances = useMemo(() => [JSON.parse(textsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A table with the ten words of the reference across the top, the customer asked for a refund of the second charge, and the ten words of a jumbled summary down the side, charge refund second customer the asked of a for the. The first row and the first column are zeros. Every other entry is the number of words that the summary so far and the reference so far have in common in the same order, and the last entry is 4. Beside the table: 10 of 10 words are shared, so the word overlap is 1.00, and 4 words are in the same order, so ROUGE-L is 0.40. A list of four summaries follows with word overlap and ROUGE-L: close 0.80 and 0.80, jumbled 1.00 and 0.40, short 0.67 and 0.67, swapped 1.00 and 0.80. In the first two rows each new entry comes from the neighbor it follows from, a box marks the entry being filled, the count in the last entry goes to the panel, and the walk back goes from entry to entry. After each rest the figure replays two further sets of texts. A ward's handover note, the nurse gave the patient a second dose today: a jumbled note with the same nine words keeps 4 in the same order, so its ROUGE-L is 0.44 while its word overlap is 1.00; the note where the patient gives the nurse the dose scores 0.78, like the close one, and the short one comes last at 0.33. A failed build's report, the build failed because the cache held an old library: the jumbled report keeps 5 of its ten words in order, 0.50; the one where the cache failed because the library held an old build scores 0.70, like the close one, and the reversed one comes last at 0.30"
    />
  );
}
