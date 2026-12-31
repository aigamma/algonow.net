import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import parametersJson from '../python/fixtures/parameters.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './decayGroupsModel.js';

// The worked example's twelve parameters, with the group each gets from the
// old list of names and from its shape, played at a reading pace on the
// lesson's own parameters, and after each rest on two further inputs
// (alternate-inputs.json), each traced by the Python suite. The model
// (decayGroupsModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function DecayGroupsViz() {
  const instances = useMemo(() => [JSON.parse(parametersJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A table of the twelve parameters of a small model, each with its name, its shape, and the group it gets under two rules. The old list of names gives no decay to the five biases and decay to the other seven, among them the three normalization weights h.0.ln_1.weight, h.0.ln_2.weight, and ln_f.weight, because its piece LayerNorm.weight is in no name. The shape rule gives decay to the four matrices, embed.weight, h.0.attn.weight, h.0.mlp.weight, and head.weight, and no decay to the eight vectors. The two rules differ for the three normalization weights. Decay alone leaves 55% of such a weight after 20,000 steps. The rows drop in, a box walks down the names as the old list is tried and again as the groups are checked, each column of groups grows out row by row, and a red ring closes in on each row where the two rules differ. After each rest the figure plays a further input: a small classifier of eleven parameters, whose normalization layers norm1 and norm2 have no bias, tried with an old list of bias and layer_norm.weight; the piece bias is in four names and layer_norm.weight in none, so norm1 and norm2 are decayed by mistake, and the five matrices get decay by shape; decay alone leaves 86% of such a weight after 3,000 steps. Then a small model of twelve parameters with a normalization layer after its embeddings, tried with an old list of bias and norm; the piece norm is in no name, because the model calls its normalization layers embed_ln, ln_1, ln_2, and ln_f, so all four of their weights are decayed by mistake; decay alone leaves 5% of such a weight after 50,000 steps"
    />
  );
}
