import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import batchJson from '../python/fixtures/batch.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './leftPadModel.js';

// Two halves with the same batch of three prompts as rows of cells, one
// cell for each token. In the left half the pads are on the right, as
// shipped: two rows end with a pad, and the model writes nothing for
// them. In the right half the pads are on the left, with the rule: every
// row ends with the last token of its prompt, and the model adds one token
// to every row at a time. A bar stands where the model writes on, and
// under the halves stands what each prompt gets alone. Played at a reading
// pace. The model (leftPadModel.js) is a JavaScript port of solution.py and
// really pads and writes on in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function LeftPadViz() {
  const data = useMemo(() => JSON.parse(batchJson), []);
  const trace = useMemo(() => buildTrace(data), [data]);
  const timeline = useMemo(() => buildTimeline(trace, data), [trace, data]);
  const scene = useMemo(() => (seconds) => sceneAt(timeline, trace, data, seconds), [timeline, trace, data]);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      timeline={timeline}
      sceneAt={scene}
      drawScene={drawScene}
      ariaLabel="A picture in two halves, each with the same batch of three prompts as rows of cells, one cell for each token, three cells wide. Under the halves stands what each prompt gets when it is asked alone: refunds take gives five days, exports gives are sent by mail, and trials last two gives weeks. In the left half the pads are on the right, as shipped. The first row is refunds, take, and a pad. The second is exports and two pads. The third is trials, last, two. A bar stands at the right end of the rows, where the model writes on. The first two rows end with a pad, and the word nothing stands after them in red. The third row gets a red cell with the word weeks. In the right half the pads are on the left, with the rule. The first row is a pad, refunds, take. The second is two pads and exports. The third is trials, last, two. Green cells are added to the right of the bar, one for every row at a time: five and days for the first row, are, sent, by, and mail for the second, and weeks for the third. Three lines at the bottom give the results, and a last line gives the practice variation. In motion the tokens of each row slide to its right end with the rule, a red ring closes on each pad that the model writes on from as shipped, and a green ring on the last token of each row."
    />
  );
}
