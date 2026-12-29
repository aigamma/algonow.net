import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import streamJson from '../python/fixtures/stream.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './streamPlaceModel.js';

// Sixteen events as a row of boxes in four batches, and under it the store
// of two jobs: the one that shipped, which saves its place and then writes
// the batch, and the one of the rule, which writes first. Each job is killed
// after seven actions and started again; a box fills when its event is
// written, and a short line under the row is the place that is saved. Then a
// row of squares tries a kill at every moment, and a list shows the practice
// variation. Played at a reading pace. The model (streamPlaceModel.js) is a
// JavaScript port of solution.py and really runs both jobs in the browser;
// the shared driver handles the canvas, the caption, and the step buttons.
export default function StreamPlaceViz() {
  const data = useMemo(() => JSON.parse(streamJson), []);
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
      ariaLabel="A picture of a stream of sixteen events, drawn as a row of boxes in four batches, and of the store of two jobs that read it. The job that shipped saves its place first: the place says 4 and the first four events are written, then the place says 8 and one event is written, and the job is killed after 7 actions. Its next run starts at 8, so the events e6, e7, and e8 are never written: 13 of 16 events are in the store, and the place says 16. The job of the rule writes first: four events and the place 4, then two more events, and it is killed with the place still at 4. Its next run starts at 4 and writes e5 and e6 a second time, under their own keys: all 16 events are in the store, after 18 writes. A row of squares shows a kill at each of 19 moments: as shipped events are lost at 16 of them, and with the rule at none. A list for the practice variation holds e5 and e6 twice, 18 events for 16. In motion, each event that is written glides down from the stream into its store, the place glides to where each save puts it, each kill grows down through its row, and a ring closes on e6, e7, and e8, which the place as shipped is past but which were never written, on e5 and e6, which the rule wrote past its place, on each moment at which a kill as shipped loses nothing, and on each second copy in the list."
    />
  );
}
