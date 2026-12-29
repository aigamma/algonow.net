import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './recordLedgerModel.js';

// The worked example's 24 tickets as squares in the color of their product,
// sent through the four stages: each column shows what a stage keeps, with
// what it drops and its reason below, and then what is written of each
// product, played at a reading pace. The model (recordLedgerModel.js) runs
// the same functions as solution.py and lays the steps on a timeline; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function RecordLedgerViz() {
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
      ariaLabel="Five columns of small squares, one square for each ticket, in the color of its product. The first column holds all 24 tickets. The next four show what each stage keeps: 22 after parse, 20 after the filter, 18 after dedupe, and 12 after the join. Under each stage stand the squares that it drops, with the reason: 2 for no text, 2 too short, 2 duplicates, and 6 for no label, of which 5 are in the color of the billing product. Below, a row for each product shows what is written: 6 of 10 for the app, 0 of 5 for billing, and 6 of 9 for the web. In motion, the tickets drop into the first column and a ring marks each billing ticket; in each stage the tickets glide into the new column, each ticket the stage drops falls into the row under it, where a red edge closes in, and a ring marks the sum; then the written tickets glide into the rows of their products, and a ring marks billing, of which none is written"
    />
  );
}
