import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import rowsJson from '../python/fixtures/rows.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './classNamesModel.js';

// Four rows that a teacher wrote, each as a band: at the left the text of
// the ticket, at the right a place for each of the five classes of the
// training code, with the names that the row has above its shares, drawn as
// bars. In red, as shipped, the shares are read by place: the 0.90 that a
// row has for shipping stands under returns, and the 0.85 that another row
// has for account stands under billing. In green, the rule: each bar slides
// to the class of its name. Amber shows the practice variation, a row that
// still has an old name of a class. Played at a reading pace. The model
// (classNamesModel.js) is a JavaScript port of solution.py and really reads
// the rows both ways in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function ClassNamesViz() {
  const data = useMemo(() => JSON.parse(rowsJson), []);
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
      ariaLabel="Four rows that a teacher wrote for support tickets, each with the names of its classes and a share for each name, and the five classes of the training code in sorted order: account, billing, other, returns and shipping. Two rows were written before the class returns was added and have four shares; one has the five classes in the order of the training code; one has them in another order. As shipped the training code takes the shares by place. The row where is my parcel, with 0.90 for shipping, then teaches returns with 0.90, and the row I cannot log in, with 0.85 for account, teaches billing with 0.85. The two other rows teach what the teacher named, and every row still adds up to 1.00. With the rule each share is taken by its name: the parcel teaches shipping with 0.90, the charge billing with 0.90, the shoes returns with 0.80, and the login account with 0.85. In the practice variation a fifth row still says misc for the class other. As shipped it is refused, and with the answer, which reads an old name under its new one, it teaches other with 0.70. In motion, the rows fade and rise into their bands one after another, their shares growing, and a white ring closes around the classes of the training code; read by place, red grows over the shares of each row, what it teaches rises in, and white rings close around what the four rows teach, in order; red marks rise in beside the parcel and the login, red rings close around what they teach as shipped and white rings around shipping and account, the names that the teacher gave their largest shares, and the result as shipped rises in with a white ring around 1.00, the lowest sum; with the rule each share slides with an ease to the class of its name, and once the shares of a row have arrived, what it teaches rises in and a green ring closes around it; the result of the rule rises in, a red ring closes around 2 of 4 in the result as shipped, and then a green ring around 4 of 4; and in the practice variation its two lines rise in, an amber ring closes around misc for other, a red ring around refused, and a green ring around other 0.70, and its result rises in."
    />
  );
}
