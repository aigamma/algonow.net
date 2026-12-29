import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import parametersJson from '../python/fixtures/parameters.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './decayGroupsModel.js';

// The worked example's twelve parameters, with the group each gets from the
// old list of names and from its shape, played at a reading pace. The model
// (decayGroupsModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function DecayGroupsViz() {
  const data = useMemo(() => JSON.parse(parametersJson), []);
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
      ariaLabel="A table of the twelve parameters of a small model, each with its name, its shape, and the group it gets under two rules. The old list of names gives no decay to the five biases and decay to the other seven, among them the three normalization weights h.0.ln_1.weight, h.0.ln_2.weight, and ln_f.weight, because its piece LayerNorm.weight is in no name. The shape rule gives decay to the four matrices, embed.weight, h.0.attn.weight, h.0.mlp.weight, and head.weight, and no decay to the eight vectors. The two rules differ for the three normalization weights. Decay alone leaves 55% of such a weight after 20,000 steps. The rows drop in, a box walks down the names as the old list is tried and again as the groups are checked, each column of groups grows out row by row, and a red ring closes in on each row where the two rules differ"
    />
  );
}
