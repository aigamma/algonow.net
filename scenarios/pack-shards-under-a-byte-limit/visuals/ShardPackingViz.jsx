import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shardPackingModel.js';

// The worked example's nine tickets packed into shards, as shipped and
// measured in bytes, played at a reading pace. The model (shardPackingModel.js)
// runs the same functions as solution.py and lays the steps on a timeline.
// After each rest it plays two further sets of records (alternate-inputs.json),
// each traced by the Python suite. The shared driver handles the canvas, the
// caption, the step buttons, and the change of input.
export default function ShardPackingViz() {
  const instances = useMemo(() => [JSON.parse(recordsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Nine support tickets, each a line of JSON, drawn as blocks as wide as their bytes, packed into shards under a limit of 150 bytes. In every block, the bytes beyond one for each character are tinted. As shipped, shards are measured in characters, and there are five: t1 and t2 with 118 characters and 121 bytes; t3 and t4 with 114 characters and 152 bytes, over the limit; t5 with 53 bytes; t6 with 158 bytes by itself, over the limit; and t7, t8 and t9 with 147 characters and 182 bytes, over the limit. Measured in bytes, there are five shards and none is over the limit: t1 and t2 with 121 bytes, t3 with 69, t4 and t5 with 136, t7 and t8 with 130, and t9 with 52. The ticket t6 is too big for any shard and is reported. Each line slides into its shard; as shipped, its further bytes grow out of it only after the shard is measured, pushing three shards past the limit. After each rest the figure replays two further sets of records. A hotel's nine guest messages under a limit of 160 bytes: as shipped, h1 and h2 with 125 characters and 126 bytes; h3 and h4 with 113 characters and 164 bytes, over the limit, as h4 is written in Japanese; h5 with 54 bytes; h6 with 165 bytes by itself, over the limit; and h7, h8 and h9 with 129 characters and 168 bytes, over the limit. Measured in bytes, h1 and h2 with 126 bytes, h3 with 66, h4 and h5 with 152, h7 and h8 with 119, and h9 with 49, and h6 is reported. A game studio's nine player reports under a limit of 140 bytes: as shipped, p1 and p2 with 123 characters and 124 bytes; p3 and p4 with 110 characters and 149 bytes, over the limit, as p3 is written in Japanese; p5 with 49 bytes; p6 with 159 bytes by itself, over the limit; and p7, p8 and p9 with 131 characters and 178 bytes, over the limit. Measured in bytes, p1 and p2 with 124 bytes, p3 with 85, p4 and p5 with 113, p7 and p8 with 107, and p9 with 71, and p6 is reported"
    />
  );
}
