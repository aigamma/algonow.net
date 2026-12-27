import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scoresJson from '../python/fixtures/scores.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './servingTemperatureModel.js';

// The shares of a softmax as bars: on the left one ticket, label by label,
// at a temperature of one and at the temperature of training, which
// flattens them; on the right six tickets, how sure the student is of each
// as shipped and with the rule, against the threshold. Played at a reading
// pace. The model (servingTemperatureModel.js) is a JavaScript port of
// solution.py and really computes the shares in the browser; the shared
// driver handles the canvas, the caption, and the step buttons.
export default function ServingTemperatureViz() {
  const data = useMemo(() => JSON.parse(scoresJson), []);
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
      ariaLabel="Two pictures of bars. The left one shows one support ticket and its three labels: with a plain softmax the label billing has a share of 0.99, and at the temperature of training, 4, the same scores give 0.66, 0.16, and 0.18. The right one shows six tickets, each with two bars for how sure the student is of its label, and a line at the threshold of 0.90. As shipped, at a temperature of 4, the bars reach 0.66, 0.55, 0.55, 0.55, 0.46, and 0.42, so none reaches the threshold and every ticket goes to the large model. With the rule, at a temperature of 1, they reach 0.99, 0.95, 0.92, 0.86, 0.60, and 0.54, so three tickets are answered alone. The labels are the same in both cases"
    />
  );
}
