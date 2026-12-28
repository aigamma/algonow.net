import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import helpCenterJson from '../python/fixtures/help-center.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './parentRetrievalModel.js';

// The worked example's two contexts, played at a reading pace on its own help
// center and hits. The model (parentRetrievalModel.js) runs the same functions
// as solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function ParentRetrievalViz() {
  const data = useMemo(() => JSON.parse(helpCenterJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A help center of three sections, drawn one sentence to a row, and the four sentences a retriever matched for a question about resetting a password. Sent alone, the four sentences are 36 words and hold 2 of the 4 steps of the answer. Sent with their whole sections, each section once, they are 11 sentences and 89 words, and hold all 4 steps. The outline of each hit travels from the list of hits to its sentence, and each section that is sent is bracketed in green, in its turn"
    />
  );
}
