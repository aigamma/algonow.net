import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './streamTimingModel.js';

// The worked example's twelve streamed answers, each drawn on the clock of
// its own request: a thin line for the wait, a bar for the stream with a tick
// for each chunk, the limit of the total time, the limit of the first token,
// and the alerts of each way, played at a reading pace. The model
// (streamTimingModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function StreamTimingViz() {
  const data = useMemo(() => JSON.parse(requestsJson), []);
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
      ariaLabel="Twelve rows, one for each streamed answer, on an axis of seconds since its request was sent. A thin line shows the wait for the first token, and a bar shows the stream, with a tick for each chunk. A red line at 8 seconds is the limit as shipped: five bars end beyond it, two of them long answers that started at once and flowed well. A green line at 2 seconds is the limit for the first token: three waits cross it, and one request has no token at all. One bar is red because its flow is 12.5 tokens a second. Beside each row stand the alert as shipped and the reason found with the two measures. In motion, each stream plays out on its own clock as its row comes in, ten times as fast as it ran"
    />
  );
}
