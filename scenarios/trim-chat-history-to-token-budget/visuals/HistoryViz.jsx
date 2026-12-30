import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import conversationJson from '../python/fixtures/conversation.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './historyModel.js';

// The worked example's walk, played at a reading pace on its own conversation.
// The model (historyModel.js) runs the same trim_history as solution.py and
// lays the steps on a timeline; the shared driver handles the canvas, the
// caption, and the step buttons. After each rest the figure plays a further
// conversation (alternate-inputs.json), each traced by the lesson's Python in
// alternate-traces.json: a billing question where nothing that was dropped
// would still fit and what shipped spends more of the budget, then an export
// job where turn 2 would still fit and what shipped spends less.
export default function HistoryViz() {
  const instances = useMemo(() => [JSON.parse(conversationJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="A system message and seven chat turns weighed against a budget of eighty five tokens from the newest turn backward: five turns are kept, the walk stops at the first that does not fit, and the kept turns are sent oldest first. After each rest it trims a further conversation: a billing question at a budget of seventy two, where nothing that was dropped would still fit, then an export job at a budget of fifty four, where turn 2 would still fit and stays out"
    />
  );
}
