import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './cascadeModel.js';

// The worked example's sweep, played at a reading pace on its own ten audited
// requests. The model (cascadeModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure sweeps further
// audits (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: a student whose least confident answers are right and
// whose wrong ones are confident, where no threshold beats the teacher and a
// target of 0.99 is out of reach; then twelve requests where what shipped
// gains nothing, the accuracy dips, and the cascade beats the teacher again.
export default function CascadeViz() {
  const instances = useMemo(() => [JSON.parse(requestsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Ten audited requests placed by the student's confidence, each marked right or wrong for the student and for the teacher. A threshold line sweeps from left to right; requests at or below it are answered by the teacher. The accuracy of the cascade is plotted at every threshold: 0.60 with no escalation, 0.90 at a threshold of 0.70, 1.00 from 0.80 to 0.90, and 0.90 again when everything is escalated. The line glides from request to request, each request's outline moves to the teacher's square when the line reaches it, and each new dot of the curve travels from the one before it. After each rest it sweeps further audits: ten requests where the student's three least confident answers are right, so the first three escalations change nothing, the accuracy climbs to the teacher's own 0.90 and no further, and a target of 0.99 is out of reach because both models are wrong at 0.93; then twelve requests where what shipped hands the teacher two for no gain, the accuracy dips at 0.49, and the cascade reaches 0.92 against the teacher's 0.83 until 0.90 is escalated"
    />
  );
}
