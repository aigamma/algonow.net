import CodeBlock from '../../src/components/CodeBlock.jsx';
import PassRateIntervalViz from './visuals/PassRateIntervalViz.jsx';
import solutionSource from './python/src/pass_rate_interval/solution.py?raw';
import starterSource from './python/src/pass_rate_interval/starter.py?raw';
import answerSource from './python/src/pass_rate_interval/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s nightly eval has twenty cases. The new prompt passed all twenty, and the dashboard said:
        pass rate 100%, plus or minus 0. The team read that as proof and dropped the manual review of answers.
        But twenty passes out of twenty do not show that nothing fails. A prompt that fails one case in twenty
        still passes all twenty in 36% of such evals.
      </p>
      <p>
        <strong>The action to practice:</strong> put a Wilson interval on a pass rate. Here is the rule.
      </p>
      <ul>
        <li>Report a pass rate from an eval together with the range of true rates that fit the count.</li>
        <li>Take the Wilson interval for that range. It acts as if about two more passes and two more failures had been seen, so it always has width and it never leaves 0% to 100%.</li>
        <li>Use the width to plan the size of an eval. To compare prompts on the same cases, look at the paired results.</li>
      </ul>
      <p>
        <strong>Input.</strong> The number of cases, 20, and three counts of passes, inline.
      </p>
      <table>
        <thead><tr><th>prompt</th><th>passed</th><th>cases</th><th>pass rate</th></tr></thead>
        <tbody>
          <tr><td>the old one</td><td>17</td><td>20</td><td>85%</td></tr>
          <tr><td>one in between</td><td>19</td><td>20</td><td>95%</td></tr>
          <tr><td>the new one</td><td>20</td><td>20</td><td>100%</td></tr>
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
        Change one behavior. The worked example answers: how sure can I be, with the cases I have? Turn the
        question around: how many cases would I need? Write <code>cases_needed</code>: the smallest number of
        cases for which the Wilson interval around a pass rate is no wider than a given width. A rate of 1.0 and
        a width of 0.05 asks how many cases a perfect score needs before the lower end of its Wilson interval reaches 95%. The
        file below has the <code>wilson_interval</code> of the worked solution, a version of the new function
        that answers 20 whatever is asked, and a check at the bottom; as shipped it prints <code>NOT OK</code>{' '}
        and stops.
      </p>
      <p>
        <strong>Hint.</strong> Try 1 case, 2 cases, 3 cases, with a <code>for</code> loop over{' '}
        <code>range(1, limit + 1)</code>. For each number, take the interval of <code>rate * total</code> passes
        out of <code>total</code>, and return the number as soon as <code>high - low</code> is no more than the
        width. If the loop ends, no eval up to the limit is that precise: raise a <code>ValueError</code> that
        says so.
      </p>
      <p>
        <strong>Expected result.</strong> A perfect score needs 73 cases before its interval starts above 95%.
        Around a rate of 95%, the interval is no wider than 10 points from 83 cases on.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop tries one case, two cases, three cases, and <code>return</code> leaves the function at the
          first number that is good enough, so the answer is the smallest one. <code>rate * total</code> is the
          number of passes for that many cases, and it does not have to be a whole number. If the loop runs to
          its end, nothing was returned, and the last line raises an error instead of answering with a number
          that is not true. The limit keeps a request that cannot be met, such as a width of zero, from running
          for ever, and <code>100_000</code> is one hundred thousand: Python allows underscores in a number to
          make it readable. The result is a number to plan with. The twenty cases Orbit has leave an interval of
          16.1 points even with a perfect score. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/pass_rate_interval/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty cases and three counts of passes, textbook_interval (what the dashboard showed), wilson_interval (the range of true rates that fit a count), overlap (what two intervals share, or None), show (an interval as text), and a demonstration that prints both intervals for each count, what they say about the release, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/pass_rate_interval/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s wilson_interval with a cases_needed that answers 20 whatever is asked, and a check for it. Prints NOT OK until the function finds the smallest eval that is precise enough.' },
    { path: 'python/src/pass_rate_interval/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every Wilson interval of the lesson against the two roots of the equation it solves, found by bisection, the two ends at a perfect score and at no passes, the refusal of impossible counts, overlap, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The property checks, the exact coverage of both intervals, and the seeded simulation are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/evals.json', role: 'fixture', language: 'json',
      description: 'The cases and counts exactly as the lesson files define them, and the histogram of ten thousand simulated evals from a seeded random generator; the animation runs on this copy, and a test pins it to the files and runs the simulation again.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further evals that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further eval; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the interval the dashboard showed
        for 20 of 20 is exactly 100% to 100%, and for 19 of 20 it runs past 100%; the Wilson interval for 20 of
        20 starts between 83% and 84% and ends at exactly 100%; and on 200 cases the intervals of the two
        prompts share nothing. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a count that cannot be: no cases at all, or more passes than
        cases. <code>wilson_interval</code> raises a <code>ValueError</code> that names the count, where the
        formula would divide by zero or take the root of a negative number.
      </p>
      <p>
        <strong>What shipped, on the same eval.</strong> The dashboard showed the rate plus or minus 1.96
        standard errors, which is 100% to 100% for 20 of 20. How often does such an interval hold the true
        rate? With a true rate of 95% and twenty cases, in 63.9% of evals, where the Wilson interval holds it in
        92.5%. In ten thousand simulated evals that is 6,396 against 9,226. Closer to 100% it gets worse: with a
        true rate of 99%, the dashboard&apos;s interval holds it in 18.2% of evals of twenty cases, and still
        only in 63.3% of evals of a hundred cases.
      </p>
      <p>
        <strong>How it was checked.</strong> For every count of every eval of up to sixty cases, the Wilson
        interval equals the two roots of the equation it solves, found by bisection; it holds the rate it was
        computed from; and it is mirrored when passes and failures are swapped. Three hundred seeded random
        counts of up to five thousand cases agree with the bisection at three confidence levels. The chance
        that an interval holds the true rate is computed exactly, by adding up the chance of every result an
        eval can have, and the seeded simulation agrees with it to within one point. Over the fifteen
        combinations of size and rate that were measured, the Wilson interval holds the true rate between 92.1%
        and 98.3% of the time: about 95%, and not exactly it.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: a constant, twenty cases and three counts, the interval the dashboard
        showed, the Wilson interval, a function for what two intervals share, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A module from the standard library.</strong> <code>import math</code> makes{' '}
          <code>math.sqrt</code> available. Nothing has to be installed.
        </li>
        <li>
          <strong>A default argument.</strong> <code>z=Z95</code> in the first line of a function lets a caller
          leave that argument out. <code>wilson_interval(19, 20)</code> uses 1.96, and{' '}
          <code>wilson_interval(19, 20, z=2.576)</code> asks for a 99% interval.
        </li>
        <li>
          <strong>Guard clauses.</strong> The two <code>if</code> lines at the top refuse a count that cannot
          be, each with a message that names the problem. Everything under them can then assume a real count.
        </li>
        <li>
          <strong>A chained comparison.</strong> <code>0 &lt;= passed &lt;= total</code> reads as it does in
          mathematics, and <code>not</code> in front of it turns it around.
        </li>
        <li>
          <strong>Two values from one function.</strong> <code>return low, high</code> returns a pair, and{' '}
          <code>low, high = wilson_interval(20, 20)</code> gives its two parts their names back.
        </li>
        <li>
          <strong>The later start and the earlier end.</strong> In <code>overlap</code>, <code>max</code> of the
          two low ends and <code>min</code> of the two high ends are the part that both intervals cover. A pair
          is read by position: <code>first[0]</code> is its low end.
        </li>
        <li>
          <strong>None for no answer.</strong> When the intervals are apart, <code>overlap</code> returns{' '}
          <code>None</code>, and the caller asks <code>is None</code>. A range that is not there cannot be used
          by accident.
        </li>
        <li>
          <strong>A power.</strong> <code>0.95 ** CASES</code> is 0.95 multiplied by itself twenty times: the
          chance that twenty cases in a row pass when the cases are independent and each passes with a chance of 95%.
        </li>
        <li>
          <strong>Percent formats.</strong> <code>:.1%</code> multiplies by 100, keeps one decimal, and adds the
          sign. <code>:&lt;9.1%</code> also pads the result to nine characters, which makes the columns of the
          table.
        </li>
      </ol>
      <p><strong>Trace the formula</strong> for two counts. The square of 1.96 is 3.8416.</p>
      <table>
        <thead><tr><th>step</th><th>17 of 20</th><th>20 of 20</th></tr></thead>
        <tbody>
          <tr><td>the middle: (passed + 1.9208) / 23.8416</td><td>0.7936</td><td>0.9194</td></tr>
          <tr><td>under the root: passed × failed / 20 + 0.9604</td><td>3.5104</td><td>0.9604</td></tr>
          <tr><td>half the width: 1.96 × root / 23.8416</td><td>0.1540</td><td>0.0806</td></tr>
          <tr><td>low end: the middle minus half the width</td><td>0.6396</td><td>0.8389</td></tr>
          <tr><td>high end: the middle plus half the width</td><td>0.9476</td><td>1.0000</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The dashboard&apos;s formula measures the spread from the results
        it saw, and twenty passes out of twenty show no spread at all. The Wilson interval asks the question
        the other way: which true rates would make this count unsurprising? Its middle is not the rate that was
        seen. It is the rate with about two passes and two failures added, so for 20 of 20 the middle is 91.9%.
        With no failure the high end is exactly 1 on paper, and floating point lands a hair below it for twenty
        cases, so the function sets it. The low end at no passes comes out as exactly 0 by itself, and a test
        checks that for every eval of up to two thousand cases. And <code>textbook_interval</code> stays in the
        file, unguarded, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Any share that comes from a count deserves the same
        treatment: a pass rate, an error rate, the share of answers a judge prefers. Report the count and the
        interval, and not the bare percent. The limits: the 95% is approximate, between 92.1% and 98.3% where
        it was measured, and an exact interval that never goes under 95% is wider and needs a function the
        standard library does not have. Two intervals that share a range are a rough reading and not a test:
        when both prompts ran on the same cases, compare them case by case, which is more sensitive. The
        interval treats the cases as independent, and as a fair sample of the traffic you care about, so twenty
        rewordings of one question are not twenty cases. And it covers only the luck of which cases were drawn,
        not a grader that errs, and not a model that answers the same case differently from run to run.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PassRateIntervalViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own eval at a reading pace: about thirty-five seconds in
          all. The scale at the top runs from 60% to 105%, with the part past 100% shaded.
          There is a row for each count, 17, 19, and 20 passes out of 20, each dropping in with a white tick at
          its pass rate. First the amber bars show what the dashboard reported, each growing out of its tick both
          ways, the rate plus or minus 1.96 standard errors: two of them run past 100%, where they turn red, and
          the one for 20 of 20 is a single mark with no width. Then a histogram shows ten thousand simulated evals
          of a prompt whose true rate is 95%, and a ring closes on the amber bar on its right: the 3,585 evals
          that pass every case. Then each green Wilson interval comes out of the amber one and moves down into
          its own row, ending inside 100%; rings mark the intervals for 17 of 20 and 20 of 20, and a green band
          draws down over the range they share. Two bars on the lower right count the simulated evals in which
          each kind of interval holds the true rate. White bars then show the same rates on ten times the cases,
          each narrowing out of the green interval above it. The last step turns the question around: as the
          cases grow, the interval of a perfect score narrows until its low end passes a dashed line at 95%, at
          73 cases, and the practice variation is stated. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions run in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The rate plus or minus 1.96 standard errors (what shipped)',
      preferWhen: 'There are hundreds of cases and the rate is well away from 0% and 100%. At 500 of 1,000 it agrees with the Wilson interval to within a hundredth of a point, and everyone knows the formula.',
      cost: 'At 20 of 20 it says 100% to 100%, and at 19 of 20 it runs to 104.6%. With a true rate of 95% it holds the truth in 64 of 100 evals of twenty cases.',
    },
    {
      name: 'The Wilson interval (this lesson)',
      preferWhen: 'The eval is small, or the rate is near 0% or 100%, which is where a release gate usually sits.',
      cost: 'A formula that few people remember, and about 95% is not a guarantee: for twenty cases and a true rate of 95% it is 92.5%.',
    },
    {
      name: 'Resample the cases with replacement (the bootstrap)',
      preferWhen: 'The number is not a count of passes: a mean score, an F1, or the difference between two prompts on the same cases.',
      cost: 'It can only reshuffle what it saw. Every resample of twenty passes is twenty passes, so at a perfect score it also says 100% to 100%.',
    },
  ],
};
