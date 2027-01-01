import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import indexJson from '../python/fixtures/index.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './wholeCountsModel.js';

// A table of ten documents in two shards, billing and api, five in each.
// A row has the name of a document, the words of the query download
// invoice that it has, and twice a score with a bar and a place among the
// best three: in red with the counts of its own shard, as shipped, and in
// green with the counts of the whole index, the rule. As shipped two API
// pages with one word have the longest bars; with the rule four billing
// pages with both words do. Played at a reading pace. The model
// (wholeCountsModel.js) is a JavaScript port of solution.py and really
// scores in the browser; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function WholeCountsViz() {
  const data = useMemo(() => JSON.parse(indexJson), []);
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
      ariaLabel="A table of ten documents in two shards, for the query download invoice. The billing shard has five documents, download in four of them and invoice in all five; the documents b1, b2, b3, and b5 have both words and b4 has invoice. The api shard has five documents, download in one and invoice in one: a1 has download, a2 has invoice, and a3, a4, and a5 have no word of the query. Each row has two scores with a bar. With the counts of its own shard, in red, a1 and a2 score 1.79 and are first and second, the four billing documents with both words score 1.50, and b1 is third. With the counts of the whole index, ten documents with download in five and invoice in six, in green, the four billing documents with both words score 2.08, and b1, b2, and b3 are the best three, where a1 scores 1.10 and a2 0.98. A line compares a1 and b1 both ways. Three lines at the bottom give the results, and a last line gives the practice variation. In motion, the documents rise in one after another, the counts of each shard come in with its line, the bars grow, and the numbers and places rise in; red rings close on the line of each shard and on the places as shipped, green rings on the line of the whole index and on the places with the rule, and then rings on both scores of a1 and on the green score of b1."
    />
  );
}
