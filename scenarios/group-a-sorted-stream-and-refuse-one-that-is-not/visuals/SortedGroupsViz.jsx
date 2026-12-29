import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import streamJson from '../python/fixtures/stream.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './sortedGroupsModel.js';

// Two rows of eight boxes, one box for each record. The upper row has the
// records in the order they were read: five of a first file and three of a
// second. Under it a red box stands for every total that is written as
// shipped, as wide as the run of records it adds up: six totals for four
// customers. A line gives the table that keeps the last of them, and a
// green bar marks the record at which the rule stops. The lower row has the
// records in order, with one green total for every customer under it.
// Played at a reading pace. The model (sortedGroupsModel.js) is a JavaScript
// port of solution.py and really adds the records up in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function SortedGroupsViz() {
  const data = useMemo(() => JSON.parse(streamJson), []);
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
      ariaLabel="A picture with two rows of eight boxes, one box for each record: a customer and the tokens of one request. The upper row has the records in the order they were read: acme 1200, acme 800, birch 500, cedar 2000, and cedar 300 from the first file, and then acme 400, birch 700, and dune 900 from the second. Under it stand six red boxes, the totals as shipped, each as wide as the records it adds up: acme 2000, birch 500, cedar 2300, acme 400, birch 700, and dune 900. A line gives the table that keeps the last total of a customer: acme 400 and birch 700 in red, and cedar 2300 and dune 900. A green bar stands before the sixth record, where the rule stops: record 6 is acme, after cedar. The lower row has the same records in order, and under it four green boxes, one total for every customer: acme 2400, birch 1200, cedar 2300, and dune 900. Three lines at the bottom give the results, and a last line gives the practice variation. In motion each record drops into its box, each total grows from its left, the customers of the table drop in one after another, the bar of the rule grows from its middle, and rings close on each file as it comes in, on the totals written twice, on what the table keeps and what acme used, on where the rule stops and why, on the records of each customer in order, on the four green totals, and on what is billed"
    />
  );
}
