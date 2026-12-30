import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import streamJson from '../python/fixtures/stream.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './streamStopModel.js';

// The worked example's two ways of streaming, played at a reading pace on its
// own six chunks, then after each rest on two further replies. The model
// (streamStopModel.js) runs the same generators as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function StreamStopViz() {
  const instances = useMemo(() => [JSON.parse(streamJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Six chunks of a streamed reply in a row, with a stop sequence that is split across the third and fourth. Checking each chunk on its own sends all six on: sixty characters, including turns of a conversation the model made up. Holding back what could be the start of the stop sequence sends nineteen characters, Restart the router, and ends the stream at the fourth chunk without reading the last two. The chunks slide in one at a time and a frame moves from chunk to chunk as each is handled; each chunk that is sent travels down to the end of its line, the three held characters travel into an amber box that grows to hold them, and the fourth chunk travels into that box, which turns red. After each rest it replays further replies: five chunks whose stop sequence, a line break and Client and a colon, arrives as four characters at the end of the second chunk and the rest at the start of the third, so holding back sends twenty nine characters where checking each chunk sends seventy four, and the last two chunks are never read, with a practice that ends at a second stop sequence; then six chunks whose stop sequence, a line break and Q and a colon, arrives as a lone line break at the end of the fourth chunk, after three whole chunks, so holding back sends forty five characters where checking each chunk sends seventy, and the last chunk is never read, with a practice that ends at the third of three stop sequences"
    />
  );
}
