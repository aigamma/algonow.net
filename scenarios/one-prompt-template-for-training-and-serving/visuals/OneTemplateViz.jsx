import { useMemo } from 'react';
import LessonTimelineViz from '../../../src/viz/LessonTimelineViz.jsx';
import chatsJson from '../python/fixtures/chats.json?raw';
import { W, H, STEP_MS, buildTrace, buildTimeline, sceneAt, drawScene } from './oneTemplateModel.js';

// One chat in three rows of cells, a character in each: the text that
// the training script wrote, the prompt that the serving code built as
// shipped, and the prompt of the rule. The prompt that shipped is
// compared with the text up to their first difference; the prompt of
// the rule is the beginning of the text, cell for cell. Played at a
// reading pace. The model (oneTemplateModel.js) is a JavaScript port of
// solution.py and really builds and compares the texts in the browser;
// the shared driver handles the canvas, the caption, and the step
// buttons.
export default function OneTemplateViz() {
  const data = useMemo(() => JSON.parse(chatsJson), []);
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
      ariaLabel="A picture of one support chat written as text three times, in three rows of cells with one character in each cell; a space is drawn as a dot and a line break as a hook. The first row is the text that the training script wrote: the question of the user, a line break, the name of the assistant with a colon, a space, the answer, the end token, and a line break, 65 characters in all. The second row is the prompt that the serving code built as shipped. It is the same as the training text for 25 characters; at character 25 the training text goes on with the first letter of the word assistant, and the prompt has a second line break, an empty line, and that cell is red. The third row is the prompt of the rule: the first 35 characters of the training text, cell for cell, ending right after the colon. What follows them in the training text is the answer and the end token. Under the rows stands a line for each of four chats: as shipped every one differs, and with the rule every one is its prompt and then its answer. Then the last cell of the prompt that shipped turns red as well: a space at its end. A last line gives the practice variation, in which a message comes with a space or a line break at an end"
    />
  );
}
