import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import streamJson from '../python/fixtures/stream.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './streamStopModel.js';

// The worked example's two ways of streaming, played at a reading pace on its
// own six chunks. The model (streamStopModel.js) runs the same generators as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function StreamStopViz() {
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
      ariaLabel="Six chunks of a streamed reply in a row, with a stop sequence that is split across the third and fourth. Checking each chunk on its own sends all six on: sixty characters, including turns of a conversation the model made up. Holding back what could be the start of the stop sequence sends nineteen characters, Restart the router, and ends the stream at the fourth chunk without reading the last two. The chunks slide in one at a time and a frame moves from chunk to chunk as each is handled; each chunk that is sent travels down to the end of its line, the three held characters travel into an amber box that grows to hold them, and the fourth chunk travels into that box, which turns red"
    />
  );
}
