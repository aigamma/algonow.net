import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import searchesJson from '../python/fixtures/searches.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './closestWordModel.js';

// A block for each of three searches of a help center, each with one word
// that the index does not have. At the left the search, what shipped finds
// (no page, in red), and what the rule finds, in green. At the right the
// three words of the index that are closest to the word that was typed,
// each with a bar as long as it is close, and a line at the bar of the
// rule: refund and password reach it and are read in place of the slips,
// and order, the closest word to opera, stays under it. A second line
// shows the lower bar that would read opera as order, and amber shows the
// two equally close words of the practice variation. Played at a reading
// pace. The model (closestWordModel.js) is a JavaScript port of
// solution.py and of the two things of difflib that it uses, and really
// computes in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function ClosestWordViz() {
  const data = useMemo(() => JSON.parse(searchesJson), []);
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
      ariaLabel="Three searches of a help center whose index has 24 words from 5 pages. Each search has one word that the index does not have: refnud policy, pasword reset, and delivery opera. As shipped every word is looked up as it was typed, and none of the three searches finds a page. For each word that the index does not have, bars show how close the three closest words of the index are, from 0 to 1: refund is 0.83 from refnud, password is 0.93 from pasword, and order, the closest word to opera, is 0.60. A line marks the bar of 0.80. With the rule refnud is read as refund and its search finds page P1, pasword is read as password and its search finds page P2, and opera has no close word, so its search still finds no page. With a bar of 0.60 opera would be read as order and the search would find page P4. In the practice variation, erport is as close to export as to report, 0.83 each, and the search asks which one was meant. In motion the line of the bar grows down the figure and each closest word that reaches it turns green as the line passes; once the lower line is down, a ring closes on order."
    />
  );
}
