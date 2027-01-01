import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import arrivalsJson from '../python/fixtures/arrivals.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './loadSheddingModel.js';

// The worked example's twelve requests on one clock: when each is answered
// by the replica that shipped, which puts every request in line, and by the
// rule, which refuses a request at the door when its answer could not come
// in time, played at a reading pace. The model (loadSheddingModel.js) runs
// the same functions as solution.py and lays the steps on a timeline. After
// each rest it plays two further sets of requests (alternate-inputs.json),
// each traced by the Python suite. The shared driver handles the canvas, the
// caption, the step buttons, and the change of input.
export default function LoadSheddingViz() {
  const instances = useMemo(() => [JSON.parse(arrivalsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve requests arrive within six seconds, and two rows of blocks on a clock of seconds show when the replica answers them. As shipped there are twelve blocks of two seconds each, one after another until 24 seconds: the first three are answered in time, and the other nine after their caller left. With the rule there are five blocks, for requests 1, 2, 3, 7, and 11, which end at 10 seconds; requests 4, 5, 6, 8, 9, 10, and 12 are refused at the door, and the replica is free from 10 seconds on. In motion, a hand sweeps the clock as the arrivals drop in and as the answers fill, the caller of request 4 waits until 6.5 seconds and leaves before its answer, a ring closes on the nine late answers, a box walks the arrivals at the door while each kept answer grows and each refused number flies into the list, rings close on the answers to 7 and 11, the free seconds are outlined, and each refused caller's hint grows from its arrival to the moment it should come back. After each rest the figure replays two further sets of twelve requests. First, a faster replica that needs 1.5 seconds for each, for callers who wait 4.0 seconds, with a request every half second: as shipped the first three are answered in time and the other nine after their caller left, until 18 seconds; with the rule requests 4, 6, 7, 9, 10, and 12 are refused at the door, the other six are answered in time, and the replica is free from 9 seconds on. Then the lesson's replica, for callers who wait 6.0 seconds, with requests that come as a trickle, then a burst of one every half second, then one every two seconds: as shipped the first four are answered in time and the other eight too late, even the last three, which come no faster than the replica answers, 13 seconds after they came; with the rule requests 5, 6, 8, and 9 are refused, the other eight are answered in time, the last three 5 seconds after they came, and the replica is free from 16 seconds on"
    />
  );
}
