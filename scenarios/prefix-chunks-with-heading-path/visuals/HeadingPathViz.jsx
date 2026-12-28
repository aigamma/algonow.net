import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pageJson from '../python/fixtures/page.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './headingPathModel.js';

// The worked example's reading of the page, played at a reading pace on its
// own fourteen lines. The model (headingPathModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function HeadingPathViz() {
  const data = useMemo(() => JSON.parse(pageJson), []);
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
      ariaLabel="A help page of fourteen lines on the left, with nine headings and five paragraphs. On the right, the list of open headings as the page is read, and the five chunks, each with the path of headings above its paragraph. For the question about refunds in Europe, the text alone shares one word with both refund chunks and the first one, for the United States, wins. With the path in front, the chunk for Europe shares two words and wins. The text alone gets three of five questions right, and the path all five. The lines of the page drop in; the paragraphs travel from the page to their chunks; a bar slides down the page line by line; the title of each heading travels into the list, and what it closes falls out; each chunk gets a copy of the list that travels down to it; and each column is scored from the top down, with the box of the pick moving only when a chunk scores higher"
    />
  );
}
