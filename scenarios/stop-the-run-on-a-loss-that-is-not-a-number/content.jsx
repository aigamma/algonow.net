import CodeBlock from '../../src/components/CodeBlock.jsx';
import FiniteLossViz from './visuals/FiniteLossViz.jsx';
import solutionSource from './python/src/finite_loss/solution.py?raw';
import starterSource from './python/src/finite_loss/starter.py?raw';
import answerSource from './python/src/finite_loss/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import lossesFixture from './python/fixtures/losses.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's fine-tuning loop has a check: stop when the loss is over 10. At step 7 a bad
        batch made the loss NaN, the float that stands for "not a number". The check asked
        whether NaN is over 10, the answer was False, and the run went on. From then on every
        weight and every loss was NaN, and the run burned its hours for nothing.
      </p>
      <p>
        <strong>The action to practice:</strong> ask whether a number is a number before
        comparing it. The rule fits in three sentences:
      </p>
      <ul>
        <li>No comparison with NaN is true: it is not over a limit, not under it, and not equal to itself.</li>
        <li>So ask first whether the loss is a finite number, and only then whether it is over the limit.</li>
        <li>Stop at the first loss that fails either question, and keep the checkpoint of the step before.</li>
      </ul>
      <p>
        <strong>Input.</strong> The loss after each of twelve steps, and the limit. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>step</th><th>loss</th><th>as shipped: is it over 10?</th><th>by the rule: is it a finite number first?</th></tr></thead>
        <tbody>
          <tr><td>6</td><td>1.09</td><td>False, go on</td><td>a number, and not over 10: go on</td></tr>
          <tr><td>7</td><td>nan</td><td>False, go on</td><td>not a number: stop</td></tr>
          <tr><td>8</td><td>nan</td><td>False, go on</td><td>the run has stopped</td></tr>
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
        Change one behavior. The job keeps the checkpoint of the step with the lowest loss. As
        the practice file is written, <code>best</code> asks <code>min</code> for the lowest
        loss. But <code>min</code> compares, and no comparison with NaN is true: when the first
        loss is NaN, <code>min</code> never finds anything lower, and <code>best</code> gives
        step 1. Change <code>best</code> so that it gives the step with the lowest loss among
        the losses that are finite numbers, counted from 1, and <code>None</code> when there is
        no such loss. The file below has six losses of a run that was started again,{' '}
        <code>best</code> as shipped, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Go through the losses with <code>enumerate</code>, pass over a
        loss when <code>math.isfinite</code> says False, and remember the step of the lowest
        one so far. Start with <code>None</code> for "no step yet".
      </p>
      <p>
        <strong>Expected result.</strong> The lowest loss is 1.08, at step 5.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One loop, with the question of the worked example in front of the comparison. There
          are three mistakes to look for. Leaving the first loss out, because that is where the
          NaN was, counts the steps from the wrong place. Passing over NaN only lets a loss of
          minus infinity win. And a number such as 0 for "no step" reads like a step, where{' '}
          <code>None</code> cannot be taken for one. Why is <code>min</code> wrong only
          sometimes? It keeps its first value until a later one is lower, and nothing is lower
          than a NaN. In 1,000 seeded lists with one NaN it gave the NaN in the 52 that begin
          with it, and the right loss in the other 948, which is what makes this mistake hard
          to find. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/finite_loss/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve losses and the limit, over_limit (what shipped), is_bad (not a finite number, or over the limit), first_bad (the first step with a bad loss), last_good (the step whose checkpoint is kept), and a demonstration. Runs alone.' },
    { path: 'python/src/finite_loss/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: six losses, best as shipped, and three checks. Prints NOT OK until best gives the step with the lowest loss among the finite ones.' },
    { path: 'python/src/finite_loss/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every decision against one made another way, in which NaN is found as the one number that is not equal to itself, what both checks say for NaN, for both infinities, and for a loss on the limit, the first bad step and the checkpoint that is kept, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded runs and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/losses.json', role: 'fixture', language: 'json', source: lossesFixture,
      description: 'The losses and the limit exactly as solution.py defines them, and the losses of the practice file, with NaN written as the text nan, because JSON has no NaN; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the check that
        shipped never fires on these losses; the rule stops at step 7 and keeps step 6; NaN is
        not over the limit, not under it, and not equal to itself; infinity and a loss over the
        limit are bad too; and a loss on the limit is not. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a comparison that answers False where it cannot
        tell. <code>{'nan > 10.0'}</code> is False, and so is <code>{'nan < 10.0'}</code>, so
        no limit, however low, stops a run on a NaN.
      </p>
      <p>
        <strong>What shipped, on the same losses.</strong> As shipped, the check never says
        stop, and 6 of the 12 steps run on a loss that is not a number. By the rule the run
        stops at step 7, and the checkpoint of step 6 is kept, with a loss of 1.09.
      </p>
      <p>
        <strong>How it was checked.</strong> Every decision is compared with one made another
        way, in which NaN is found as the one number that is not equal to itself. Then 1,000
        seeded runs of 200 steps each: 542 stay healthy, in 327 a bad batch makes the loss NaN
        in one step, and in 131 the loss doubles with every step. As shipped, none of the 327
        is stopped, and 35,164 steps run on a loss that is not a number, 107.5 a run. The rule
        stops all 327 at their first NaN; in 2 of them that is step 1, and there is no
        checkpoint to keep. Neither check stops a healthy run. A loss that grows is stopped by
        both checks at the same step in 129 of the 131 runs; in the other 2 it began to grow in
        the last step and was not over the limit yet. Then 1,000 seeded lists of twenty losses
        with one NaN in each: <code>min</code> gives the NaN in the 52 lists that begin with
        it, <code>sorted</code> leaves the numbers in order in only 701, the mean is NaN in all
        1,000, and a running average that takes the NaN in is NaN from there to the end.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the losses and the limit, <code>over_limit</code>,{' '}
        <code>is_bad</code>, <code>first_bad</code>, <code>last_good</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A float that is not a number.</strong> <code>float("nan")</code> makes one.
          In arithmetic it comes about where there is no answer, such as infinity minus
          infinity or zero times infinity, and any sum with a NaN in it is NaN.
        </li>
        <li>
          <strong>A comparison with NaN.</strong> Every one is False:{' '}
          <code>{'nan > 10.0'}</code>, <code>{'nan < 10.0'}</code>, and{' '}
          <code>nan == nan</code>. Only <code>!=</code> is True.
        </li>
        <li>
          <strong>math.isfinite.</strong> True for a number that is neither NaN nor an
          infinity.
        </li>
        <li>
          <strong>not and or in one condition.</strong>{' '}
          <code>{'not math.isfinite(loss) or loss > limit'}</code>: the <code>not</code> belongs
          to the first part only, and <code>or</code> stops at the first part that is True, so
          for NaN the comparison is never asked.
        </li>
        <li>
          <strong>enumerate with a start.</strong> <code>enumerate(losses, start=1)</code>{' '}
          gives each loss with its step, counted from 1, the way a training log counts.
        </li>
        <li>
          <strong>None for nothing found.</strong> <code>first_bad</code> returns{' '}
          <code>None</code> when no loss is bad, and the caller asks{' '}
          <code>stop is None</code>.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> <code>first_bad</code> takes{' '}
          <code>bad</code>, and is called once with <code>over_limit</code> and once with{' '}
          <code>is_bad</code>.
        </li>
        <li>
          <strong>A conditional expression.</strong>{' '}
          <code>{'"stop" if is_bad(loss, LIMIT) else "go on"'}</code> picks one of two words in
          one line.
        </li>
        <li>
          <strong>A format in an f-string.</strong> <code>{'{loss:<8.2f}'}</code> prints two
          decimals in a column of eight signs, and <code>nan</code> for a NaN.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one step</strong> both ways: step 7, where the loss is NaN.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>the question</td><td>is the loss over 10?</td><td>is the loss a finite number?</td></tr>
          <tr><td>the answer</td><td>False</td><td>False, and <code>not</code> turns it into True</td></tr>
          <tr><td>what happens</td><td>the run goes on</td><td>the comparison is not asked, and the run stops</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> <code>math.isfinite</code>, and not{' '}
        <code>math.isnan</code>, because a loss of infinity is just as lost, and minus infinity
        is under every limit. The finite question comes first, so that the comparison is only
        asked of a number. <code>{'not loss <= limit'}</code> would also stop on NaN, in fewer
        words, but it lets minus infinity pass, and it reads like a slip, which the next person
        tidies into <code>{'loss > limit'}</code>. Steps are counted from 1, as the log counts
        them. And <code>over_limit</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before a number is compared, ask whether
        it is a number. The same holds for <code>min</code>, <code>max</code>,{' '}
        <code>sorted</code>, and every threshold. The limits: the rule says when to stop, and
        not why; the cause is in the batch of that step. It stops at one bad batch, even if the
        losses after it would be numbers again. Skipping that batch and going on is another
        policy, and then a running average must not take the NaN in, or it stays NaN to the
        end. The rule is no earlier than the limit for a loss that grows step by step. A loss
        far under zero passes. And in a framework the loss is a tensor: take the number out of
        it first, or use the check for finite values that the framework has.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <FiniteLossViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own losses at a reading pace: about
          thirty-one seconds in all. At the top is a number line with the limit at 10. Six
          losses get a mark on it, far to the left of the limit. Then the loss of step 7 is
          NaN, and it has no place on the line. Below, a column for each step shows its loss
          and what each check says. As shipped, the question is whether the loss is over 10,
          the answer is False, and the run goes on to step 12, with red squares for the steps
          that run on a loss that is not a number. By the rule, the first question is whether
          the loss is a finite number, the run stops at step 7, and a frame marks the loss of
          step 6, whose checkpoint is kept. Lines at the bottom give both results and the
          result of the practice variation. In motion, each loss that is a number goes up from
          its step to its place on the line, and nan never does. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A limit on the loss alone (what shipped)',
      preferWhen: 'The loss can go wrong only by growing step by step, so that it passes the limit on its way.',
      cost: 'No comparison with NaN is true: none of the 327 runs with a NaN was stopped in the measurement, and 35,164 steps ran on a loss that is not a number.',
    },
    {
      name: 'Ask first whether the loss is a finite number (this lesson)',
      preferWhen: 'A run goes on unattended, and one bad batch can make the loss NaN in a single step.',
      cost: 'It stops the run and does not say why, and it is no earlier than the limit for a loss that grows: both stopped at the same step in 129 of 131 such runs.',
    },
    {
      name: 'Clip the gradients by their global norm',
      preferWhen: 'The cause is a batch with huge gradients that are still numbers: clipping keeps the step short and the run alive, where the rule can only stop it.',
      cost: 'It does not take a NaN out: the length of a gradient with a NaN in it is NaN, and after clipping the NaN was still there in 1,000 of 1,000 seeded gradients. In PyTorch the clip function has a switch that raises an error for such a length, error_if_nonfinite, and it is off by default.',
    },
  ],
};
