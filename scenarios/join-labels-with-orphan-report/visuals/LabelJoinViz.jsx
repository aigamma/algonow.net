import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import tablesJson from '../python/fixtures/tables.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelJoinModel.js';

// The worked example's join, played at a reading pace on its own six tickets
// and eight label rows. The model (labelJoinModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function LabelJoinViz() {
  const data = useMemo(() => JSON.parse(tablesJson), []);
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
      ariaLabel="Six tickets on the left and eight label rows on the right, linked by id. Three tickets are joined, one of them labeled twice with the same label. One ticket has two labels that disagree and is held back. Two tickets have no label and two label rows have no ticket. What shipped joined four tickets, taking the later of the two disagreeing labels, and reported nothing. Every line is drawn out from where it starts, and the outline of a row with no partner grows from its middle"
    />
  );
}
