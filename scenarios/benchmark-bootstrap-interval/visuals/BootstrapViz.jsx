import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import resultsJson from '../python/fixtures/results.json?raw';
import traceJson from '../python/fixtures/expected-trace.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './bootstrapModel.js';

// The worked example's paired bootstrap, played at a reading pace on its own
// twenty-five items. The model (bootstrapModel.js) rescores the shown resamples
// from the indices the Python file drew and recomputes the interval from the
// two hundred differences it produced; Python's seeded generator itself is not
// replayed in the browser, and the figure says so. The shared driver supplies
// the canvas loop, the live caption, the step buttons, and the
// ?viz-t=SECONDS#visual deep link. After each rest the next run plays another
// benchmark of twenty-five items (python/fixtures/alternate-inputs.json), whose
// drawn indices and differences the Python tests derive from the same
// functions, then the lesson's own.
export default function BootstrapViz() {
  const instances = useMemo(() => {
    const own = { input: JSON.parse(resultsJson), trace: JSON.parse(traceJson) };
    return [own, ...JSON.parse(alternatesJson)].map(({ input, trace: python }) => {
      const trace = buildTrace(input, { resamples: python.resamples, differences: python.differences });
      const timeline = buildTimeline(trace, input);
      return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, input, seconds) };
    });
  }, []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A paired bootstrap of the benchmark difference at a reading pace: twenty-five items resampled, the histogram of differences filling, and the ninety-five percent interval. In motion, each shown resample's tiles drop in as they are drawn and its bar grows under a ring, the zero line is drawn down and the interval bracket opens out to the percentiles, and the bars above zero are shaded one after another while the count climbs to 119. After each rest it plays two other benchmarks of twenty-five items, one whose gain the interval establishes"
    />
  );
}
