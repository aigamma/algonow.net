import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './oldAndNewModel.js';

// Twelve tickets in rows, six of an old product and six of a new one, each
// about billing or about shipping, and three columns for three models of
// words. In a column the score that the model gives a ticket is a bar from
// a line: to the right the ticket is read as billing, to the left as
// shipping, and the word wrong stands beside a ticket on the wrong side.
// The first model was trained on the old tickets. The second, in red, was
// trained further on the new tickets alone, and misreads two old tickets
// that hang on the word refund. The third, in green, was trained on a mix
// with an old ticket after every two new ones, and reads all twelve. Small
// boxes under each column show the examples of one round of its training.
// Amber shows the practice variation. Played at a reading pace. The model
// (oldAndNewModel.js) is a JavaScript port of solution.py and really
// trains in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function OldAndNewViz() {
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
      ariaLabel="Six old tickets and six tickets of a new product, each about billing or about shipping. In the old tickets the word refund stands in two tickets about billing, and in the new ones in four about shipping. A model of words that was trained on the old tickets reads all six of them rightly and two of the six new ones, and gives the word refund a weight of plus 1.48. As shipped it was trained further on the new tickets alone: it then reads all six new tickets, misreads the two old tickets refund my order and refund please as shipping, and the weight of refund is minus 0.68. With the rule one old ticket is mixed in after every two new ones, so a round has nine examples and not six: the model then reads all six old and all six new tickets, and the weight of refund is plus 0.13. In the practice variation there are twelve old tickets: as shipped every round mixes in the same three and the model misreads one old ticket, and taken in turn from round to round it reads all twelve. In motion each part comes into its place as it is counted, and rings close on what each step points at."
    />
  );
}
