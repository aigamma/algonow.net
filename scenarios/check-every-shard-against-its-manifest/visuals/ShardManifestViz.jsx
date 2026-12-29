import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import shardsJson from '../python/fixtures/shards.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './shardManifestModel.js';

// Four shards at the source with a line of the manifest under each, and
// under them the files that arrived after a copy that went wrong. First
// the loader that shipped reads what is there; then the check of the rule
// takes its three steps, the names, the sizes, and the hashes, and writes
// under every file what it finds. Played at a reading pace. The model
// (shardManifestModel.js) is a JavaScript port of solution.py, with its
// own SHA-256, and really writes, damages, and checks the shards in the
// browser; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function ShardManifestViz() {
  const data = useMemo(() => JSON.parse(shardsJson), []);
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
      ariaLabel="A picture of a training set of twelve records written as four shards of three records each, and of what arrived after a copy that went wrong. In the upper row stand the four shards of the source, each as three boxes with the names of its records, and under each a line of the manifest with its size in bytes and the beginning of its hash. In the lower row stand the four files that arrived: the first shard, a second copy of the first shard under another name, the second shard, and the third shard with one whole record and a piece of the next; the fourth shard is not there. First a line runs under the ten records that the loader that shipped reads. Then the check of the rule takes three steps. The names: the fourth shard is missing, and the second copy is not in the manifest. The sizes: the third shard has 15 of 30 bytes. The hashes: the second shard has the right size and another hash, and the box of its changed record turns red, while the first shard is as the source wrote it. A last line gives the practice variation, which computes no hash while a name or a size is wrong. In motion, each file glides down from the shard that it is a copy of, and a ring closes on each record that the loader reads a second time or with another text, and on each problem as the check names it."
    />
  );
}
