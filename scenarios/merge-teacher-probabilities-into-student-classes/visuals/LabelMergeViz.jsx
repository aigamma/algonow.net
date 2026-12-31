import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelMergeModel.js';

// The worked example's merge, played at a reading pace on its own four
// tickets, and after each rest on two further inputs (alternate-inputs.json),
// each traced by the Python suite. The model (labelMergeModel.js) runs the
// same functions as solution.py and lays the steps on a timeline; the shared
// driver handles the canvas, the caption, the step buttons, and the change of
// input.
export default function LabelMergeViz() {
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
      ariaLabel="Nine bars show the teacher's probabilities for one ticket, three intents for each of the student's classes: billing, access, and bug. The three billing intents hold 0.22, 0.20, and 0.18, and the largest single bar is the password intent of access, with 0.30. Added up, the student's probabilities are billing 0.60, access 0.33, and bug 0.07. As shipped, from the largest intent of each class, they were billing 0.39, access 0.54, and bug 0.07, which teaches the wrong class. A table of four tickets shows that what shipped teaches the wrong class for two of them. In motion, the nine bars grow one after another, amber outlines close in on the largest bar of each class, green rings close on each bar as its class is added up while the sums drop in, rings mark the two answers and the largest piece of each class, the tickets rise in with red rings on the two wrong classes, and rings mark the random count and the two steps of the practice. After each rest it replays two further inputs: a food delivery app, whose first ticket, about food that came late with two items missing, spreads 0.59 over three delivery intents while its single largest intent, 0.29, is a refund, so that what shipped teaches payment, 0.53, the wrong class for one of four tickets, and changes the top class of 208 of 1,000 random teacher outputs; then a bank, whose first ticket, about an unknown fee and a stuck transfer, spreads 0.58 over three transfer intents while its single largest intent, 0.28, is fraud, so that what shipped teaches security, 0.53, the wrong class for two of four tickets, and changes the top class of 887 of 5,000 random teacher outputs"
    />
  );
}
