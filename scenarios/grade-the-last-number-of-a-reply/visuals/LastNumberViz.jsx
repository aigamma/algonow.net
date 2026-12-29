import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import casesJson from '../python/fixtures/cases.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './lastNumberModel.js';

// Eight replies, each on a line with its gold answer and the grade that a
// person gave. A red line shows where the grader that shipped finds the gold
// answer as a text, and a green frame marks the last number of the reply,
// which the rule compares as a number. The grades of both stand beside the
// grade of the person, played at a reading pace. The model
// (lastNumberModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function LastNumberViz() {
  const data = useMemo(() => JSON.parse(casesJson), []);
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
      ariaLabel="Eight replies, one on a line, each with its gold answer in front and three grades behind it: as shipped, by the rule, and by a person. A red line under a part of a reply shows where the gold answer is found as a text: under the 12 at the end of the first reply, under the 12 in the middle of the second, which ends on 21, under the 5 inside 15, under the 40 at the start of a reply that ends on 80, and under the 30 of the last reply. A green frame marks the last number of each reply: 12, 21, 15, 1,200, 0.5, 80, and 10; the reply that says it cannot work it out has none. Five grades of the grader that shipped are red, because they are not the grade of the person, and one grade of the rule is red: the reply that says 30 percent and then 3 in 10. In motion each reply drops into its row, each red line grows from its left, each green frame closes in on its number, each grade drops in, and rings close on the gold answers and the grades of the person, on each gold answer found, on the wrong grades and why they are wrong, on 1,200 and 0.5 read as numbers, on the reply that goes on to 10, and on the counts"
    />
  );
}
