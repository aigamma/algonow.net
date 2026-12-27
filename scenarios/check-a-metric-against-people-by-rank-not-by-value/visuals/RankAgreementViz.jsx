import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import scoresJson from '../python/fixtures/scores.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './rankAgreementModel.js';

// Twelve summaries as dots in two pictures: at the left by their values (the
// score of the metric across, the points of the raters up), with the line
// that shipped; at the right by their ranks, with the line of the rule,
// played at a reading pace. The model (rankAgreementModel.js) is a JavaScript
// port of solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function RankAgreementViz() {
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
      ariaLabel="Two pictures of the same twelve summaries. At the left, each summary is a dot at its values: the score of the metric across, from 0 to 100, and the points of three raters up, from 3 to 15. Eleven dots lie in a cloud at scores from 58 to 90 and 10 to 14 points, and one, the empty summary s12, lies far out at a score of 4 and 3 points. A red line that fits the dots best runs from that one dot up to the cloud, and the correlation of the values is 0.82. At the right, each summary is a dot at its ranks: its rank by the metric across and its rank by the people up, both from 1 to 12. The dots are spread over the picture, five of them share the rank 6 by the people and three share the rank 10, the empty summary stands at rank 1 both ways, a green line that fits them best is nearly level, and the correlation of the ranks is 0.10"
    />
  );
}
