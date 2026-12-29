import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './fairTurnsModel.js';

// Eleven requests of three tenants on one axis of ticks, served first come
// first served and then by turns: a cell for each tick with the tenant whose
// request is served in it, and a line for each wait of the two small tenants,
// played at a reading pace. The model (fairTurnsModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function FairTurnsViz() {
  const data = useMemo(() => JSON.parse(requestsJson), []);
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
      ariaLabel="Two rows of eleven cells on one axis of ticks, 0 to 10. A cell holds the name of the tenant whose request is served in that tick. Above them the arrivals: eight requests of acme in the tick 0, one of bolt in the tick 1, one of core in the tick 2, and one more of bolt in the tick 4. First come, first served: acme in the ticks 0 to 7, then bolt, core, and bolt, with lines for their waits of 7, 7, and 6 ticks. By turns: acme, bolt, core, acme, bolt, and then acme six times; bolt and core do not wait, and the batch job of acme is done 3 ticks later. In motion, each wait grows from the tick its request arrives to the tick it is served, and a ring closes on each cell of bolt and core"
    />
  );
}
