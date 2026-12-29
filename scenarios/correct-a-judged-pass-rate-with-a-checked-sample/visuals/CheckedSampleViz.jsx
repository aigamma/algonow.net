import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import checkedJson from '../python/fixtures/checked.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './checkedSampleModel.js';

// A row for each of two answer models. A bar stands for all 1,000 answers of
// a model, with a red mark where the pile that the judge passed ends: at
// 81.5% for model A and at 84.8% for model B, so that B is ahead as judged.
// Under each bar the answers that people checked come as small boxes, 25 of
// the passed pile and 25 of the failed one, the good ones in green. Then the
// green grows inside each pile of the bar, as far as the share of its
// checked answers that are good, and the corrected rates appear: 82.7% for A
// and 73.7% for B. Three lines say who is ahead each way, and what the
// checked answers alone would say. Amber shows the practice variation.
// Played at a reading pace. The model (checkedSampleModel.js) is a
// JavaScript port of solution.py and really weighs the piles in the
// browser; the shared driver handles the canvas, the caption, and the step
// buttons.
export default function CheckedSampleViz() {
  const data = useMemo(() => JSON.parse(checkedJson), []);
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
      ariaLabel="Two answer models, A and B, with 1,000 answers each. A judge model passed 815 answers of A and 848 of B, so as judged B is ahead by 3.3 points. People checked 25 answers of each model that the judge passed and 25 that it failed. Of model A, 24 of the 25 passed answers are good, and 6 of the 25 failed ones. Of model B, 21 of the 25 passed answers are good, and 4 of the 25 failed ones. The rule weighs each pile by what people found in it: the passed pile counts for its share of all answers, times the share of its checked answers that are good, and so does the failed pile. That makes 82.7% for model A and 73.7% for model B, so corrected, A is ahead by 9.0 points. The share of good answers among the checked ones alone, 60.0% and 50.0%, is not the rate, since the checked answers are not spread over the piles as all answers are. In the practice variation the judge has a third verdict, unsure: taken for failed answers the unsure ones put A at 78.6% and B at 70.0%, and as a pile of their own at 81.0% and 72.6%. In motion, each bar grows from the left with its mark, each checked answer rises in after the one before it, the green grows eased, rings close on the judged rate of the model that is ahead, on the checked answers that the judge passed and people call bad, and on the corrected rate of the model that is ahead, and every text rises in."
    />
  );
}
