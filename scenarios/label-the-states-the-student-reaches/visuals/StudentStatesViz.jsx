import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import tasksJson from '../python/fixtures/tasks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './studentStatesModel.js';

// Two grids with a row for each of the ten tasks and a box for each move of
// the student. In the left grid the student has the rows that the teacher's
// runs gave it: after a slip it is in a state with no row, and the boxes are
// red to the end of the row. In the right grid it has three rows more, for
// the states that it reached: after a slip one light box follows, and the
// task goes on to its end. Played at a reading pace. The model
// (studentStatesModel.js) is a JavaScript port of solution.py and really
// runs the student in the browser; the shared driver handles the canvas,
// the caption, and the step buttons.
export default function StudentStatesViz() {
  const data = useMemo(() => JSON.parse(tasksJson), []);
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
      ariaLabel="A picture with two grids, each with a row for each of ten tasks and a box for each move of the student. The left grid is the student as it shipped, with the four rows that the runs of the teacher gave it. Five tasks have four dark boxes and a green box at the end: they are done. In the other five the student slips, and from the next move on every box is red, to the eighth and last move: the student is in a state that it has no row for, and the task is not done. Marks under three of the red boxes show the three states that the teacher is asked about. The right grid is the student with three rows more. The five tasks with a slip now have one light box after the slip, then dark boxes again, and a green box after six moves: all ten tasks are done. Three lines at the bottom give the results, and a last line gives the practice variation. In motion each task comes in turn, its number dropping into place and its boxes growing in from the left one move after another; after a slip each red box grows in as the move is counted; the marks grow in under the boxes and the lines rise in; and rings close on the moves of the first task, the red boxes of each task that slipped, the states asked about, each light box, and the counts of each result"
    />
  );
}
