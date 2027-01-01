import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import slicesJson from '../python/fixtures/slices.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './stricterBarModel.js';

// Eight slices of a test set, one line each, from the smallest chance on:
// the name, the questions that the new model lost and won, the chance of so
// many losses if nothing had changed, and a bar that is longer the smaller
// that chance is. In red, as shipped, every slice is held to 0.05 by
// itself: the bars of billing, login and account reach the red line. In
// green, the rule: each slice is held to 0.05 divided by eight, and only
// the bar of billing reaches the green line. Amber shows the practice
// variation, the slices taken in turn. Played at a reading pace. The model
// (stricterBarModel.js) is a JavaScript port of solution.py and really
// works the chances out in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function StricterBarViz() {
  const data = useMemo(() => JSON.parse(slicesJson), []);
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
      ariaLabel="Eight slices of a test set, each with the questions that the new model lost and won against the old one, and the chance of so many losses if nothing had changed. Billing: 15 lost, 2 won, chance 0.0012. Login: 12 lost, 2 won, chance 0.0065. Account: 9 lost, 2 won, chance 0.0327. Shipping: 9 lost, 3 won, chance 0.0730. Other: 6 lost, 5 won, chance 0.5000. Invoices: 7 lost, 7 won, chance 0.6047. Returns: 5 lost, 6 won, chance 0.7256. Refunds: 4 lost, 8 won, chance 0.9270. Each slice has a bar that is longer the smaller its chance is. As shipped every slice is held to 0.05 by itself, a red line, and three bars reach it: billing, login and account are flagged. With the rule each slice is held to 0.05 divided by 8, which is 0.00625, a green line farther out, and only the bar of billing reaches it: 1 of 8 slices is flagged. The bar of login ends just short of the green line. In the practice variation the slices are taken in turn: billing is held to 0.05 divided by 8, then login to 0.05 divided by 7, which it passes, and account to 0.05 divided by 6, which ends it. So billing and login are flagged in turn. In motion, the lines of the slices rise in one after another, the bars grow, the red line grows down and a red ring closes where each flagged bar crosses it, the green line slides out from the red one and a green ring closes on the bar of billing, the amber ticks drop into their places and a ring closes on the tick of account, and each text rises in as it comes."
    />
  );
}
