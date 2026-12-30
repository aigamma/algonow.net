import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './groupSplitModel.js';

// The worked example's two splits, played at a reading pace on its own sixteen
// tickets, and after each rest on two further files of tickets
// (alternate-inputs.json), each traced by the Python suite. The model
// (groupSplitModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function GroupSplitViz() {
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
      ariaLabel="Sixteen support tickets from six customers, each drawn as a box marked with its customer, split into train and validation two ways. A shuffle of the tickets holds out four, and all four are from customers that also have tickets in train. A shuffle of the customers holds out two whole customers, four tickets, and no customer is on both sides. Each ticket flies from the file to its place in each split, and the tickets of a customer fly together into its group. After each rest it replays two further files: fourteen tickets from five customers, where what shipped holds out three and two of them leak, and the walk holds out two customers in a row; then fifteen tickets from four customers, where all four held out by what shipped leak, and the walk never fills validation, holding out three tickets of one customer"
    />
  );
}
