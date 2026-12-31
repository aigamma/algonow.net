import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import documentsJson from '../python/fixtures/documents.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './newestVersionModel.js';

// The worked example's two comparisons of the versions 1.9 and 1.10, and the
// version of each document that each rule puts into the index, played at a
// reading pace. The model (newestVersionModel.js) runs the same functions as
// solution.py and lays the steps on a timeline. After each rest it plays two
// further stores (alternate-inputs.json), each traced by the Python suite. The
// shared driver handles the canvas, the caption, the step buttons, and the
// change of input.
export default function NewestVersionViz() {
  const instances = useMemo(() => [JSON.parse(documentsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="At the top the versions 1.9 and 1.10 are compared in two ways. As text, character by character: 1 and 1 are the same, the dots are the same, and 9 comes later than 1, so 1.9 is taken for the later version. As numbers, part by part: 1 and 1 are the same, and 9 is earlier than 10, so 1.10 is the later version. Below, a table of five documents with the versions in the store and the version each rule puts into the index. As shipped: refunds 1.9, shipping 2.1, privacy 9, warranty 1.2.1, gift-cards 1.0, with refunds and privacy marked as old. The newest: refunds 1.10, shipping 2.1, privacy 10, warranty 1.2.1, gift-cards 1.0. From the old refund version the assistant says: Refunds within 30 days. From the newest: Refunds within 14 days. A bracket walks along each comparison to the pair that decides, and each rule copies its pick out of the store along the row into its column. After each rest the figure replays two further stores. An airline's policies: as text 4.7 of baggage is taken for later than 4.12, and as shipped baggage, changes, and pets are in the index with an old version; on 2027-03-01 the baggage version in force is 4.10, and meals has none yet. A bank's terms: as text 5.8.1 of fees is taken for later than 5.12, and fees and savings shipped with an old version; on 2027-01-15 fees 5.8.1 and loans 1.0 are the versions in force"
    />
  );
}
