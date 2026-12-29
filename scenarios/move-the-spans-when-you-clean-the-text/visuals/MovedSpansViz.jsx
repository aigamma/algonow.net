import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketJson from '../python/fixtures/ticket.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './movedSpansModel.js';

// Three rows of characters, each character in its own cell. The first row
// is a ticket as it came, 72 characters with untidy blanks, and three
// spans under it: the order number, the name and the address. Dark boxes
// mark the six blanks that cleaning takes out. The second row, in red, is
// the cleaned text with the spans where they were: the order number is
// still marked, and the lines of the name and the address now lie under
// other characters. The third row, in green, is the cleaned text with the
// spans moved by the count of kept characters before them. Two lines give
// the places that were kept and the counts. Amber shows the practice
// variation. Played at a reading pace. The model (movedSpansModel.js) is
// a JavaScript port of solution.py and really cleans the ticket in the
// browser; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function MovedSpansViz() {
  const data = useMemo(() => JSON.parse(ticketJson), []);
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
      ariaLabel="A ticket of 72 characters as it came, with three marked spans: the order number A-5512 at places 6 to 12, the name Ana Ruiz at 34 to 42, and the address 12 Mill Lane at 48 to 60. Cleaning makes one space of every run of blanks and takes out 6 characters, so the cleaned text has 66. As shipped the spans stay where they were: the order number is still marked, the span of the name now marks na Ruiz with a comma, and the span of the address marks ll Lane. Tha. No line failed. With the rule the place of every kept character is written down: 0 to 21, 23 to 43, 48 to 61 and 63 to 71. Before place 34 stand 33 kept characters and before place 48 stand 43, so the name moves to 33 to 41 and the address to 43 to 55, and all three spans mark their text again. In the practice variation the ticket came with four characters that cannot be seen; left out, with every place still that of the ticket as it came, the spans mark A-5512, Ana Ruiz and 12 Mill Lane. In motion the characters of a cleaned text slide in from their cells in the ticket, the green spans slide to their words, and rings close on what the spans mark."
    />
  );
}
