import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import pagesJson from '../python/fixtures/pages.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './oneModelModel.js';

// Eight help pages in rows, each with the model that made its vector. A
// question is asked, and a bar shows the match of every page. A page with
// an old vector scores like noise, and another page comes first by chance.
// Then the rule refuses the index, six pages are embedded again, and the
// same question finds its page. Played at a reading pace. The model
// (oneModelModel.js) is a JavaScript port of solution.py and really embeds
// and ranks in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function OneModelViz() {
  const data = useMemo(() => JSON.parse(pagesJson), []);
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
      ariaLabel="A picture of eight help pages in rows, each with its name, the embedding model that made its vector, and the beginning of its text. Six pages have a vector of the old model, and two, p4 and p7, were edited and have a vector of the new model. A question about resetting a password is asked, and a bar beside every page shows its match. The page about the password, p1, has an old vector: its bar is short, 0.10, and it stands at place 5, while p5 comes first with 0.13 by chance. A question about exporting data finds its page p4 first, because that page has a new vector. A table lists five questions: as shipped two find their page first. Then a line says that the rule refuses the index, because 6 of 8 chunks have no vector of the new model. The six pages are embedded again, their model turns to new, the first question is asked once more, and now p1 comes first with 0.20. In the table all five questions find their page. A last line shows the practice variation: part of the way through a change, the search as shipped moves to the new model at once"
    />
  );
}
