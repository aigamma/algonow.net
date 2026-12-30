import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import helpCenterJson from '../python/fixtures/help-center.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './parentRetrievalModel.js';

// The worked example's two contexts, played at a reading pace on its own help
// center and hits, and after each rest on two further help centers
// (alternate-inputs.json), each traced by the Python suite. The model
// (parentRetrievalModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// the step buttons, and the change of input.
export default function ParentRetrievalViz() {
  const instances = useMemo(() => [JSON.parse(helpCenterJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A help center of three sections, drawn one sentence to a row, and the four sentences a retriever matched for a question about resetting a password. Sent alone, the four sentences are 36 words and hold 2 of the 4 steps of the answer, steps 1 and 4. Sent with their whole sections, each section once, they are 11 sentences and 89 words, and hold all 4 steps. The outline of each hit travels from the list of hits to its sentence, and each section that is sent is bracketed in green, in its turn. After each rest it replays two further help centers: four sections for a question about tracking an order, where the 3 best hits come from two of them, so that 3 sentences alone hold 2 of the 3 steps and the two sections sent whole hold all 3; then four sections for a question about adding someone to a channel, where the 4 best hits come from three of them, so that 4 sentences alone hold 2 of the 4 steps and the three sections sent whole hold all 4, and the section of the answer, third by its best hit, comes first by the total score of its hits"
    />
  );
}
