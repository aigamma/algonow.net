import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import weeksJson from '../python/fixtures/weeks.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './classNumbersModel.js';

// Four small lists of classes with their numbers, and under them a column
// for each of twelve tickets of two weeks: its true class, the number that
// was stored for it, and the class that the number reads as. As shipped
// the numbers of week two are made anew by the alphabet, a new class comes
// first, and the six numbers of week one read as other classes, in red.
// With the rule the new class gets the next free number, and all twelve
// read as what they were, in green. A line shows the map as it is saved,
// and an amber line the map of the practice variation with a retired
// class. Played at a reading pace. The model (classNumbersModel.js) is a
// JavaScript port of solution.py and really computes in the browser; the
// shared driver handles the canvas, the caption, and the step buttons.
export default function ClassNumbersViz() {
  const data = useMemo(() => JSON.parse(weeksJson), []);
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
      ariaLabel="Twelve support tickets of two weeks, each with its class, and the number that is stored for it. In week one there are three classes, numbered by the alphabet: billing 0, bug 1, shipping 2. In week two a new class appears, account. As shipped the numbers are made anew from the classes of the week, so account is 0, billing 1, bug 2, and shipping 3: every class of week one has another number. Read with the numbers of week two, the six stored examples of week one are other classes than they were: billing reads as account, bug as billing, and shipping as bug. With the rule a class keeps its number and the new class gets the next free one, so account is 3, the stored numbers are 0 1 2 1 0 2 3 1 0 3 2 1, and all twelve read as what they were. The map is saved beside the examples. In the practice variation the class bug is retired: taken out of the map, the next new class gets the number 3, which account has; kept in the map, bug holds the number 1 and the new class gets 4. In motion each class of week one glides from its row of week one to its row of week two, one row lower as shipped and straight across with the rule; the tickets drop into their columns as their boxes grow; and rings close on the classes that moved, the examples misread, the numbers kept, the new classes, and the practice variation."
    />
  );
}
