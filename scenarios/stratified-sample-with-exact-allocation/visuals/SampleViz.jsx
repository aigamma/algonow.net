import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sampleModel.js';

// The worked example's allocation and draw, played at a reading pace on its
// own twenty tickets. The model (sampleModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons. After each rest the figure
// shares and draws further sets of tickets (alternate-inputs.json), each
// traced by the lesson's Python in alternate-traces.json: twenty-one tickets
// in three classes where outage ties account for the last unit and loses it
// by name, then twenty-nine in five classes with one unit left over and two
// classes that get nothing.
export default function SampleViz() {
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
      ariaLabel="Twenty tickets in four rows by class: account five, billing eleven, outage three, security one. A plain random draw of six takes five billing tickets, one account ticket, and no outage ticket. The stratified sample first shares the six in proportion to size, two for account, three for billing, one for outage, and none for security, and then draws that many inside each class. The tickets drop into their rows, the plain draw outlines its tickets one after another, the table is written in one class at a time, each left-over unit drops down to its class, and the stratified sample turns its tickets green one after another. After each rest it shares further tickets: twenty-one in three classes with room for six, where billing's remainder of eighteen of twenty-one takes the first unit left over, account and outage tie at twelve, account takes the second by name, outage gets nothing, and the practice gives it one; then twenty-nine in five classes with room for eight, where the one unit left over goes to outage and login and security get nothing"
    />
  );
}
