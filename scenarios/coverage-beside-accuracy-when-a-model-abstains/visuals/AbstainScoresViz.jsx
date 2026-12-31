import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './abstainScoresModel.js';

// The worked example's two models and their scores, as shipped and with
// three rates, played at a reading pace. The model (abstainScoresModel.js)
// runs the same functions as solution.py and lays the steps on a timeline.
// After each rest it plays two further sets of answers (alternate-inputs.json),
// each traced by the Python suite. The shared driver handles the canvas, the
// caption, the step buttons, and the change of input.
export default function AbstainScoresViz() {
  const instances = useMemo(() => [JSON.parse(answersJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Two rows of twelve tiles, one row for each model and one tile for each question. Model A answers all twelve questions: nine tiles are filled for correct answers and three are red for wrong ones, at questions six, seven, and eleven. Model B answers five questions, all correctly, and leaves seven open, shown as empty outlines. As shipped, the score is the correct answers of the answered questions: 75 percent for A and 100 percent for B, which does not count the seven open questions. With three rates, A has a coverage of 100 percent, an accuracy when answering of 75 percent, and 75 percent of all questions answered correctly; B has a coverage of 42 percent, an accuracy when answering of 100 percent, and 42 percent of all questions answered correctly. Each number grows as a bar beside its line: as shipped the bar of B is longer, and over all the questions the bar of A is longer. After each rest the figure replays two further pairs of models. An IT help desk's ten questions, each to be routed to a queue: model A answers all ten, eight correctly and two wrongly, at questions four and eight; model B answers four, all correctly, among them question four, and leaves six open. As shipped, A scores 80 percent and B 100 percent; B has a coverage of 40 percent, and of all ten questions A answers eight correctly and B four. With a penalty of 1 for a wrong answer, A has 6 points and B 4; with a penalty of 3, A has 2 and B 4. A bank's eleven chat questions, each to be sorted by what the customer wants: model A answers all eleven, seven correctly and four wrongly, at questions three, six, eight, and ten; model B answers six, all correctly, and leaves five open. As shipped, A scores 64 percent and B 100 percent; B has a coverage of 55 percent, and of all eleven questions A answers seven correctly and B six. With a penalty of 1, A has 3 points and B already 6; with a penalty of 3, A has minus 5 and B 6"
    />
  );
}
