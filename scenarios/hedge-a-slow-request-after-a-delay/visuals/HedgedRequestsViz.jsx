import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import callsJson from '../python/fixtures/calls.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './hedgedRequestsModel.js';

// The worked example's twenty calls on one clock: how long each first attempt
// takes, what the timeout that shipped does with the two slow ones, and what
// a second attempt after a delay does, played at a reading pace. The model
// (hedgedRequestsModel.js) runs the same functions as solution.py and lays
// the steps on a timeline. After each rest it plays two further sets of
// calls (alternate-inputs.json), each traced by the Python suite. The shared
// driver handles the canvas, the caption, the step buttons, and the change of
// input.
export default function HedgedRequestsViz() {
  const instances = useMemo(() => [JSON.parse(callsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twenty calls as bars on one clock of seconds. Eighteen first attempts end within 0.44 seconds. Call 7 takes 2.40 seconds and call 14 takes 5.20. As shipped, with a timeout of 3.00 seconds, call 7 is answered after 2.40 and call 14 after 3.41, with 21 attempts in all. With a second attempt after a delay of 0.44 seconds, call 7 is answered after 0.78 and call 14 after 0.85, with 22 attempts. The median is 0.35 seconds both ways. In motion, a green line sweeps out to the delay counting the first attempts that have answered, reply marks grow under rings, and each slow reply slides from where it came as shipped to where it comes with the rule. After each rest the figure replays two further sets of twenty calls. First, a retrieval service that asks one shard of a vector index for the nearest chunks of each query: eighteen first attempts end within 0.96 seconds, call 4 takes 2.85 and call 17 takes 5.05. As shipped, with a timeout of 3.50 seconds, call 4 is answered after 2.85 and call 17 after 4.24; with a second attempt after a delay of 0.96 seconds, call 4 is answered after 1.57 and call 17 after 1.70, and the median stays 0.72. Then a transcription service that sends each voice note to one replica of a speech model: eighteen first attempts end within 0.58 seconds, call 11 takes 2.20 and call 12 takes 4.80. As shipped, with a timeout of 2.50 seconds, call 11 is answered after 2.20 and call 12 after 2.97; with a second attempt after a delay of 0.58 seconds, call 11 is answered after 0.91 and call 12 after 1.05, and the median stays 0.39"
    />
  );
}
