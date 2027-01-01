import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './timeSplitModel.js';

// The worked example's twenty tickets and the two ways to hold some of them
// back, the shuffle that shipped and the split at a day, played at a reading
// pace. The model (timeSplitModel.js) runs the same functions as solution.py
// and lays the steps on a timeline. After each rest it plays two further sets
// of tickets (alternate-inputs.json), each traced by the Python suite. The
// shared driver handles the canvas, the caption, the step buttons, and the
// change of input.
export default function TimeSplitViz() {
  const instances = useMemo(() => [JSON.parse(ticketsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="Three rows of twenty tiles, one for each ticket, in order of time over four weeks. The first row has the tickets t01 to t20, and the three tickets of a new topic, passkey, in the last week. The second row is the split that shipped, a shuffle: the evaluation tickets are t04, t08, t10, t13, and t16, spread over all four weeks, and each of them is marked as older than the newest training ticket. The third row is the split by time, with a line before 2026-03-23: the fifteen tickets before it are for training, and the last five, t16 to t20, are for evaluation. As shipped, the tickets land in the order the shuffle drew them, the five held back last; a line then runs back in time from the newest training ticket, and an outline grows around every evaluation ticket it passes. By time, the same check passes none. After each rest the figure replays two further sets of tickets. First, a bank's support queue over four weeks of May, a1 to d5, where a new topic, outage, begins on the Tuesday of the last week, with the tickets d2, d3, and d5. The shuffle that shipped holds back half of them, c5, a5, c1, c3, d2, b1, c2, d4, a3, and a2, all ten older than the newest training ticket, and d2, the first outage ticket, is graded by a router that learned from d3 and d5. By time, evaluation starts on 2026-05-18 and holds the last ten tickets, c1 to d5, and outage is a topic that training has not seen. In its practice a share of 0.6 of 10 tickets starts evaluation on 2026-06-04, and training gets 5 tickets. Then a developer platform's queue from the last week of June into July, h01 to h20, where a new topic, webhook, begins on the Monday of the last week, with the tickets h16, h17, h19, and h20. As shipped, h16, h10, h18, h15, and h05 are held back, all five older than the newest training ticket, and h16, the first webhook ticket, is graded by a router that learned from h17, h19, and h20. By time, evaluation starts on 2026-07-13 and holds h16 to h20. In its practice a share of 0.5 of 8 tickets starts evaluation on 2026-07-21, and training gets 2 tickets"
    />
  );
}
