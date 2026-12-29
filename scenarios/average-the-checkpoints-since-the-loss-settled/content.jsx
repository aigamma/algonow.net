import CodeBlock from '../../src/components/CodeBlock.jsx';
import SettledAverageViz from './visuals/SettledAverageViz.jsx';
import solutionSource from './python/src/settled_average/solution.py?raw';
import starterSource from './python/src/settled_average/starter.py?raw';
import answerSource from './python/src/settled_average/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import runFixture from './python/fixtures/run.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit fine-tunes a small classifier that marks support tickets as urgent, and saves a
        checkpoint every twenty steps. The steps are noisy, so the last checkpoints wander
        around the best weights, and the one that happens to be last is the one that ships.
        Someone had read that an average of checkpoints is better than any one of them, and
        averaged every checkpoint in the folder. The average came out worse than the last
        checkpoint, and the idea was dropped. But the first checkpoints were saved while the
        loss was still falling, far from where the run ended, and they pulled the average
        back toward the start.
      </p>
      <p>
        <strong>The action to practice:</strong> average the checkpoints since the loss
        settled. The rule fits in three sentences:
      </p>
      <ul>
        <li>Checkpoints of one run are averaged number by number: the first weights of all of them, then the second ones.</li>
        <li>Only the checkpoints since the loss settled go into the average: here, since the first one whose loss is within 10 percent of the lowest of the run.</li>
        <li>The average is evaluated like any checkpoint before it ships.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve checkpoints of one run, each with the two weights of
        the classifier, and sixteen tickets that the run never trained on, each with two
        features and the right answer. All of it is inline.
      </p>
      <table>
        <thead><tr><th>checkpoint</th><th>weights</th><th>loss</th><th>in the average as shipped</th><th>in the average with the rule</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>-7.21, 3.01</td><td>6.585</td><td>yes</td><td>no: the loss is still falling</td></tr>
          <tr><td>5</td><td>1.81, -1.39</td><td>0.332</td><td>yes</td><td>yes: within 10 percent of the lowest, 0.327</td></tr>
          <tr><td>12</td><td>2.07, -1.99</td><td>0.343</td><td>yes</td><td>yes</td></tr>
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
        Change one behavior. Orbit's disk keeps only the three latest checkpoints, so the
        checkpoints since the loss settled are gone by the end of the run. Their average has
        to be kept up to date in memory: one mean, and a count. As shipped,{' '}
        <code>update</code> returns the point halfway between the mean and the new
        checkpoint. That is the mean of two checkpoints, but not of three: the newest one
        always counts for a half. Change <code>update</code> so that every checkpoint counts
        the same. The file below has the checkpoints, the rows, the loss, the average,{' '}
        <code>by_halves</code> for the comparison, <code>update</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> kept up to date over checkpoints 5 to 12: [2.24, -1.63], loss 0.323
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Each number of the mean moves toward the new one by one part in count plus one: by
          a half for the second checkpoint, by a third for the third. There are three
          mistakes to look for. Without the first two lines, the mean of one checkpoint is
          an empty list, because there is nothing to move yet. Dividing by the count takes
          the newest checkpoint for the mean of two. And changing the list that was handed
          over, where a new one should be built, changes a list that the caller still holds.
          The second line of the output shows what shipped: by halves the newest checkpoint
          counts for a half and the one before it for a quarter, so the point stays near the
          last checkpoint, with a loss of 0.326 where the average has 0.323. Everything
          outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/settled_average/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve checkpoints and sixteen rows, loss, average (number by number, with zip and a star), as_shipped, settled, since_settled, and a demonstration that prints the loss of every checkpoint and of both averages. Runs alone.' },
    { path: 'python/src/settled_average/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same checkpoints and rows, by_halves for the comparison, update as shipped, and four checks. Prints NOT OK until update keeps a mean in which every checkpoint counts the same.' },
    { path: 'python/src/settled_average/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks that the inline checkpoints are a seeded run and the rows seeded rows, checks the average against one made another way on 200 seeded sets of checkpoints, checks the place at which the loss settled to its edge, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on a hundred seeded runs is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/run.json', role: 'fixture', language: 'json', source: runFixture,
      description: 'The share that counts as settled, the twelve checkpoints, and the sixteen rows exactly as the files define them; the animation averages this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        checkpoints of different lengths are refused; that the average of one checkpoint is
        itself; that the average as shipped is worse than the last checkpoint; that the loss
        settled at the fifth checkpoint; that the average since then is better than every
        single checkpoint; and that the checkpoints are as they were. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an average that is worse than its parts. Nothing
        fails: the average of all twelve is a checkpoint like any other, and it loads like
        any other. Only an evaluation shows that it is worse.
      </p>
      <p>
        <strong>What shipped, on the same checkpoints.</strong> As shipped, the average of
        all 12 has a loss of 0.429, 25 percent higher than the last checkpoint, which has
        0.343. With the rule, the average of checkpoints 5 to 12 has 0.323. The best single
        checkpoint, the sixth, has 0.327.
      </p>
      <p>
        <strong>How it was checked.</strong> The average is compared with one made another
        way, place by place. The checkpoints on the page are one of a hundred seeded runs of
        a made-up world, to two decimals, and its sixteen rows were chosen by a search for
        rows that say what 1,200 held-out rows say. On those the last checkpoint has 0.336,
        the average of all 0.407, and the average since the loss settled 0.323. In the
        hundred runs the average of all is worse than the last checkpoint in 83: 0.385
        against 0.348 in the mean. The average since the loss settled is better than the
        last in 78, with 0.330. Of what the last checkpoint is above the loss of the true
        weights, it removes 77 percent, and runs that differ only in their seed end a quarter
        as far apart. The share that counts as settled hardly matters: from 5 to 50 percent
        the mean stays between 0.330 and 0.331. The limits are measured too. Against the
        checkpoint that is best on 200 validation rows, the average is ahead in 84 runs with
        two weights, and in 59 with six. Against the best checkpoint in hindsight, on the
        held-out rows themselves, which nobody can pick, it is behind in 80. With a learning
        rate that falls to zero, the last checkpoint is as good: the average is ahead in 26
        runs. Eight steps in a row are nearly one point: their average has 0.341 where eight
        checkpoints twenty steps apart have 0.330. And an average across two runs is no
        model. For a model with one hidden number, 13 of 20 pairs of runs ended in mirror
        images, and their average was as good as a coin: 0.69.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the share that counts as settled, the checkpoints, the
        rows, <code>loss</code>, <code>average</code>, <code>as_shipped</code>,{' '}
        <code>settled</code>, <code>since_settled</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of lists.</strong> <code>CHECKPOINTS</code> is a list, and each
          checkpoint in it is a list of two numbers.
        </li>
        <li>
          <strong>A star in a call.</strong> <code>zip(*checkpoints)</code> hands each
          checkpoint to <code>zip</code> on its own. So <code>zip</code> gives all the first
          numbers, then all the second ones: the columns of the table.
        </li>
        <li>
          <strong>strict=True.</strong> A plain <code>zip</code> stops at the shortest list
          without a word. With <code>strict=True</code> it raises <code>ValueError</code>.
        </li>
        <li>
          <strong>sum and len.</strong> <code>sum(column) / len(column)</code> is the mean of
          a column.
        </li>
        <li>
          <strong>min, and a while loop that walks to a place.</strong>{' '}
          <code>while losses[place] &gt; limit</code> moves on until a loss is low enough.
        </li>
        <li>
          <strong>A slice from a place to the end.</strong> <code>checkpoints[first:]</code>.
        </li>
        <li>
          <strong>Two values from one function.</strong> <code>since_settled</code> returns
          the average and the place, and <code>mean, first = ...</code> takes them apart.
        </li>
        <li>
          <strong>enumerate over a zip.</strong>{' '}
          <code>for number, (weights, value) in enumerate(zip(CHECKPOINTS, losses), start=1)</code>.
          The brackets take the pair apart inside the line of the loop.
        </li>
        <li>
          <strong>try and except.</strong> The file hands <code>average</code> two
          checkpoints of different lengths, and notes that it refuses.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the average</strong> of three checkpoints: the fifth, the sixth, and the seventh.</p>
      <table>
        <thead><tr><th>column</th><th>what zip gives</th><th>sum</th><th>divided by 3</th></tr></thead>
        <tbody>
          <tr><td>first</td><td>1.81, 2.19, 2.58</td><td>6.58</td><td>2.193</td></tr>
          <tr><td>second</td><td>-1.39, -1.31, -1.14</td><td>-3.84</td><td>-1.280</td></tr>
        </tbody>
      </table>
      <p><strong>Trace the place</strong> at which the loss settled. The limit is 0.327 times 1.1, which is 0.359.</p>
      <table>
        <thead><tr><th>place</th><th>loss</th><th>over the limit?</th><th>then</th></tr></thead>
        <tbody>
          <tr><td>0</td><td>6.585</td><td>yes</td><td>move on</td></tr>
          <tr><td>3</td><td>0.445</td><td>yes</td><td>move on</td></tr>
          <tr><td>4</td><td>0.332</td><td>no</td><td>stop: the fifth checkpoint</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Number by number, because a checkpoint is
        nothing but its numbers, and each stands for the same weight in every checkpoint of
        one run. Only since the loss settled, because the mean of points on the way to a
        place lies on the way, and not at the place. A share of the lowest loss, and not a
        fixed number of checkpoints, because runs settle at different times. With{' '}
        <code>strict=True</code>, because a checkpoint with a missing number would otherwise
        shorten every average without a word. And an evaluation of the average, because an
        average is a set of weights that no step of training ever produced.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Where a process wanders around the
        value you want, the mean of its late values is closer to it than the last one. The
        limits: the values must wander around one place. That holds for the checkpoints of
        one run after its loss settled, and never for two runs, since two runs of a larger
        model can end in mirror images whose average is no model. Checkpoints that are close
        together are nearly one point. A learning rate that falls to zero does the settling
        itself, and then the last checkpoint is as good. And against simply keeping the best
        checkpoint, the gain is small.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SettledAverageViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A checkpoint is two weights, so it is a point, and the rings
          are lines of equal loss on the sixteen rows. The left picture shows the whole run:
          the first four checkpoints come in from far away while the loss falls, and the
          other eight wander around the lowest point. The right picture is a close-up of
          those eight. A row under the pictures gives the loss of every checkpoint. The
          average of all twelve is drawn in red: the checkpoints of the fall pull it away
          from the others. A mark in the row of losses shows where the loss settled. The
          average since then is drawn in green, in the middle of the eight and inside the
          smallest ring. Lines at the bottom give both results and the result of the practice
          variation. In motion, the rings grow out of the lowest point, each checkpoint
          glides from the one before it as its loss rises in, a circle closes on the last
          checkpoint, each average glides through the means of its first one, two, and more
          checkpoints to its place, and the mark of where the loss settled is drawn as one
          line as the checkpoints of the fall empty into rings. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The average of every checkpoint on disk (what shipped)',
      preferWhen: 'Never as a rule: it is right only when the loss had settled before the first checkpoint was saved.',
      cost: 'In 83 of 100 seeded runs it was worse than the last checkpoint: 0.385 against 0.348 in the mean.',
    },
    {
      name: 'The average of the checkpoints since the loss settled (this lesson)',
      preferWhen: 'The learning rate stays up to the end of the run, so that the last checkpoints wander.',
      cost: 'An evaluation of every checkpoint to find the place, and one more for the average. With a rate that falls to zero it was ahead of the last checkpoint in 26 of 100 runs only.',
    },
    {
      name: 'The best single checkpoint by its loss on validation rows',
      preferWhen: 'Nothing may ship that no step of training produced, or the checkpoints come from more than one run.',
      cost: 'The gain of the average is given up. It is small: 0.339 against 0.330 with two weights, and 0.367 against 0.363 with six.',
    },
  ],
};
