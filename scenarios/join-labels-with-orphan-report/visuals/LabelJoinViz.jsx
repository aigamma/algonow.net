import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import tablesJson from '../python/fixtures/tables.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelJoinModel.js';

// The worked example's join, played at a reading pace on its own six tickets
// and eight label rows, then after each rest on two further pairs of tables.
// The model (labelJoinModel.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function LabelJoinViz() {
  const instances = useMemo(() => [JSON.parse(tablesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Six tickets on the left and eight label rows on the right, linked by id. Three tickets are joined, one of them labeled twice with the same label. One ticket has two labels that disagree and is held back. Two tickets have no label and two label rows have no ticket. What shipped joined four tickets, taking the later of the two disagreeing labels, and reported nothing. Every line is drawn out from where it starts, and the outline of a row with no partner grows from its middle. After each rest it replays further tables: six tickets and seven label rows, where one ticket is labeled once, ticket T23 has no label because its label row says t23, and what shipped took shipping for t21 over returns; then five tickets and eight label rows, where label row T42 points at ticket t42, two more label rows have no ticket, and what shipped took bug for t43 over outage"
    />
  );
}
