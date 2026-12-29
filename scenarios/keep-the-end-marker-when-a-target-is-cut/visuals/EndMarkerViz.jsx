import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import repliesJson from '../python/fixtures/replies.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './endMarkerModel.js';

// Eight replies of the teacher as rows of token boxes, drawn twice: as
// shipped, where the marker is added and the target is then cut, and by the
// rule, where the cut comes first, played at a reading pace. The model
// (endMarkerModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function EndMarkerViz() {
  const data = useMemo(() => JSON.parse(repliesJson), []);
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
      ariaLabel="Two charts of the same eight replies. In each chart a reply is a row of boxes, one for each token, and a line stands after the twelfth box, which is the room of a target. In the upper chart, as shipped, every reply has a green box for the end marker after its last word. For the three replies of 14, 23, and 19 words the green box lies past the line and is drawn as a red outline: it was cut away, and the row is marked no marker. In the lower chart, cut first and then end, every row has its green box at or before the twelfth place, and for the three long replies it follows the eleventh word, with the remaining words as outlines past the line. In motion each reply comes in as a row, its words one after another and its marker last; the line of the cut grows down the upper chart and turns the boxes past it into outlines row by row; and rings close on the markers cut away, the markers kept, the last word kept of each long reply, the counts, and what the practice changes"
    />
  );
}
