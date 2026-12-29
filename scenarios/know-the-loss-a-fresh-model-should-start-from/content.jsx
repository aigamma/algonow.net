import CodeBlock from '../../src/components/CodeBlock.jsx';
import FirstLossViz from './visuals/FirstLossViz.jsx';
import solutionSource from './python/src/first_loss/solution.py?raw';
import starterSource from './python/src/first_loss/starter.py?raw';
import answerSource from './python/src/first_loss/practice_answer.py?raw';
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
        Orbit fine-tunes a model to sort tickets into three classes, with a last
        layer that is new. The first loss that the run logged was 6.659, and the run
        went on: nobody knew what a first loss should be. A model that knows nothing
        gives every class the same chance, and its loss is the logarithm of the
        number of classes: 1.099 for three. Six times that says that something is
        wrong before the first step. In the measurement below, the same fault left a
        run at a held-out loss of 0.393 where 0.228 was there to have.
      </p>
      <p>
        <strong>The action to practice:</strong> know the loss a fresh model should
        start from. The rule fits in three sentences:
      </p>
      <ul>
        <li>Before the run, work out the loss of a model that knows nothing: the natural logarithm of the number of classes.</li>
        <li>Compute the loss of the fresh model on one batch, before any step.</li>
        <li>If the two differ by more than a tenth, stop and find out why.</li>
      </ul>
      <p>
        <strong>Input.</strong> One batch of six examples: for each, the three scores
        that the fresh model gives and the class that is right. Three classes, and a
        tolerance of a tenth. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>first loss</th><th>times 1.099</th><th>verdict</th></tr></thead>
        <tbody>
          <tr><td>as shipped: the sum over the batch</td><td>6.659</td><td>6.06</td><td>stop</td></tr>
          <tr><td>as a mean over the batch</td><td>1.110</td><td>1.01</td><td>go</td></tr>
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
        Change one behavior. Orbit's tickets are not equally common: 70 in 100 are
        about billing, 20 about login, and 10 about shipping. So the last layer of
        the fresh model is started with those shares, and a fresh model that knows
        only the shares has a lower loss than one that knows nothing. As the practice
        file is written, the first loss is still compared with the logarithm of the
        number of classes, and a start that is right is stopped. Change{' '}
        <code>expected_loss</code> so that it gives the loss of a model that knows
        only the shares: for each class, its share times minus the logarithm of its
        share, added up. The file below has a batch of twenty tickets,{' '}
        <code>expected_loss</code> as shipped, and three checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 3 classes with shares of 0.7, 0.2, and 0.1: knowing only these gives a loss of 0.802
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A loop over the shares takes each share times its logarithm away from a
          total, and leaves out a share of 0, which has no logarithm. The mistakes to
          look for: a plus where the minus is (the logarithm of a share is under
          zero, and a loss is not), a sum with the shares left out, and{' '}
          <code>math.log2</code>. For classes that are equally common the answer is
          the logarithm of their number, so the worked example is one case of it. A
          limit, measured: with classes this uneven, one batch is few tickets. In the
          seeded run the first loss of 32 tickets was within a tenth of 0.802 for 26
          of 50 fresh models, and that of 400 tickets for 45. Use more tickets than
          one batch for this check, or a wider tolerance. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/first_loss/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own batch of six examples. Runs alone.' },
    { path: 'python/src/first_loss/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the loss that is expected follows the shares of the classes.' },
    { path: 'python/src/first_loss/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the batch of the lesson and on small inputs made for one purpose each, and checks the practice variation with six wrong versions of it. The same functions in the training of a small seeded classifier are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batch.json', role: 'fixture', language: 'json', source: batchFixture,
      description: 'The batch, the number of classes, and the tolerance as the files define them, with the shares and the classes of the practice batch; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the sum over six examples is stopped; that the mean is a go; that chances add
        up to 1; that a model that is sure has a loss near zero when it is right and
        a large one when it is wrong; that a first loss far under what is expected is
        stopped too; and that equal scores give the logarithm of 3. Run your copy and
        compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> looks like nothing at all: one number in a
        log. To someone who does not know what to expect, 6.659 is a loss like any
        other, and it falls as the run goes on.
      </p>
      <p>
        <strong>What shipped, on the same batch.</strong> As shipped: a first loss of
        6.659, 6.06 times 1.099. As a mean: 1.110.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a small seeded run:
        600 tickets with 8 numbers each and one of 3 classes, one layer of weights
        that starts small, 400 steps on batches of 32, and 200 tickets held out. The
        8 numbers stand in for what the layers under a new last layer give. All of it
        is made up. With the mean the first loss was 1.126, and the run ended at a
        held-out loss of 0.228. With the sum the first loss was 36.025, which is
        32.79 times the logarithm of 3; every plain gradient step was 32 times too
        large, and the run ended at 0.393. Over 20 seeded runs the sum ended worse
        every time, at 0.314 to 0.648 against 0.224 to 0.246, and the check stopped
        all 20 before the first step and none of the 20 that were right. What the
        fault costs depends on how steps are taken. With steps cut to a length of 1,
        399 or 400 of the 400 steps were cut, where 4 to 6 were cut with the mean,
        and the runs ended at 0.235 to 0.279. With steps the way Adam takes them,
        each divided by the recent size of the slope, both runs ended at the same
        held-out loss to six places: there only the number in the log was wrong.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two numbers, the batch, <code>chances</code>,{' '}
        <code>loss</code>, <code>loss_as_shipped</code>, <code>loss_of</code>,{' '}
        <code>knows_nothing</code>, <code>verdict</code>, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>import math</code>.</strong> The module of the standard
          library with <code>math.exp</code>, a power of the number e, and{' '}
          <code>math.log</code>, the natural logarithm, which is its reverse.
        </li>
        <li>
          <strong>A list built in a loop.</strong> <code>powers</code> begins empty
          and gets one number for each score with <code>append</code>.
        </li>
        <li>
          <strong><code>max</code> and <code>sum</code> of a list.</strong> The
          highest score is taken off every score before the power. The chances come
          out the same, and no power is too large to hold.
        </li>
        <li>
          <strong>A pair taken apart in the <code>for</code> line.</strong>{' '}
          <code>for scores, label in batch</code> gives each example as its scores
          and its class.
        </li>
        <li>
          <strong>A total that grows, and a mean.</strong> The total begins at{' '}
          <code>0.0</code> and grows with <code>+=</code>; the mean is that total
          divided by <code>len(batch)</code>.
        </li>
        <li>
          <strong><code>abs</code> with a tolerance.</strong>{' '}
          <code>{'abs(first - expected) <= tolerance * expected'}</code> is true
          within a tenth on either side, so a first loss that is too low is stopped
          like one that is too high.
        </li>
        <li>
          <strong>A function that returns a word.</strong> <code>verdict</code>{' '}
          returns <code>"go"</code> or <code>"stop"</code>.
        </li>
        <li>
          <strong>Places in an f-string, and assert with a message.</strong>{' '}
          <code>{'{shipped:.3f}'}</code> writes three places and{' '}
          <code>{'{shipped / expected:.2f}'}</code> two.
        </li>
      </ol>
      <p><strong>Trace the first example</strong> through <code>chances</code> and <code>loss</code>.</p>
      <table>
        <thead><tr><th>step</th><th>value</th></tr></thead>
        <tbody>
          <tr><td>the scores, and the class that is right</td><td>0.02, -0.01, 0.00, and class 1</td></tr>
          <tr><td>the highest score</td><td>0.02</td></tr>
          <tr><td>the powers of the scores with 0.02 taken off</td><td>1.0000, 0.9704, 0.9802</td></tr>
          <tr><td>their sum</td><td>2.9506</td></tr>
          <tr><td>the chances</td><td>0.3389, 0.3289, 0.3322</td></tr>
          <tr><td>minus the logarithm of 0.3289</td><td>1.112</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The check comes before any step, because
        a loss of 0.24 is good news after a hundred steps and a warning before the
        first. The tolerance is a share of the loss that is expected, so the same
        rule holds for 3 classes, where that loss is 1.099, and for a vocabulary of
        50,000 words, where it is 10.82. And a tenth fits a last layer that starts
        small: of 50 fresh models that started at 0.01, none was stopped, with first
        losses from 1.057 to 1.141. At 0.03, 4 of the 50 were stopped, and at 0.1, 35.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A number that can be worked out
        before the run is a check that costs nothing. A sum is one word away: the
        cross entropy loss of PyTorch takes a <code>reduction</code> argument that is{' '}
        <code>'mean'</code> by default and can be <code>'sum'</code>. The check also
        found a last layer with ten outputs for three classes, which began at 2.328,
        near the logarithm of 10, and one that started a hundred times too large,
        which began at 5.721. The limits: it does not find labels that were mixed up.
        That run began at 1.110, a go, and ended with 38 of 100 held-out tickets
        right. It is for a last layer that is new. A model that is fine-tuned to go
        on writing text has no new last layer: its first loss is what the base model
        already reaches on the data, so that is the number to measure before the run
        and to compare with. And a fresh model at the right loss is not yet a model
        that learns: the check says where a run starts, and not where it goes.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FirstLossViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A table gives, for each of the six examples, the chance
          that the fresh model gives to the right class and the loss of that example.
          Under it is an axis of loss. A narrow band marks a tenth each way of 1.099, the
          loss of a model that knows nothing. In the upper row the six losses are laid
          end to end in red: that is the sum that shipped, and it ends far to the right
          of the band. In the lower row one green bar is their mean, and it ends inside
          the band. Three lines say what the check costs, what else it finds, and what it
          does not find. A last line gives the practice variation. In motion, each column
          of the table rises into its place, the axis grows from its left as its numbers
          rise in and the band opens from its middle, each loss is laid as a box that
          grows from where the one before ends, the bar of the mean grows, and rings
          close on the band, on the end of the sum, and on the end of the mean. Step
          through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Log the first loss and go on (what shipped)',
      preferWhen: 'A run is so short that its end result is the check.',
      cost: 'With plain gradient steps, 20 seeded runs with a summed loss ended at a held-out loss of 0.314 to 0.648, where 0.224 to 0.246 was there to have, and nothing in the log said so.',
    },
    {
      name: 'Compare the first loss with the logarithm of the number of classes (this lesson)',
      preferWhen: 'The last layer is new and the classes are about equally common.',
      cost: 'One batch and no step. It stopped all 20 summed runs and none of the 20 right ones, but labels that were mixed up began at 1.110 and got a go, and with shares of 0.7, 0.2, and 0.1 one batch was within a tenth for only 26 of 50 fresh models.',
    },
    {
      name: 'Watch whether the loss falls in the first hundred steps',
      preferWhen: 'The link between inputs and labels is in doubt: with labels that were mixed up the loss was still at 1.082 after a hundred steps, where a right run was at 0.161.',
      cost: 'A hundred steps, and it missed the sum: that loss fell from 36.025 to 6.236 and looked like fast progress.',
    },
  ],
};
