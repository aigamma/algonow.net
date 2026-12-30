import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chunksJson from '../python/fixtures/chunks.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './bm25Model.js';

// The worked example's scoring, played at a reading pace on its own five
// chunks. The model (bm25Model.js) runs the same functions as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure scores further
// chunks and queries (alternate-inputs.json), each traced by the lesson's
// Python in alternate-traces.json: "renew tls cert", where the chunk that
// answers came third by raw count, behind a certificate inventory and a tls
// policy, then "purge cdn cache", where the winner never says the word the
// raw-count winner repeats, so there is nothing to compare.
export default function Bm25Viz() {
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
      ariaLabel="Five runbook chunks scored against the query rotate api key two ways: by the raw count of query words, which ranks a long overview first, and by BM25, which weighs each word by how few chunks contain it, lets repeats saturate, discounts long chunks, and ranks the chunk that answers the question first. In motion, the rows and their cells drop in, the raw counts drop in under a red box that closes on the winner, each weight closes a box on its chip and slides markers beside the rows that hold the word, each segment grows and its value fades in, boxes close in on the repeated word and on the BM25 winner, the ranking lines rise in, and rings close on the segments of the winner. After each rest it scores further chunks: for the query renew tls cert, the chunk that answers came third by raw count, behind a certificate inventory and a tls policy, and for the query purge cdn cache, the chunk that answers wins on rare words although it is longer than the average"
    />
  );
}
