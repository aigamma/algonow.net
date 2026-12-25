import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import conversationJson from '../python/fixtures/conversation.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './historyModel.js';

// The worked example's walk, played at a reading pace on its own conversation.
// The model (historyModel.js) runs the same trim_history as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function HistoryViz() {
  const data = useMemo(() => JSON.parse(conversationJson), []);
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
      ariaLabel="A system message and seven chat turns weighed against a budget of eighty five tokens from the newest turn backward: five turns are kept, the walk stops at the first that does not fit, and the kept turns are sent oldest first"
    />
  );
}
