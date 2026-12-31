import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import checkpointsJson from '../python/fixtures/checkpoints.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './bestCheckpointsModel.js';

// The worked example's ten checkpoints and what is left on disk after every
// save, as shipped and with the rule, played at a reading pace. The model
// (bestCheckpointsModel.js) runs the same functions as solution.py and lays
// the steps on a timeline. After each rest it plays two further runs
// (alternate-inputs.json), each traced by the Python suite. The shared driver
// handles the canvas, the caption, the step buttons, and the change of input.
export default function BestCheckpointsViz() {
  const instances = useMemo(() => [JSON.parse(checkpointsJson), ...JSON.parse(alternatesJson)].map((data) => {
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
      ariaLabel="A chart of the evaluation loss of a fine-tuning run at ten steps, from 1000 to 10000. The loss falls from 1.92 to 1.07 at step 4000 and then rises to 1.55. Under the chart, two rows show which checkpoints are on disk. As shipped, the three latest stay: at the end steps 8000, 9000, and 10000, and the checkpoint of step 4000, which had the lowest loss, is marked as deleted. With the rule, the three lowest losses and the latest checkpoint stay: steps 4000, 5000, 6000, and 10000. Each checkpoint drops from the chart into the rows when it is saved, and collapses when it is deleted. After each rest the figure replays two further runs. First, a small adapter evaluated every 250 steps, nine checkpoints from 250 to 2250, whose loss hardly moves: it falls from 1.48 to 1.18 at step 1000 and climbs back to 1.49. As shipped the checkpoint of step 1000 is deleted after the save at step 1750, and at the end steps 1750, 2000, and 2250 are left, the lowest loss among them 1.27. With the rule steps 1000, 1250, 1500, and 2250 stay. In its practice the evaluation of the latest checkpoint, step 1250, fails, and with room for two, steps 500, 750, and 1250 stay. Then a longer run evaluated every 2000 steps, eight checkpoints from 2000 to 16000, whose loss falls steeply from 1.97 to 1.19 at step 8000 and blows up to 1.86. As shipped step 8000 is deleted after the save at step 14000, and steps 12000, 14000, and 16000 are left, the lowest loss among them 1.30. With the rule steps 8000, 10000, 12000, and 16000 stay. In its practice the evaluation of step 6000 fails, and with room for three, steps 4000, 8000, 10000, and 12000 stay"
    />
  );
}
