import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import samplesJson from '../python/fixtures/samples.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './agreedSampleModel.js';

// Four prompts with three samples of the teacher each, one line for a
// sample. A bar shows the agreement of a sample, the mean share of words
// that it has in common with the other two; a red square marks the first
// sample, which is what shipped, and a green square the sample that the
// others agree with most, played at a reading pace. The model
// (agreedSampleModel.js) runs the same functions as solution.py and lays the
// steps on a timeline; the shared driver handles the canvas, the caption,
// and the step buttons.
export default function AgreedSampleViz() {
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
      ariaLabel="Four prompts, each with three samples of the teacher, one line for a sample. Each line has a bar and a number for the agreement of the sample with the other two, and then its text. Three samples are in violet, because a person marked them as off: the first sample about a refund, which talks about a bank, the last sample about an invoice, which refuses, and the first sample about a password, which answers another question. Their agreement is 0.00. A red square marks the first sample of each prompt, which is what shipped, and for two prompts that is a violet sample. A green square marks the sample with the highest agreement, and none of those four is violet. Beside the first prompt, the overlaps of its three pairs are written out: 0.00, 0.00, and 6 of 7 words, 0.86. In motion, each line, square, and text rises into its place as it fades in, and the bars grow; violet rings close on the samples that a person marked as off and on their agreement, a red ring on each first sample that went off, a green ring on each kept sample, white rings on the pair that shares words and on the mean, and a ring on each result."
    />
  );
}
