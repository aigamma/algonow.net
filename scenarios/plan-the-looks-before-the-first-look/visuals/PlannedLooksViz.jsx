import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import looksJson from '../python/fixtures/looks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './plannedLooksModel.js';

// A chart with a square for each of ten looks at a running comparison of
// two prompts, from left to right, as high as the prompts are apart in
// units of what chance alone does. A red line stands at 1.96, the bound
// for one look, and the third square is above it: as shipped the
// evaluation ended there. A green line stands at 2.81, the bound that ten
// looks share, and no square reaches it; the squares come down to 0.41 at
// the last look. Amber marks show the bounds of the practice variation.
// Played at a reading pace. The model (plannedLooksModel.js) is a
// JavaScript port of solution.py and really computes in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function PlannedLooksViz() {
  const data = useMemo(() => JSON.parse(looksJson), []);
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
      ariaLabel="A chart with ten squares, one for each look at a comparison of two prompts, after 50, 100, and so on up to 500 tickets. The height of a square says how far apart the prompts are, in units of what chance alone does: 1.15, 1.88, 2.12, 1.72, 1.41, 1.17, 0.97, 0.68, 0.54, and 0.41. A red line stands at 1.96, the bound for one look, and the third square, at 2.12, is above it and is drawn in red: as shipped the evaluation ended there and prompt B shipped. A green line stands at 2.81, the bound for each of ten looks that share one chance of a false alarm, and no square reaches it. The last square, after 500 tickets, is at 0.41. Ten amber marks show the bounds of the practice variation, which go down from 3.32 at the first look to 2.61 at the last. Three lines at the bottom give the results, and a last line gives the practice variation. In motion each square glides on from the look before it, so the third rises past the red line, and each amber mark moves from the shared bound to its own."
    />
  );
}
