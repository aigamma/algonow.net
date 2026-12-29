import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import logJson from '../python/fixtures/log.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './stageSplitModel.js';

// Twelve questions, a row for each, with its grade. The report that shipped
// had one number, and the five wrong answers turn red. Then the log is read:
// for every question the chunk with its answer and the three chunks that
// were retrieved, with a frame around the passage where it is among them.
// Each wrong answer gets the stage that failed. On the right the four counts
// and three bars: the score of today and what a perfect version of each
// stage could reach. Last, the step of the practice variation. Played at a
// reading pace. The model (stageSplitModel.js) is a JavaScript port of
// solution.py and really counts in the browser; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function StageSplitViz() {
  const data = useMemo(() => JSON.parse(logJson), []);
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
      ariaLabel="A picture of an evaluation of twelve questions that a pipeline of two stages answered. Each row is a question with its grade: seven right, five wrong. The report that shipped had that one number, 58 percent. Then the log is read: for each question the chunk that holds its answer and the three chunks that were retrieved, with a frame around the passage where it is among them, which it is for seven questions. Each wrong answer gets the stage that failed: the retriever for four of them, where the passage was not retrieved, and the generator for one, where it was. On the right are the counts, 6 of 7 right with the passage and 1 of 5 without, and three bars: today 58 percent, a perfect generator at most 67 percent, and a perfect retriever about 86 percent. A last column splits the four failures of the retriever: three lost the passage at the cut from six candidates to three, and one never had it as a candidate. In motion, rings close on the five wrong grades, the three chunks of each row are laid from the left, the frames close in on the passage, rings close on the chunks of each wrong answer as its stage comes and on the bars of the two perfect stages, the bars grow, and every text rises in."
    />
  );
}
