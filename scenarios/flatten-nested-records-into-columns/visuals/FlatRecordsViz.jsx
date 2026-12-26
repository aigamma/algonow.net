import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './flatRecordsModel.js';

// The worked example's walk into a nested record, played at a reading pace on
// its own four records. The model (flatRecordsModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function FlatRecordsViz() {
  const data = useMemo(() => JSON.parse(recordsJson), []);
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
      ariaLabel="On the left, one log record as a tree: an id, a model, token counts under usage with cache counts one level deeper, and a list of two tool calls. On the right, a table turned on its side, with a line for each of twelve columns, such as usage.cache.read and tools.1.name, and the values of four records across. Each value of the record on the left lands in the column named by the way to it. Below, what shipped for the same record: four columns, two of which hold the text of a Python dictionary and a Python list. From the flat table, 2,337 input tokens can be added up, and the one request with an error is visible"
    />
  );
}
