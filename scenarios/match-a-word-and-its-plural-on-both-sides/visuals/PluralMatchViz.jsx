import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import searchJson from '../python/fixtures/search.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pluralMatchModel.js';

// Four help pages at the top, each with its words, and under them a line
// for each of four queries: what the search finds, and how many words of
// the query each page has. In red, as shipped, the words are compared as
// they are written: a query about a refund finds the page about a policy
// by the word for, and a query about deliveries finds nothing. In green,
// the rule: the plural endings are cut on both sides, the words of the
// pages and of the queries are shown again without them, and every query
// finds its page by two or three words. Amber shows the practice
// variation, the ending es after ss and after x. Played at a reading pace.
// The model (pluralMatchModel.js) is a JavaScript port of solution.py and
// really runs both searches in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function PluralMatchViz() {
  const data = useMemo(() => JSON.parse(searchJson), []);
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
      ariaLabel="Four help pages with a short text each: refunds, how refunds are paid back to your card; policy, our policy for a late delivery; invoice, download an invoice for an order; and address, change the address on your account. And four queries, each for one of the pages, which write a plural where the page has the singular or the other way round. As shipped the search compares the words as they are written. The query refund for my cards finds the page policy by 1 word, the word for. The query deliveries and policies finds nothing. The query invoices for orders finds the page policy by 1 word, the word for, which its own page has too. The query addresses on accounts finds its page address by 1 word. So the right page is found for 1 of 4 queries. With the rule the plural endings are cut on both sides: refunds becomes refund, cards becomes card, deliveries becomes delivery, and policies becomes policy. Then the first query finds the page refunds by 2 words, the second policy by 2 words, the third invoice by 3 words, and the fourth address by 2 words: the right page for 4 of 4. In the practice variation the word addresses gives addresse as shipped and address with the answer, which cuts the ending es after ss and after x, and the last query finds its page by 3 words. In motion each page comes in turn, its name and then its words rising into place one word after another; each query rises in, then the count of each page, then the small box grows and what the query finds rises in; the thin lines grow from the left; the words with the rule rise in the same way; the result lines rise in; and rings close on the words of the first page, on what each query finds, on the count of each right page, on refund and refunds, on the counts of queries that find their page each way, and on the practice variation."
    />
  );
}
