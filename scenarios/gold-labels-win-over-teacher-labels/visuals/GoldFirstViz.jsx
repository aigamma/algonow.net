import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import labelsJson from '../python/fixtures/labels.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './goldFirstModel.js';

// The worked example's two sets of labels merged as shipped and with the
// rule, played at a reading pace. The model (goldFirstModel.js) runs the same
// functions as solution.py and lays the steps on a timeline. After each rest
// it plays two further sets of labels (alternate-inputs.json), each traced by
// the Python suite. The shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function GoldFirstViz() {
  const instances = useMemo(() => [JSON.parse(labelsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A table of eleven support tickets with the label a teacher model gave ten of them and the gold label people gave five of them, and two merged columns. As shipped, the gold labels are written first and the teacher's labels over them, so for t05 and t09, where the two differ, the teacher's label is what is left: refund where the gold label is chargeback, and billing where the gold label is refund. Three of five gold labels remain. With the rule, the teacher's labels are written first and the gold labels over them, so all five gold labels are in the table, each label with its source: five gold and six from the teacher. The two sources disagree on two of the four tickets that both labeled. Each label flies into the merged column along its row, and the pass that comes second lands on top. After each rest the figure replays two further sets of labels. An airline's ten support tickets, eight labeled by the teacher and six by hand: as shipped, for a03 and a07 the teacher's label is what is left, rebooking where the gold label is refund, and refund where the gold label is rebooking, so four of six gold labels remain, and with the rule all six are in the table. The two disagree on two of the four tickets that both labeled, and a02, a07 and a10 are held out, so the training table has seven tickets. A software company's eight tickets, seven labeled by the teacher and four by hand: as shipped, s03 and s06 keep the teacher's label bug where the gold labels are outage and feature, so two of four gold labels remain, and with the rule all four. The two disagree on two of the three tickets that both labeled, and s01 and s08 are held out, so the training table has six tickets"
    />
  );
}
