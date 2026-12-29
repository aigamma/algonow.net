import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import eventsJson from '../python/fixtures/events.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './utcDaysModel.js';

// The worked example's twelve events, each with its timestamp as written, a
// dot at its moment on the clock of UTC, the day that the shipped rule files
// it under, and its day in UTC, played at a reading pace. The model
// (utcDaysModel.js) runs the same functions as solution.py and lays the steps
// on a timeline; the shared driver handles the canvas, the caption, and the
// step buttons.
export default function UtcDaysViz() {
  const data = useMemo(() => JSON.parse(eventsJson), []);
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
      ariaLabel="Twelve events in rows, each with its timestamp as a server wrote it. Ten of them have a dot on a clock of UTC that runs across two midnights, from the evening of the third of March to the morning of the fifth, and the dots stand in the order of time. Beside each row stand two days: the day as shipped, which is the first ten characters of the text, and the day of the moment in UTC. For six events the two differ, and those are outlined in red. Two events have no moment, one without an offset and one in another format, and are set aside. In motion each dot comes in at the time its text names and glides by its offset to its moment in UTC, taking the color of the day it crosses into."
    />
  );
}
