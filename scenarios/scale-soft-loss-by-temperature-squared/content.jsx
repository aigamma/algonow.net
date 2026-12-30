import CodeBlock from '../../src/components/CodeBlock.jsx';
import SoftLossViz from './visuals/SoftLossViz.jsx';
import solutionSource from './python/src/soft_loss_scale/solution.py?raw';
import starterSource from './python/src/soft_loss_scale/starter.py?raw';
import answerSource from './python/src/soft_loss_scale/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a large intent classifier into a small one. The loss has two terms: the usual loss against
        the label, and a soft loss that pulls the student toward the teacher&apos;s whole distribution, softened by
        a temperature. The training code weighted the two half and half and raised the temperature to 4, and the
        teacher had much less influence on the student. A softened distribution gives a flatter loss, so at that
        temperature the teacher supplied 4.8% of the pull on the student, and the label did the rest.
      </p>
      <p>
        <strong>The action to practice:</strong> scale the soft loss by the temperature squared. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>A loss pulls on the student through its slopes, so measure them: nudge each logit a little and see how much the loss changes.</li>
        <li>The pull of the soft loss falls about as 1 over the temperature squared, so multiply that loss by the temperature squared.</li>
        <li>Then compare the two terms again at every temperature you plan to use, and only then choose their weights.</li>
      </ul>
      <p>
        <strong>Input.</strong> One ticket, inline: the logits of the teacher and of the student for four classes,
        the label, the weight alpha, and three temperatures.
      </p>
      <table>
        <thead><tr><th></th><th>billing</th><th>bug</th><th>access</th><th>other</th></tr></thead>
        <tbody>
          <tr><td>teacher&apos;s logits</td><td>4.0</td><td>2.5</td><td>0.5</td><td>-1.0</td></tr>
          <tr><td>student&apos;s logits</td><td>1.0</td><td>1.8</td><td>0.2</td><td>-0.5</td></tr>
          <tr><td>label</td><td>yes</td><td></td><td></td><td></td></tr>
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
        Change one behavior. Training runs on batches, not on one ticket. The soft loss of a batch is the mean of
        the soft losses of its examples, times the temperature squared. The version in the file divides by every
        entry, examples times classes, which is what a careless mean over a table does: with four classes the
        loss, and its pull, come out four times too small. Write <code>batch_soft_loss</code> so that it averages
        over the examples. The file below is the worked solution&apos;s two functions with that version and a
        check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The worked <code>soft_loss</code> already adds up the classes of one example. Call
        it once for each pair of logits, with <code>zip</code> over the two lists, add the results up, and divide
        by <code>len(students)</code>. Then multiply by <code>temperature * temperature</code>.
      </p>
      <p>
        <strong>Expected result.</strong> At temperature 4, a batch that holds only the ticket of the lesson costs
        0.9005, and the batch of three tickets costs 0.6185.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The sum over the classes belongs to one example: it is that example&apos;s loss. Only the examples are
          averaged, so the divisor is <code>len(students)</code>, the number of rows, whatever the number of
          classes. That is why a batch of one ticket costs exactly what the ticket costs. A mean over every entry
          of the table divides by the classes as well, and the error hides easily, because the training still
          runs and the loss still falls. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/soft_loss_scale/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: one ticket\'s logits, softmax with a temperature, hard_loss and soft_loss, slopes (measured by nudging each logit), pull and pulls (how hard each term pulls on the student), and a demonstration that prints the teacher\'s share of the pull at three temperatures, as shipped and with the factor, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/soft_loss_scale/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s softmax and soft_loss, a batch of three tickets, and a batch_soft_loss that divides by every entry, with a check for it. Prints NOT OK until the batch is averaged over its examples.' },
    { path: 'python/src/soft_loss_scale/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the two losses against independent versions, the measured slopes against the textbook formulas, the pulls and shares of the lesson ticket, the value the scaled soft loss settles at, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/ticket.json', role: 'fixture', language: 'json',
      description: 'The logits, the label, the weight, and the temperatures exactly as the lesson files define them, and the batch of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further tickets that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further ticket; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: at temperature 1 the two versions
        agree, because the factor is 1; as shipped, the teacher supplies under 5% of the pull at temperature 4;
        with the factor, the teacher&apos;s share moves by less than 5 points over the three temperatures; and a
        student that equals its teacher has no soft loss at all. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> here is silent, which is why it shipped: nothing crashes when the
        factor is missing. The loss is a number, it falls during training, and the student still learns, almost
        entirely from the label. Only a measurement of the two pulls shows it.
      </p>
      <p>
        <strong>What shipped, on the same ticket.</strong> The pull of the soft loss is 3.5 times weaker at
        temperature 2 than at 1, 14.3 times at 4, and 59.9 times at 8, close to the 4, 16, and 64 of the
        temperature squared. So the teacher&apos;s share fell from 41.9% to 17.0%, 4.8%, and 1.2%. With the
        factor it is 41.9%, 44.9%, 44.7%, and 43.6%.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random pairs of logits, the slopes measured
        by nudging agree with the textbook formulas for both losses to better than a ten millionth, and the soft
        loss is never negative and is zero only when the student matches the teacher. With the factor, the soft
        loss at temperature 1,000 is within 2% of the value theory gives for a high temperature, half the
        variance of the gaps between the two sets of logits, which is 0.8459 for this ticket. And on three
        hundred seeded pairs in which the student is a noisy copy of its teacher, the teacher&apos;s share at
        temperature 4 averages 11.3% without the factor and 52.6% with it, against 36.2% at temperature 1.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: one ticket, a softmax with a temperature, the two losses, a way to measure
        slopes, the pull of each term, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A default argument.</strong> <code>def softmax(logits, temperature=1.0)</code> lets a caller
          leave the temperature out, and then it is 1.
        </li>
        <li>
          <strong>exp without overflow.</strong> <code>math.exp</code> of a large number fails. Subtracting the
          largest logit first makes every exponent zero or negative, and the probabilities come out the same.
        </li>
        <li>
          <strong>Indexing a result.</strong> <code>softmax(student)[label]</code> calls the function and takes
          one item of the list it returns: the probability of the right class.
        </li>
        <li>
          <strong>zip over two lists.</strong> <code>for p, q in zip(...)</code> walks the teacher&apos;s and the
          student&apos;s probabilities side by side, one class at a time.
        </li>
        <li>
          <strong>A function as an argument.</strong> <code>slopes(loss, logits)</code> receives a function and
          calls it, as <code>loss(up)</code>. In Python a function is a value like any other.
        </li>
        <li>
          <strong>A lambda that remembers.</strong> <code>lambda logits: soft_loss(logits, teacher, temperature)</code>{' '}
          is a function of one argument. It keeps the teacher and the temperature from the place where it was
          written, which turns a function of three arguments into the one that <code>slopes</code> expects.
        </li>
        <li>
          <strong>A copy before a change.</strong> <code>up = list(logits)</code> makes a new list, so that{' '}
          <code>up[index] += step</code> does not touch the caller&apos;s logits.
        </li>
        <li>
          <strong>A slope by central differences.</strong> The loss a little above, minus the loss a little
          below, divided by the distance between the two points. <code>1e-6</code> is one millionth.
        </li>
        <li>
          <strong>Percent and width in an f-string.</strong> <code>:.1%</code> prints 0.419 as 41.9%, and{' '}
          <code>:&gt;9.4f</code> right-aligns a number in nine characters with four decimals.
        </li>
      </ol>
      <p><strong>Trace the three temperatures.</strong> The pull of the label is 0.7435 in every row.</p>
      <table>
        <thead><tr><th>T</th><th>soft loss</th><th>teacher&apos;s pull</th><th>share</th><th>times T squared</th><th>teacher&apos;s pull</th><th>share</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.6386</td><td>0.5371</td><td>41.9%</td><td>0.6386</td><td>0.5371</td><td>41.9%</td></tr>
          <tr><td>2</td><td>0.2102</td><td>0.1517</td><td>17.0%</td><td>0.8408</td><td>0.6070</td><td>44.9%</td></tr>
          <tr><td>4</td><td>0.0563</td><td>0.0375</td><td>4.8%</td><td>0.9005</td><td>0.6001</td><td>44.7%</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The slopes are measured and not derived, because a measurement
        needs no calculus and catches a wrong formula; the tests then compare it with the formula. The pull is
        one number for each term, the sizes of its slopes added up, so that two terms can be compared at a
        glance. The factor is passed in as <code>scale</code>, so that the same function shows what shipped, with
        1, and the repair, with the temperature squared.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a loss is a sum of terms, do not trust the weights
        you wrote: measure what each term does to the parameters. The same measurement finds a regularizer that
        drowns the data, or an auxiliary loss that does nothing. Its limits here: this is one ticket, and the
        pull is measured on the logits, not on the weights of a network. The factor does not make the share
        constant. A softened teacher shows more of what the student gets wrong, so on noisy copies of a teacher
        the share rose from 36.2% to 52.6% with the factor, and alpha still has to be chosen at the temperature
        you train with. And nudging costs two evaluations of the loss for every parameter, so it is a check for
        a small case, never a way to train.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SoftLossViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ticket at a reading pace: a little under half a minute in
          all. At the top are the probabilities that the teacher and the student give the four classes, as bars
          that grow out one class at a time. The teacher says billing and the student says bug. Then the
          temperature rises from 1 to 2 to 4, and both sets of bars flatten, so that the teacher&apos;s second
          choices show. Below, on the left, a bar sweeps out for each temperature to show who pulls on the student
          as shipped: the label&apos;s part in gray blue and the teacher&apos;s part in amber, which shrinks from
          41.9% to 17.0% to 4.8%. Under the bars are the
          three sizes of the teacher&apos;s pull. On the right are the same bars with the soft loss multiplied
          by the temperature squared, and the teacher&apos;s part, in green, stays at 41.9%, 44.9%, and 44.7%.
          The last step states the practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Add the two losses as they are (what shipped)',
      preferWhen: 'The temperature is 1 and stays 1, where the factor is 1 and changes nothing.',
      cost: 'Every rise in temperature turns the teacher down without a word. At temperature 4 the teacher supplied 4.8% of the pull here, where it had supplied 41.9% at temperature 1.',
    },
    {
      name: 'Multiply the soft loss by the temperature squared (this lesson)',
      preferWhen: 'The temperature is something you tune. The two terms then stay comparable while you try 2, 4, or 8.',
      cost: 'The share is steadier, not fixed: 41.9%, 44.9%, and 44.7% here, and it can rise with the temperature. Alpha still has to be chosen at the temperature you train with.',
    },
    {
      name: 'Drop the label term and train on the teacher alone',
      preferWhen: 'There are no labels, or the teacher is more reliable than the labels you have.',
      cost: 'Nothing corrects the teacher: the student learns its mistakes as faithfully as its knowledge. A missing factor then only scales every step, like a smaller learning rate.',
    },
  ],
};
