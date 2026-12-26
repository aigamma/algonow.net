import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import documentsJson from '../python/fixtures/documents.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './clusterBootstrapModel.js';

// Eight documents with the results of their five questions at the left, and
// at the right the scores of 2,000 resamples as bars, drawn question by
// question above and document by document below, each with its interval,
// played at a reading pace. The model (clusterBootstrapModel.js) runs the
// same functions as solution.py with the same seed and lays the steps on a
// timeline; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function ClusterBootstrapViz() {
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
      ariaLabel="At the left, eight documents as rows of five boxes, with 1 for a right answer and 0 for a wrong one: billing, refunds, sign in, api keys, and invoices have five right answers, roles has four, audit log has one, and export has none. The rows show the first resample by document: billing, export, and roles are drawn twice, refunds and audit log once, and three documents not at all, which gives 24 right answers of 40. At the right, two sets of bars over a line of accuracy from 25% to 100%, with a vertical line at the measured 75%. Above, as shipped, the scores of 2,000 resamples of questions form one narrow hill around 75%, and their interval runs from 60.0% to 87.5%. Below, by the rule, the scores of 2,000 resamples of documents are spread from under 30% to 100%, in several humps, and their interval runs from 47.5% to 100.0%"
    />
  );
}
