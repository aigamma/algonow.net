import CodeBlock from '../../src/components/CodeBlock.jsx';
import LogGridViz from './visuals/LogGridViz.jsx';
import solutionSource from './python/src/log_grid/solution.py?raw';
import starterSource from './python/src/log_grid/starter.py?raw';
import answerSource from './python/src/log_grid/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import sweepFixture from './python/fixtures/sweep.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Before a long fine-tune, Orbit tries six learning rates for twenty steps
        each, between 0.00001 and 1, and keeps the one with the lowest loss. The
        sweep that shipped put the six rates equal steps apart. Five of them
        landed between 0.2 and 1, where the loss blows up, and the sixth was the
        lowest rate of all, which hardly learns. So the sweep picked a rate that
        was a thousand times too low. In the measurement below, on 200 small fits
        whose best rate is not known to a power of ten, six rates that are equal
        steps apart got the loss down to a tenth of its start in 81 problems. Six
        rates that are equal steps apart in the power of ten did it in 198.
      </p>
      <p>
        <strong>The action to practice:</strong> search the learning rate on a log
        grid. The rule fits in three sentences:
      </p>
      <ul>
        <li>A learning rate is searched over powers of ten: what matters is its factor, and not its distance.</li>
        <li>So the trials are equal steps apart in the power of ten, and each rate is the one before it times the same factor.</li>
        <li>Then every power of ten of the range gets a trial.</li>
      </ul>
      <p>
        <strong>Input.</strong> The two ends of the range, six trials of twenty
        steps, and a stand-in for a fine-tune: a loss with a steep direction and a
        shallow one, which a rate above 0.02 blows up. All of it is inline. The
        two grids, written as a digit and a power of ten:
      </p>
      <table>
        <thead><tr><th>trial</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>1e-05</td><td>1e-05</td></tr>
          <tr><td>2</td><td>2e-01</td><td>1e-04</td></tr>
          <tr><td>3</td><td>4e-01</td><td>1e-03</td></tr>
          <tr><td>4</td><td>6e-01</td><td>1e-02</td></tr>
          <tr><td>5</td><td>8e-01</td><td>1e-01</td></tr>
          <tr><td>6</td><td>1e+00</td><td>1e+00</td></tr>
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
        Change one behavior. A sweep need not be a grid. Rates that are drawn at
        random try a new value every time, and a second sweep does not repeat the
        first. But the draw has the fault that the grid had. As the practice file
        is written, every rate between the two ends has the same chance, so nine
        draws in ten land between 0.1 and 1. Change <code>drawn</code> so that the
        power of ten is what is drawn, with the same chance for every power
        between the two ends, and the rate is ten to that power. The file below
        has the same loss, <code>drawn</code> as shipped, and three checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> in the five powers of ten, from 1e-05 up: 3 3 6 3 5
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>rng.uniform(first, last)</code> draws a number between the two
          powers, each as likely as any other, and <code>10 **</code> turns the
          power back into a rate. The generator is passed in, so a caller with the
          same seed gets the same rates. In the measurement, a thousand sweeps of
          twenty rates each got the loss under 1 in 996 sweeps this way, and in 277
          with the draw that shipped, which put 18,035 of its 20,000 rates between
          0.1 and 1. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/log_grid/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own sweep of six trials. Runs alone.' },
    { path: 'python/src/log_grid/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the power of ten is what is drawn.' },
    { path: 'python/src/log_grid/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the six trials of the lesson and on small inputs made for one purpose each, and checks the practice variation with eight wrong versions of it. The same grids on 200 seeded fits are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/sweep.json', role: 'fixture', language: 'json', source: sweepFixture,
      description: 'The range, the trials, the steps and the loss as the files define them, and the twenty random numbers of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the loss starts at 50.50; that as shipped the second rate is already above
        0.1, five trials end above the start, and the best loss is 48.54 at the
        lowest rate; that with the rule there is a rate for each power of ten, two
        trials end above the start, and the best loss is 0.33 at 0.01, less than a
        hundredth of what shipped found; what each grid gives for a small range;
        and what the two formats write. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a grid that is fair to distances. Every
        fifth of the range gets a trial, which looks even. But the range is five
        powers of ten, and four of them lie between the first trial and the
        second. A learning rate that is ten times another is a different run; one
        that is 0.2 higher than another may be nearly the same run.
      </p>
      <p>
        <strong>What shipped, on the same sweep.</strong> The rates were 1e-05,
        2e-01, 4e-01, 6e-01, 8e-01, and 1e+00, and the best loss was 48.54 where
        the loss starts at 50.50. With the rule the rates are 1e-05, 1e-04, 1e-03,
        1e-02, 1e-01, and 1e+00, and the best loss is 0.33.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 200 seeded fits of
        three weights by gradient descent, with features of a scale that is drawn
        anew for each, so that the best rate is not known to a power of ten. All
        of it is made up. With six trials between 0.00001 and 1, equal steps got
        the loss to a tenth of its start in 81 problems and equal steps in the
        power of ten in 198, and 816 of the 1,200 trials of the first ended no
        lower than they began, against 474. More trials did not repair it: with 16
        trials it was 102 problems against 198. The rule did not always win. Equal
        steps found the lower loss in 20 of the 200 problems, those whose best
        rate lies between 0.1 and 1, where that grid has five of its six trials.
        And when the whole range was one power of ten, the two grids reached a
        tenth in 198 problems each.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the range and the loss, <code>loss_after</code>,{' '}
        <code>equal_steps</code>, <code>equal_factors</code>, <code>tried</code>,
        three small functions for the table, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>math.log10</code> and <code>10 **</code>.</strong>{' '}
          <code>math.log10(0.001)</code> is the power of ten of a number, here -3,
          and <code>10 ** -3</code> goes back to 0.001. The grid of the rule takes
          equal steps between two powers and turns each back into a rate.
        </li>
        <li>
          <strong>A place that runs from 0 to 1.</strong>{' '}
          <code>place / (count - 1)</code> is 0 for the first trial and 1 for the
          last, so the first rate is the low end and the last is the high end.
        </li>
        <li>
          <strong><code>-=</code> in a loop.</strong> A step of gradient descent
          takes the slope times the rate from where it stands, and{' '}
          <code>range(steps)</code> repeats it.
        </li>
        <li>
          <strong><code>.0e</code> in an f-string.</strong> One digit and a power
          of ten: <code>1e-05</code>. It is how learning rates are written.
        </li>
        <li>
          <strong>A width in an f-string.</strong> <code>{'{text:>8}'}</code> puts a
          text at the right end of eight places, which makes a table without a
          library.
        </li>
        <li>
          <strong><code>min</code> and <code>index</code>.</strong>{' '}
          <code>min(losses)</code> is the lowest loss, and{' '}
          <code>losses.index(lowest)</code> is its place, which is the place of
          its rate too.
        </li>
        <li>
          <strong>Four values as one result,</strong> taken apart by the caller,
          and <code>math.isclose</code> in the checks, because ten to a power is
          not always right to the last digit.
        </li>
      </ol>
      <p><strong>Trace the six trials</strong> of both grids.</p>
      <table>
        <thead><tr><th>as shipped</th><th>loss</th><th>with the rule</th><th>loss</th></tr></thead>
        <tbody>
          <tr><td>1e-05</td><td>48.54</td><td>1e-05</td><td>48.54</td></tr>
          <tr><td>2e-01</td><td>7e+52</td><td>1e-04</td><td>33.95</td></tr>
          <tr><td>4e-01</td><td>2e+65</td><td>1e-03</td><td>1.22</td></tr>
          <tr><td>6e-01</td><td>3e+72</td><td>1e-02</td><td>0.33</td></tr>
          <tr><td>8e-01</td><td>4e+77</td><td>1e-01</td><td>7e+39</td></tr>
          <tr><td>1e+00</td><td>3e+81</td><td>1e+00</td><td>3e+81</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The steps are taken in the power and
        turned back with <code>10 **</code>, because that is the rule itself, in
        two lines. Both ends of the range are trials, so the sweep says what
        happens at its edges. A trial that ends above the loss at the start is
        counted, because a sweep with many of them has spent its runs on nothing.
        And the loss at the start is worked out by the same function, with a rate
        of nothing.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A setting whose useful values
        span powers of ten is searched on a log grid: a learning rate, and a
        weight decay as well. The limits: one trial for each power of ten is
        coarse. The best trial is at 0.01 with a loss of 0.33, and the loss goes
        down to 0.25 near 0.018, between two trials; a second, finer sweep around
        the best rate comes closer. When the range is a single power of ten the
        two grids find the same. Twenty steps tell which rates blow up and which
        learn at all, and not which is best after a long run: a short trial favors
        a high rate, and a long run is usually given one somewhat under the best
        of the sweep. And the loss here is a bowl with two directions, which
        stands in for a model that has many and is noisy.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LogGridViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Dots draw the loss after twenty steps at every
          learning rate, on an axis of powers of ten: nearly flat at the left, down
          to a quarter near 0.02, and off the chart to the right of it. Six red
          squares are the trials as shipped. One stands at the far left, and five
          crowd into the last power of ten, at the top of the chart. Six green
          squares are the trials of the rule, one at every mark of the axis, and
          the fourth lands at a loss of 0.33. A white mark shows the lowest point
          of the curve, between two trials, and amber marks the twenty rates of the
          practice variation. Three lines give the results, and a last line the
          practice variation. In motion, the loss of each trial goes up from its row
          to its place on the chart, and a ring closes on what each result names.
          Step through with the buttons. The figure rests for two minutes before it
          plays again, and the motion setting in the site header can slow or stop
          it. Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Rates that are equal steps apart (what shipped)',
      preferWhen: 'The range is within one power of ten, say from 0.1 to 1: there the two grids reached the same on 200 problems. Never for a range of several powers of ten.',
      cost: 'Over five powers of ten, five of six trials sat in the last one, and the best trial got the loss to a tenth of its start in 81 of 200 problems where the log grid did in 198.',
    },
    {
      name: 'Rates that are equal steps apart in the power of ten (this lesson)',
      preferWhen: 'The right rate is not known to a power of ten, which is the usual case before a first run.',
      cost: 'One trial for each power of ten is coarse: the best trial was at 0.01 with a loss of 0.33, and the loss goes down to 0.25 near 0.018. A second sweep around the best rate comes closer.',
    },
    {
      name: 'Rates drawn at random, with the power of ten drawn (the practice variation)',
      preferWhen: 'Several settings are searched at once, or a sweep may be run again: a grid of six rates and six decays is thirty-six runs with six values of each, and thirty-six draws try thirty-six values of each.',
      cost: 'Draws can bunch and leave a gap: of a thousand sweeps of twenty rates, four missed the low loss, and a smaller sweep misses more often.',
    },
  ],
};
