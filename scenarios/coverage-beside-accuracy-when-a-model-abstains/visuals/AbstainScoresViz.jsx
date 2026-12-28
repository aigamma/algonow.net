import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './abstainScoresModel.js';

// The worked example's two models and their scores, as shipped and with
// three rates, played at a reading pace. The model (abstainScoresModel.js)
// runs the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function AbstainScoresViz() {
  const data = useMemo(() => JSON.parse(answersJson), []);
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
      ariaLabel="Two rows of twelve tiles, one row for each model and one tile for each question. Model A answers all twelve questions: nine tiles are filled for correct answers and three are red for wrong ones, at questions six, seven, and eleven. Model B answers five questions, all correctly, and leaves seven open, shown as empty outlines. As shipped, the score is the correct answers of the answered questions: 75 percent for A and 100 percent for B, which does not count the seven open questions. With three rates, A has a coverage of 100 percent, an accuracy when answering of 75 percent, and 75 percent of all questions answered correctly; B has a coverage of 42 percent, an accuracy when answering of 100 percent, and 42 percent of all questions answered correctly. Each number grows as a bar beside its line: as shipped the bar of B is longer, and over all the questions the bar of A is"
    />
  );
}
