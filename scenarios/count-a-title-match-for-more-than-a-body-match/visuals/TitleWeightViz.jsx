import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pagesJson from '../python/fixtures/pages.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './titleWeightModel.js';

// A row for each of six help pages, and the query refund policy. On the
// left, in red, what shipped: the title once in the text of a page. For
// each page the matches, which are the words of the query in its text,
// against the words of the text, then a bar for its BM25 score. The short
// note about orders has the longest bar. On the right, in green, the rule:
// the title five times in the text. The matches of the page with the title
// grow from 4 in 61 words to 12 in 69, and its bar is now the longest. Three
// lines say why each page is first and what lighter weights do. Amber shows
// the practice variation. Played at a reading pace. The model
// (titleWeightModel.js) is a JavaScript port of solution.py and really
// scores the pages in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function TitleWeightViz() {
  const data = useMemo(() => JSON.parse(pagesJson), []);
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
      ariaLabel="Six help pages and the query refund policy. As shipped each page is one text, its title and then its body, and BM25 gives that text one score. The page called Refund policy has the words of the query 4 times in 61 words and scores 1.33. A short note called Order status has them 3 times in 15 words and scores 1.89, so the note comes first. With the rule the title is written into the text five times. Refund policy then has 12 matches in 69 words and scores 2.22, and Order status has 3 in 23 words and scores 1.82, so the page with the title comes first. A page called Privacy policy, with half the title, scores 1.25 and stays below the note. With a weight of 2 the note would still be first, and from 3 on the page with the title is. In the practice variation the pages have a third field, tags, and each field has a weight: a page whose tags have the word refund is last of seven as shipped, and fourth when every field with a weight is written into the text. In motion, the rows rise in one after another, the bars grow, and the scores and each word first rise in; red rings close on the matches and scores of the two pages and on the word first as shipped, and green rings on their matches and the word first with the rule."
    />
  );
}
