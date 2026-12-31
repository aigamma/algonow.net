import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import hitsJson from '../python/fixtures/hits.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './citedSourcesModel.js';

// The worked example's packing, numbering, and citation check, played at a
// reading pace on its own five hits, and after each rest on two further
// inputs (alternate-inputs.json), each traced by the Python suite. The model
// (citedSourcesModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function CitedSourcesViz() {
  const instances = useMemo(() => [JSON.parse(hitsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Five retrieved passages with their word counts, and a budget of 32 words. The first, third, and fifth fit, and become passages 1, 2, and 3 of the prompt, each with its source written beside it. The second and fourth are skipped. Below, the answer of the model cites 1, 2, 3, and 4. As shipped, each number was looked up among all five hits, so 2 and 3 open the wrong passages and 4 opens a passage that is not in the prompt. With the list that was built with the prompt, 2 and 3 open the right sources, and 4 is reported as having no source. A cursor tries the hits in turn while the meter fills by the words of each one kept; the source behind each number travels from its hit to the list beside the context; the model writes its answer out; and for each citation a box travels to the entry it opens, first among the hits as shipped and then in the list, where 4 finds an empty place. After each rest the figure plays a further input: the docs of an API, where a budget of 30 words keeps the first, third, and fourth hits and skips the second, of 28 words, and the fifth; its answer cites 1, 2, 3, and 5, and as shipped 3 of the 4 links are wrong. Then a leave policy, where a budget of 34 words keeps the first, second, and fourth hits and skips the third, of 26 words, and the fifth; its answer cites 2, 1, 3, and 5, and as shipped 2 of the 4 links are wrong"
    />
  );
}
