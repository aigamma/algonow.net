import CodeBlock from '../../src/components/CodeBlock.jsx';
import BestCheckpointsViz from './visuals/BestCheckpointsViz.jsx';
import solutionSource from './python/src/best_checkpoints/solution.py?raw';
import starterSource from './python/src/best_checkpoints/starter.py?raw';
import answerSource from './python/src/best_checkpoints/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s fine-tuning job saves a checkpoint after every evaluation, and deletes old ones to
        save disk. The rule that shipped kept the three latest. The evaluation loss of the run fell until
        step 4000 and then rose again, as it does when a model starts to overfit. By the end of the run
        the checkpoint of step 4000 had been deleted, and what was left to ship was one of the last three:
        each of them worse.
      </p>
      <p>
        <strong>The action to practice:</strong> decide which checkpoints stay on disk after every save.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>The checkpoints with the lowest evaluation loss stay: as many as there is room for.</li>
        <li>Of two equal losses, the earlier checkpoint goes first.</li>
        <li>The latest checkpoint stays as well, whatever its loss, so that the run can be resumed.</li>
      </ul>
      <p>
        <strong>Input.</strong> The evaluation loss after ten saves, inline, and room for the three best checkpoints plus the latest if it falls outside those three.
      </p>
      <table>
        <thead><tr><th>step</th><th>1000</th><th>2000</th><th>3000</th><th>4000</th><th>5000</th><th>6000</th><th>7000</th><th>8000</th><th>9000</th><th>10000</th></tr></thead>
        <tbody>
          <tr><td>loss</td><td>1.92</td><td>1.41</td><td>1.18</td><td>1.07</td><td>1.11</td><td>1.16</td><td>1.24</td><td>1.31</td><td>1.42</td><td>1.55</td></tr>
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
        Change one behavior. An evaluation can fail, and report a loss that is not a number. Such a value
        is neither below nor above any other, so a sort cannot place it, and the worked function may keep
        a checkpoint that has no loss in place of a good one. Write <code>kept_usable</code>: like{' '}
        <code>kept</code>, and a checkpoint whose loss is not a number is never among the best. It still
        stays for as long as it is the latest one. The file below has a run of five checkpoints whose
        fourth evaluation failed, <code>kept</code> of the worked solution, a <code>kept_usable</code>{' '}
        that ranks every loss, and four checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>math.isnan(loss)</code> is true for a loss that is not a number.
        Collect the checkpoints with a usable loss in a list first, take the best of those, and then add
        the step of the latest checkpoint of all.
      </p>
      <p>
        <strong>Expected result.</strong> With room for two, steps 2000, 3000, and 5000 stay.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The function is <code>kept</code> with one loop in front of it. The loop collects the
          checkpoints whose loss is a number, and only those are sorted. A test with <code>==</code>{' '}
          would not do: a value that is not a number is not equal to anything, itself included, so{' '}
          <code>loss != NAN</code> is true for every loss. The latest checkpoint is taken from the whole
          list, not from the usable ones: after an evaluation that failed, the newest weights are still
          what a run resumes from. With room for two, the two lowest losses are at steps 2000 and 3000,
          and step 5000 stays as the latest. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/best_checkpoints/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: ten checkpoints with their evaluation loss, kept_shipped (what shipped: the latest ones), kept (the lowest losses, the earlier one of two equal ones, and the latest checkpoint), run (which saves one checkpoint after another and deletes after every save what a rule does not keep), and a demonstration that prints what is on disk after every save under both rules, the lowest loss of the run and the lowest one left, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/best_checkpoints/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: a run of five checkpoints whose fourth evaluation failed, the worked solution\'s kept, a kept_usable that ranks every loss, and four checks for it. Prints NOT OK until a loss that is not a number is kept out of the ranking.' },
    { path: 'python/src/best_checkpoints/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the slices and the sort the lesson uses, both rules against steps found another way (by taking the lowest loss again and again), equal losses, a keep below one, what is on disk after every save, that the rule never misses a checkpoint it deleted, and the practice variation with six wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/checkpoints.json', role: 'fixture', language: 'json',
      description: 'The room on disk and the ten checkpoints exactly as the lesson files define them, with the run of the practice variation (null stands for its loss that is not a number); the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further fine-tuning runs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further run; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: with the rule, the best
        checkpoint of the run is still on disk; as shipped it is gone; the latest checkpoint is there;
        and no more than four files are on disk. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a loss that turns. While the loss falls, the latest
        checkpoints are also the best ones, and the two rules keep the same files: for the first six
        saves here. That is why nothing looked wrong. They part at step 7000, where what shipped deletes
        step 4000.
      </p>
      <p>
        <strong>What shipped, on the same run.</strong> At the end, steps 8000, 9000, and 10000 are on
        disk. The lowest loss among them is 1.31, where the run had reached 1.07.
      </p>
      <p>
        <strong>How it was checked.</strong> For two thousand seeded random runs in which equal losses
        are common, the steps kept after every save equal steps found another way, by taking the lowest
        loss again and again without a sort; and saving and deleting one by one leaves the same files as
        with every checkpoint still at hand. Then 1,000 simulated runs of twenty evaluations each. Their
        real loss falls, turns somewhere between the fifth and the sixteenth evaluation, and rises, and
        the evaluation measures it with some noise. As shipped, the checkpoint with the lowest measured
        loss is on disk at the end of 7 runs of 1,000, and the best one left is worse than the best of
        the run by 0.185 of real loss on average. With the rule it is on disk at the end of every run.
        Because of the noise, the lowest measured loss is not always the lowest real one: the truly best
        checkpoint is among the files of the rule in 838 runs, and with room for one in 447. That is the
        reason to keep three.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the room on disk, ten checkpoints, the rule that shipped, the rule,
        a function that plays a run, two small helpers, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A slice from the end.</strong> <code>on_disk[-keep:]</code> is the last{' '}
          <code>keep</code> entries of a list, or all of them when there are fewer.
        </li>
        <li>
          <strong>sorted with a key.</strong>{' '}
          <code>sorted(on_disk, key=lambda checkpoint: ...)</code> makes a new list, in the order of
          what the small function returns for every entry. The list it was given is not changed.
        </li>
        <li>
          <strong>A tuple as a key.</strong> The key is <code>(loss, step)</code>. Tuples compare from
          the left, so the lowest loss comes first, and the step decides between two equal losses.
        </li>
        <li>
          <strong>A slice from the front.</strong> <code>[:keep]</code> is the first <code>keep</code>{' '}
          entries of the sorted list.
        </li>
        <li>
          <strong>A set.</strong> <code>steps = set()</code> and <code>steps.add(...)</code>. A set holds
          a value once, so the latest checkpoint can also be one of the best without being counted
          twice.
        </li>
        <li>
          <strong>sorted on a set.</strong> <code>sorted(steps)</code> makes a list of it again, in
          order. A set by itself has no order to rely on.
        </li>
        <li>
          <strong>if on_disk.</strong> An empty list counts as false, so <code>on_disk[-1]</code>, the
          last entry, is read only when there is one.
        </li>
        <li>
          <strong>raise ValueError.</strong> A <code>keep</code> below one is refused in words, before
          any slice is taken.
        </li>
        <li>
          <strong>A function as an argument.</strong> <code>run(CHECKPOINTS, KEEP, kept)</code> passes
          the rule itself, without parentheses, and <code>rule(on_disk, keep)</code> calls whichever one
          came in.
        </li>
        <li>
          <strong>None for nothing yet.</strong> In <code>lowest</code>, <code>best</code> starts as{' '}
          <code>None</code>, and <code>best is None or ...</code> takes the first checkpoint without
          comparing it with anything.
        </li>
      </ol>
      <p><strong>Trace the save at step 7000,</strong> where the two rules part.</p>
      <table>
        <thead><tr><th></th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>on disk before</td><td>4000 5000 6000</td><td>4000 5000 6000</td></tr>
          <tr><td>after the save</td><td>4000 5000 6000 7000</td><td>4000 5000 6000 7000</td></tr>
          <tr><td>what is picked</td><td>the last three</td><td>the three lowest losses: 1.07, 1.11, 1.16, and the latest</td></tr>
          <tr><td>kept</td><td>5000 6000 7000</td><td>4000 5000 6000 7000</td></tr>
          <tr><td>deleted</td><td>4000, the best one</td><td>nothing yet; 7000 goes at the next save</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The rule is given only what is still on disk, as a real job
        is. That is enough: a checkpoint that is not among the three best now can never be among them
        later, because the others stay and more arrive. The latest checkpoint stays although its loss
        may be the worst of all, since a run that stops is resumed from its newest weights. The steps
        come back sorted, so that the output does not depend on the order of a set. And{' '}
        <code>kept_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Delete by the thing you care about, not by age.
        The limits: the loss is a measurement with noise, so the lowest measured loss is not always the
        best model. Keep a few, and choose among them with a larger evaluation. The rule holds one file
        more than what shipped did: plan for it, or keep two best. A loss that is not a number breaks any
        sort, which is the practice variation. And a slice from minus zero is the whole list, so as
        shipped a <code>keep</code> of zero would have deleted nothing.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <BestCheckpointsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own checkpoints at a reading pace: about thirty-two
          seconds in all. The chart has the evaluation loss after every save, the line growing to each
          new point, and a green ring grows around the lowest loss of the run, at step 4000. Under the
          chart, two rows show what is on disk after the latest save: with an amber band as shipped, and
          with a green band with the rule. A checkpoint that is written drops from its point on the chart
          into the rows, a tile under its step, and a checkpoint that is deleted collapses and leaves an
          empty outline. For six saves the rows are the same. At step 7000 the row as shipped loses step
          4000, which is marked in red, and from there it follows the rising loss. The row of the rule
          keeps steps 4000, 5000, and 6000, and only its latest checkpoint changes. Lines at the bottom
          name the lowest loss left on disk either way, while a mark slides under each row to that
          checkpoint, and the last step gives the result of the practice variation. Step through
          with the buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same functions run
          in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The latest checkpoints only (what shipped)',
      preferWhen: 'The only use of a checkpoint is to resume a run that broke, and the model to ship is chosen some other way.',
      cost: 'Once the loss turns, the best model of the run is deleted: it is on disk at the end of 7 of 1,000 simulated runs, and with the ten latest of twenty kept, of 512.',
    },
    {
      name: 'The lowest losses and the latest checkpoint (this lesson)',
      preferWhen: 'The model to ship is picked from what is on disk, and the run may have to be resumed as well.',
      cost: 'One file more on disk than the latest ones alone, an evaluation loss for every save, and a loss that is not a number has to be kept out of the ranking.',
    },
    {
      name: 'One best checkpoint and the latest',
      preferWhen: 'Checkpoints are large and disk is tight: there are never more than two files.',
      cost: 'The lowest measured loss is the truly best checkpoint in 447 of 1,000 simulated runs. With three best on disk the truly best one is there in 838, for a larger evaluation to find.',
    },
  ],
};
