import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import namesJson from '../python/fixtures/names.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './textKeysModel.js';

// The worked example's twelve names, each with the group that the shipped key
// puts it in and the group after each of the three steps of the lesson's key,
// played at a reading pace. The model (textKeysModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function TextKeysViz() {
  const data = useMemo(() => JSON.parse(namesJson), []);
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
      ariaLabel="Twelve customer names as exported, written with every character outside the plain ones as its number, and four columns of group numbers. As shipped, the names fall into ten groups, and only one customer of five is in one group. After the first step of the key, one Unicode form, nine groups are left. After the second, with the case folded, seven. After the third, with spaces squeezed, five groups, one for each customer. Each column is written in from the top down, and beside it a line joins the names that share a key, joining more names at every step"
    />
  );
}
