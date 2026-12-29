import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './brierScoreModel.js';

// A column for each of twelve tickets, of which four were urgent, and a
// row for each of three models that give every ticket a probability that
// it is urgent. Under each probability stands a square whose side is the
// distance of that probability from what happened, so that its area is
// what the ticket costs the model. At the right the three scores of each
// model appear one after another: accuracy, which cannot tell the bold
// model from the careful one; the calibration error, by which the model
// that says 0.30 for every ticket was picked as shipped, in red; and the
// Brier score, the mean of the squares, which picks the careful model, in
// green. Amber shows the skill of the practice variation. Played at a
// reading pace. The model (brierScoreModel.js) is a JavaScript port of
// solution.py and really computes in the browser; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function BrierScoreViz() {
  const data = useMemo(() => JSON.parse(ticketsJson), []);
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
      ariaLabel="Twelve tickets, of which four were urgent, and three models that give every ticket a probability that it is urgent. The flat model says 0.30 for every ticket. The bold model says 0.99 for four tickets and 0.01 for the others. The careful model says 0.80 for the same four tickets, 0.40 for two that it is unsure of, and 0.05 for the others. The bold and the careful model make the same calls and are right for 10 of 12 tickets, 83.3 percent, and the flat model is right for 8. The calibration error is 0.033 for the flat model, 0.157 for the bold one and 0.058 for the careful one, so what shipped picked the flat model. Under each probability a square shows what the ticket costs the model: the square of the distance of the probability from what happened. For ticket 12, which was urgent, the flat model pays 0.49, the bold model 0.98 and the careful model 0.36. The Brier score is the mean of the squares: 0.223 for the flat model, 0.163 for the bold one and 0.108 for the careful one, and lower is better, so the rule picks the careful model. In the practice variation, skill is the share of the Brier score of saying one third for every ticket that a model takes away: minus 0.005 for the flat model, 0.265 for the bold one and 0.514 for the careful one. In motion the squares of each row grow from their foot."
    />
  );
}
