import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import eventsJson from '../python/fixtures/events.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './stampUnitsModel.js';

// Ten events from three sources, one line each: the id, the source, and
// the stamp as it was written. In red, as shipped, every stamp is read as
// seconds and filed under its day: three events land on the two days of
// the batch, six lie millions of days later and one on the first day of
// 1970. Then the first moment of the batch in seconds, milliseconds and
// microseconds, and the window of the rule. In green, the rule: each stamp
// is read in the one unit that puts it inside the window, with its moment
// and its day, and the zero is set aside. Amber shows the practice
// variation, the units that each source wrote. Played at a reading pace.
// The model (stampUnitsModel.js) is a JavaScript port of solution.py and
// really reads the stamps in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function StampUnitsViz() {
  const data = useMemo(() => JSON.parse(eventsJson), []);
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
      ariaLabel="Ten events of an assistant from three sources, each with a stamp: a number counted from the first moment of 1970. The api writes 1767225600.5, the web client 1767225660000 and the export of the warehouse 1767225720000000: seconds, milliseconds and microseconds. As shipped every stamp is read as seconds and an event is filed under the day that its stamp divided by 86400 gives. Events 1, 4 and 8 land on days 20454 and 20455, the two days of the batch. Six events land on days from 20454000 on, far in the future, and the event with a stamp of 0 on day 0, the first day of 1970. The first moment of the batch is 1767225600 in seconds, 1767225600000 in milliseconds and 1767225600000000 in microseconds. With the rule a time has to lie in a window from the first day of 2024 to the third day of 2026, and a stamp is read in the one unit that puts it inside. Three stamps are read as seconds, four as milliseconds and two as microseconds, among them the last stamp of the api, which came in milliseconds. Nine of ten events are filed under days 20454 and 20455, and the event with the zero is set aside, since no unit puts its stamp inside the window. In the practice variation each source gets a list of the units that it wrote: the api wrote seconds and then milliseconds, and is the one source of three with more than one unit. In motion each event, its day as shipped and its reading of the rule rise into their lines one after another, each box with its line."
    />
  );
}
