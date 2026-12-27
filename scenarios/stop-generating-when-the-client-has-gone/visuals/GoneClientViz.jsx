import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './goneClientModel.js';

// Eight answers, a row for each, with a mark where the client leaves. As
// shipped every bar grows to the end of its answer, and what lies after the
// mark is red: tokens made for nobody. With the rule a second bar under the
// first stops at the look that finds the client gone, and one answer is
// never started. Under the rows the one model slot, with all answers end to
// end both ways, and one call of the practice variation. Played at a reading
// pace. The model (goneClientModel.js) is a JavaScript port of solution.py
// and really counts the tokens in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function GoneClientViz() {
  const data = useMemo(() => JSON.parse(requestsJson), []);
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
      ariaLabel="A picture of eight streamed answers on one model slot. Each row is an answer, drawn token by token, with a mark where its client leaves: four clients stay, three leave while they read, and one left while its request waited. As shipped every bar grows to the end of its answer, and the part after the mark is red: 605 of 1140 tokens were made after the client had left. With the rule a second bar under the first stops at the first look after the client has left; for r2, whose client leaves after 30 tokens, the looks at 0, 8, 16, and 24 find it there and the look at 32 finds it gone. With the rule 544 tokens are made and 9 are unread, and nothing is made for the client that left while it waited. Two long bars show the one slot: as shipped the last request starts after 1040 tokens of work, and with the rule after 444. A last row shows one call with two callers, which runs to 200 tokens while one of them stays"
    />
  );
}
