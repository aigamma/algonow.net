import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import documentsJson from '../python/fixtures/documents.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './newestVersionModel.js';

// The worked example's two comparisons of the versions 1.9 and 1.10, and the
// version of each document that each rule puts into the index, played at a
// reading pace. The model (newestVersionModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function NewestVersionViz() {
  const data = useMemo(() => JSON.parse(documentsJson), []);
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
      ariaLabel="At the top the versions 1.9 and 1.10 are compared in two ways. As text, character by character: 1 and 1 are the same, the dots are the same, and 9 comes later than 1, so 1.9 is taken for the later version. As numbers, part by part: 1 and 1 are the same, and 9 is earlier than 10, so 1.10 is the later version. Below, a table of five documents with the versions in the store and the version each rule puts into the index. As shipped: refunds 1.9, shipping 2.1, privacy 9, warranty 1.2.1, gift-cards 1.0, with refunds and privacy marked as old. The newest: refunds 1.10, shipping 2.1, privacy 10, warranty 1.2.1, gift-cards 1.0. From the old refund version the assistant says: Refunds within 30 days. From the newest: Refunds within 14 days. A bracket walks along each comparison to the pair that decides, and each rule copies its pick out of the store along the row into its column"
    />
  );
}
