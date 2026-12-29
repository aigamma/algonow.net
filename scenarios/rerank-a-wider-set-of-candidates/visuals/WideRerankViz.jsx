import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './wideRerankModel.js';

// One query of the worked example and its sixteen chunks in the order of the
// fast scorer: the cut after five as shipped, the cut after ten for the slow
// scorer, what the slow scorer says about those ten, and the five that are
// kept, played at a reading pace. The model (wideRerankModel.js) runs the same
// functions as solution.py and lays the steps on a timeline; the shared driver
// handles the canvas, the caption, and the step buttons.
export default function WideRerankViz() {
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
      ariaLabel="A list of sixteen chunks for the query cancel subscription refund, in the order of the fast scorer, each with the number of words it shares with the query. The chunk that answers the query stands in place eight, on a band. A red line after the fifth chunk is the cut as shipped, so the answer was not passed to the model. A white line after the tenth chunk is the cut for the slow scorer, which gives each of those ten a score between 0 and 1: 0.93 for the answer, the highest. A last column gives the five that are kept, with the answer in place one. In motion each cut grows from the left and a ring closes on the answer: red when the cut as shipped leaves it out, white when the wider cut takes it in; a green ring then closes on the highest slow score."
    />
  );
}
