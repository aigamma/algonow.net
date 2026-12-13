import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import input from '../python/fixtures/input.json';
import { buildTrace, makeTimeline, sceneAt, drawScene } from './model.js';

const timeline = makeTimeline(input, buildTrace(input));
const frame = seconds => sceneAt(timeline, seconds);

export default function Walkthrough() {
  return <LessonTimelineViz width={680} height={350} stepMs={40}
    timeline={timeline} sceneAt={frame} drawScene={drawScene}
    ariaLabel="Compare five clips with the same six-second cue. See why touching a boundary contributes no playback and why extra context changes the practice result." />;
}
