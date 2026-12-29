import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import streamJson from '../python/fixtures/stream.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './streamDecodeModel.js';

// A row of forty cells, one for each byte of a reply in French that has a
// euro sign of three bytes and an e with a circumflex of two. Over the
// cells stand the characters, each over the bytes that spell it, and
// lines show where the four reads from the network end: two of them
// inside a character. A row for what shipped shows the text of each read
// decoded alone, with a red box for every mark, and a row for the rule
// shows the characters that one decoder gives read by read, in green,
// with a bar under each byte that waited for the next read. A red line
// shows a stream that stops early, and amber shows the practice
// variation. Played at a reading pace. The model (streamDecodeModel.js)
// is a JavaScript port of solution.py and of the UTF-8 decoder that it
// uses, and really computes in the browser; the shared driver handles the
// canvas, the caption, and the step buttons.
export default function StreamDecodeViz() {
  const data = useMemo(() => JSON.parse(streamJson), []);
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
      ariaLabel="A reply in French of 37 characters and 40 bytes: a euro sign is three bytes and an e with a circumflex is two. The network hands the bytes over in four reads, and two of the three cuts fall inside a character: one after the first byte of the euro sign and one after the first byte of the e with a circumflex. As shipped each read is turned into text alone, and the customer gets five marks for bytes that could not be read, where the two characters were. With the rule one decoder keeps the one byte of the unfinished character after the second read and after the third, and gives the character with the next read, so the text has no marks and is the reply as it was sent. A stream that stops after three reads ends inside a character, and the decoder raises UnicodeDecodeError, unexpected end of data. In the practice variation, a stream with a byte that is no UTF-8 raises an error as the file ships, and with the change it arrives with one mark where the byte was. In motion, each byte drops into its cell as it comes, one after another, and each character drops in over its bytes with its last byte; a ring closes on the three bytes of the euro sign and then on the two of the e. The reads come one after another: the number of each drops in, the line where the read before it ends grows down from its top, and a ring closes on each character that a cut falls inside, with its bytes. As shipped, the text of each read alone drops in piece by piece, a red box for each mark, and a red ring closes on the marks of each cut character once all of them are there. With the rule, the characters of each read drop in, in green; a ring closes on the byte that waits after a read and holds until the next read, as a green ring closes on the character it completes. The bars of the bytes that waited grow from their left, and a green ring closes on the row of the rule, the reply as it was sent. The bar of the early stop grows and a red ring closes on the byte that still waited. In the practice variation a red ring closes on the error as the file ships, and then an amber ring on the mark that stands for the bad byte with the change. Every line of text rises in as it fades in."
    />
  );
}
