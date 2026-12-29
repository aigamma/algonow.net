import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import messagesJson from '../python/fixtures/messages.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pauseSessionsModel.js';

// Twelve messages of two users as two rows of boxes, each box with its time,
// and between two boxes the minutes that passed. A line over the boxes marks
// a session by clock hour, and a line under them a session by pause, so the
// picture shows where the full hour cuts a conversation in two and where a
// pause ends one, played at a reading pace. The model (pauseSessionsModel.js)
// runs the same functions as solution.py and lays the steps on a timeline;
// the shared driver handles the canvas, the caption, and the step buttons.
export default function PauseSessionsViz() {
  const data = useMemo(() => JSON.parse(messagesJson), []);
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
      ariaLabel="Two rows of boxes, eight messages of the user ana and four of the user ben, each box with its clock time and under it the conversation that a person put it in: refund, login, and invoice for ana, export and quota for ben. Between two boxes stands the number of minutes that passed: 7, 6, 3, 236, 7, 12, and 7 for ana, and 3, 379, and 4 for ben. Red lines over the boxes mark the six sessions by clock hour: they cut refund and export at ten o'clock, and they put login and invoice in one session. Green lines under the boxes mark the four sessions by pause: refund, export, and quota are whole, and login and invoice, twelve minutes apart, are one session. Amber lines mark the five sessions of the practice variation, in which New chat starts a session too. In motion, the boxes drop into their rows one after another, the first user first. The minutes drop in together, and rings close one after another on the minutes between two conversations: 236, 12, and 379. Each session line grows from its first box to its last. The full hour drops in over each cut, and red rings close on the two messages it parts in refund and in export, then on login and invoice in one session. Green rings close on 236 and 379 as they turn green, and at last on the twelve minutes that no pause tells apart. As each result rises in, rings close on the conversations that way keeps whole: quota by clock hour, and refund, export, and quota by pause. In the practice variation, New chat drops in over the messages that began with it, and an amber ring closes on the New chat that parts login and invoice"
    />
  );
}
