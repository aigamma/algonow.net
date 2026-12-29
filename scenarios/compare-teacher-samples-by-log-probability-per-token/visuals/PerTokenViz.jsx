import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import samplesJson from '../python/fixtures/samples.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './perTokenModel.js';

// A row for each of nine samples that a teacher wrote for three tickets,
// three to a ticket. A column stands for each token: the higher it is, the
// less likely the teacher found the token. Beside the columns the total
// log probability of the sample appears, and the word "kept" in red at the
// highest total of each ticket: twice that is a text of two tokens. Then
// the log probability per token appears, and the word "kept" in green at
// the highest of each ticket: the whole answers. A line says what a number
// per token means, and amber marks the samples that the practice variation
// leaves out of the choice. Played at a reading pace. The model
// (perTokenModel.js) is a JavaScript port of solution.py and really
// computes in the browser; the shared driver handles the canvas, the
// caption, and the step buttons.
export default function PerTokenViz() {
  const data = useMemo(() => JSON.parse(samplesJson), []);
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
      ariaLabel="Nine samples that a teacher wrote for three support tickets, three for each, with a column for every token whose height shows how unlikely the teacher found the token. The total log probability of a sample is the sum over its tokens, so it falls with every token. For ticket 1 the totals are minus 0.90 for Thanks, with 2 tokens, minus 1.40 for an answer of 7 tokens, and minus 8.40 for a text of 12 tokens: by the total, Thanks is kept. For ticket 2, Sorry, with 2 tokens, is kept, and for ticket 3 an answer of 7 tokens. Per token the numbers of ticket 1 are minus 0.45, minus 0.20 and minus 0.70, and the answer of 7 tokens is kept; for ticket 2 an answer of 9 tokens, and for ticket 3 the same answer as before. By the total the shortest sample of its ticket is kept 2 times of 3, and per token 0 times. A log probability of minus 0.20 a token means that a typical token had a probability of 0.82. In the practice variation, samples under 5 tokens are left out of the choice unless no sample of the ticket is long enough. In motion, the samples drop into their rows one after another, and the columns of each grow up from their ticks, from its first token to its last. Before each total drops in, a red line runs along the ticks of its sample, the sum over its tokens, and fades once the total is in place. A red ring closes on the highest total of each ticket as its word kept drops in, and the result rises in. Each number per token slides in from the left. A green ring closes on the highest number per token of each ticket as its word kept drops in, and the result rises in. Rings close on the minus 0.20 and then on the answer it belongs to. In the practice variation, amber rings close one after another on the numbers of tokens of the four samples under 5 tokens, and the result rises in."
    />
  );
}
