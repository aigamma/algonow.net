import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import ticketsJson from '../python/fixtures/tickets.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './timeSplitModel.js';

// The worked example's twenty tickets and the two ways to hold some of them
// back, the shuffle that shipped and the split at a day, played at a reading
// pace. The model (timeSplitModel.js) runs the same functions as solution.py
// and lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function TimeSplitViz() {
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
      ariaLabel="Three rows of twenty tiles, one for each ticket, in order of time over four weeks. The first row has the tickets t01 to t20, and the three tickets of a new topic, passkey, in the last week. The second row is the split that shipped, a shuffle: the evaluation tickets are t04, t08, t10, t13, and t16, spread over all four weeks, and each of them is marked as older than the newest training ticket. The third row is the split by time, with a line before 2026-03-23: the fifteen tickets before it are for training, and the last five, t16 to t20, are for evaluation. As shipped, the tickets land in the order the shuffle drew them, the five held back last; a line then runs back in time from the newest training ticket, and an outline grows around every evaluation ticket it passes. By time, the same check passes none"
    />
  );
}
