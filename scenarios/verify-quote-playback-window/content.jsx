import CodeBlock from '../../src/components/CodeBlock.jsx';
import Walkthrough from './visuals/Walkthrough.jsx';
import solution from './python/src/cue_window/solution.py?raw';
import starter from './python/src/cue_window/starter.py?raw';
import answer from './python/src/cue_window/practice_answer.py?raw';
import tests from './python/tests/test_lesson.py?raw';
import expected from './python/fixtures/expected-output.txt?raw';
import practice from './python/fixtures/expected-practice-output.txt?raw';

const snippet = answer.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trimEnd();

export const content = {
  brief: (
    <>
      <p>The transcript marks a sentence from second 12 to second 18. Search finds that exact sentence in five synthetic results from the same recording. Only the playback links differ.</p>
      <p><strong>Clip windows in seconds</strong> &nbsp; 6 to 12, 9 to 15, 12 to 18, 8 to 20, 18 to 22.</p>
      <p>Write a function that returns <code>miss</code>, <code>partial</code> or <code>whole</code>. A player starts at the first timestamp and stops when it reaches the second. Give yourself a moment to decide whether the first clip contains any of the quote.</p>
      <h3>Expected output</h3>
      <pre className="expected-output">{expected.trimEnd()}</pre>
    </>
  ),
  visual: <Walkthrough />,
  solution: (
    <>
      <p>A pair such as <code>(12, 18)</code> is a tuple. The assignment <code>start, end = cue</code> unpacks the two values into separate names. We use whole seconds here. The same comparison works in integer milliseconds if every timestamp uses that unit and the same clock.</p>
      <p>The <code>if</code> guard checks both durations. If either pair is empty or reversed, <code>raise ValueError</code> stops the calculation. Calling a broken timestamp a missed quote would hide a data problem.</p>
      <p>Take the later start with <code>max</code> and the earlier stop with <code>min</code>. For the second clip, the player starts at nine. Nothing from the quote plays until twelve. Playback ends at fifteen, leaving three of the six seconds. For the first clip those two boundaries coincide at twelve, giving zero seconds.</p>
      <p><code>return</code> ends a call as soon as a rule applies. In the example block, which runs when you execute the file directly, <code>[]</code> creates an empty list. Each pass through the loop uses <code>append</code> to record one verdict. The assertion checks all five in order.</p>
    </>
  ),
  evidence: (
    <>
      <p>Slide the first window forward by one second. Its label changes to partial. Extending its end to second 18 makes it whole. The quoted text stayed exactly the same through both edits.</p>
      <p>Test the location of retrieved evidence separately from its content. This check assumes the cue is accurate and the player opens the right recording. A shifted transcript and a shifted link could agree perfectly while both miss the speaker.</p>
    </>
  ),
  starter: (
    <>
      <p>Give the listener one second to get oriented. If a clip covers the whole cue but starts less than a second beforehand, return <code>no lead-in</code>. Preserve the other labels. Replace the marked section where the starter raises <code>NotImplementedError</code>.</p>
      <pre className="expected-output">{practice.trimEnd()}</pre>
      <details><summary>Hint</summary><p>Only the whole branch needs to change. The clip that begins at twelve now fails the extra requirement. The one beginning at eight passes.</p></details>
      <details><summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={snippet} />
      </details>
    </>
  ),
  files: [
    { path: 'python/src/cue_window/solution.py', role: 'reference', language: 'python', source: solution, primary: true, description: 'Run this file on its own.' },
    { path: 'python/src/cue_window/starter.py', role: 'starter', language: 'python', source: starter, primary: true, description: 'Replace the marked lines to complete the variation.' },
    { path: 'python/src/cue_window/practice_answer.py', role: 'reference', language: 'python', source: answer, description: 'Complete practice solution.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: tests, description: 'Regression and fixture checks.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expected, description: 'Worked output.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: practice, description: 'Practice output.' },
  ],
  tradeoffs: [
    {
      name: "Check the playback start alone",
      preferWhen: "You need to know whether the first word can be heard.",
      cost: "The clip can still cut off the rest of the sentence."
    },
    {
      name: "Listen to a sample of the recordings",
      preferWhen: "You need to validate the transcript clock and the underlying audio.",
      cost: "A listening sample takes time and leaves the other links untested."
    },
  ],
};
