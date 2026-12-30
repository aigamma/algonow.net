import CodeBlock from '../../src/components/CodeBlock.jsx';
import MaskViz from './visuals/MaskViz.jsx';
import solutionSource from './python/src/masked_loss/solution.py?raw';
import starterSource from './python/src/masked_loss/starter.py?raw';
import answerSource from './python/src/masked_loss/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a large summarizer, the teacher, into a small one, the student. At every token the training
        code computes a loss: how far the student&apos;s prediction is from the teacher&apos;s. Sequences in a batch
        have different lengths, so the short ones are padded to one width, and a mask says which positions are
        real. What shipped zeroed the padding and then divided by every position. The reported loss fell whenever
        a batch was padded more, and nobody could compare one run with another.
      </p>
      <p>
        <strong>The action to practice:</strong> average a token-level loss over the real tokens of a padded batch.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>Pad every row to one width, and keep a mask of the same shape: 1 where the token is real, 0 where it is padding.</li>
        <li>Add the loss wherever the mask is 1, and count those positions.</li>
        <li>Divide the sum by that count, not by the size of the rectangle.</li>
      </ul>
      <p>
        <strong>Input.</strong> The loss at each real token of three sequences, inline: five tokens, three tokens,
        and two tokens.
      </p>
      <table>
        <thead><tr><th>row</th><th>loss at each real token</th><th>tokens</th><th>sum</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.2, 0.4, 0.6, 0.4, 0.4</td><td>5</td><td>2.00</td></tr>
          <tr><td>2</td><td>0.9, 0.7, 0.8</td><td>3</td><td>2.40</td></tr>
          <tr><td>3</td><td>1.5, 1.1</td><td>2</td><td>2.60</td></tr>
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
        Change one behavior. The masked mean counts every token the same, so a long sequence weighs more than a
        short one: half of the ten real tokens here belong to the first row. Write{' '}
        <code>mean_of_row_means</code>, where every sequence counts the same. It returns the mean of each
        row&apos;s own masked mean, and the number of rows that had a real token. The file below is the worked
        solution with a version of that function that still uses the old rule and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>masked_mean</code> works on a batch of any size, including a batch of one
        row. Walk the rows with <code>zip(losses, mask, strict=True)</code>. Skip a row that is padding only (
        <code>sum(mask_row) == 0</code>) with <code>continue</code>, because it has no mean. For every other row
        call <code>masked_mean([loss_row], [mask_row])</code> and add its mean to a total, counting the rows used.
        Return the total divided by that count, and the count.
      </p>
      <p>
        <strong>Expected result.</strong> The row means are 0.40, 0.80, and 1.30, and their mean is 0.8333 over 3
        sequences, where the masked mean of the tokens is 0.7000.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Wrapping one row in square brackets makes a batch of one, so the worked function does the inner work
          and returns two values, which the assignment unpacks into <code>row_mean</code> and{' '}
          <code>tokens</code>. <code>continue</code> jumps to the next row without running the rest of the loop
          body. The two means differ here because the short rows have the higher losses: counting rows the same
          gives 0.8333, counting tokens the same gives 0.7000. Neither is wrong; they answer different questions.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/masked_loss/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the per-token losses of three sequences, pad_batch (the padded rows and their mask), masked_mean (the mean over real tokens, with their count), diluted_mean (what shipped), and a demonstration that prints the batch and both means at a width of 5 and at a width of 8, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/masked_loss/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data, pad_batch, and masked_mean with a mean_of_row_means that still counts tokens and a check for it. Prints NOT OK until the function counts every sequence the same.' },
    { path: 'python/src/masked_loss/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the padding, the mask, and both means on the lesson batch against the same arithmetic over exact fractions, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batch.json', role: 'fixture', language: 'json',
      description: 'The three sequences, the fill value, and the two widths exactly as the lesson files use them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further batches that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further batch; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the masked mean is the same at a
        width of 5 and at a width of 8, to the last bit; and what shipped is lower at 8 than at 5, and lower at 5
        than the masked mean. Run your copy and compare its output with the expected output above; they must match
        line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> A batch with no real token raises a <code>ValueError</code>, because a
        mean over nothing is a division by zero. A row longer than the width raises one that names both numbers. A
        mask of another shape raises the error that <code>zip</code> raises under <code>strict=True</code>. The
        demonstration prints the first two as rejected lines.
      </p>
      <p>
        <strong>What shipped, on the same sequences.</strong> At a width of 5, ten of the fifteen positions are
        real, so what shipped reports 0.4667: two thirds of the loss of an average token. At a width of 8 it
        reports 0.2917, a fall of 37.5 percent with nothing learned. The masked mean is 0.7000 at every width from
        5 to 64. Composition matters as much as width: give every token a loss of 0.7, and three rows of five
        tokens report 0.7000 under what shipped, while rows of five, one, and one token report 0.3267.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random batches of rows with different
        lengths, the masked mean equals the mean of the values before any padding, computed in exact fractions, to
        twelve decimal places. On three hundred more, neither the width nor the value used as padding changes it
        by a single bit. And what shipped always equals the masked mean times the share of positions that are
        real.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three rows of losses and a fill value, a function that pads, the masked
        mean, what shipped, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Rows of different lengths.</strong> <code>SEQUENCES</code> is a list of lists. Nothing requires
          the inner lists to be equally long, and here they hold 5, 3, and 2 numbers.
        </li>
        <li>
          <strong>Repetition and concatenation.</strong> <code>[fill] * missing</code> is a list with{' '}
          <code>fill</code> repeated that many times, and an empty list when <code>missing</code> is 0.{' '}
          <code>row + [...]</code> joins two lists into a new one, so the caller&apos;s row is left as it was.
        </li>
        <li>
          <strong>The mask.</strong> <code>[1] * len(row) + [0] * missing</code> is built the same way: a 1 for
          every real token, then a 0 for every padded position. It has the same shape as the padded row.
        </li>
        <li>
          <strong>Two values out, two names in.</strong> <code>return losses, mask</code> returns both lists as a
          pair, and <code>losses, mask = pad_batch(...)</code> takes the pair apart again.
        </li>
        <li>
          <strong>Two zips, one inside the other.</strong> The outer <code>zip</code> pairs a row of losses with
          its row of the mask. The inner one pairs each loss with its mask value. <code>strict=True</code> makes
          a mask of another shape an error.
        </li>
        <li>
          <strong>A number as a condition.</strong> <code>if keep:</code> is true for 1 and false for 0. The mask
          decides, never the value: a real token can have a loss of 0, and padding can hold any number.
        </li>
        <li>
          <strong>A sum with its count.</strong> <code>total</code> and <code>tokens</code> grow together, the
          guard runs before the division, and the function returns the mean with the count it is a mean of.
        </li>
        <li>
          <strong>What shipped.</strong> <code>loss * keep</code> multiplies the padding by 0, which is how tensor
          code applies a mask. But <code>positions += 1</code> runs for every cell, so the sum of ten losses is
          divided by the size of the rectangle.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>results[width] = (mean, shipped)</code> stores a pair under
          each width, and <code>results[5][0]</code> reads the first item of the pair stored under 5.
        </li>
      </ol>
      <p><strong>Trace the two divisions.</strong> The sum never changes; only what it is divided by does:</p>
      <table>
        <thead><tr><th>row</th><th>real tokens</th><th>sum of their losses</th><th>positions at width 5</th><th>positions at width 8</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>5</td><td>2.00</td><td>5</td><td>8</td></tr>
          <tr><td>2</td><td>3</td><td>2.40</td><td>5</td><td>8</td></tr>
          <tr><td>3</td><td>2</td><td>2.60</td><td>5</td><td>8</td></tr>
          <tr><td>all</td><td>10</td><td>7.00</td><td>15</td><td>24</td></tr>
        </tbody>
      </table>
      <p>
        The masked mean is 7.00 / 10 = 0.7000 in both batches. What shipped is 7.00 / 15 = 0.4667 in the first and
        7.00 / 24 = 0.2917 in the second.
      </p>
      <p>
        <strong>Why these decisions.</strong> The count comes from the mask, because the mask is the only thing
        that knows which positions are real. The function returns the count beside the mean because the next step
        usually needs it: two batches are combined by weighting each mean with its number of tokens, and a plain
        mean of batch means is this same mistake one level up. The pairs are walked with{' '}
        <code>strict=True</code> so that a mask with the wrong shape fails loudly.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A mean is a sum and a count, and the count is a decision:
        say what is being counted. The same pattern averages a metric over the rows that have a label, or a
        latency over the requests that finished. Its limits here: every token counts the same, so long sequences
        dominate, which the practice variation changes; the losses arrive as numbers, where a training framework
        would have to be asked for one loss per token with no averaging of its own; and a loss that is comparable
        between batches says nothing yet about whether the student is any good.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <MaskViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own three sequences at a reading pace: a little under half a
          minute in all. Each row of cells is a sequence, sliding in from the left, and each cell shows the loss
          at one token. The short rows are padded to a width of 5 with dashed cells that slide in from the right
          and hold a number with no meaning, and a small 1 or 0 in the corner of each cell is its mask. An amber
          outline grows on every cell in turn as what shipped counts it, and its result appears below with a bar:
          7.00 / 15 = 0.4667. A green outline grows on each of the ten real tokens as the masked mean counts it:
          7.00 / 10 = 0.7000. Then the batch grows to a width of 8. What shipped falls to 0.2917, its bar
          shorter, and the masked mean and its bar stay where they were. The last step writes the mean of each
          row at its right, for the practice variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every number
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Divide by every position (what shipped)',
      preferWhen: 'Every row has the same length, as with fixed windows cut from one long stream of tokens. There is no padding, and it gives the same number as the masked mean.',
      cost: 'With padding, the loss depends on the shape of the batch. Here the same three sequences report 0.4667 at a width of 5 and 0.2917 at a width of 8, and the gradient shrinks by the same factor.',
    },
    {
      name: 'The mean over real tokens (this lesson)',
      preferWhen: 'The loss should say how wrong an average token is, and be comparable between batches of any width and any mix of lengths.',
      cost: 'Long sequences dominate: the first row here holds half of the tokens. And a batch mean has to travel with its token count, or batches cannot be combined correctly.',
    },
    {
      name: 'The mean of the row means (practice)',
      preferWhen: 'Every sequence should count the same, as in a score per document, or when short sequences matter as much as long ones.',
      cost: 'A token in a short row weighs more than a token in a long one: here a token of the third row counts two and a half times as much as a token of the first.',
    },
  ],
};
