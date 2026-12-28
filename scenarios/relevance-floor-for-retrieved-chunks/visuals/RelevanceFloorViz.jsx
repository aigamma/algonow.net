import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import questionsJson from '../python/fixtures/questions.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './relevanceFloorModel.js';

// The worked example's four questions and the chunks each of them gets, as
// shipped and with a floor, played at a reading pace. The model
// (relevanceFloorModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function RelevanceFloorViz() {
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
      ariaLabel="Four questions, each with six chunks drawn as bars, the most similar first, and a floor of 0.35 as a dotted line. As shipped, the three most similar chunks of every question go to the model: twelve chunks, of which five are below the floor. With the floor, the question about a password keeps two chunks, scoring 0.82 and 0.58; the question about bitcoin, whose best chunk scores 0.31, keeps none and goes to a person; the question about a refund keeps two, scoring 0.77 and exactly 0.35; and the question about a plan, with four chunks above the floor, keeps the best three. Seven chunks go to the model in all. The bars grow to their scores, the floor is raised from 0 to its place before the chunks below it turn red, and in the practice step a pink line moves from the best score down to 0.8 of it"
    />
  );
}
