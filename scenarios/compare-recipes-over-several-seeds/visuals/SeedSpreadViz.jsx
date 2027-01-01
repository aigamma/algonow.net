import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import runsJson from '../python/fixtures/runs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './seedSpreadModel.js';

// The runs of three recipes as dots on an axis of right answers, and under
// them every split of ten runs into two groups of five as bars: where the two
// recipes themselves stand among the splits, played at a reading pace. The
// model (seedSpreadModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function SeedSpreadViz() {
  const data = useMemo(() => JSON.parse(runsJson), []);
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
      ariaLabel="Three rows of five dots on an axis from 78 to 83.5 percent: the runs of the recipes old, new, and wide, each dot with its seed. The dots of old and new lie across each other, with means of 79.80 and 80.30, and the two runs of the seed 0 stand in red rings, 1.4 points apart. The dots of wide are all to the right of the dots of old. Under them two bar charts give the 252 splits of ten runs into two groups of five by the difference of the groups. For old against new, 96 splits are at least 0.50 points apart, a chance of 0.381. For old against wide, only 2 are as far apart as 2.42 points, a chance of 0.008. In motion, the runs rise into their rows with their seeds, the red rings of the two runs that shipped close in as the line between them grows, the means, the counts and the lines at the bottom rise in, and the bars and the lines of each recipe grow; white rings close around the two runs of the seed 1, on the two means, around the lowest and the highest run of old, around the heading and count of old and new and around the two white bars of wide, and at the end a white ring closes around that heading and count again and a green ring around those of old and wide."
    />
  );
}
