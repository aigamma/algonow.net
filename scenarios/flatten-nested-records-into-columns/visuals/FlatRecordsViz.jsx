import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import alternatesJson from '../python/fixtures/alternate-inputs.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './flatRecordsModel.js';

// The worked example's walk into a nested record, played at a reading pace on
// its own four records, and after each rest on two further sets of records
// (alternate-inputs.json), each traced by the Python suite. The model
// (flatRecordsModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, the
// step buttons, and the change of input.
export default function FlatRecordsViz() {
  const instances = useMemo(() => [JSON.parse(recordsJson), ...JSON.parse(alternatesJson)].map((data) => {
    const trace = buildTrace(data);
    const timeline = buildTimeline(trace, data);
    return { timeline, sceneAt: (seconds) => sceneAt(timeline, trace, data, seconds) };
  }), []);
  return (
    <LessonTimelineViz
      width={W}
      height={H}
      stepMs={STEP_MS}
      instances={instances}
      drawScene={drawScene}
      ariaLabel="On the left, one log record as a tree: an id, a model, token counts under usage with cache counts one level deeper, and a list of two tool calls. On the right, a table turned on its side, with a line for each of twelve columns, such as usage.cache.read and tools.1.name, and the values of four records across. Each value of the record on the left lands in the column named by the way to it. Below, what shipped for the same record: four columns, two of which hold the text of a Python dictionary and a Python list. From the flat table, 2,337 input tokens can be added up, and the one request with an error is visible. The lines of the record drop in; for what shipped, everything under usage and then under tools comes down into the one cell that holds it as text; in the walk a white bar goes from value to value, each value travels to its cell in the table, and its column name comes up from the path joined by dots; the other records fill their cells from the top down; and the values of usage.input and usage.cache.read travel down into the line that adds them up. After each rest it replays two further sets of records: four calls of a support bot, where the third, on the pro model, searched the knowledge base and then issued a refund, the last hit a rate limit, and the flat table adds up 2,899 input tokens and 1,280 read from the cache; then four calls that extract documents, where the first has no cache, so the columns of its tool call come before the columns of the cache, the third read a PDF and then a page by OCR, the last was overloaded, and the table adds up 10,227 input tokens and 5,960 read from the cache"
    />
  );
}
