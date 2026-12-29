import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pairsJson from '../python/fixtures/pairs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './refusalFilterModel.js';

// Ten outputs of the teacher as rows of text: what shipped trains on every
// one, and the rule checks the opening words of each against a list of refusal
// phrases, drops the three that begin with one, and keeps two that only begin
// like one, played at a reading pace. The model (refusalFilterModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function RefusalFilterViz() {
  const data = useMemo(() => JSON.parse(pairsJson), []);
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
      ariaLabel="A list of ten outputs of the teacher, with two columns beside it. In the column for what shipped, every output is marked as trained on. In the column for the rule, seven outputs are marked as kept and three as dropped: the second, which begins I'm sorry, but I can't; the fifth, which begins As an AI; and the seventh, which begins I cannot help with, in capitals. Those opening words are red. The fourth output, which begins I can't find, and the ninth, which begins I'm sorry about that, are kept, with a line under the letters that they share with a refusal phrase. In motion, each output drops into its row as it fades in, one after another from the top. Each mark of what shipped drops in the same way, and a red ring closes on the whole column once the last is in. The list of phrases rises in, and a red ring closes on each phrase in turn. As the rule checks the rows, each decision drops in; as each refusal is checked its opening words turn red, and red rings close on them and on its decision. The two lines under the near refusals grow from their left, and rings close on the letters of each and on its decision. Each line at the bottom rises in, and rings close on the 3 refusals that shipped trains on, on the 7 targets the rule trains on, and in the practice on its rule and on the 4 targets it drops"
    />
  );
}
