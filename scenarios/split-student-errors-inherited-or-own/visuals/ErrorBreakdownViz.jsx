import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import rowsJson from '../python/fixtures/rows.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './errorBreakdownModel.js';

// The worked example's breakdown, played at a reading pace on its own twenty
// tickets, and after each rest on two further test sets
// (alternate-inputs.json), each traced by the Python suite. The model
// (errorBreakdownModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function ErrorBreakdownViz() {
  const instances = useMemo(() => [JSON.parse(rowsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twenty test tickets in columns, each with its label, the teacher's answer, and the student's answer. The teacher is right on 75 percent and the student on 70 percent. Of the student's six errors, three repeat the teacher's wrong answer, one more is on a ticket the teacher also gets wrong, and two are the student's own. On thirteen tickets both are right, and on one the student is right where the teacher is wrong. Each ticket's colored mark flies down into the bar of its outcome, which grows by one as it lands. After each rest it replays two further test sets: eighteen tickets of an airline desk, where the teacher is right on 67 percent and the student on 61, and all three inherited errors are seat tickets, with two errors of the student's own; then fifteen tickets of a bank, where the teacher is right on 60 percent and the student on 47, and all four inherited errors are fee tickets, with three of the student's own"
    />
  );
}
