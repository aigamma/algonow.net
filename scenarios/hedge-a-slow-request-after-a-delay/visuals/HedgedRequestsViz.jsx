import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import callsJson from '../python/fixtures/calls.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './hedgedRequestsModel.js';

// The worked example's twenty calls on one clock: how long each first attempt
// takes, what the timeout that shipped does with the two slow ones, and what
// a second attempt after a delay does, played at a reading pace. The model
// (hedgedRequestsModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function HedgedRequestsViz() {
  const data = useMemo(() => JSON.parse(callsJson), []);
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
      ariaLabel="Twenty calls as bars on one clock of seconds. Eighteen first attempts end within 0.44 seconds. Call 7 takes 2.40 seconds and call 14 takes 5.20. As shipped, with a timeout of 3.00 seconds, call 7 is answered after 2.40 and call 14 after 3.41, with 21 attempts in all. With a second attempt after a delay of 0.44 seconds, call 7 is answered after 0.78 and call 14 after 0.85, with 22 attempts. The median is 0.35 seconds both ways. In motion, a green line sweeps out to the delay counting the first attempts that have answered, reply marks grow under rings, and each slow reply slides from where it came as shipped to where it comes with the rule"
    />
  );
}
