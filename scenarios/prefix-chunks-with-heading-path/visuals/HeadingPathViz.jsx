import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pageJson from '../python/fixtures/page.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './headingPathModel.js';

// The worked example's reading of the page, played at a reading pace on its
// own fourteen lines, and after each rest on two further help pages
// (alternate-inputs.json), each traced by the Python suite. The model
// (headingPathModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function HeadingPathViz() {
  const instances = useMemo(() => [JSON.parse(pageJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A help page of fourteen lines on the left, with nine headings and five paragraphs. On the right, the list of open headings as the page is read, and the five chunks, each with the path of headings above its paragraph. For the question about refunds in Europe, the text alone shares one word with both refund chunks and the first one, for the United States, wins. With the path in front, the chunk for Europe shares two words and wins. The text alone gets three of five questions right, and the path all five. The lines of the page drop in; the paragraphs travel from the page to their chunks; a bar slides down the page line by line; the title of each heading travels into the list, and what it closes falls out; each chunk gets a copy of the list that travels down to it; and each column is scored from the top down, with the box of the pick moving only when a chunk scores higher. After each rest it replays two further help pages: a shop of thirteen lines, where the two chunks about returns differ in one word and the text alone gets three of four questions right; then a grocer of fourteen lines, four levels deep, where one heading closes three at once, the two chunks about pickup differ in one word, and the text alone gets four of five right. With the path in front, every question gets its chunk"
    />
  );
}
