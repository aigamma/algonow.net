import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import conversationJson from '../python/fixtures/conversation.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './followUpModel.js';

// A row for each of the eight pages, and one question of the conversation
// at a time. A bar shows how many words a page shares with the question,
// and, with the rule, a green part shows half of the words it shares
// with the question before. The two best pages are numbered, and the
// page that answers the question is marked. Played at a reading pace.
// The model (followUpModel.js) is a JavaScript port of solution.py and
// really searches the pages in the browser; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function FollowUpViz() {
  const data = useMemo(() => JSON.parse(conversationJson), []);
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
      ariaLabel="A picture with a row for each of eight help pages: schedule, export, report, calendar, plans, students, card, and archive. One question of a conversation is shown at a time, over the rows. A bar in a row shows how many words that page shares with the question. First the second question, Can I get them every month, is searched alone: the report and the calendar have three words each and are the two best pages, and the page about a schedule, which answers the question, has two and is marked as not found. Then the rule adds a green part to each bar, half of the words that the page shares with the question before: the page about a schedule grows to three and a half and comes first. The third question, on a new topic, keeps its two pages with the rule. The fourth question, another follow-up, finds the page for students only with the rule. Three lines at the bottom give the results: as shipped two of four questions find their page, with the rule four of four, and a last line gives the practice variation"
    />
  );
}
