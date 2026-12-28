import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import promptsJson from '../python/fixtures/prompts.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './labelCacheModel.js';

// The worked example's twelve prompts and what each cache gives back for them:
// one label for a prompt as shipped, and one for each teacher and instruction
// with the rule, played at a reading pace. The model (labelCacheModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function LabelCacheViz() {
  const data = useMemo(() => JSON.parse(promptsJson), []);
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
      ariaLabel="A table of twelve prompts with the labels that two caches hold for them. The cache that shipped has one label for each prompt, all from the first teacher; five of them are marked as stale, with the label that the new teacher gives beside each. The cache of the rule has two columns of labels, one for the first teacher with the old instruction and one for the new teacher with the new instruction. Each call to a teacher is a label that travels from the teacher into its cell, and a run that finds every label in its cache makes no call. As shipped the four runs make 12 calls and leave 5 stale labels; with the rule they make 24 calls and leave none"
    />
  );
}
