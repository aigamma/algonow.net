import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './documentCapModel.js';

// The worked example's twelve chunks in order of score, with the five that
// go into the context as shipped and the five that go with a cap of two for
// a document, played at a reading pace. The model (documentCapModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function DocumentCapViz() {
  const data = useMemo(() => JSON.parse(chunksJson), []);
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
      ariaLabel="Twelve chunks listed from the best score down, each with a bar in the color of its document; seven are from one handbook. Two chunks are marked as answering the question, at places 4 and 7. As shipped the five best scores are in the context: four from the handbook, and one of the two that answer. With at most two chunks from a document, four chunks of the handbook are passed over, and the context holds two from the handbook, both chunks that answer, and one from the release notes. A tally by document counts the chunks each way, and no document passes the cap of two with the rule; a mark goes from each chunk that leaves the context to the one that takes its place."
    />
  );
}
