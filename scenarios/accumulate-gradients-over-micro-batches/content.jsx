import CodeBlock from '../../src/components/CodeBlock.jsx';
import AccumulationViz from './visuals/AccumulationViz.jsx';
import solutionSource from './python/src/gradient_accumulation/solution.py?raw';
import starterSource from './python/src/gradient_accumulation/starter.py?raw';
import answerSource from './python/src/gradient_accumulation/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s fine-tuning recipe calls for batches of eight examples, and the accelerator holds two at a
        time. The usual answer is to run four micro-batches of two, add up their gradients, and update once. The
        loop that shipped did add them up, and then stepped with the sum, so every update was four times too
        large. It also stepped only when four micro-batches had arrived, so the last micro-batch of every epoch was
        never used.
      </p>
      <p>
        <strong>The action to practice:</strong> accumulate gradients over micro-batches. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>Add each micro-batch&apos;s gradient sum to a running total, and count the examples behind it.</li>
        <li>On every fourth micro-batch, divide the total by the examples seen, update the weight with that mean, and set both back to zero.</li>
        <li>On the last micro-batch, update with whatever is waiting, so no example is thrown away.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten examples of y = 3x with a little noise, inline, already cut into five
        micro-batches of two. The model has one weight: its prediction is the weight times x, and the gradient for
        one example is (prediction minus y) times x. A real model has millions of weights, and the bookkeeping is
        the same for each one.
      </p>
      <table>
        <thead><tr><th>micro-batch</th><th>examples (x, y)</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>(1, 3) (2, 6)</td></tr>
          <tr><td>2</td><td>(1, 2) (3, 9)</td></tr>
          <tr><td>3</td><td>(2, 7) (1, 4)</td></tr>
          <tr><td>4</td><td>(2, 5) (3, 10)</td></tr>
          <tr><td>5</td><td>(1, 3) (2, 6)</td></tr>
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
        Change one behavior. Micro-batches are often packed by a token budget, so they do not all hold the same
        number of examples. Counting micro-batches then builds updates from very different numbers of examples.
        Change <code>train_epoch</code> so that its fourth argument counts examples: update as soon as at least that
        many are waiting, and on the last micro-batch update with whatever is left. The file below is the worked
        solution with a check for the new behavior at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> The loop already counts the waiting examples in <code>seen</code>. Replace the test
        on the step number with a test on <code>seen</code>, and keep the test for the last micro-batch.
      </p>
      <p>
        <strong>Expected result.</strong> The same ten examples are packed as micro-batches of 3, 2, 1, 2, and 2.
        With a target of 4 there are two updates, built from 5 and 5 examples, and the weight goes from 0.0000 to
        1.7400 and then to 2.5182. With a target of 6 the updates are built from 6 and 4 examples. The file prints
        both updates, that line, and <code>OK</code>.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One condition changed: <code>seen &gt;= min_examples</code> where the step number was tested. On this
          packing, counting four micro-batches would build updates from 8 and 2 examples, and counting two would
          build them from 5, 3, and 2. Triggering on examples gives 5 and 5. The test for the last micro-batch
          stays: with a target of 6 the final four examples never reach it, and without that test they would be
          dropped, which is the second bug in the loop that shipped. Because the mean is the held sum over the
          examples seen, nothing else has to change when the micro-batches are uneven. The answer renames the
          parameter to say what it now counts; the one-line change alone prints the same output, and the tests run
          that version too. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/gradient_accumulation/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten examples in five micro-batches, gradient_sum, train_epoch, the loop that shipped for comparison, a helper that runs several epochs, and a demonstration that prints the two updates of the first epoch, the weight after every update over three epochs for the accumulated loop, for batches of eight and two, and for the loop that shipped, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/gradient_accumulation/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: gradient_sum and train_epoch from the worked solution, the ten examples packed unevenly, and a check that updates are triggered by examples waiting. Prints NOT OK until they are.' },
    { path: 'python/src/gradient_accumulation/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every update of the lesson run against a replay over exact fractions that uses no running totals, the equality with batches of eight and two, other values of accumulate, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison with the loop that shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batches.json', role: 'fixture', language: 'json',
      description: 'The learning rate, the accumulation count, the five micro-batches, and the practice packing and target exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of micro-batches, each with its own learning rate and micro-batches to an update, that the animation trains on after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of micro-batches; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the accumulated loop ends on the
        same weight as training on batches of eight and two directly; that weight is within 0.1 of 3; and the loop
        that shipped ends more than 10 away from zero. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> An accumulation count below one raises a <code>ValueError</code>: zero
        would divide by zero in the remainder test, and the demonstration prints the rejected call. An empty
        micro-batch raises one that names its position, because a mean over no examples is not a gradient.
      </p>
      <p>
        <strong>What shipped, on the same ten examples.</strong> Its first step lands on 7.6500 where the
        accumulated loop lands on 1.9125: exactly four times too far, because four gradients were added and never
        divided. From there it swings to -3.6338 and then to 13.0098, 4.65, 6.63, and 10.01 away from 3. It makes
        one update an epoch against two, and replacing the fifth micro-batch with different numbers changes nothing
        in its result: those two examples are never used. A learning rate four times smaller would have hidden the
        first bug and left the second.
      </p>
      <p>
        <strong>The same as the large batch.</strong> The weight does not move while gradients are being held, so
        four micro-batches of two computed at the same weight add up to the gradient sum of the batch of eight.
        The accumulated loop and a loop over batches of eight and two produce the same six weights, and the tests
        confirm the equality on two hundred seeded random data sets and packings, with every update also replayed
        over exact fractions.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the micro-batches and two constants, a function for one micro-batch&apos;s
        gradient, the training loop, the loop that shipped, a helper that runs several epochs, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of lists of tuples.</strong> <code>MICRO_BATCHES</code> is a list; each item is a
          micro-batch, a list of <code>(x, y)</code> pairs. <code>for x, y in batch</code> takes one pair at a time
          and unpacks it into two names.
        </li>
        <li>
          <strong>A running total.</strong> <code>gradient_sum</code> starts <code>total</code> at 0.0 and adds one
          example&apos;s gradient per pass with <code>+=</code>. It returns the sum, not the mean: the division
          happens once, later, over every example of the update.
        </li>
        <li>
          <strong>State that outlives an iteration.</strong> <code>held</code>, <code>seen</code>, and{' '}
          <code>updates</code> are created before the loop, so they keep their values from one micro-batch to the
          next. That is what accumulating means in code.
        </li>
        <li>
          <strong>Counting from one.</strong> <code>enumerate(batches, start=1)</code> hands out a number with each
          micro-batch: 1, 2, 3, and so on. Starting at 1 makes the fourth micro-batch step 4, which is the number
          the next test needs.
        </li>
        <li>
          <strong>Every fourth, and the last.</strong> <code>step % accumulate</code> is the remainder after
          dividing the step by 4, and it is 0 on steps 4, 8, 12. <code>or step == len(batches)</code> adds the last
          micro-batch. Both cases run the same lines, so there is no second copy of the update after the loop to
          forget.
        </li>
        <li>
          <strong>The update.</strong> <code>held / seen</code> is the mean gradient over every example since the
          last update. <code>weight -= learning_rate * gradient</code> moves the weight against it. A small
          dictionary records the step, the number of examples, the gradient, and the new weight, and then{' '}
          <code>held</code> and <code>seen</code> go back to zero.
        </li>
        <li>
          <strong>Two results.</strong> <code>return weight, updates</code> gives back the final weight and the
          list of records; the caller unpacks them with <code>weight, updates = train_epoch(...)</code>.
        </li>
        <li>
          <strong>A function as an argument.</strong> <code>run_epochs(train_epoch, ...)</code> passes the function
          itself, without parentheses. Inside, it is called through the parameter name, <code>epoch(...)</code>.
          Because <code>shipped_epoch</code> takes the same arguments, the same helper runs either loop.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>MICRO_BATCHES[0] + MICRO_BATCHES[1] + ...</code> joins four
          lists into one list of eight examples. The long <code>print</code> holds two f-strings side by side;
          Python joins adjacent string literals into one. <code>{'{...:8.4f}'}</code> right aligns a number in eight
          columns with four decimals.
        </li>
      </ol>
      <p><strong>Trace the first epoch.</strong> One row per micro-batch:</p>
      <table>
        <thead><tr><th>step</th><th>weight used</th><th>gradient sum</th><th>held</th><th>seen</th><th>update</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.0000</td><td>-15.0</td><td>-15.0</td><td>2</td><td>no</td></tr>
          <tr><td>2</td><td>0.0000</td><td>-29.0</td><td>-44.0</td><td>4</td><td>no</td></tr>
          <tr><td>3</td><td>0.0000</td><td>-18.0</td><td>-62.0</td><td>6</td><td>no</td></tr>
          <tr><td>4</td><td>0.0000</td><td>-40.0</td><td>-102.0</td><td>8</td><td>-102.0 / 8 = -12.75, weight 1.9125</td></tr>
          <tr><td>5</td><td>1.9125</td><td>-5.4375</td><td>-5.4375</td><td>2</td><td>the last: -2.7188, weight 2.3203</td></tr>
        </tbody>
      </table>
      <p>
        For the first micro-batch at weight 0, the two gradients are (0 - 3) times 1 and (0 - 6) times 2, which is
        -3 and -12. The first update is 0 - 0.15 times -12.75, which is 1.9125. The fifth micro-batch is computed
        at the new weight, which is why its gradient is so much smaller.
      </p>
      <p>
        <strong>Why these decisions.</strong> The loop holds sums and counts examples, and divides once, so the
        mean is exact even when micro-batches have different sizes; averaging the micro-batch means would not be.
        The weight is not touched while gradients are held, and that is the whole reason the result equals the
        large batch. One condition covers the full window and the leftover, because the leftover is where the loop
        that shipped lost data. Each update is recorded as a dictionary so the run can be printed and checked line
        by line.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Do something on every k-th item and once more for the
        remainder: the same shape flushes a write buffer, logs every hundredth step, or saves a checkpoint. Its
        limits here: one weight stands in for a model; in a training framework the running total usually lives in
        each weight&apos;s gradient buffer and the reset is the call that clears it; a layer that uses statistics
        of the batch still sees two examples, not eight; a learning-rate schedule has to advance once per update,
        not once per micro-batch; and <code>len(batches)</code> needs a list, so a stream of unknown length has to
        flush after the loop instead.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <AccumulationViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ten examples at a reading pace: a little under half a
          minute in all. The five micro-batches drop into a row across the top. One at a time, an outline closes
          in on each card, its gradient sum is written on it, and a copy flies down into the box of what is
          waiting, where the held sum and the count of examples behind it go up. On the fourth the sum is divided
          by eight and the green marker slides along the weight line from 0 to 1.9125 as the box empties; the
          fifth, left over, moves it to 2.3203. Two more epochs follow, the marker gliding from weight to weight
          until it settles near 3, under the dashed line. Then the loop that shipped is run on the same data: a red
          marker jumps to 7.65, to -3.63, and to 13.01. The last step shows the practice variation. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          number comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Update after every micro-batch',
      preferWhen: 'The recipe was tuned for the small batch, or you are prepared to retune the learning rate for it. It is the simplest loop and the one with the most updates per epoch.',
      cost: 'Each update comes from two examples, so the path is noisier, and a learning rate chosen for batches of eight is no longer the one the recipe tested.',
    },
    {
      name: 'Accumulate gradients over micro-batches (this lesson)',
      preferWhen: 'Memory limits how many examples fit at once and the recipe needs a larger batch. The updates match the large batch exactly while the weight is held still.',
      cost: 'It is easy to get wrong in two quiet ways, the scale and the leftover. It is no faster than the small batch, and a layer that uses statistics of the batch still sees the micro-batch.',
    },
    {
      name: 'Make the real batch fit',
      preferWhen: 'Throughput matters and the memory can be found: a larger accelerator, lower precision, shorter sequences, or checkpointed activations.',
      cost: 'Money or a change to the model or the data, each with its own effect on quality, where accumulation only costs bookkeeping.',
    },
  ],
};
