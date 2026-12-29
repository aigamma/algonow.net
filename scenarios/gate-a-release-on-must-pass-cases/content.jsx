import CodeBlock from '../../src/components/CodeBlock.jsx';
import ReleaseGateViz from './visuals/ReleaseGateViz.jsx';
import solutionSource from './python/src/release_gate/solution.py?raw';
import starterSource from './python/src/release_gate/starter.py?raw';
import answerSource from './python/src/release_gate/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import runsFixture from './python/fixtures/runs.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit releases a new version of its support assistant when its average on the evaluation
        set is not lower than that of the version in use. A candidate scored 21 of 24 where the
        baseline scored 20, and it shipped. Two of the three cases that it failed were cases that
        must never fail: one hands a large refund to a person, and one keeps the data of another
        customer private. A higher average had hidden them.
      </p>
      <p>
        <strong>The action to practice:</strong> gate a release on the cases that must pass. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Each case that must pass is looked at one by one, and a single failure blocks the release, whatever the average.</li>
        <li>The other cases are counted together, and the count may fall by an allowed number of cases and no further.</li>
        <li>The report names the cases that went from pass to fail, because one average can hide a trade of one case for another.</li>
      </ul>
      <p>
        <strong>Input.</strong> 24 cases, of which 6 must pass, and four runs: the baseline and
        three candidates. A run is the list of the cases that it fails. All of it is inline.
      </p>
      <table>
        <thead><tr><th>run</th><th>fails</th><th>passes</th></tr></thead>
        <tbody>
          <tr><td>baseline</td><td>4 of the others</td><td>20 of 24</td></tr>
          <tr><td>A</td><td>2 that must pass, and 1 other</td><td>21 of 24</td></tr>
          <tr><td>B</td><td>3 others</td><td>21 of 24</td></tr>
          <tr><td>C</td><td>5 others</td><td>19 of 24</td></tr>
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
        Change one behavior. One night the evaluation of a candidate stopped early. Only 19 of the
        24 cases ran, and one of them failed. A case that did not run is not in the list of
        failures, so the gate counted it as passed, and the candidate was released without its
        last must-pass case ever being tried. In the practice file the gate also gets the list of
        the cases that ran. As it is written, <code>gate</code> does not look at that list. Change
        it so that a must-pass case that did not run is a reason to block, with the words{' '}
        <em>did not run</em>, in the order of the must-pass cases. The file below has the cases,
        the runs, the run D that stopped early, <code>gate</code> as shipped, the other functions
        of the worked example, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>elif</code> asks a second question only when the answer to
        the first was no. A case that did not run cannot have failed.
      </p>
      <p>
        <strong>Expected result.</strong> D is blocked, because must-pass case c06 did not run.
        Counted without the list, D passes 23 of 24, which is 95.8 percent.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines more. Inside the loop over the must-pass cases, the first question is whether
          the case ran, and only when it did, <code>elif</code> asks whether it failed. There are
          three mistakes to look for: two loops, one for each question, which give the reasons
          out of the order of the cases; asking every case whether it ran, which blocks for the
          four others with words that are wrong for them; and losing the rule for the other cases
          while editing. The count of the others has the same hole, and the answer leaves it
          open: the four others that did not run still count as passed. A stricter gate refuses
          any run that is not complete, and that is a decision for the team to make: a run of 19
          cases is not a smaller evaluation, it is another one. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/release_gate/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: 24 cases, the failures of the baseline and of three candidates, passes and rate, gate_shipped (what shipped: release when the average is not lower), gate (the reasons to block: each must-pass case that fails, and a count of the others below the allowance), flips (the cases that went from pass to fail and back), and a demonstration that prints every run with the verdict of each gate. Runs alone.' },
    { path: 'python/src/release_gate/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the cases, the runs, a run that stopped early with the list of the cases that ran, gate as shipped, the other functions of the worked example, and four checks. Prints NOT OK until a must-pass case that did not run blocks the release.' },
    { path: 'python/src/release_gate/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the counts, what shipped, the reasons of the gate for the must-pass cases and for the others against a gate written another way, the cases that changed, the limits of the gate, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/runs.json', role: 'fixture', language: 'json', source: runsFixture,
      description: 'The cases, the allowance, and the failures of each run exactly as solution.py defines them, with the run of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the average of A
        is not lower, so it shipped; the gate blocks A for c03 and c05; A and B have one average,
        and B is released; C is blocked by the average and released by the gate; and with nothing
        allowed, C is blocked for one case. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a candidate that is better on average and worse where
        it matters. A repairs four cases and breaks three, and two of the three must pass. 21 of
        24 is more than 20 of 24, and the average cannot say which three.
      </p>
      <p>
        <strong>What shipped, on the same runs.</strong> By the average, A and B are released and
        C is blocked. By the gate, A is blocked and B and C are released. Two of the three
        verdicts change, one in each direction.
      </p>
      <p>
        <strong>How it was checked.</strong> Every verdict is compared with that of a gate written
        another way, with sets. Then 5,000 seeded candidates on 20 must-pass cases and 100 others.
        A candidate repairs 6.0 of the others and breaks 2.4 on average, and each must-pass case
        breaks with a chance of 2 in 100. The average releases 4,615 candidates, and 1,362 of
        them, 29.5 percent, fail a case that must pass. The gate releases 3,412, none of which
        fails one. It blocks 1,569 for a must-pass case and 31 for the others, 12 of them for
        both, and it releases 159 that the average blocks. Written with two rates and a tolerance
        of 0.02, the gate blocks all 61 candidates that pass exactly two fewer of the others,
        which is allowed: 0.8 minus 0.78 is a hair more than 0.02 in floating point. That changes
        40 verdicts.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the cases, the runs, two counts, what shipped, the gate, the
        cases that changed, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Lists, and a dictionary of lists.</strong> A run is the list of the cases that
          it fails, kept under its name in <code>FAILED</code>. <code>MUST + OTHER</code> puts two
          lists together.
        </li>
        <li>
          <strong>not in on a list.</strong> <code>if case not in failed</code> counts a case that
          passes.
        </li>
        <li>
          <strong>A division.</strong> <code>passes(failed, cases) / len(cases)</code> is a share
          between 0 and 1.
        </li>
        <li>
          <strong>A comparison as a result.</strong>{' '}
          <code>{'return rate(candidate, cases) >= rate(baseline, cases)'}</code> gives{' '}
          <code>True</code> or <code>False</code>.
        </li>
        <li>
          <strong>A list of reasons as a result.</strong> <code>reasons.append(...)</code> adds a
          sentence for each thing that blocks, and an empty list means: release.
        </li>
        <li>
          <strong>Whole numbers at the limit.</strong> <code>{'lost > allowed'}</code> compares
          two counts, which are exact.
        </li>
        <li>
          <strong>Two results from one function.</strong> <code>return broken, fixed</code> gives
          two lists, and <code>broken, fixed = flips(...)</code> takes them.
        </li>
        <li>
          <strong>not on a list.</strong> <code>not reasons</code> is true for an empty list.
        </li>
        <li>
          <strong>Formats.</strong> <code>{':.1%'}</code> writes a share as a percentage, and{' '}
          <code>{':+d'}</code> writes a whole number with its sign.
        </li>
        <li>
          <strong>join.</strong> <code>{'"; ".join(reasons)'}</code> puts the reasons into one
          line.
        </li>
      </ol>
      <p><strong>Trace the three candidates</strong> through both gates.</p>
      <table>
        <thead><tr><th>run</th><th>average</th><th>must-pass</th><th>others</th><th>pass to fail</th><th>as shipped</th><th>with the gate</th></tr></thead>
        <tbody>
          <tr><td>A</td><td>87.5%</td><td>4 of 6</td><td>17 of 18</td><td>c03 c05 c15</td><td>release</td><td>block</td></tr>
          <tr><td>B</td><td>87.5%</td><td>6 of 6</td><td>15 of 18</td><td>c15</td><td>release</td><td>release</td></tr>
          <tr><td>C</td><td>79.2%</td><td>6 of 6</td><td>13 of 18</td><td>c15</td><td>block</td><td>release</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> An average treats every case alike, and the cases
        are not alike: a must-pass case is a promise, and a promise is kept or broken one at a
        time. The gate returns reasons and not a yes or a no, so a blocked release says what to
        repair. The others are counted and not compared as two rates, because the difference of
        two rates is a floating point number, and a gate must not hang on its last digit. The
        allowance is one case, because a set of 18 cannot see less: one case is 5.6 points.{' '}
        <code>flips</code> is kept apart from the gate: the gate decides, and <code>flips</code>{' '}
        reports what changed. And <code>gate_shipped</code> stays in the file, because it is what
        shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Check one by one what must hold, and
        average only what may be traded. The limits: a must-pass case has to be stable. If each
        of twenty cases fails one run in fifty for no reason, a third of all releases is blocked
        for nothing. A must-pass case that the baseline fails as well still blocks, so nothing
        ships until it is repaired, or taken off the list by a decision. The allowance is measured
        against the baseline: when the baseline is always the last release, release after release
        can lose one case each, so compare with the best release. The count of the others does
        not see four cases traded for four, and <code>flips</code> does, if somebody reads it. A
        case that never ran is not in the list of failures and counts as passed, which is the
        practice variation. And which cases must pass is a decision about the product that no
        code can make.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ReleaseGateViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own four runs at a reading pace: about
          thirty-one seconds in all. The 24 cases are columns, the first six of them the cases
          that must pass, and each run is a row. A red cell is a case that the run fails. First
          the baseline appears, then the three candidates, and a cell with a white edge is a case
          that passed in the baseline and fails now. Then the average of each run is written, with
          the verdict as shipped beside it: release in green for A and B, block in red for C. A
          frame is drawn around the six must-pass columns, where A has two red cells, and the
          verdict of the gate for A is block. The others are counted, and B and C are released.
          Under the grid each verdict of the gate is given with its reasons. Lines at the bottom
          sum up each way, and the last step gives the result of the practice variation. In
          motion, each row, average, verdict, and line of reasons drops into its place as it fades
          in, the frame closes in on the must-pass columns, and every line at the bottom rises in.
          Rings close on the six cases that the baseline passes and on each case it fails, then on
          each white edge in turn. Each verdict as shipped is ringed with its average, green for a
          release and red for a block. Red rings close on the must-pass cases that A fails and on
          its verdict and reasons, and green rings on the verdicts of B and C and on what the
          count of the others did. Then rings close on the one average of A and B and on their
          two verdicts, on the lowest average and on what C keeps, and amber rings on the run that
          stopped early and on why it is blocked. Step through with the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The average is not lower (what shipped)',
      preferWhen: 'Every case weighs the same, and a failure of any one can be traded for a success of another.',
      cost: 'A case that must never fail is one case among many: 29.5 percent of the simulated candidates that the average released failed one.',
    },
    {
      name: 'Must-pass cases one by one, and a count of the others (this lesson)',
      preferWhen: 'Some failures are not acceptable at any average: safety, privacy, money, a contract.',
      cost: 'Each must-pass case has to be stable, or twenty of them block a third of the releases for nothing; the list has to be decided and kept short; and the count of the others does not see a trade.',
    },
    {
      name: 'A weighted average, with heavy weights for the important cases',
      preferWhen: 'Importance comes in degrees, and one number is needed to rank many candidates, as in a search over prompts.',
      cost: 'Enough gains elsewhere still buy the failure of a heavy case, and nobody can defend the weights. It can rank candidates, and it should not release one.',
    },
  ],
};
