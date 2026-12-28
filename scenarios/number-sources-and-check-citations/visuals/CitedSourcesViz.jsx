import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import hitsJson from '../python/fixtures/hits.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './citedSourcesModel.js';

// The worked example's packing, numbering, and citation check, played at a
// reading pace on its own five hits. The model (citedSourcesModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function CitedSourcesViz() {
  const data = useMemo(() => JSON.parse(hitsJson), []);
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
      ariaLabel="Five retrieved passages with their word counts, and a budget of 32 words. The first, third, and fifth fit, and become passages 1, 2, and 3 of the prompt, each with its source written beside it. The second and fourth are skipped. Below, the answer of the model cites 1, 2, 3, and 4. As shipped, each number was looked up among all five hits, so 2 and 3 open the wrong passages and 4 opens a passage that is not in the prompt. With the list that was built with the prompt, 2 and 3 open the right sources, and 4 is reported as having no source. A cursor tries the hits in turn while the meter fills by the words of each one kept; the source behind each number travels from its hit to the list beside the context; the model writes its answer out; and for each citation a box travels to the entry it opens, first among the hits as shipped and then in the list, where 4 finds an empty place"
    />
  );
}
