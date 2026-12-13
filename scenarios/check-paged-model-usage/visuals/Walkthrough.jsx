import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import input from '../python/fixtures/input.json';
import { buildTrace, makeTimeline, sceneAt, drawScene } from './model.js';

const timeline = makeTimeline(input, buildTrace(input));
const frame = seconds => sceneAt(timeline, seconds);

export default function Walkthrough() {
  return <LessonTimelineViz width={680} height={350} stepMs={40}
    timeline={timeline} sceneAt={frame} drawScene={drawScene}
    ariaLabel="Read two pages of two charges and then an empty page. Check the running total against a receipt. Replacing the final ID with a duplicate can leave the cents unchanged." />;
}
