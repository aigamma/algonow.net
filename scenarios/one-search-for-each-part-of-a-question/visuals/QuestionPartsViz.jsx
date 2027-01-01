import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import questionJson from '../python/fixtures/question.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './questionPartsModel.js';

// Eight chunks of a handbook, each with a bar for how well it matches one
// question as a whole, and two more for how well it matches each of the
// question's two parts alone; the three chunks that one search takes, and
// the three that the parts take in turns, played at a reading pace. The
// model (questionPartsModel.js) is a JavaScript port of solution.py and
// really searches the chunks in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function QuestionPartsViz() {
  const data = useMemo(() => JSON.parse(questionJson), []);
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
      ariaLabel="Eight chunks of a handbook in rows, with three columns of bars: how well each chunk matches the whole question, and how well it matches each of the question's two parts alone. One search for the whole question takes refunds-1 at 0.519, refunds-2 at 0.445, and exceptions-2 at 0.404; exceptions-1, the chunk that says who approves an exception, is fourth at 0.356 and is left out. Searched alone, the first part finds refunds-1 at 0.647 and the second part finds exceptions-1 at 0.500. Taken in turns, the three chunks are refunds-1, exceptions-1, and refunds-2, and both parts can be answered. In motion, the rows rise in one after another, the bars grow, and each number of a chunk taken rises in as it comes; rings close on the part with more words, on the dot of the chunk left out, and on the best match of each part, the box closes in, and the floor grows down each column."
    />
  );
}
