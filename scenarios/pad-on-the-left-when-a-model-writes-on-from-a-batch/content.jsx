import CodeBlock from '../../src/components/CodeBlock.jsx';
import LeftPadViz from './visuals/LeftPadViz.jsx';
import solutionSource from './python/src/left_pad/solution.py?raw';
import starterSource from './python/src/left_pad/starter.py?raw';
import answerSource from './python/src/left_pad/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import batchFixture from './python/fixtures/batch.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit scores its fine-tuned model during training. It gives the model the
        first words of held out answers, in batches, and compares what the model
        writes with what it should write. To make a batch, the shorter prompts are
        padded to the width of the longest. The pads went on the right, as they do
        in training. But the model writes on from the right end of a row, and there
        it found a pad, which it has never seen in that place. Every prompt but the
        longest of its batch got an empty answer, and the score said that the
        fine-tune had failed. In the measurement below, a stand-in that writes 44 of
        200 answers right scored 15 this way.
      </p>
      <p>
        <strong>The action to practice:</strong> pad on the left when a model writes
        on from a batch. The rule fits in three sentences:
      </p>
      <ul>
        <li>When the model is to write on from a batch of prompts, put the pads on the left.</li>
        <li>Then every row ends with the last token of its prompt.</li>
        <li>A prompt must get in a batch what it gets alone: check that it does.</li>
      </ul>
      <p>
        <strong>Input.</strong> Three prompts of two, one, and three tokens, and a
        small table that stands in for the model. All of it is inline.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>alone</th><th>pads on the right</th><th>pads on the left</th></tr></thead>
        <tbody>
          <tr><td>refunds take</td><td>five days</td><td>nothing</td><td>five days</td></tr>
          <tr><td>exports</td><td>are sent by mail</td><td>nothing</td><td>are sent by mail</td></tr>
          <tr><td>trials last two</td><td>weeks</td><td>weeks</td><td>weeks</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Expected output.</strong> <code>python solution.py</code> prints exactly this. The file holds its own
        input, so nothing else is needed.
      </p>
      <pre className="expected-output"><code>{expectedOutput}</code></pre>
    </>
  ),

  starter: (
    <>
      <p>
        Change one behavior. The model takes in only so many tokens of a prompt, and
        a prompt that is longer must be cut. As the practice file is written,{' '}
        <code>fit</code> cuts a long prompt at its end and keeps its first tokens.
        But the model writes on from the end of a row: with the end cut off, it
        writes on from the middle of the prompt. Change <code>fit</code> so that a
        long prompt is cut at its start and keeps its last tokens. A prompt that fits
        is not cut, and the list that <code>fit</code> is given is not changed. The
        file below has three prompts, a context of two tokens, <code>fit</code> as
        shipped, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> the same as the whole prompt gets alone: 3 of 3
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A negative start counts from the end, so <code>row[-width:]</code> is the
          last <code>width</code> tokens, and all of them when the row is shorter. A
          slice is a new list, so the prompt that was given stays whole. As shipped,
          the prompt <code>refunds take five</code> became{' '}
          <code>refunds take</code>, and the model wrote <code>five days</code>: the
          word that the prompt already had. In the seeded measurement, with a context
          of 3 tokens, 116 prompts were too long. Cut at the end, none of them got
          the answer of the whole prompt. Cut at the start, all of them did, because
          the stand-in looks at the last two tokens only; a real model also loses
          what the first tokens said. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/left_pad/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own prompts and a table that stands in for the model. Runs alone.' },
    { path: 'python/src/left_pad/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a prompt that is too long keeps its last tokens.' },
    { path: 'python/src/left_pad/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the prompts of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on 200 seeded prompts for a small stand-in model are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batch.json', role: 'fixture', language: 'json', source: batchFixture,
      description: 'The prompts, the table that stands in for the model, the pad and end tokens, and the limit as the files define them, with the prompts and the context of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the prompts are as they were; what each prompt gets alone; that as shipped
        only the longest prompt gets its answer; that with the pads on the left every
        prompt gets what it gets alone; where the pads of each side stand; that a
        batch of one row needs no pad; that the limit ends a row; and that an empty
        text counts as false. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a bad model. Nothing crashes,
        every batch comes back, and the answers are short or empty. The same model,
        asked one prompt at a time, answers well. That is the sign to look for: a
        score that depends on how the prompts were put into batches.
      </p>
      <p>
        <strong>What shipped, on the same prompts.</strong> With the pads on the
        right, 1 of 3 prompts gets what it gets alone. With the pads on the left, 3
        of 3 do.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 200 seeded prompts of
        2 to 6 tokens, and a stand-in for the model: a table from the last two tokens
        of a row to the token that most often followed them in 400 seeded texts.
        After a token that it never saw in that place, a pad among them, it ends the
        answer. All of it is made up. Asked alone, the stand-in writes the held out
        words for 44 of the 200 prompts. In batches of 8 with the pads on the right,
        only 51 prompts got what they get alone: the 44 that were the longest of
        their batch, and 7 that get no word alone either. 162 answers were empty, and
        the score was 15. In batches of 16 it was 13. With the pads on the left,
        every prompt got in a batch what it gets alone, at every batch size, and the
        score was 44.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the pad and end tokens, a limit, a table that
        stands in for the model, three prompts, <code>next_token</code>,{' '}
        <code>pad</code>, <code>generate</code>, <code>alone</code>,{' '}
        <code>same</code>, <code>show</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list times a number, and <code>+</code> on lists.</strong>{' '}
          <code>[PAD] * 2</code> is a list of two pads, and times 0 it is empty.{' '}
          <code>pads + row</code> is a new list with the pads first, and{' '}
          <code>row + pads</code> one with the pads last. Neither changes{' '}
          <code>row</code>.
        </li>
        <li>
          <strong>The last item.</strong> <code>row[-1]</code> is the last token of a
          row, whatever its length.
        </li>
        <li>
          <strong><code>get</code> with a fallback.</strong>{' '}
          <code>NEXT.get(row[-1], END)</code> is the word that follows the last
          token, and the end token when the table does not have it.
        </li>
        <li>
          <strong>A function handed to a function.</strong>{' '}
          <code>generate(next_token, rows, LIMIT)</code> gives the model to{' '}
          <code>generate</code> as a value, with no brackets after its name. The
          tests hand it another model the same way.
        </li>
        <li>
          <strong>A copy with <code>list</code>, and <code>break</code>.</strong>{' '}
          <code>list(row)</code> is a copy that can grow while the batch stays as it
          was. <code>break</code> leaves the inner loop at the end token.
        </li>
        <li>
          <strong>An empty text counts as false.</strong>{' '}
          <code>" ".join(answer) or "nothing"</code> is the words of an answer, and
          the word <code>nothing</code> when there are none.
        </li>
        <li>
          <strong>A width in an f-string, and assert with a message.</strong>{' '}
          <code>{'{...:<22}'}</code> writes a row to the left in 22 places.
        </li>
      </ol>
      <p><strong>Trace the batch</strong> with the pads on each side.</p>
      <table>
        <thead><tr><th>prompt</th><th>row, pads on the right</th><th>its last token</th><th>row, pads on the left</th><th>its last token</th></tr></thead>
        <tbody>
          <tr><td>refunds take</td><td>refunds take &lt;pad&gt;</td><td>&lt;pad&gt;</td><td>&lt;pad&gt; refunds take</td><td>take</td></tr>
          <tr><td>exports</td><td>exports &lt;pad&gt; &lt;pad&gt;</td><td>&lt;pad&gt;</td><td>&lt;pad&gt; &lt;pad&gt; exports</td><td>exports</td></tr>
          <tr><td>trials last two</td><td>trials last two</td><td>two</td><td>trials last two</td><td>two</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The model adds its tokens at the right
        end of a row, so that end has to be the end of the prompt, and whatever fills
        a row has to go on the other side. What a prompt gets alone is the answer to
        compare with, because alone it needs no pad at all. The stand-in ends an
        answer after a token it never saw in that place; a real model writes
        something there, and nobody can say what, which is worse than nothing. In
        the Transformers library the side is a setting of the tokenizer,{' '}
        <code>padding_side</code>, and its documentation says to set it to the left
        for this reason: a model is not trained to continue from padding tokens.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> What a model reads last counts
        most, so add and remove at the other end. The limits: this is for writing on
        from a prompt. In training the answer is in the row already and the loss is
        taken where the labels are, so pads on the right, with labels that are
        ignored, are fine there. A real model needs to be told which tokens are pads
        as well, with an attention mask, whichever side they are on. Batches of
        prompts of one length need no rule: with the prompts in the order of their
        lengths, batches of 8 had 13 pads where they had 373, and 187 of 200 prompts
        got their answer even with the pads on the right. And the stand-in is a
        table that looks at two tokens, so the numbers say how many prompts are
        harmed, and not what a real model writes.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LeftPadViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. First comes what each prompt gets when it is asked
          alone. Then the batch appears as rows of cells, one cell for each token.
          In the left half the pads are on the right, as shipped: two rows end with a
          pad, the model writes nothing for them, and only the third row gets its
          word. In the right half the pads are on the left: every row ends with the
          last token of its prompt, and green cells are added one for every row at a
          time, until each prompt has what it gets alone. A bar stands where the
          model writes on. Three lines give the results, and a last line the
          practice variation. In motion, the tokens of each row slide to its right
          end with the rule, a red ring closes on each pad that the model writes
          on from as shipped, and a green ring on the last token of each row. Step
          through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in
          the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Pads on the right (what shipped)',
      preferWhen: 'The rows are for training: the answer is in the row, and the labels of the pads are ignored.',
      cost: 'When the model writes on from the batch, every row but the longest ends with a pad: 51 of 200 prompts got what they get alone in batches of 8, and a score of 44 was reported as 15.',
    },
    {
      name: 'Pads on the left (this lesson)',
      preferWhen: 'The model is to write on from prompts of different lengths in one batch.',
      cost: 'The setting must differ between training and writing on, and the model still has to be told which tokens are pads.',
    },
    {
      name: 'One prompt at a time, or batches of prompts of one length',
      preferWhen: 'There are few prompts, or they can be put in the order of their lengths before they are batched.',
      cost: 'No pad, and more steps: 759 steps one prompt at a time, where batches of 8 take 170. In the order of their lengths the batches had 13 pads left, and with the pads on the right 13 prompts still lost their answer.',
    },
  ],
};
