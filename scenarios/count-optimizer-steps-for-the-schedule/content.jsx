import CodeBlock from '../../src/components/CodeBlock.jsx';
import StepCountViz from './visuals/StepCountViz.jsx';
import solutionSource from './python/src/step_count/solution.py?raw';
import starterSource from './python/src/step_count/starter.py?raw';
import answerSource from './python/src/step_count/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a support model on 9,973 examples for 3 epochs, in micro-batches of 8, with gradients
        accumulated over 4 micro-batches. The learning rate follows a schedule that warms up and then falls to
        zero, and the schedule has to be told how many steps the run has. The config computed examples times
        epochs divided by the batch size: 3,739. But the optimizer, and the schedule with it, steps once for
        every 4 micro-batches, so the run has 936 steps. Training ended with the schedule a quarter done, and
        the last step ran at 93.3% of the peak learning rate.
      </p>
      <p>
        <strong>The action to practice:</strong> count the optimizer steps a run will take. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>Count the micro-batches in an epoch, and count a short last one.</li>
        <li>Count the optimizer steps in an epoch: one for every full group of micro-batches, and one more for what is left over, if the loop takes that step.</li>
        <li>Multiply by the epochs, and give that number to the schedule. The count has to follow the loop, division by division.</li>
      </ul>
      <p>
        <strong>Input.</strong> The size of one run, inline.
      </p>
      <table>
        <thead><tr><th>setting</th><th>value</th></tr></thead>
        <tbody>
          <tr><td>examples</td><td>9,973</td></tr>
          <tr><td>examples in a micro-batch</td><td>8</td></tr>
          <tr><td>micro-batches for one optimizer step</td><td>4</td></tr>
          <tr><td>epochs</td><td>3</td></tr>
          <tr><td>warmup</td><td>10% of the schedule</td></tr>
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
        Change one behavior. The worked example counts for a loop that keeps what is left over: a short last
        micro-batch is used, and micro-batches that do not fill a group still get a step at the end of the
        epoch. Many loops drop both. Write <code>optimizer_steps_dropping</code> for such a loop: a micro-batch
        counts only when it is full, and a step is taken only for a full group of micro-batches. The file below
        has the <code>groups</code> and <code>optimizer_steps</code> of the worked solution, a version of the
        new function that still counts for the loop of the worked example, and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Integer division rounds down, which is what dropping means.{' '}
        <code>examples // batch_size</code> is the number of full micro-batches, and that number{' '}
        <code>// accumulate</code> is the number of full groups in an epoch.
      </p>
      <p>
        <strong>Expected result.</strong> 933 steps for the run of the worked example, where the loop that
        keeps the leftovers takes 936. And 30 examples give no step at all.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Rounding down is what dropping means. The first division drops the examples that do not fill a
          micro-batch, the second drops the micro-batches that do not fill a group, and the multiplication
          comes last, because every epoch drops its own leftovers. The order matters: multiplying by the epochs
          before the second division would give 934. Three steps in 936 look harmless, and they are not. A
          schedule built for 933 steps has no step 934, so a loop that keeps its leftovers would fail on its
          last three steps. And at the small end the difference is everything: 30 examples make 3 full
          micro-batches, which never fill a group of 4, so the model never changes. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/step_count/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the size of one run, groups (how many groups hold a number of items when the last may be short), optimizer_steps (the count, the way the loop takes its steps), shipped_steps (the count that shipped), learning_rate (the share of the peak at a step of a schedule), and a demonstration that prints the count, both schedules at the end of the run, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/step_count/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s run, groups, and optimizer_steps, an optimizer_steps_dropping that still counts for the loop of the worked example, and a check for it. Prints NOT OK until the count rounds down for a loop that drops what is left over.' },
    { path: 'python/src/step_count/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the count against a training loop that is walked one micro-batch at a time, the schedule against another form of the same curve, the refusal of counts that cannot be and of a step outside the schedule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/run.json', role: 'fixture', language: 'json',
      description: 'The size of the run and the share of warmup exactly as the lesson files define them, and the steps at which the animation compares its curve with the Python run; a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further runs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further run; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the run has 936 steps and the
        schedule that shipped was built for 3,739; with the right count the last step runs below a thousandth
        of the peak; and with the count that shipped it runs above 90% of it. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a step that the schedule does not have.{' '}
        <code>learning_rate</code> raises a <code>ValueError</code> that names the step and the length of the
        schedule. So a count that is too short stops the run at the first step past the end, where it would
        otherwise go on at whatever the formula gives. A group size of zero and a run of no examples are
        refused in the same way.
      </p>
      <p>
        <strong>What shipped, on the same run.</strong> A schedule for 3,739 steps and a run of 936. Warmup took
        374 steps, 40% of the run where 10% was intended, and after it the rate never fell below 93.3% of the
        peak. Over the whole run the model trained at 78.7% of the peak rate on average, where the schedule was
        designed for 50.1%. The count that shipped does not look at the accumulation at all: with 1, 2, 4, 8,
        or 16 micro-batches for a step the run has 3,741, 1,872, 936, 468, or 234 steps, and the formula says
        3,739 every time. Even with no accumulation it is two steps short, and then the schedule refuses the
        last two steps of the run.
      </p>
      <p>
        <strong>How it was checked.</strong> The tests walk a training loop one micro-batch at a time and count
        the steps the optimizer takes. On five hundred seeded random runs the count equals what the walked
        loop takes, and so does the practice answer for a loop that drops what is left over. On three hundred
        more, a schedule built from the count has a rate for every step of the run and refuses the step after
        the last.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the size of the run, a function that counts groups, the count of steps,
        the count that shipped, the schedule, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Two results from one call.</strong> <code>divmod(items, size)</code> returns the quotient and
          the remainder of a division, and <code>full, rest = divmod(...)</code> gives them their names.
        </li>
        <li>
          <strong>A number as a condition.</strong> <code>if rest:</code> is true for any number but zero, so it
          reads: if something is left over.
        </li>
        <li>
          <strong>A function used twice.</strong> <code>groups</code> turns examples into micro-batches, and
          then micro-batches into steps. The same idea is written once, and its guard clause protects both
          uses.
        </li>
        <li>
          <strong>Guard clauses.</strong> The <code>if</code> lines at the top of each function refuse a count
          that cannot be, with a message that names it.
        </li>
        <li>
          <strong>Division that rounds down.</strong> <code>//</code> drops the remainder. What shipped used it
          once, on the whole run, and that is where the short micro-batch went missing.
        </li>
        <li>
          <strong>A chained comparison.</strong> <code>0 &lt;= step &lt; total</code> says that a step is one
          of the steps of the schedule, counted from zero.
        </li>
        <li>
          <strong>Half a cosine wave.</strong> <code>math.cos</code> of a value that goes from 0 to{' '}
          <code>math.pi</code> goes from 1 down to minus 1. Adding 1 and halving turns that into a curve from 1
          down to 0.
        </li>
        <li>
          <strong>The nearest whole number.</strong> <code>round(WARMUP_SHARE * total)</code> is the number of
          warmup steps: 373.9 becomes 374.
        </li>
        <li>
          <strong>A loop over pairs.</strong> The <code>for</code> line of the demonstration walks through two
          pairs, a label and a number of steps, and names both parts as it goes.
        </li>
        <li>
          <strong>Number formats.</strong> <code>:,</code> writes 9973 as 9,973. <code>:&gt;3</code> pads a
          number to three characters on the left, and <code>:.0%</code> writes 0.4 as 40%.
        </li>
      </ol>
      <p><strong>Trace the two schedules</strong> to the last step of the run, which is step 935.</p>
      <table>
        <thead><tr><th></th><th>as shipped</th><th>with the count</th></tr></thead>
        <tbody>
          <tr><td>steps the schedule was built for</td><td>3,739</td><td>936</td></tr>
          <tr><td>warmup, 10% of that</td><td>374</td><td>94</td></tr>
          <tr><td>share of the run spent in warmup</td><td>40%</td><td>10%</td></tr>
          <tr><td>how far the fall has come at step 935</td><td>561 of 3,365 steps</td><td>841 of 842 steps</td></tr>
          <tr><td>share of the peak at step 935</td><td>93.3%</td><td>0.0%</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Every division in the count stands for a place where the loop
        puts things into groups. The short last micro-batch is counted because the loop uses it, and the
        micro-batches left over at the end of an epoch are counted because the loop takes a step for them. The
        epochs are multiplied in last, because here the accumulation starts again with every epoch.{' '}
        <code>groups</code> works in whole numbers, because rounding up a division of floats can lose the item
        that is left over when the numbers are very large. The schedule refuses a step it does not have, so
        that a wrong count is seen. And <code>shipped_steps</code> stays in the file, because it is what
        shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When two parts of a system have to agree on a number,
        derive the number the way the part that acts on it works, and test it against that part: here the count
        is tested against a loop that is walked. The limits: the count is right for a loop that behaves as
        described, and loops differ. Some drop the short micro-batch, some drop the group that is left over,
        some let the accumulation run on across epochs, and with several devices the batch size is per device.
        A run that is capped at a number of steps, or stopped early, ends before its schedule, and then the cap
        is the number the schedule needs. Batches that are filled by tokens and not by examples have no fixed
        number in an epoch, and have to be counted by walking the data once. And a run that resumes from a
        checkpoint goes on with the step it had reached, not with step zero.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <StepCountViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own run at a reading pace: about thirty-five seconds in
          all. Three lines at the top count the steps, each part dropping in: the examples make micro-batches,
          the micro-batches make optimizer steps, and the epochs multiply them to 936, with rings on the short
          micro-batch and the short group that still count. The chart under them grows its axes and shows the
          learning rate as a share of its peak, over optimizer steps, on a scale that ends at step 3,739. The
          amber curve is the schedule that shipped, drawn behind a pen: it climbs for 374 steps, where a ring
          marks its peak, and then falls slowly. Then a white line is drawn down at step 936, where the run
          ends, the shading grows across the steps that ran, and the rest of the amber curve turns faint: that
          part never ran. An amber dot grows at the rate at the last step, 93.3% of the peak. The green curve
          is the schedule built from the count: it climbs for 94 steps and comes down to zero at the white
          line. Three lines under the chart rise in to state what each schedule did to the run, with rings on
          their numbers, and two lines grow across the steps that ran at the mean rate of each schedule. The
          last step states the practice variation. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every result
          comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Examples times epochs, divided by the batch size (what shipped)',
      preferWhen: 'Nothing is accumulated and everything divides evenly. Then it is exact, and it is one line.',
      cost: 'It does not look at the accumulation, so here it says 3,739 for a run of 936. Even with no accumulation it is two steps short, because it rounds down once for the whole run.',
    },
    {
      name: 'Count the steps the way the loop takes them (this lesson)',
      preferWhen: 'You know the loop: micro-batches of a fixed size, and a known rule for what is left over.',
      cost: 'The count has to be kept in step with the loop. A loop that drops what is left over takes 933 steps here and not 936, and a count for the wrong kind of loop is wrong at the very end of a run.',
    },
    {
      name: 'Drive the schedule by the share of the data seen, and not by a number of steps',
      preferWhen: 'Batches differ in size, as when they are filled by tokens, or the settings change during a run. Progress from 0 to 1 means the same in every case.',
      cost: 'The loop has to report its progress to the schedule, and most libraries count steps, so the schedule is yours to write and to test.',
    },
  ],
};
