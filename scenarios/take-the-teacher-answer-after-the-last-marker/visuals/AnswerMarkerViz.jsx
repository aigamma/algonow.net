import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import outputsJson from '../python/fixtures/outputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './answerMarkerModel.js';

// The worked example's twelve teacher outputs, each drawn as a strip as long
// as its text with a tick at every marker, the part that the shipped parser
// took as the label, and the part that the rule takes, played at a reading
// pace. The model (answerMarkerModel.js) runs the same functions as
// solution.py and lays the steps on a timeline; the shared driver handles
// the canvas, the caption, and the step buttons.
export default function AnswerMarkerViz() {
  const data = useMemo(() => JSON.parse(outputsJson), []);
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
      ariaLabel="Twelve outputs of a teacher model, each drawn as a strip as long as its text, with a tick where the marker Answer: stands. As shipped, everything after the first marker is the label, and the whole output when there is no marker: eleven different labels, of which only five examples carry one of the four real labels. The rule takes what follows the last marker, cleans it, and keeps it only when it is one of the labels: nine examples with four different labels, and three outputs set aside with a reason. Each strip grows to its length; the red grows from the first marker and the text it took travels to its column; a reading head runs back from the end of each output to its last marker before the green grows; what clean removes falls away; and a word that is not a label is struck out before its reason appears"
    />
  );
}
