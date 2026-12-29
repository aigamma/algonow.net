import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './embedLimitModel.js';

// One chunk of 42 words, a line for each of its three sentences. The
// embedder reads 20 words: they turn bright one after another, and the 22
// words after them turn red. A question about the red part finds another
// chunk. Then the rule splits the chunk into three pieces that fit, a green
// bar marks each piece, and the same question finds its chunk. Under that a
// table of all five questions both ways, and two rows of bars for the
// practice variation. Played at a reading pace. The model
// (embedLimitModel.js) is a JavaScript port of solution.py and really
// embeds, splits, and searches in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function EmbedLimitViz() {
  const data = useMemo(() => JSON.parse(chunksJson), []);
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
      ariaLabel="A picture of an embedder that reads 20 words of a chunk and no more. The chunk refunds stands as three lines, one for each sentence, 42 words in all. The first 20 words turn bright, and the 22 words from the word closed on turn red: no error was raised. A question asks where the money goes if a card was closed. Only the word card is in the vector of refunds, which matches with 0.17; the short chunk cards holds card and closed, matches with 0.45, and is found. Then the rule splits the chunk into pieces of 16, 14, and 12 words, each with a vector of its own. The second piece holds card, closed, and money and matches with 0.57, so refunds is found. A table of all five questions shows 2 of 5 right as shipped and 5 of 5 with the rule. Two rows of bars show a sentence of 45 words cut every 20 words, into 20, 20, and 5, and cut into nearly equal parts of 15, 15, and 15. In motion, a bar grows under each word as the embedder reads it, the bars under the words of the question grow, in green again for the piece that matches, the bar of each piece grows down, and every text rises in."
    />
  );
}
