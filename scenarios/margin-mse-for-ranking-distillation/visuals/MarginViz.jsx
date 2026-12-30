import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pairsJson from '../python/fixtures/pairs.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './marginModel.js';

// The worked example's two losses, played at a reading pace on its own four
// pairs. The model (marginModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure scores further
// pairs (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: three queries with student a three lower and student
// b ranking one pair and reversing another, then four with student a 2.5
// higher and student b ranking none.
export default function MarginViz() {
  const instances = useMemo(() => [JSON.parse(pairsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Four pairs of scores shown for a teacher and two students, each pair as two points on a line with the gap between them drawn as a bar. Student a sits on a scale five higher and keeps every gap; student b sits on the teacher's scale and has almost no gaps. The loss on raw scores is 25 for student a and 0.0375 for student b; the loss on margins is 0 for student a and 0.15 for student b. The teacher's margin of every pair slides over each student's as an outline: it fits student a's bars and is far longer than student b's. After each rest it scores further pairs: three queries where student a is three lower everywhere, so its loss on raw scores is 9, and student b ranks one pair and reverses the third, which costs it the most, with a loss on raw scores of 0.0667 and on margins of 0.26; then four queries where student a is 2.5 higher, a loss on raw scores of 6.25, and student b ranks no pair, with losses of 0.0425 on raw scores and 0.135 on margins, the last pair costing it the most"
    />
  );
}
