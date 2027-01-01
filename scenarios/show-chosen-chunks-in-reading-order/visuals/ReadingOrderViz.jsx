import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './readingOrderModel.js';

// Seven chunks of three pages with their scores for one question; the four
// with the highest score in the listing that shipped, best first; and the
// same four moved one after another into reading order, played at a reading
// pace. The model (readingOrderModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function ReadingOrderViz() {
  const data = useMemo(() => JSON.parse(chunksJson), []);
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
      ariaLabel="At the top, seven chunks of three pages as lines, each with its document, its place, its score, and its text: four of the guide, two of the questions page, and one of the pricing page. The three with the lowest scores are grey. Under them stand two listings of the four chosen chunks. At the left, as shipped, best first: guide 4 with 0.88, delete the data of the old workspace; guide 1 with 0.84, export the data of the old workspace; faq 2 with 0.80; and guide 3 with 0.79, import the file into the new workspace. The place 4 is red, because it stands before earlier steps. At the right, by the rule, in reading order: guide 1, guide 3, guide 4, and then faq 2, with the places of the guide in green. An amber line of text between guide 1 and guide 3 says that a part of the document is left out there. In motion, the chunks of the pages rise into their lines one after another and a white ring closes around the question; the words of the choice rise in and white rings close around the four chosen scores, best first; the listing as shipped rises in row by row, and rings close around the places of the guide in the order they are read, red around 4 and white around 1 and 3; each chunk moves into reading order with an ease, green rings close around the places 1, 3, and 4 of the guide, and then a white ring around the faq, which follows; the two lines of the results rise in, with a red ring around the order 4, 1, 3 and a green ring around 1, 3, 4; and in the practice variation the amber line of the gap rises in as the chunks after it move down, the practice line rises in, an amber ring closes around the gap, and white rings close around the places 1 and 3 on either side of it."
    />
  );
}
