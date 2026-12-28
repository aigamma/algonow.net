import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sampleModel.js';

// The worked example's allocation and draw, played at a reading pace on its
// own twenty tickets. The model (sampleModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function SampleViz() {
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
      ariaLabel="Twenty tickets in four rows by class: account five, billing eleven, outage three, security one. A plain random draw of six takes five billing tickets, one account ticket, and no outage ticket. The stratified sample first shares the six in proportion to size, two for account, three for billing, one for outage, and none for security, and then draws that many inside each class. The tickets drop into their rows, the plain draw outlines its tickets one after another, the table is written in one class at a time, each left-over unit drops down to its class, and the stratified sample turns its tickets green one after another"
    />
  );
}
