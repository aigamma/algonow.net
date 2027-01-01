import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './documentCapModel.js';

// The worked example's twelve chunks in order of score, with the five that
// go into the context as shipped and the five that go with a cap of two for
// a document, played at a reading pace. The model (documentCapModel.js) runs
// the same functions as solution.py and lays the steps on a timeline. After
// each rest it plays two further sets of chunks (alternate-inputs.json), each
// traced by the Python suite. The shared driver handles the canvas, the
// caption, the step buttons, and the change of input.
export default function DocumentCapViz() {
  const instances = useMemo(() => [JSON.parse(chunksJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve chunks listed from the best score down, each with a bar in the color of its document; seven are from one handbook. Two chunks are marked as answering the question, at places 4 and 7. As shipped the five best scores are in the context: four from the handbook, and one of the two that answer. With at most two chunks from a document, four chunks of the handbook are passed over, and the context holds two from the handbook, both chunks that answer, and one from the release notes. A tally by document counts the chunks each way, and no document passes the cap of two with the rule; a mark goes from each chunk that leaves the context to the one that takes its place. After each rest the figure replays two further sets of twelve chunks from the same four documents. First, a question about a bill that went up after an update, where the chunks that answer stand at places 3 and 10: as shipped the context holds four chunks of the handbook and the release note at place 3; with the rule five chunks of the handbook are passed over, and the context holds both chunks that answer. Then a question about a refund for an annual plan, where the chunks that answer stand at places 5 and 8: as shipped the context holds four chunks of the handbook and the chunk of the billing FAQ at place 5; with the rule three chunks are passed over, one of them from the billing FAQ, which already has two in the context, and the context holds both chunks that answer."
    />
  );
}
