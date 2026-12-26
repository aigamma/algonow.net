import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import requestsJson from '../python/fixtures/requests.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './drainFirstModel.js';

// Eight requests as bars on a line of seconds, drawn twice: as shipped, where
// the process exits at the signal and the requests in flight are cut off, and
// with a drain, where they go on in the grace. A clock fills the bars with
// the work that is done, played at a reading pace. The model
// (drainFirstModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function DrainFirstViz() {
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
      ariaLabel="Two pictures of the same eight requests, each a bar on a line of seconds from 0 to 80, from the second the request arrives to the second its answer ends. A line marks the signal to stop at second 20. In the first picture, as shipped, the process exits at second 20: three requests that are in flight then, with ends at seconds 29, 46, and 78, are filled only up to the signal, and the rest of each has a red frame and the words cut off. In the second picture, with a drain, those bars go on in green after the signal: the two that end at 29 and 46 finish, and the third is cut off at second 50, where the grace is over and the process exits. The two requests that arrive after the signal are sent elsewhere in both pictures"
    />
  );
}
