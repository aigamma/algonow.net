import CodeBlock from '../../src/components/CodeBlock.jsx';
import CalibrationViz from './visuals/CalibrationViz.jsx';
import solutionSource from './python/src/calibration_error/solution.py?raw';
import starterSource from './python/src/calibration_error/starter.py?raw';
import answerSource from './python/src/calibration_error/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s ticket router reports a confidence with every prediction, and an automation rule closes
        tickets that were routed with high confidence. That only works if the router is calibrated: of the
        predictions made with a confidence near 0.8, about 8 in 10 should be right. The check that shipped
        compared two averages. Mean confidence and accuracy were both 0.667, so the router was declared calibrated.
        Among the tickets the rule acted on, half were routed wrong.
      </p>
      <p>
        <strong>The action to practice:</strong> measure calibration bin by bin, as the expected calibration error.
        Here is the rule.
      </p>
      <ul>
        <li>Sort the predictions into bins by confidence.</li>
        <li>In each bin, compare the mean confidence with the share of predictions that were right. The absolute difference is the gap of that bin.</li>
        <li>Add up the gaps, each weighted by the share of all predictions that fell in its bin.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve predictions in ticket order, inline: a confidence and whether the prediction
        was right. <code>BINS = 5</code>.
      </p>
      <table>
        <thead><tr><th>tickets</th><th>confidence, and whether it was right</th></tr></thead>
        <tbody>
          <tr><td>1 to 4</td><td>0.83 right, 0.44 right, 0.66 wrong, 1.00 right</td></tr>
          <tr><td>5 to 8</td><td>0.46 wrong, 0.72 right, 0.82 wrong, 0.42 right</td></tr>
          <tr><td>9 to 12</td><td>0.62 right, 0.85 wrong, 0.48 right, 0.70 right</td></tr>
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
        Change one behavior. Bins of equal width can be nearly empty: confidences crowd together, so one bin holds
        most of the predictions and another holds one. Write <code>equal_count_ece</code>: it sorts the
        predictions by confidence, cuts them into <code>bins</code> groups that each hold the same number of
        predictions, and computes the calibration error over those groups. The file below is the worked solution
        with a version of that function that still uses bins of equal width and a check at the bottom; as shipped
        it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>sorted(predictions)</code> orders the pairs by confidence, lowest first. With{' '}
        <code>size = len(ordered) // bins</code>, the groups are <code>ordered[start:start + size]</code> for{' '}
        <code>start in range(0, len(ordered), size)</code>. The gap of one group is the worked function with one
        bin: <code>expected_calibration_error(group, 1)</code>. Weight each gap by the group&apos;s share of the
        predictions and add them up. Raise <code>ValueError</code> when the predictions do not split evenly.
      </p>
      <p>
        <strong>Expected result.</strong> With 4 bins of 3 predictions the error is 0.153, where 5 bins of equal
        width gave 0.250.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>range(0, len(ordered), size)</code> counts 0, 3, 6, 9, and each slice takes the next three
          predictions. Calling the worked function with one bin on a group returns exactly that group&apos;s gap,
          so nothing is computed twice. Run the file and read its table: the same twelve predictions score 0.000,
          0.153, 0.250, 0.153, 0.297, and 0.465 as the number of bins goes from 1 to 12. That spread is the real
          lesson of the practice: a calibration error means little without the bins it was measured on. With one
          prediction in each bin it measures noise, not calibration. Everything outside the marked region is the
          practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/calibration_error/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve predictions, bin_index (from a confidence to a bin number), calibration_table (count, mean confidence, and share right per bin), expected_calibration_error, and a demonstration that prints the table, the error with five bins and with one, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/calibration_error/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data and functions with an equal_count_ece that still uses bins of equal width and a check for it. Prints NOT OK until the function measures over groups of equal count.' },
    { path: 'python/src/calibration_error/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the bins, the table, and the error on the lesson predictions against the same arithmetic over exact fractions, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/predictions.json', role: 'fixture', language: 'json',
      description: 'The twelve predictions and the bin counts exactly as the lesson files use them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of predictions that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of predictions; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the error is 0.250 with five bins
        and 0.000 with one; and the most confident bin holds four predictions, of which half were right. Run your
        copy and compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> A confidence outside 0 to 1 raises a <code>ValueError</code> that
        names the value. An empty list raises one, because there is nothing to average. So does a number of bins
        below 1. The demonstration prints the first two as rejected lines.
      </p>
      <p>
        <strong>What shipped, on the same predictions.</strong> It is this lesson&apos;s function with one bin:
        mean confidence 0.667, share right 0.667, gap 0.000. Inside the bins the router is wrong in both
        directions. From 0.4 to 0.6 it says 0.450 and is right 0.750 of the time; from 0.8 to 1.0 it says 0.875
        and is right 0.500 of the time. A rule that acts at 0.8 acts on four tickets, two of them routed wrong.
        The signed gaps of the three bins add up to exactly zero, which is why one average sees nothing.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random sets of predictions, the error equals
        the same arithmetic over exact fractions to twelve decimal places. One bin never reports more than any
        other binning, and in 854 of 1,200 comparisons it reports strictly less; in the rest, every gap has the
        same sign and nothing cancels. Bins that split coarser bins never lower the error. And the bin number
        agrees with exact arithmetic for every two-decimal confidence and every bin count from 1 to 100.
      </p>
      <p>
        <strong>A caution about the size.</strong> Twelve predictions show the arithmetic. With four predictions
        in a bin, the share right can only be 0, 0.25, 0.5, 0.75, or 1, so no bin here is a trustworthy estimate.
        A real check needs hundreds of predictions per bin.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve pairs and a constant, a function that turns a confidence into a bin
        number, one that builds the table, one that adds up the error, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each prediction is a tuple of a confidence and a boolean,{' '}
          <code>True</code> when it was right. The <code>for</code> line unpacks both.
        </li>
        <li>
          <strong>A chained comparison.</strong> <code>0.0 &lt;= confidence &lt;= 1.0</code> reads as it does in
          mathematics: both comparisons have to hold.
        </li>
        <li>
          <strong>From a value to a bin number.</strong> <code>confidence * bins</code> stretches 0 to 1 over 0
          to 5, and <code>int</code> cuts off the fraction, so 0.42 becomes 2.1 and then 2. A confidence of 1.0
          would give 5, one past the last bin, so <code>min(..., bins - 1)</code> puts it in the last one.
        </li>
        <li>
          <strong>A guard against float rounding.</strong> <code>0.29 * 100</code> is 28.999999999999996 in
          floating point, and <code>int</code> would cut that to 28. <code>round(..., 9)</code> repairs a product
          that lands a hair under a whole number before <code>int</code> sees it.
        </li>
        <li>
          <strong>Parallel lists as accumulators.</strong> <code>[0] * bins</code> is a list with one zero per
          bin. Three such lists hold the count, the sum of confidences, and the number right, all indexed by the
          same bin number.
        </li>
        <li>
          <strong>A boolean added as a number.</strong> <code>right_counts[index] += right</code> adds 1 for{' '}
          <code>True</code> and 0 for <code>False</code>.
        </li>
        <li>
          <strong>None for no value.</strong> An empty bin has no mean confidence. Its row says{' '}
          <code>None</code> rather than a made-up 0, and the code that uses the table checks the count first.
        </li>
        <li>
          <strong>A weighted sum of absolute gaps.</strong> <code>abs</code> makes too sure and too modest both
          count as error. <code>share</code> is the part of all predictions that fell in the bin.
        </li>
        <li>
          <strong>The demonstration.</strong> The same function is called with 5 bins and with 1 bin, and{' '}
          <code>calibration_table(PREDICTIONS, 1)[0]</code> takes the only row of a one-bin table.
        </li>
      </ol>
      <p><strong>Trace the bins.</strong> The two bins below 0.4 are empty; each of the others holds 4 of the 12 predictions:</p>
      <table>
        <thead><tr><th>bin</th><th>predictions, in ticket order</th><th>mean confidence</th><th>share right</th><th>gap</th><th>4/12 of the gap</th></tr></thead>
        <tbody>
          <tr><td>0.4 to 0.6</td><td>0.44 right, 0.46 wrong, 0.42 right, 0.48 right</td><td>0.450</td><td>0.750</td><td>0.300</td><td>0.100</td></tr>
          <tr><td>0.6 to 0.8</td><td>0.66 wrong, 0.72 right, 0.62 right, 0.70 right</td><td>0.675</td><td>0.750</td><td>0.075</td><td>0.025</td></tr>
          <tr><td>0.8 to 1.0</td><td>0.83 right, 1.00 right, 0.82 wrong, 0.85 wrong</td><td>0.875</td><td>0.500</td><td>0.375</td><td>0.125</td></tr>
        </tbody>
      </table>
      <p>
        The last column adds to 0.250. With one bin, the twelve confidences add to 8.00 and 8 predictions were
        right, so both averages are 0.667 and the gap is 0.000.
      </p>
      <p>
        <strong>Why these decisions.</strong> The gaps are taken as absolute values so that a bin that is too sure
        cannot cancel one that is too modest. Each gap is weighted by its share so that a nearly empty bin cannot
        dominate. And what shipped is written as the same function with one bin, because that is exactly what it
        was: the formula was right, and the number of bins was wrong.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> An average hides errors of opposite sign. Split by the
        variable the decision is made on, measure inside each part, and add up absolute errors. The same pattern
        reads an error rate by customer segment, or a latency by route. Its limits here: the number depends on the
        bins, which the practice variation shows; a bin with few predictions is noise; this measures only the
        confidence of the predicted label; and a low calibration error does not mean a good model, since one that
        answers 0.667 for every ticket and is right two times in three scores zero.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CalibrationViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve predictions at a reading pace: a little under half
          a minute in all. Each prediction is a dot that appears on the dashed diagonal at its confidence, where a
          calibrated model would be, and moves to the top of the plot when it was right and to the bottom when it
          was wrong. First the check that shipped: one amber line sweeps across for the share right of
          everything, 0.667, and a ring slides up the diagonal to the mean confidence, 0.667. The line passes
          through the ring, so the gap is 0.000. Then the dividers drop and cut the axis into 5 bins. In each bin
          that holds predictions, a bar rises to the share right, a white point marks the mean confidence on the
          diagonal, and the white line that grows between them is the gap: 0.300, 0.075, and 0.375. The table on
          the right fills in as the bins appear, and the weighted sum, 0.250, is built as a green bar of the
          weighted gaps and carried down beside the comparison. In the last step the dividers slide to the cuts
          between groups of three sorted predictions, each group rises as an amber column, and the practice
          variation gives 0.153. Step through with the buttons. The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every number comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare two averages (what shipped)',
      preferWhen: 'A first look is enough. It needs no bins, and when a model is too sure everywhere it reports the same number as the binned error.',
      cost: 'Errors of opposite sign cancel. Here it reports 0.000 for a router whose most confident bin is right half the time.',
    },
    {
      name: 'Bins of equal width (this lesson)',
      preferWhen: 'A rule acts at a fixed confidence, so the bin edges can line up with it, and the table can be read row by row against that rule.',
      cost: 'Bins can be empty or hold very few predictions, and the number moves with the bin count: 0.200, 0.153, and 0.250 for 2, 3, and 4 bins on these twelve predictions.',
    },
    {
      name: 'Bins of equal count (practice)',
      preferWhen: 'The confidences crowd into a narrow range. Every gap is then estimated from the same number of predictions.',
      cost: 'The edges move with the data, so two models are not measured on the same ranges, and the edges no longer line up with the confidence a rule acts at.',
    },
  ],
};
