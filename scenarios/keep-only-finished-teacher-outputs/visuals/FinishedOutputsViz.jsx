import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import outputsJson from '../python/fixtures/outputs.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './finishedOutputsModel.js';

// The worked example's seven teacher outputs, with the reason each ended, the
// end of its text, and the verdict of the two checks, played at a reading
// pace. The model (finishedOutputsModel.js) runs the same functions as
// solution.py and lays the steps on a timeline. After each rest it plays two
// further teacher runs (alternate-inputs.json), each traced by the Python
// suite. The shared driver handles the canvas, the caption, the step buttons,
// and the change of input.
export default function FinishedOutputsViz() {
  const instances = useMemo(() => [JSON.parse(outputsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A table of seven teacher outputs, each with the reason it ended, a bar for the tokens it wrote against a limit of 32, the end of its text, and a verdict. As shipped all seven were training targets. In this lesson t1, t3, and t4 are kept: they ended with the reason stop, and their text is a complete JSON object. t2 and t5 are dropped because they were cut off at the limit, t6 because its text is not a complete object although its reason is stop, and t7 because a filter stopped it. The tickets of the kept outputs have 45 words on average, and those of the outputs that were cut off have 196. In motion, the rows drop in, a box walks down the reasons and drops each output that did not end with stop as it reaches it, a line grows under each finished text as it is read, rings tally the verdicts, and the labels of the two bars of words ride their ends. After each rest the figure replays two further runs. A food delivery app's teacher, with a limit of 24 tokens, wrote six outputs: d2 and d5 are kept, d1 and d6 were cut off at the limit, d4 says stop but its text breaks off, and a filter stopped d3; the tickets of the outputs that were cut off have 151 words on average, and those of the kept outputs 41. An airline's teacher, with a limit of 40 tokens, wrote seven: a1, a4, and a6 are kept, a2 says stop but its text breaks off, a3 and a7 were cut off, and a filter stopped a5; 219 words on average against 48"
    />
  );
}
