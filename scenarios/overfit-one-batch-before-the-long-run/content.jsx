import CodeBlock from '../../src/components/CodeBlock.jsx';
import OneBatchViz from './visuals/OneBatchViz.jsx';
import solutionSource from './python/src/one_batch/solution.py?raw';
import starterSource from './python/src/one_batch/starter.py?raw';
import answerSource from './python/src/one_batch/practice_answer.py?raw';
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
        Orbit fine-tuned a small classifier, and the run took six hours. Its loss stood at
        0.693 at the first step and at the last: the model had learned nothing. The step that
        shipped worked out a new value for each weight and gave it to the name of a loop,
        which changes nothing in the list of weights. Nobody had tried the loop on anything
        small.
      </p>
      <p>
        <strong>The action to practice:</strong> overfit one batch before the long run. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Before a long run, the loop is trained on one small batch alone, for a few hundred steps.</li>
        <li>The loss is looked at on that same batch: a loop that works learns eight examples by heart, and its loss falls under a bar.</li>
        <li>A loop whose loss does not fall is broken, and the long run is not started.</li>
      </ul>
      <p>
        <strong>Input.</strong> One batch of eight examples, each two numbers and a label, and
        the two steps: the one that shipped, and the one that was repaired. All of it is
        inline. The model is as small as a model can be: three weights.
      </p>
      <table>
        <thead><tr><th>the step</th><th>where a new weight goes</th><th>loss after 300 steps</th><th>the check says</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>to the name of the loop</td><td>0.693</td><td>stop</td></tr>
          <tr><td>repaired</td><td>into a new list</td><td>0.041</td><td>go</td></tr>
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
        Change one behavior. The check takes all of its steps, whether the loop needs them or
        not. How many does a loop that works need? Change <code>needed</code> so that it
        stops at the first step after which the loss on the batch is under the bar and returns
        the number of that step, and so that it returns <code>None</code> when the steps up
        to the limit are not enough. The file below has the batch, the functions of the
        worked example, <code>needed</code> as shipped, and four checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> The repaired step is under the bar after 101 steps.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A <code>return</code> inside the loop, at the first step that is under the bar, and{' '}
          <code>None</code> after it. There are three mistakes to look for. Returning the
          limit when the bar is never reached makes a loop that cannot learn look like one
          that needed every step. A range that ends at the limit itself leaves the last step
          out. And a range that runs one step past the limit takes a step that nobody allowed.
          Over the 100 seeded batches of the measurement the repaired step needs between 55
          and 310 steps, and 125 or fewer in half of the batches: a check of 100 steps would
          stop a working loop 78 times in 100. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/one_batch/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: one batch of eight examples, predict, loss_of, and slopes_of for a model of three weights, step_as_shipped (what shipped), step (repaired), overfit (the check: one batch alone), and a demonstration that prints the loss of both after some of the steps. Runs alone.' },
    { path: 'python/src/one_batch/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same batch and functions, needed as shipped, and four checks. Prints NOT OK until needed returns the first step under the bar, or None.' },
    { path: 'python/src/one_batch/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the chance for totals far under and far over zero, the loss against another formula, and the slopes against slopes measured by nudging each weight, shows that the step that shipped hands back the same list, checks the limits of the check and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on 100 seeded batches, with loops and batches broken in known ways, is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/batch.json', role: 'fixture', language: 'json', source: batchFixture,
      description: 'The batch, the rate, the steps, and the bar exactly as solution.py defines them; the animation trains on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the loss
        is 0.693 before any step; that the step that shipped hands back the list as it was;
        that the repaired step makes a new list and leaves the old one alone; that as shipped
        the loss never moves; that repaired it ends under the bar; and that it falls at every
        step. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a loop that runs without an error and learns
        nothing. Nothing crashes, the steps count up, and the loss is the same number for six
        hours.
      </p>
      <p>
        <strong>What shipped, on the same batch.</strong> As shipped the loss is 0.693 after
        300 steps, not under the bar: stop. Repaired it is 0.041: go.
      </p>
      <p>
        <strong>How it was checked.</strong> The loss is compared with one written as another
        formula, and its slopes with slopes measured by nudging each weight. The measurement
        runs the check on 100 seeded batches that a working loop can learn, with loops and
        batches that are broken in known ways. The model has three weights, and the batches
        are made up. Five loops that cannot learn are stopped in 100 of 100 batches each: the
        step that shipped, a rate that stays at zero, a step with its sign turned, a loop
        that trains only its last weight, and a rate a thousand times too small. So is a
        batch whose inputs are all zero. The limits are measured too. The working loop is
        stopped once in 100: in one batch it needs 310 steps, and the check has 300. A check
        of 100 steps stops it 78 times. And the check sees the loop, not the data. A batch
        whose labels are all the same is learned every time, so the check says go 100 times
        for data that is wrong. Labels that are shifted by one example are caught in 96
        batches, but only because three weights cannot learn eight arbitrary labels by heart:
        a large model learns any labels of one batch, and passes.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the batch, <code>predict</code>, <code>loss_of</code>,{' '}
        <code>slopes_of</code>, <code>step_as_shipped</code>, <code>step</code>,{' '}
        <code>overfit</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each example is a tuple of two numbers and a
          label, and <code>for features, label in batch</code> takes it apart.
        </li>
        <li>
          <strong>zip, and an index from the end.</strong> <code>zip(weights, features)</code>{' '}
          pairs each number with its weight, and <code>weights[-1]</code> is the weight that
          stands alone.
        </li>
        <li>
          <strong>A branch that cannot overflow.</strong> <code>math.exp</code> of a large
          number is an error, so the chance is worked out one way for a total over 0 and
          another way for a total under it.
        </li>
        <li>
          <strong>A floor before a log.</strong> <code>max(chance, TINY)</code> keeps{' '}
          <code>math.log</code> away from 0, which it cannot take.
        </li>
        <li>
          <strong>A list changed by place.</strong> <code>slopes[place] += ...</code> with{' '}
          <code>enumerate</code> adds to one slot of a list that was made with{' '}
          <code>[0.0] * len(weights)</code>.
        </li>
        <li>
          <strong>The name of a loop is not a place in the list.</strong>{' '}
          <code>weight = weight - rate * slope</code> inside{' '}
          <code>for weight, slope in ...</code> gives the name a new value and leaves the
          list alone. This is the step that shipped.
        </li>
        <li>
          <strong>append to a new list.</strong> The repaired step collects the new weights
          and returns them.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> <code>overfit</code> takes{' '}
          <code>step_of</code>, so the same check runs either step.
        </li>
        <li>
          <strong>An underscore for a counter that is not used.</strong>{' '}
          <code>for _ in range(steps)</code> repeats, and nothing reads the number.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the first step</strong> both ways, from three weights of 0.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>repaired</th></tr></thead>
        <tbody>
          <tr><td>the slopes</td><td>-0.125, 0.1375, 0.0</td><td>-0.125, 0.1375, 0.0</td></tr>
          <tr><td>the new first weight</td><td>0.125, given to the name weight</td><td>0.125, appended to a new list</td></tr>
          <tr><td>the weights that are returned</td><td>0.0, 0.0, 0.0: the old list</td><td>0.125, -0.1375, 0.0</td></tr>
          <tr><td>the loss on the batch</td><td>0.693, as before</td><td>0.659</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One batch, because eight examples can be
        learned by heart in a moment, so a loop that fails on them fails for a reason that
        has nothing to do with the data being hard. The same batch for the loss as for the
        steps, because the question is whether the loop can learn at all, and not whether it
        learns something that carries over. The real step, handed over as a value, because a
        check of a copy of the loop says nothing about the loop. A bar, because a loss that
        only falls a little is the mark of a loop that is nearly as broken. And the step that
        shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before the long version of anything,
        run the smallest version that can fail in the same way. The limits: the check sees the
        loop and not the data, so labels that are all the same pass it. A model that is large
        enough learns any labels of one batch by heart, so wrong labels pass it too. And the
        bar and the number of steps have to fit the model: too few steps, and a working loop
        is stopped.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <OneBatchViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The plot has the steps across and the loss on the batch
          upward, with the bar at 0.10. Both loops begin at 0.693. A red line is drawn for the
          step that shipped: level, from the first step to the last, and the check says stop.
          Then a green curve is drawn for the step repaired: it falls at every step and ends
          under the bar, and the check says go. A table at the right fills in the losses that
          the file prints. Lines at the bottom give both results and the result of the
          practice variation, with a mark at the first step under the bar. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          training run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Start the long run and watch its loss (what shipped)',
      preferWhen: 'The run is short and cheap, so that a loop that cannot learn costs minutes.',
      cost: 'A broken loop is found only when somebody looks: six hours here, with a loss of 0.693 at every step.',
    },
    {
      name: 'Overfit one batch first (this lesson)',
      preferWhen: 'Before every long run, and after every change to the loop, the loss, or the way batches are made.',
      cost: 'It sees the loop and not the data: labels that were all the same passed in 100 of 100 seeded batches. And a check that is too short stops a working loop: 78 times in 100 with 100 steps.',
    },
    {
      name: 'Check the slopes by nudging each weight',
      preferWhen: 'The loss or its slopes were written by hand, and the arithmetic may be wrong.',
      cost: 'It tests the slopes and nothing after them: the step that shipped has slopes that pass this check, and throws them away.',
    },
  ],
};
