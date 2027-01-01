import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import questionsJson from '../python/fixtures/questions.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './seenUnseenModel.js';

// Twelve test questions as rows with the answer of the model, the one score
// that shipped as a bar, then the questions that are also in the training
// data, word for word or by their key, and the two scores apart, played at a
// reading pace. The model (seenUnseenModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function SeenUnseenViz() {
  const data = useMemo(() => JSON.parse(questionsJson), []);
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
      ariaLabel="A list of twelve test questions, each with the answer of the model: nine right and three wrong. Five questions are marked as in the training data too: the questions 1, 4, and 8 word for word, and the questions 2 and 6 by their key. All five were answered right. Beside the list are three bars. One score as shipped: 9 of 12 right, 75 percent. Seen in training: 5 of 5 right, 100 percent. Not seen: 4 of 7 right, 57 percent. In motion, the rows rise into their places one after another, the marks, the scores and the lines rise in, and the bars grow; red rings close on the three wrong answers and on the score as shipped, violet rings on the marks word for word, around the questions 2 and 6 and on the seen score, and green rings on the unseen score."
    />
  );
}
