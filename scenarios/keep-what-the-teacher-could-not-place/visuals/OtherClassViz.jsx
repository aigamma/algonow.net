import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import answersJson from '../python/fixtures/answers.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './otherClassModel.js';

// On the left eleven old tickets with what a teacher model answered for
// each: seven answers name a queue, billing or shipping, and four name
// none, each in other words. A column in red shows what shipped did with
// each row: kept, or dropped. A column in green shows the label that the
// rule gives it: the queue, or the one label other. On the right four new
// tickets with what each student says: the one that shipped sends all four
// to a queue, and the one of the rule says other for the ticket about a job
// and for the one from an agency. Two lines give the rows that each student
// learns from. Amber shows the practice variation. Played at a reading
// pace. The model (otherClassModel.js) is a JavaScript port of solution.py
// and really trains both students in the browser; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function OtherClassViz() {
  const data = useMemo(() => JSON.parse(answersJson), []);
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
      ariaLabel="Eleven old tickets with the answers of a teacher model that was told to name a queue. Four answers name billing and three name shipping. Four name no queue: none, N/A, none of these, and not sure. As shipped those four rows are dropped, and the student learns from seven rows and has two answers to give. Four new tickets come: for a ticket about an invoice it says billing, for one about a parcel shipping, and for a ticket about a job and one from an agency it says shipping too, since a queue is all that it can say. With the rule every row is kept and the four get the label other, so the student learns from eleven rows and has three answers. It says billing and shipping for the first two tickets as before, and other for the ticket about a job and for the one from an agency, which go to a person. In the practice variation the teacher writes the name of a queue untidily four times in twelve answers: as shipped nine rows have the label other, and with the names read, five. In motion each row drops into its place; under the rule each label glides along its row from what the teacher said; and rings close on the answers that name no queue, the rows that are dropped, the old tickets that the first student never saw, the new tickets that still get a queue, each label other, and the counts of each result."
    />
  );
}
