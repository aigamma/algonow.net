import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import countsJson from '../python/fixtures/counts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sameWeekdayModel.js';

// Six weeks of daily counts of support tickets as bars, a week after a
// week. In red, as shipped, a day is held against the day before: a red
// mark comes under every Saturday, and the Monday that lost half its
// tickets gets none. In green, the rule holds a day against the median of
// the last five days of its own weekday: the five Mondays before light up,
// a line shows what they make the rule expect and a broken line its limit,
// and the Monday stands under it. A Saturday held the same way is no
// alert. Amber shows the practice variation, a Thursday that was loaded
// twice. Played at a reading pace. The model (sameWeekdayModel.js) is a
// JavaScript port of solution.py and really runs both checks in the
// browser; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function SameWeekdayViz() {
  const data = useMemo(() => JSON.parse(countsJson), []);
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
      ariaLabel="Six weeks of daily counts of support tickets, from Monday the fifth of January 2026 on, drawn as bars: more than 900 tickets on each working day and fewer than 400 on each Saturday and Sunday. On the last Monday, the ninth of February, the pipeline lost half the tickets, and the count is 582. As shipped a day is held against the day before, and fewer than 70 in 100 of it is an alert. That check fires on 6 of the 42 days, every one a Saturday, and the Monday goes through, since 582 is 190 in 100 of the 305 tickets of the Sunday before it. With the rule a day is held against the median of the last five days of its own weekday. The five Mondays before have 1128, 1136, 1142, 1147 and 1119 tickets, the median is 1136, and 582 is 51 in 100 of that: an alert. The last Saturday has 380 tickets where 382 are expected, 99 in 100, and is no alert. In the practice variation the file of the last Thursday was loaded twice: 2062 tickets where 1015 are expected, 203 in 100. As shipped the check lets that through, and the answer, which calls a count over 140 in 100 off as well, fires on the Monday and on the Thursday. In motion, each bar grows from the line it stands on as the letter of its weekday rises in, each red mark grows from its middle, the days that the rule looks at grow lit one after another, each line is drawn from its left, and rings close on the place under the Monday where no red mark comes, on its green mark, on the red mark of the last Saturday, and on the Thursday of the practice variation."
    />
  );
}
