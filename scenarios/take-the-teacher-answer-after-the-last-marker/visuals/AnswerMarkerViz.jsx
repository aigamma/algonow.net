import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import outputsJson from '../python/fixtures/outputs.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './answerMarkerModel.js';

// The worked example's twelve teacher outputs, each drawn as a strip as long
// as its text with a tick at every marker, the part that the shipped parser
// took as the label, and the part that the rule takes, played at a reading
// pace. The model (answerMarkerModel.js) runs the same functions as
// solution.py and lays the steps on a timeline. After each rest it plays two
// further sets of outputs (alternate-inputs.json), each traced by the Python
// suite. The shared driver handles the canvas, the caption, the step buttons,
// and the change of input.
export default function AnswerMarkerViz() {
  const instances = useMemo(() => [JSON.parse(outputsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="Twelve outputs of a teacher model, each drawn as a strip as long as its text, with a tick where the marker Answer: stands. As shipped, everything after the first marker is the label, and the whole output when there is no marker: eleven different labels, of which only five examples carry one of the four real labels. The rule takes what follows the last marker, cleans it, and keeps it only when it is one of the labels: nine examples with four different labels, and three outputs set aside with a reason. Each strip grows to its length; the red grows from the first marker and the text it took travels to its column; a reading head runs back from the end of each output to its last marker before the green grows; what clean removes falls away; and a word that is not a label is struck out before its reason appears. After each rest the figure replays two further sets of twelve outputs. First, a teacher that reads the sentiment of product reviews, with three labels: the marker stands twice in three outputs, where the teacher repeats its instructions or guesses first, and nowhere in two. As shipped there are ten different labels, and three examples with one of the three; with the rule eight examples are kept, with all three labels, and four outputs are set aside, among them two that answer mixed; and with a note under the answer in three more outputs, eight of fifteen are kept before the change of the practice and eleven after. Then a teacher that sends the tickets of an IT desk to one of five teams: the marker stands twice in four outputs, one of them where the user wrote it, and nowhere in two. As shipped all twelve labels differ, and two examples have one of the five; with the rule seven examples are kept, with all five labels, and five outputs are set aside; and the practice keeps seven of fifteen before the change and nine after"
    />
  );
}
