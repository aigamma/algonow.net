import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './seenTextModel.js';

// The worked example's twelve tickets, each drawn as a row of its words with
// the word that carries the request, the cut after the twelfth word, the
// label of the whole text, and the label of the cut text, played at a reading
// pace. The model (seenTextModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function SeenTextViz() {
  const data = useMemo(() => JSON.parse(ticketsJson), []);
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
      ariaLabel="Twelve tickets, each drawn as a row of small boxes, one for each word, from 9 to 26 words. In ten tickets one box is bright: the word that carries the request. A line after the twelfth word marks what the student reads, and the boxes right of it are dark. In five tickets the bright box is right of the line, with a red outline. Beside each row stand two labels: the one from the whole text, red for those five, and the one from the cut text, which is question for those five. In motion each ticket comes in turn, its name dropping into place and its boxes growing in from the left one word after another; each bright box lights from its left; the line of the cut grows down, and each row turns dark as it passes, where the red outline closes in; the labels drop into place and the lines rise in; and rings close on the shortest and longest tickets, the requests past the cut, the words cut off, the labels that differ and agree, and the counts of each line"
    />
  );
}
