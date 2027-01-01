import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import namesJson from '../python/fixtures/names.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './textKeysModel.js';

// The worked example's twelve names, each with the group that the shipped key
// puts it in and the group after each of the three steps of the lesson's key,
// played at a reading pace. The model (textKeysModel.js) runs the same
// functions as solution.py and lays the steps on a timeline. After each rest
// it plays two further sets of names (alternate-inputs.json), each traced by
// the Python suite. The shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function TextKeysViz() {
  const instances = useMemo(() => [JSON.parse(namesJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve customer names as exported, written with every character outside the plain ones as its number, and four columns of group numbers. As shipped, the names fall into ten groups, and only one customer of five is in one group. After the first step of the key, one Unicode form, nine groups are left. After the second, with the case folded, seven. After the third, with spaces squeezed, five groups, one for each customer. Each column is written in from the top down, and beside it a line joins the names that share a key, joining more names at every step. After each rest the figure replays two further sets of twelve names. First, six customers, each written two ways: an accent typed as a character of its own, a Vietnamese name in capitals, a ligature out of a PDF, a sharp s written as two capitals, two spaces between words, and a no-break space. As shipped they fall into eleven groups; after the three steps of the key into nine, seven and six; and with three more names that hold characters that cannot be seen, nine customers before the change and six after. Then three Japanese customers, each written four ways: a macron typed as a character of its own, letters typed full width, an ideographic space, a tab, capitals, and spaces around and between the words. As shipped they fall into nine groups, and after the steps into eight, five and three; the practice counts six customers before the change and four after, one of them new"
    />
  );
}
