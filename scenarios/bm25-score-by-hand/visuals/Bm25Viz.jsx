import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './bm25Model.js';

// The worked example's scoring, played at a reading pace on its own five
// chunks. The model (bm25Model.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function Bm25Viz() {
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
      ariaLabel="Five runbook chunks scored against the query rotate api key two ways: by the raw count of query words, which ranks a long overview first, and by BM25, which weighs each word by how few chunks contain it, lets repeats saturate, discounts long chunks, and ranks the chunk that answers the question first. In motion, the rows and their cells drop in, the raw counts drop in under a red box that closes on the winner, each weight closes a box on its chip and slides markers beside the rows that hold the word, each segment grows and its value fades in, boxes close in on the repeated word and on the BM25 winner, the ranking lines rise in, and rings close on the segments of the winner"
    />
  );
}
