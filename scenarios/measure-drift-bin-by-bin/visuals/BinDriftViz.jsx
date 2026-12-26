import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import lengthsJson from '../python/fixtures/lengths.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './binDriftModel.js';

// The prompt lengths of the training data and of one live day on one axis of
// tokens: the two means, which lie side by side, and five bins with a bar for
// the share of each set, then what each bin adds to the population stability
// index, played at a reading pace. The model (binDriftModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function BinDriftViz() {
  const data = useMemo(() => JSON.parse(lengthsJson), []);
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
      ariaLabel="An axis of tokens from 0 to 500. Two marks for the mean length lie side by side on it: 220.4 tokens for the training prompts and 222.5 for the live prompts, 1.0 percent apart, with no alert at 10 percent. Below, five bins of 100 tokens each, with two bars in each bin. The training bars form a hill: 10, 30, 40, 15, and 5 percent. The live bars are high at both ends: 35, 15, 10, 10, and 30 percent. Under each bin a bar shows what it adds to the index: 0.313, 0.104, 0.416, 0.020, and 0.448, which add up to a population stability index of 1.301, an alert at 0.25"
    />
  );
}
