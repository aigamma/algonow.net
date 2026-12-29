import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import tableJson from '../python/fixtures/table.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './tableChunksModel.js';

// A table of seven rows, cut into chunks two ways, each chunk a card with its
// lines. On the left the chunks of four lines that shipped: only the first
// has the header. On the right every chunk begins with the header. The row
// that a question asks about is marked in both, played at a reading pace. The
// model (tableChunksModel.js) runs the same functions as solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function TableChunksViz() {
  const data = useMemo(() => JSON.parse(tableJson), []);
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
      ariaLabel="A table of plans with the columns plan, seats, gigabytes, and euros, and seven rows, cut into chunks two ways. On the left, as shipped, three chunks of at most four lines: the first has the header and the rows of Free and Starter and a green strip; the second has the rows of Team, Business, Scale, and Campus and no header, with a red strip; the third has the row of Enterprise alone, with a red strip. Beside the row of Team, which reads 25, 60, 99, a note asks which is the seats. On the right, four chunks that each begin with the header, with green strips, and two rows under it, the last chunk one row. Beside the row of Team a note says seats: 25. In motion, the lines of the table rise in, the cut eases the chunks apart, the strips grow down, rings close on each header, on the row of Team, and on the chunks without a header, each chunk on the right grows down over its lines, and every text rises in."
    />
  );
}
