import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import arrivalsJson from '../python/fixtures/arrivals.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './loadSheddingModel.js';

// The worked example's twelve requests on one clock: when each is answered
// by the replica that shipped, which puts every request in line, and by the
// rule, which refuses a request at the door when its answer could not come
// in time, played at a reading pace. The model (loadSheddingModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function LoadSheddingViz() {
  const data = useMemo(() => JSON.parse(arrivalsJson), []);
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
      ariaLabel="Twelve requests arrive within six seconds, and two rows of blocks on a clock of seconds show when the replica answers them. As shipped there are twelve blocks of two seconds each, one after another until 24 seconds: the first three are answered in time, and the other nine after their caller left. With the rule there are five blocks, for requests 1, 2, 3, 7, and 11, which end at 10 seconds; requests 4, 5, 6, 8, 9, 10, and 12 are refused at the door, and the replica is free from 10 seconds on. In motion, a hand sweeps the clock as the arrivals drop in and as the answers fill, the caller of request 4 waits until 6.5 seconds and leaves before its answer, a ring closes on the nine late answers, a box walks the arrivals at the door while each kept answer grows and each refused number flies into the list, rings close on the answers to 7 and 11, the free seconds are outlined, and each refused caller's hint grows from its arrival to the moment it should come back"
    />
  );
}
