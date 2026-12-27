import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import comparisonJson from '../python/fixtures/comparison.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './comparisonSizeModel.js';

// A pilot of forty questions as a grid of squares, bright where only one of
// the two prompts was right. Under it, the comparison that shipped as a dot
// on a scale of points, and its range as a bar that reaches across zero. On
// the right, a chart of the smallest difference that each number of
// questions can show, with a line at the difference that matters and a mark
// where the curve meets it; then the comparison run again on that many
// questions, with a range that is clear of zero. Played at a reading pace.
// The model (comparisonSizeModel.js) is a JavaScript port of solution.py and
// really counts the pilot and works out the ranges in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function ComparisonSizeViz() {
  const data = useMemo(() => JSON.parse(comparisonJson), []);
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
      ariaLabel="A picture of how many questions a comparison of two prompts needs. A pilot of forty questions is drawn as a grid of squares, bright where only one of the two prompts was right: eight of forty, twenty percent. Under it, on a scale of points, the comparison that shipped: on 200 questions the new prompt was ahead by 3, which is 1.5 points, and the range in which the true difference could well lie runs from minus 4.6 to 7.6 points. It holds zero, so the comparison cannot tell, though as shipped the new prompt was called better. On the right a curve gives the smallest difference that a comparison can show: 8.7 points with 200 questions, falling to 2.2 points with 3,200. A dotted line marks the difference that matters, 3 points, and the curve meets it at 1,735 questions. Run again on 1,735 questions, the new prompt is ahead by 56, which is 3.2 points, with a range from 1.1 to 5.4 points: clear of zero, so the new prompt is better. A second curve, for two prompts that answer different questions, lies higher and meets 3 points at 2,623 questions for each prompt"
    />
  );
}
