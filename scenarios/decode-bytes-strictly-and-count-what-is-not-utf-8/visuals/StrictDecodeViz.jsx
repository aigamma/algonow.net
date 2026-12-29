import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import recordsJson from '../python/fixtures/records.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './strictDecodeModel.js';

// Seven records as rows: at the left the text as the loader that shipped
// reads it, with a red mark where it dropped a byte, and at the right the
// encoding that the rule reads the record with and its text, played at a
// reading pace. The model (strictDecodeModel.js) reads UTF-8 and Windows-1252
// by their own rules, as solution.py does with Python's codecs, and lays the
// steps on a timeline; the shared driver handles the canvas, the caption, and
// the step buttons.
export default function StrictDecodeViz() {
  const data = useMemo(() => JSON.parse(recordsJson), []);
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
      ariaLabel="Seven records as rows. At the left stands each text as the loader that shipped reads it. The first four read the same both ways: the invoice is wrong; a cafe order with its accent; a naive question with its two dots; and a refund of 20 euros with its euro sign. In the fifth, the word cafe has lost its accented letter, and a red mark stands where the byte e9 was dropped. In the sixth, the euro sign after the price of 20 is gone, with a red mark for the byte 80. In the seventh, a red mark stands for the byte 81. At the right, by the rule, the first four records are read as utf-8; the fifth and the sixth are read as cp1252, with the accented letter and the euro sign back, in green; and the seventh fits neither and is set aside with its 15 bytes. A tally counts 4 records read as utf-8, 2 as cp1252, 1 set aside, and 3 bytes dropped as shipped. In motion, each record drops into its row as it fades in, one after another from the top. The three red marks grow down from their tops together as their bytes drop in under them, and then a red ring closes on each byte in turn. Each strict read drops into its row as it comes, with its text, and a ring closes on the three records that raise an error once the last of them is read. Each of those three is read again with the second encoding, one after another, and a green ring closes on the accented letter, then on the euro sign, then on the record set aside. The counts drop in, and each is ringed with what it counts: the four records read as utf-8, the two read as cp1252, the one set aside, and the three dropped bytes. Each result rises in, and a ring closes on the bytes that are gone as shipped, on no byte is dropped, and on the ids known in the practice variation"
    />
  );
}
