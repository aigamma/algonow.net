import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import configsJson from '../python/fixtures/configs.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './paretoFrontModel.js';

// The worked example's eight configurations as points by cost and accuracy,
// the front of the ones that no other one beats, and the two choices, played
// at a reading pace. The model (paretoFrontModel.js) runs the same functions
// as solution.py and lays the steps on a timeline. After each rest it plays
// two further sets of configurations (alternate-inputs.json), each traced by
// the Python suite. The shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function ParetoFrontViz() {
  const instances = useMemo(() => [JSON.parse(configsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A plot of eight configurations, with the cost for a thousand requests to the right and the accuracy upward. Six of them form a front that rises with the cost: small, small-rag, small-rag-8k, medium, medium-rag, and large-rag. Two are marked as beaten on both counts by medium-rag: medium-rag-8k and large. A ring marks the configuration that was taken as shipped, large-rag, the most accurate one at 6.10. Another ring marks medium-rag, the cheapest configuration on the front that reaches an accuracy of 85, at 1.90. The points rise into place, the cheapest first, a line sweeps down to the most accurate one, and a dot walks the front until it reaches the target. After each rest the figure replays two further sets of eight configurations. First, a coding assistant that answers questions about a company's code: mini, mini-grep, base-grep, base-index, xl-grep, and xl-index form the front, and base-think and xl are beaten on both counts by base-index. As shipped the most accurate one was taken, xl-index, 85.3 at 6.20; the cheapest configuration on the front that reaches 82.0 is base-index, 83.1 at 1.70, 2.2 points less for 4.50 less a thousand requests; and with the seconds of a reply counted, xl is back on the front. Then a bank's assistant that sends each email to the team that handles it: tiny, tiny-shots, small-shots, small-tuned, mid-tuned, and big-tuned form the front, and mid and big are beaten on both counts by small-shots. As shipped big-tuned was taken, 84.6 at 5.30; the cheapest on the front that reaches 82.5 is mid-tuned, 83.0 at 2.60, 1.6 points less for 2.70 less; and with the seconds counted, mid is back on the front"
    />
  );
}
