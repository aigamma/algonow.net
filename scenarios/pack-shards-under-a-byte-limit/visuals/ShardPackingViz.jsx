import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shardPackingModel.js';

// The worked example's nine tickets packed into shards, as shipped and
// measured in bytes, played at a reading pace. The model (shardPackingModel.js)
// runs the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function ShardPackingViz() {
  const data = useMemo(() => JSON.parse(recordsJson), []);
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
      ariaLabel="Nine support tickets, each a line of JSON, drawn as blocks as wide as their bytes, packed into shards under a limit of 150 bytes. In every block, the bytes beyond one for each character are tinted. As shipped, shards are measured in characters, and there are five: t1 and t2 with 118 characters and 121 bytes; t3 and t4 with 114 characters and 152 bytes, over the limit; t5 with 53 bytes; t6 with 158 bytes by itself, over the limit; and t7, t8 and t9 with 147 characters and 182 bytes, over the limit. Measured in bytes, there are five shards and none is over the limit: t1 and t2 with 121 bytes, t3 with 69, t4 and t5 with 136, t7 and t8 with 130, and t9 with 52. The ticket t6 is too big for any shard and is reported. Each line slides into its shard; as shipped, its further bytes grow out of it only after the shard is measured, pushing three shards past the limit"
    />
  );
}
