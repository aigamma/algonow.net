import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import input from '../python/fixtures/input.json';
import { buildTrace, makeTimeline, sceneAt, drawScene } from './model.js';

const timeline = makeTimeline(input, buildTrace(input));
const frame = seconds => sceneAt(timeline, seconds);

export default function Walkthrough() {
  return <LessonTimelineViz width={680} height={350} stepMs={40}
    timeline={timeline} sceneAt={frame} drawScene={drawScene}
    ariaLabel="Watch both four-call logs update a signed balance for A, B and C. A counted retry and a repeated server entry survive a zero grand total." />;
}
