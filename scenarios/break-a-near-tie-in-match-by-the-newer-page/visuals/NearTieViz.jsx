import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import foundJson from '../python/fixtures/found.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './nearTieModel.js';

// Four questions, each with its three chunks as rows: the page, the day it
// was published, and a dot at its match. A band holds the near ties of the
// best match; a red ring marks the chunk that comes first as shipped and a
// green ring the one that comes first by the rule, played at a reading pace.
// The model (nearTieModel.js) is a JavaScript port of solution.py and lays
// the steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function NearTieViz() {
  const data = useMemo(() => JSON.parse(foundJson), []);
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
      ariaLabel="Four questions, each with three chunks as rows: the page, the day it was published, and a dot on an axis of the match from 0.40 to 0.90. A band 0.05 wide ends at the best match of each question. For the export question, the note of March 2024 matches 0.82 and the note of September 2026 matches 0.79: both lie in the band, a red ring marks the old note as first as shipped, and a green ring marks the new note as first by the rule. The same holds for the question about single sign-on, with notes of January 2025 and June 2026. For the password question the guide of 2022 matches 0.88 and stands alone in its band, so it is first both ways. For the question about inviting a teammate the guide of 2023 matches 0.81 and a note of August 2026 matches 0.78: the rule puts the note first, though the guide holds the answer. Two columns at the right give the place of each chunk as shipped and by the rule. In motion, each question drops into place and each dot slides along its line from 0.40 to its match. One question after another, the places drop into a column as a ring closes on the first chunk, red as shipped and green by the rule. The bands grow out to the left from their best match, and then a ring closes on the near tie inside each. Before the rule ranks a question where it takes a newer page, a green box closes on that page's day. Rings then mark the band of reset my password, with nothing in it but its best match, and its two first places; and, under the results, the guide for teams and the newer note that the rule puts before it. The amber ring closes last."
    />
  );
}
