import CodeBlock from '../../src/components/CodeBlock.jsx';
import TokenMeanLossViz from './visuals/TokenMeanLossViz.jsx';
import solutionSource from './python/src/token_mean_loss/solution.py?raw';
import starterSource from './python/src/token_mean_loss/starter.py?raw';
import answerSource from './python/src/token_mean_loss/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit evaluates every checkpoint of its fine-tuned model on a held-out set. The loop that
        shipped asked the model for the mean loss of each batch, and averaged those means. Batches do
        not hold the same number of tokens, so a batch of short examples counted as much as a batch of
        long ones. The reported loss moved when only the batch size changed, and two checkpoints that
        were evaluated on different machines could not be compared.
      </p>
      <p>
        <strong>The action to practice:</strong> weight every batch by its tokens. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>A batch reports two numbers: its tokens, and the mean loss of a token in it.</li>
        <li>Multiply the two for the summed loss of the batch, and add up the summed losses and the tokens.</li>
        <li>Divide once, at the end: the summed loss over the tokens is the mean loss of a token, whatever the batches are.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten examples, inline, in the order of the loader: shortest first. Each
        has its tokens and its mean loss per token.
      </p>
      <table>
        <thead><tr><th>tokens</th><th>8</th><th>10</th><th>12</th><th>16</th><th>24</th><th>40</th><th>64</th><th>96</th><th>160</th><th>220</th></tr></thead>
        <tbody>
          <tr><td>mean loss</td><td>3.10</td><td>2.95</td><td>2.90</td><td>2.70</td><td>2.50</td><td>2.30</td><td>2.10</td><td>2.00</td><td>1.90</td><td>1.85</td></tr>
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
        Change one behavior. Perplexity is the exponential of the mean loss of a token. As the
        practice file is written, <code>perplexity</code> takes the perplexity of every batch and
        averages those: the mistake of the worked example, one level up. Change it so that it is the
        exponential of the mean loss over tokens. The file below has the ten examples,{' '}
        <code>batched</code> from the worked solution, <code>perplexity_shipped</code>,{' '}
        <code>perplexity</code> as shipped, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Add up <code>count * loss</code> and the counts over the batches, as{' '}
        <code>loss_by_tokens</code> does in the worked example. Divide once, and call{' '}
        <code>math.exp</code> once, at the very end.
      </p>
      <p>
        <strong>Expected result.</strong> The ten examples have a perplexity of 7.64 for every batch
        size.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop is the one from <code>loss_by_tokens</code>: the summed loss and the tokens are
          added up, and the division happens once. Then comes one exponential, at the very end. The
          exponential is a curve, so a mean of exponentials is not the exponential of the mean: a
          batch with a high loss pulls the mean of the perplexities far up. For batches of four the
          way that shipped gives 10.90, and for batches of one 12.51. From the mean loss of a token
          the perplexity is 7.64 for every batch size. There are two mistakes to look for. One is to
          take the exponential of every batch and weight those by tokens, which is still a mean of
          exponentials. The other is to take the exponential of the mean of the batch means.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/token_mean_loss/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten examples as pairs of tokens and mean loss, batched (what the model reports for batches of a given size), loss_shipped (what shipped: the mean of the batch means), loss_by_tokens (the summed loss over the tokens), and a demonstration that prints the loss both ways for batches of one, four, and ten examples. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/token_mean_loss/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the ten examples, the worked solution\'s batched, perplexity_shipped, perplexity as shipped, and three checks. Prints NOT OK until perplexity is the exponential of the mean loss over tokens.' },
    { path: 'python/src/token_mean_loss/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks what batched reports for batches of every size, both means against the plain mean of a list that holds the loss of every single token, twelve batch sizes and three orders of the examples, a set without tokens, a batch without tokens, a loss of zero, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/examples.json', role: 'fixture', language: 'json',
      description: 'The batch sizes and the ten examples exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of examples that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of examples; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: by tokens the loss is
        the same for the three batch sizes; as shipped it moves by more than 0.3; and the two agree
        when one batch holds everything. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a narrow batch. The first batch of four holds 46 of the
        650 tokens and has the highest mean loss, 2.88. As shipped it counts for a third of the
        result.
      </p>
      <p>
        <strong>What shipped, on the same examples.</strong> 2.4300 with batches of one, 2.2943 with
        batches of four, and 2.0334 with one batch: the loss moves by 0.3966, and with batches of four
        it is 12.8 percent too high. It is not always too high. With batches of nine, the last batch
        is the one longest example, it counts for half, and the loss comes out at 1.9886: too low.
      </p>
      <p>
        <strong>How it was checked.</strong> For three thousand seeded random sets of examples and
        batch sizes, the rule equals the plain mean of a list that holds the loss of every single
        token, and no token is lost or counted twice; what shipped differs from it in 2,110 of them.
        Then 1,000 simulated evaluation sets of 200 examples each, in which short examples have the
        higher loss, read by a loader that sorts by length. As shipped, the loss is too high in every
        set: by 0.38 on average with batches of 32, on a true loss of 1.71, and by 0.45 with batches
        of 8. With a shuffled loader the gap is smaller, 0.04 with batches of 8, and still there in
        every set. A checkpoint that is better by 0.03 on every token looks worse in all 1,000 sets
        when it is evaluated with batches of 8 and the other one with batches of 32.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: ten examples, the batch sizes, a function that makes the batches
        a model would report, what shipped, the rule, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each example is a tuple: its tokens, and the mean loss of
          a token in it.
        </li>
        <li>
          <strong>range with a step.</strong> <code>range(0, len(examples), size)</code> gives the
          place where every batch starts: 0, 4, 8 for batches of four.
        </li>
        <li>
          <strong>A slice.</strong> <code>examples[start:start + size]</code> takes the next examples.
          Past the end it is just shorter, with no error, so the last batch holds what is left.
        </li>
        <li>
          <strong>Two running sums.</strong> <code>tokens += count</code> and{' '}
          <code>total += count * loss</code> go up together, one batch at a time.
        </li>
        <li>
          <strong>A pair appended to a list.</strong>{' '}
          <code>batches.append((tokens, total / tokens))</code> has two pairs of brackets: the inner
          ones make the tuple.
        </li>
        <li>
          <strong>A name that is never used.</strong> In <code>loss_shipped</code> the loop takes{' '}
          <code>tokens</code> out of every pair and does nothing with it. That is the whole mistake,
          in one line.
        </li>
        <li>
          <strong>One division, at the end.</strong> <code>return total / tokens</code> comes after
          the loop, so no mean is ever averaged again.
        </li>
        <li>
          <strong>raise ValueError.</strong> A set with no tokens stops with a message that says so,
          and not with a division by zero.
        </li>
        <li>
          <strong>The last place of a list.</strong> <code>old[-1]</code> is the value that was just
          appended.
        </li>
        <li>
          <strong>max minus min.</strong> <code>max(old) - min(old)</code> is how far a list of
          numbers is spread.
        </li>
      </ol>
      <p><strong>Trace the three batches</strong> through both functions. They hold 4, 4 and 2 examples. The means below are rounded.</p>
      <table>
        <thead><tr><th>batch</th><th>tokens</th><th>mean loss</th><th>as shipped adds</th><th>by tokens adds</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>46</td><td>2.8761</td><td>2.8761</td><td>46 × 2.8761 = 132.3</td></tr>
          <tr><td>2</td><td>224</td><td>2.1357</td><td>2.1357</td><td>224 × 2.1357 = 478.4</td></tr>
          <tr><td>3</td><td>380</td><td>1.8711</td><td>1.8711</td><td>380 × 1.8711 = 711.0</td></tr>
          <tr><td>result</td><td>650</td><td></td><td>6.8829 / 3 = 2.2943</td><td>1321.7 / 650 = 2.0334</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The division happens once, at the end, so a mean is
        never averaged. Each batch brings its count of tokens along with its mean, because a mean
        without its count cannot be combined with another. A set with no tokens is an error, since a
        loss of zero would be a claim. And <code>loss_shipped</code> stays in the file, because it is
        what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A mean of means is right only when every group
        has the same size. To combine means, carry the counts. The limits: the mean of a token lets
        long examples dominate, and here the two longest hold 380 of the 650 tokens. If every example
        should count once, report the mean over examples as a number of its own: 2.43 here. The count
        has to be of the tokens that the loss was taken over, so padding and masked positions are not
        in it. And a loss from before this change cannot be compared with one from after it.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <TokenMeanLossViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ten examples at a reading pace: about
          thirty-one seconds in all. Every example is a column, as wide as its tokens and as high as
          its mean loss, so the short examples are narrow and high. The columns level into two batches of four and
          one of two, each at the mean loss that the model would report for it. A red dotted line
          marks the mean of those three heights, which is what shipped: the narrow batch pulls it up
          as much as the wide one. A green line marks the mean loss of a token, which is the area of
          all the bars over their width. The batches then change to ten of one example, and to one of
          ten: the red line moves each time, and meets the green one when there is one batch. The
          picture ends on the batches of four, with a table of both numbers for the three batch sizes
          and the result of the practice variation. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The mean of the batch means (what shipped)',
      preferWhen: 'Every batch holds the same number of tokens, as with inputs of one fixed length and no smaller last batch. Then it is the same number.',
      cost: 'It moves with the batch size and with the order of the loader: 2.43, 2.29, and 2.03 here for one set of examples, and 0.38 too high on average in the simulated sets with batches of 32.',
    },
    {
      name: 'The mean loss of a token (this lesson)',
      preferWhen: 'The number has to mean the same on every machine and for every batch size, and perplexity is taken from it.',
      cost: 'Every batch must report its count of tokens, and long examples dominate: the two longest hold 380 of the 650 tokens here.',
    },
    {
      name: 'The mean over examples',
      preferWhen: 'Every request should count once whatever its length, as in a product that answers many short questions and few long ones.',
      cost: 'It is another number, 2.43 here against 2.03, and has to be named as such. Perplexity is not its exponential.',
    },
  ],
};
