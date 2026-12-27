import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import gamesJson from '../python/fixtures/games.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './pairwiseFitModel.js';

// The Elo rating of four prompts after each of forty games, drawn twice: in
// the order of the file, and with the file turned around, where the first
// place goes to another prompt; and beside them the strengths that a fit to
// all games at once gives for both orders, played at a reading pace. The
// model (pairwiseFitModel.js) is a JavaScript port of solution.py and really
// rates and fits the games in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function PairwiseFitViz() {
  const data = useMemo(() => JSON.parse(gamesJson), []);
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
      ariaLabel="Two line charts of the Elo rating of four prompts after each of forty games. In the order of the file, steps ends first with 1055.5, ahead of strict with 1035.2, plain with 996.2, and brief with 913.1. With the same file turned around, strict ends first with 1058.8, ahead of steps with 1015.6, plain with 1012.3, and brief with 913.3. A column beside them gives the strengths of a fit to all games at once, the same for both orders: strict 1.81, steps 1.33, plain 0.93, brief 0.45"
    />
  );
}
