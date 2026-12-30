import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scriptsJson from '../python/fixtures/scripts.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './retryBackoffModel.js';

// The worked example's retry loop, played on its own three scripts along a
// time axis. The model (retryBackoffModel.js) runs the same loop as solution.py
// on the same scripts with simulated time and lays every attempt on a
// timeline; the shared driver handles the canvas, caption, and step buttons.
// After each rest the next run plays another three scripts with their own
// attempts, first wait and budget (python/fixtures/alternate-inputs.json, each
// traced by the Python tests from the same functions), then the lesson's own.
export default function RetryBackoffViz() {
  const instances = useMemo(() => [JSON.parse(scriptsJson), ...JSON.parse(alternatesJson).map((alternate) => alternate.input)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz width={W} height={H} stepMs={STEP_MS} instances={instances} drawScene={drawScene}
      ariaLabel="The retry loop from the worked example, running on its three scripted endpoints along a time axis, and on two further sets of scripts after each rest. In motion, the lanes drop in, the calls that shipped drop onto the same instant, the dot of each attempt grows where it starts while its wait bracket grows and its length rises in, rings mark the outcome that ends each script and then each lane, the budget line grows down the second lane, the cut reddens the wait that crosses it, and rings add up the waits against the budget" />
  );
}
