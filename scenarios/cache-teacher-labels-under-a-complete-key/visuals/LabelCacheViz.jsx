import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import promptsJson from '../python/fixtures/prompts.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelCacheModel.js';

// The worked example's twelve prompts and what each cache gives back for them:
// one label for a prompt as shipped, and one for each teacher and instruction
// with the rule, played at a reading pace. The model (labelCacheModel.js) runs
// the same functions as solution.py and lays the steps on a timeline. After
// each rest it plays two further sets of prompts (alternate-inputs.json), each
// traced by the Python suite. The shared driver handles the canvas, the
// caption, the step buttons, and the change of input.
export default function LabelCacheViz() {
  const instances = useMemo(() => [JSON.parse(promptsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A table of twelve prompts with the labels that two caches hold for them. The cache that shipped has one label for each prompt, all from the first teacher; five of them are marked as stale, with the label that the new teacher gives beside each. The cache of the rule has two columns of labels, one for the first teacher with the old instruction and one for the new teacher with the new instruction. Each call to a teacher is a label that travels from the teacher into its cell, and a run that finds every label in its cache makes no call. As shipped the four runs make 12 calls and leave 5 stale labels; with the rule they make 24 calls and leave none. After each rest the figure replays two further sets of twelve prompts for the same two teachers. First, a web shop's help desk, where four prompts ask for a refund: as shipped those 4 labels stay billing, the old teacher's, where the new teacher gives refund, and run 3 makes no call; with the rule run 3 asks the new teacher for all 12, and none is stale. Then a school's IT desk, where two prompts are about logging in: as shipped those 2 labels stay outage, where the new teacher gives account; with the rule none is stale"
    />
  );
}
