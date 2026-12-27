import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './optionOrderModel.js';

// One ticket asked four times: a grid with a row for every ask and a column
// for every place, and in each box the label that stands there with the
// share the teacher gives it. The first column always gets a little extra.
// To the right the shares of that ticket at their labels, from the one ask
// that shipped and as the mean of all four. Under both a table of the top
// label of every ticket, and the share of each place for the practice
// variation. Played at a reading pace. The model (optionOrderModel.js) is a
// JavaScript port of solution.py and really asks its stand-in teacher in the
// browser; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function OptionOrderViz() {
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
      ariaLabel="A picture of a teacher model that is asked to pick one of four labels for a ticket, and that leans a little to whatever option stands first. A grid shows ticket t2, which is about access, asked four times, with the labels turned by one place each time. In the first ask billing stands first and gets 0.45, and access gets 0.34. In the other asks access, bug, and other stand first in turn and get 0.64, 0.26, and 0.28. To the right, bars give the shares at their labels: from the one ask that shipped, billing 0.45 is the top label; as the mean of all four asks, access is the top label with 0.43, and billing has 0.27. A table of all eight tickets shows the top label as shipped, which is the gold label for 5 of 8 and billing for three tickets about something else, and the top label of the rule, which is the gold label for 8 of 8. A last row gives the share of each place over every rotation: 0.40 for the first place and 0.20 for each of the others"
    />
  );
}
