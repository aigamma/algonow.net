import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import questionsJson from '../python/fixtures/questions.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './relevanceFloorModel.js';

// The worked example's four questions and the chunks each of them gets, as
// shipped and with a floor, played at a reading pace. The model
// (relevanceFloorModel.js) runs the same functions as solution.py and lays the
// steps on a timeline. After each rest it plays two further sets of questions
// (alternate-inputs.json), each traced by the Python suite. The shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function RelevanceFloorViz() {
  const instances = useMemo(() => [JSON.parse(questionsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Four questions, each with six chunks drawn as bars, the most similar first, and a floor of 0.35 as a dotted line. As shipped, the three most similar chunks of every question go to the model: twelve chunks, of which five are below the floor. With the floor, the question about a password keeps two chunks, scoring 0.82 and 0.58; the question about bitcoin, whose best chunk scores 0.31, keeps none and goes to a person; the question about a refund keeps two, scoring 0.77 and exactly 0.35; and the question about a plan, with four chunks above the floor, keeps the best three. Seven chunks go to the model in all. The bars grow to their scores, the floor is raised from 0 to its place before the chunks below it turn red, and in the practice step a pink line moves from the best score down to 0.8 of it. After each rest the figure replays two further sets of questions. An HR help center's three questions with five chunks each, at most three chunks and a floor of 0.40: as shipped, nine chunks go to the model, four of them below the floor. With the floor, the question about payroll keeps two, scoring 0.81 and exactly 0.40; the question about bringing a dog to the office, whose best chunk scores 0.33, keeps none and goes to a person; and the question about a sick day keeps all three. Five chunks go to the model, and the practice line moves down to 0.7 of the best score. A developer site's four questions with six chunks each, at most four chunks and a floor of 0.30: as shipped, sixteen chunks go to the model, seven of them below the floor. With the floor, the question about rotating an API key keeps three, the last of them scoring exactly 0.30; the question about an SDK for COBOL, whose best chunk scores 0.27, keeps none and goes to a person; the question about a webhook that returns 401 keeps all four; and the question about paging through results keeps two. Nine chunks go to the model, and the practice line moves down to 0.9 of the best score"
    />
  );
}
