import CodeBlock from '../../src/components/CodeBlock.jsx';
import CutPromptViz from './visuals/CutPromptViz.jsx';
import solutionSource from './python/src/cut_prompt/solution.py?raw';
import starterSource from './python/src/cut_prompt/starter.py?raw';
import answerSource from './python/src/cut_prompt/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import examplesFixture from './python/fixtures/examples.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a model on support conversations. An example is a prompt, the
        conversation so far, and the answer that the model should learn to give. The model
        takes a limited number of tokens, and the script that shipped joined prompt and answer
        and kept the first tokens that fit. A long conversation filled the room by itself: its
        answer was cut in the middle, or was gone. The model was trained on answers that stop
        halfway, and some examples taught it nothing at all.
      </p>
      <p>
        <strong>The action to practice:</strong> when an example is too long, cut the prompt
        and keep the answer. The rule fits in three sentences:
      </p>
      <ul>
        <li>The answer is what the model learns from, so it stays whole.</li>
        <li>The room that the answer leaves goes to the end of the prompt, and the oldest tokens of the prompt are cut.</li>
        <li>An example whose answer leaves no room for any prompt is dropped, and counted.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four examples, each a prompt and an answer as lists of tokens,
        with words standing in for tokens, and room for 14 tokens. All of it is inline.
      </p>
      <table>
        <thead><tr><th>old address: 15 tokens of prompt, 6 of answer</th><th>what is kept</th><th>of the answer</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>the first 14 tokens: all of them prompt</td><td>0 of 6</td></tr>
          <tr><td>by the rule</td><td>the last 14 tokens: 8 of the prompt, then the answer</td><td>6 of 6</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed:
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. An answer needs enough of its question. Cut to its last five
        tokens, the prompt of logged out reads "few minutes since the update": the model would
        learn to answer a complaint that it cannot see. As the practice file is written,{' '}
        <code>fit</code> keeps whatever room the answer leaves, as the worked example does, and{' '}
        <code>least</code> is not used. Change <code>fit</code> so that an example is dropped
        when its prompt would be cut to fewer than <code>least</code> tokens. A prompt that
        fits whole is never dropped, however short it is. The file below has the four
        examples, the two numbers, <code>fit</code> as shipped, and three checks at the bottom;
        as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Take the cut prompt into a name of its own, and compare its
        length with <code>least</code>, and with the length of the whole prompt.
      </p>
      <p>
        <strong>Expected result.</strong> 2 of 4 examples kept.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One name for the cut prompt, and one test with two parts. There are three mistakes
          to look for. Comparing the length alone drops every short prompt, also one that fits
          whole. Comparing the room with the least does the same in another way: a prompt of
          two tokens with room for four is whole, and is dropped. And a test with at most, in
          place of fewer than, drops a prompt that is cut to exactly the least. On 5,000
          seeded examples with room for 512 tokens, a least of 64 tokens drops 7 examples,
          where the practice file as shipped drops 5. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/cut_prompt/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four examples of a prompt and an answer as lists of tokens, cut_right (what shipped: the first tokens that fit), fit (the answer whole after the end of the prompt, or None), and a demonstration. Runs alone.' },
    { path: 'python/src/cut_prompt/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the four examples, a least number of prompt tokens, fit as shipped, and three checks. Prints NOT OK until an example is dropped whose prompt would be cut under the least.' },
    { path: 'python/src/cut_prompt/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what shipped for every limit, every fitted example against one built from the end token by token, the example with no room, the example that fits, which tokens are cut, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement of what shipped on seeded examples is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/examples.json', role: 'fixture', language: 'json', source: examplesFixture,
      description: 'The examples and the limit exactly as solution.py defines them, and the least of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped
        the example called old address is all prompt and no answer; by the rule its answer
        stands whole at the end, after the newest 8 tokens of its prompt; an example that fits
        stays as it is; and an answer that fills the room is dropped. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a cut at the wrong end. The end of an example is
        the part that the model learns from.
      </p>
      <p>
        <strong>What shipped, on the same examples.</strong> As shipped 1 of 4 examples has
        its whole answer: one answer is gone, and two stop in the middle, with no end marker.
        By the rule 3 of 4 have their whole answer, and 1 is dropped.
      </p>
      <p>
        <strong>How it was checked.</strong> Every fitted example is compared with one that
        is built from the end, token by token, and an example that is kept is always the last
        tokens of prompt and answer, where what shipped kept the first. The measurement is a
        seeded world of 5,000 examples with the lengths of support conversations and room for
        512 tokens; 1,366 of them are too long. Its lengths are made up, and no model is
        trained: what a model learns from a cut answer is not measured. As shipped 3,634
        answers are whole, 336 stop in the middle, and 1,030 are gone. By the rule 4,995
        examples are kept, all with their whole answer, and 5 are dropped. A longer limit makes
        the loss smaller and does not end it: with room for 2,048 tokens, 58 answers are still
        cut or gone as shipped. The rule has a price, which is measured too: it cuts 553,104
        tokens of prompts, where what shipped cut 443,013 tokens of prompts and 112,901 of
        answers; a prompt that is cut keeps 62 in 100 of its tokens on average.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the examples, <code>cut_right</code>, <code>fit</code>,
        and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of pairs of lists.</strong> Each example is a name with a
          prompt and an answer, and{' '}
          <code>for name, (prompt, answer) in EXAMPLES.items()</code> takes it apart.
        </li>
        <li>
          <strong>Two lists added.</strong> <code>prompt + answer</code> is a new list with
          the items of both; neither list is changed.
        </li>
        <li>
          <strong>A slice from the start.</strong> <code>[:limit]</code> is the first{' '}
          <code>limit</code> items.
        </li>
        <li>
          <strong>A slice from the end.</strong> <code>prompt[-room:]</code> is the last{' '}
          <code>room</code> items, and the whole list when it has fewer.
        </li>
        <li>
          <strong>The trap of minus zero.</strong> <code>prompt[-0:]</code> is the whole
          list, because minus zero is zero. So <code>if room &lt; 1</code> comes first.
        </li>
        <li>
          <strong>None for no result.</strong> <code>fit</code> returns <code>None</code>{' '}
          for an example that is dropped, and the caller asks <code>is None</code>.
        </li>
        <li>
          <strong>max with zero.</strong> <code>max(0, ...)</code> keeps a count from going
          under zero, where the prompt alone is longer than the limit.
        </li>
        <li>
          <strong>True counted as one.</strong>{' '}
          <code>whole_shipped += kept == len(answer)</code>.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one example</strong> both ways: old address, with 15 tokens of prompt, 6 of answer, and room for 14.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>what is counted</td><td>prompt and answer, joined: 21 tokens</td><td>the answer first: 6 tokens, so room for 8</td></tr>
          <tr><td>what is taken</td><td>the first 14 of the 21</td><td>the last 8 of the prompt, and the answer</td></tr>
          <tr><td>the prompt</td><td>14 of 15 tokens</td><td>8 of 15 tokens</td></tr>
          <tr><td>the answer</td><td>0 of 6 tokens</td><td>6 of 6 tokens</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The answer stays whole, because it is the part
        that the model is trained to give: a cut answer teaches it to stop in the middle, and
        an answer that is gone teaches nothing. The prompt is cut at the left, because the
        newest turns stand nearest to the answer. An answer that does not fit is dropped, and
        not cut, for the same reason as the first. The dropped examples are counted, so that a
        limit that drops many of them shows. And <code>cut_right</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When something has to be cut to fit,
        decide first what may not be cut. The limits: the oldest part of a prompt may hold
        what the answer is about, such as an instruction at its start. A prompt can be cut to
        its last token, and that is the practice variation. An answer that is too long is
        never seen by the model. And the count has to be made in the tokens of the model,
        where this file counts words.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CutPromptViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own examples at a reading pace: about
          thirty-one seconds in all. The four examples come in as lines of words, the prompt
          in grey and the answer in white. A mark appears after the fourteenth word of each
          long example, and then the words after it are struck out, as shipped: for three
          examples those are words of the answer, in red. Then each example is shown a second
          time, on a line under the first, and the cut of the rule is made: the oldest words
          of the prompt are struck out, and the answer stays whole, in green. One example is
          struck out as a whole and marked as dropped. The count at the right says how much of
          each answer is kept. Lines at the bottom give both results and the result of the
          practice variation. In motion, each example drops in by its name and then its words
          drop in one after another, the mark of the limit glides from the start of each long
          line to its fifteenth word, each strike runs across its word from the mark to the
          end of the line, by the rule the mark glides back from the end of the line before
          the strikes run over the oldest words, and rings close on the counts that matter and
          on the five words of the prompt that the practice finds too few. Step through with
          the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions run in the browser and is compared
          with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The first tokens that fit (what shipped)',
      preferWhen: 'What matters stands at the start: a text to classify, with its label kept somewhere else.',
      cost: 'With prompt and answer in one sequence, the answer is what is cut: in 5,000 seeded examples 1,030 answers were gone and 336 stopped in the middle.',
    },
    {
      name: 'The answer whole, after the end of the prompt (this lesson)',
      preferWhen: 'The model learns from the end of an example, and the newest part of the prompt matters most.',
      cost: 'Tokens of prompts pay for it: 553,104 were cut, where what shipped cut 443,013, and a prompt that is cut keeps 62 in 100 of its tokens on average.',
    },
    {
      name: 'Drop every example that is too long',
      preferWhen: 'Few examples are too long, and nothing sets them apart from the others.',
      cost: 'The long conversations are the ones that go: 3,634 of 5,000 examples were left, with prompts of 195 tokens on average, where the whole set has 365.',
    },
  ],
};
