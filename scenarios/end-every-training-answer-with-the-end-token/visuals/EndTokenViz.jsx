import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './endTokenModel.js';

// Six training rows, token by token, with a bar under every period. As
// shipped nothing follows the last period of a row, and a reply goes on
// until the limit cuts it off. Then the rule writes the end token after
// every row, and the same reply stops by itself. Under that a table of the
// five replies both ways, and one reply of the practice variation. Played at
// a reading pace. The model (endTokenModel.js) is a JavaScript port of
// solution.py and really builds the table and the replies in the browser;
// the shared driver handles the canvas, the caption, and the step buttons.
export default function EndTokenViz() {
  const data = useMemo(() => JSON.parse(answersJson), []);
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
      ariaLabel="A picture of six training rows for a model, each an answer written token by token, with a bar under every period. As shipped no row has anything after its last period, and a note says that after a period the rows only ever have the word choose, 2 times. A reply that begins with reset is written token by token: reset your password on the sign in page, a period, and then choose update card again and again, until it is cut off at 16 tokens. Then the rule writes the end token after every row, and the note says that a period is now followed by the end token 6 times and by choose 2 times. The same reply is written again and stops by itself after 9 tokens. A table shows five replies: all are cut off at 16 tokens as shipped, and all stop with the rule, after 5 to 9 tokens. A last line shows the practice variation: a model that saw one end token for a whole conversation answers and then writes the next question of the user. In motion, each row, token, and cell drops into its place as it fades in, the bars under the periods grow from their left, every line of results rises in, and rings close on the places that make each point, red for what shipped, green for the rule, and amber for the practice, and then fade"
    />
  );
}
