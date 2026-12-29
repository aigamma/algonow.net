import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import marksJson from '../python/fixtures/marks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './wordingsModel.js';

// Two tables side by side, one for each model, with a line for each of
// eight test questions. First the mark of each question in its first
// wording, the one the team wrote: a 1 for a right answer and a 0 for a
// wrong one. As shipped a model is scored on that wording alone. Then the
// marks in two more wordings, column by column. A question that is
// answered in every wording is told as held, in green with a green box;
// a first wording that is right while its question is not held has a red
// box. Under the tables stand the counts of the first wording and those
// of the rule. Amber shows the practice variation, the questions that
// depend on the wording. Played at a reading pace. The model
// (wordingsModel.js) is a JavaScript port of solution.py and really
// scores the marks in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function WordingsViz() {
  const data = useMemo(() => JSON.parse(marksJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="Two models of an assistant, A and B, are graded on eight test questions. Every question was written once, by the team, and on that first wording model A answers 6 of 8 and model B 7 of 8. As shipped a model is scored on that one wording, 75.0 percent against 87.5 percent, so B is ahead and ships. Then each question is asked in two more wordings with the same right answer. By wording, A is right on 75.0 percent of the questions each time, and B on 87.5 percent of the first wordings and on 50.0 percent of the second and of the third. A question counts as held only when every wording of it is answered: A holds 4 of 8 questions and B holds 1. Over all wordings A has 18 of 24 answers right, 75.0 percent, and B has 15, 62.5 percent. With the rule A is ahead, and holds 50.0 percent of the questions in every wording. In the practice variation the questions that are answered in some wordings and not in others are named: 3 questions of A and 7 of B depend on the wording. In motion, as each red box comes, a red ring closes on each wording of its question that is wrong."
    />
  );
}
