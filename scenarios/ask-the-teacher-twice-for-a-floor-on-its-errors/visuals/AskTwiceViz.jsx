import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import askingsJson from '../python/fixtures/askings.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './askTwiceModel.js';

// Twenty columns, one for each ticket: the label of the first asking of
// the teacher, the label of the second asking, a mark under the two, and
// the label that was written by hand. The mark is red where the same label
// came twice, which shipped as right, and green where two labels differ,
// of which the rule says that one is wrong at the least. When the labels
// by hand come in, the cells of the wrong labels go dark. Three bars on
// one scale compare the share of wrong labels as the plan has it, at the
// least, and by hand. Played at a reading pace. The model (askTwiceModel.js)
// is a JavaScript port of solution.py and really counts in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function AskTwiceViz() {
  const data = useMemo(() => JSON.parse(askingsJson), []);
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
      ariaLabel="A picture with twenty columns, one for each ticket. Each column has the label of the first asking of the teacher, the label of the second asking, a mark under the two, and the label that was written by hand. The two askings give the same label for 17 tickets, which have a red mark: as shipped they were taken for right. They differ for tickets 6, 8, and 18, which have a green mark: of two labels that differ at least one is wrong. By hand, the cells of the wrong labels are dark: both labels of tickets 3, 10, 14, and 16, and one label of tickets 6, 8, and 18. A line names the pairs between which the teacher wavers, billing and refund twice and access and bug once, and a line says that 8 of the 11 wrong labels are in tickets with the same label twice. Three bars on one scale give the share of wrong labels: 15.0 percent as the plan has it, 7.5 percent at the least by the rule, and 27.5 percent by hand. Three lines at the bottom give the results, and a last line gives the practice variation. In motion, the columns drop in from the left, the marks grow out from their middles, a ring marks each of the three tickets that differ, rings mark the tickets of each pair as the line names them, the labels by hand drop in, a ring marks each of the four tickets with the same wrong label twice, and each bar grows from the left, the first and the last under a ring once whole"
    />
  );
}
