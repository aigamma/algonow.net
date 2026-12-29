import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import casesJson from '../python/fixtures/cases.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './goldAuditModel.js';

// A column for each of the twelve test cases, with its gold label, the
// answer of the old model, and the answer of the new one. An answer that
// is not the gold label is red. A thin bar marks the four cases where
// the two models differ; a person speaks about those, two gold labels are
// corrected, and the answers are judged again. Played at a reading pace.
// The model (goldAuditModel.js) is a JavaScript port of solution.py and
// really scores and checks the cases in the browser; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function GoldAuditViz() {
  const data = useMemo(() => JSON.parse(casesJson), []);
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
      ariaLabel="A picture with a column for each of twelve test cases and three rows: the gold label, the answer of the old model, and the answer of the new model. First every answer that is not the gold label turns red: one answer of the old model and three of the new one, so the old model has eleven of twelve and the new one nine. Then a thin bar marks the four cases where the two models give different answers, the third, the sixth, the eleventh, and the twelfth, and a fourth row shows what a person says about each of them. For the third and the sixth case the person says shipping, where the gold label was the answer of the old model. Those two gold labels turn green with the corrected label, and the answers are judged again: now three answers of the old model are red and one of the new, so the old model has nine of twelve and the new one eleven. A red line of text names the one wrong label that is left, in the ninth case, where both models give the same answer. A last line gives the practice variation. In motion, a ring closes on each answer or label that a step points at, and each mark grows as it comes."
    />
  );
}
