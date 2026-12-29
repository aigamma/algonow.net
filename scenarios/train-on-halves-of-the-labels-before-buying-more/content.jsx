import CodeBlock from '../../src/components/CodeBlock.jsx';
import LabelCurveViz from './visuals/LabelCurveViz.jsx';
import solutionSource from './python/src/label_curve/solution.py?raw';
import starterSource from './python/src/label_curve/starter.py?raw';
import answerSource from './python/src/label_curve/practice_answer.py?raw';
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
        Orbit bought 3,200 teacher labels and trained a student on them. Should it buy 3,200
        more? The answer that shipped compared two single runs: the student trained on all the
        labels, and last month's student, trained on the first half. The difference was 0.6
        points. A doubling has to gain a point to be worth its price, so the plan was dropped.
        But one run is one draw. The other half of the same labels gives a student 2 points
        worse, and from there the same doubling looks like a gain of 2.6 points.
      </p>
      <p>
        <strong>The action to practice:</strong> train on halves of the labels before buying
        more. The rule fits in three sentences:
      </p>
      <ul>
        <li>Before more labels are bought, the student is trained on equal parts of the labels that are there: each half, each quarter, each eighth.</li>
        <li>The mean of the runs of one size is one point of the curve, and the step from one size to the next is what that doubling gained.</li>
        <li>The next doubling costs as many labels as all that came before, so it is bought only if the last one gained at least the bar.</li>
      </ul>
      <p>
        <strong>Input.</strong> The right answers of fifteen runs on the same 1,000 gold
        tickets, for four sizes, and the bar. All of it is inline. The runs are real: they were
        recorded from a small student in a seeded world, and the tests train it again and
        compare.
      </p>
      <table>
        <thead><tr><th>the last doubling</th><th>from</th><th>to</th><th>gained</th></tr></thead>
        <tbody>
          <tr><td>as shipped: one run of each</td><td>82.9%, the first half</td><td>83.5%</td><td>+0.6 points: stop</td></tr>
          <tr><td>by the rule: the mean of each size</td><td>81.9%, both halves</td><td>83.5%</td><td>+1.6 points: buy</td></tr>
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
        Change one behavior. Looking back, how many labels would have been enough? A doubling
        that gained less than the bar was not worth its price, so the size before the first
        such doubling was enough. As the practice file is written, <code>enough</code> says
        that every label was needed. Change it so that it returns the size before the first
        doubling that gained less than the bar, and <code>None</code> when every doubling
        gained at least the bar. The file below has the runs, a bar of 2 points,{' '}
        <code>gains</code> from the worked example, <code>enough</code> as shipped, and four
        checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> With a bar of 2.0 points, 1600 labels were enough.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A loop over the doublings, with a <code>return</code> at the first one under the
          bar, and <code>None</code> after the loop. There are three mistakes to look for.
          Returning the largest size when no doubling is under the bar says that the curve
          went flat at the end, when it did not go flat at all. Keeping the last doubling
          under the bar in place of the first one overlooks an earlier flat step. And a
          comparison with <code>{'<='}</code> counts a doubling that gained exactly the bar as
          not worth it. Over the 60 seeded worlds of the measurement, a bar of 2 points finds
          every doubling worth its price in 26 worlds, and says that 1,600 labels were enough
          in 8, 800 in 8, and 400 in 18. Everything outside the marked region is the practice
          file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/label_curve/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the runs of four sizes, parts (the cut into equal parts), gained_once (what shipped: one run of each), gains (the mean of every run of each size, for each doubling), and a demonstration that prints the curve and both answers. Runs alone.' },
    { path: 'python/src/label_curve/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same runs, a bar of 2 points, gains from the worked example, enough as shipped, and four checks. Prints NOT OK until enough returns the size before the first doubling under the bar.' },
    { path: 'python/src/label_curve/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the cut, checks every gain against one computed in exact fractions, shows that the order of the runs changes what shipped and not the rule, checks the limits of the rule and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded world, the student that is trained in it, and the measurement over 60 worlds are in lesson_support.py and test_measurements.py, in the project download.' },
    { path: 'python/fixtures/runs.json', role: 'fixture', language: 'json', source: runsFixture,
      description: 'The runs, the gold count, and the bar exactly as solution.py defines them, the eight tickets of the cut, and the bar of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the cut of
        eight tickets into four parts; that what is left over after a cut is not used; the
        mean of the two halves; as shipped a gain of 0.6 points; by the rule a gain of 1.6;
        and that the two answers fall on different sides of the bar. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is one run taken for the size it stands for. Which
        half was trained first decided the answer: 0.6 points, or 2.6.
      </p>
      <p>
        <strong>What shipped, on the same runs.</strong> As shipped: one run of 3200 after one
        run of 1600 gained 0.6 points, under the bar: stop. By the rule: the mean of each size
        gained 1.6 points: buy the next 3200 labels.
      </p>
      <p>
        <strong>How it was checked.</strong> Every gain is compared with one computed in exact
        fractions. The runs are not invented: the tests build a seeded world in which a
        teacher that is right nine times in ten labels tickets, train a small student, a word
        counter, on those labels fifteen times, and compare. On 5,000 other gold tickets,
        which stand for the truth that the team cannot see, the last doubling gained 1.44
        points and the next one gains 1.3: buying was right. The measurement is 60 more worlds
        that differ in how hard the task is. One run of each size is off the true gain of the
        last doubling by 0.84 points on average, and by a point or more in 18 worlds; the mean
        of both halves by 0.54, and in 8. At the bar the two ways decide differently in 11
        worlds. The limits are measured too. This is no promise for one world: in 17 of the 60
        the single run happened to lie closer. A gold set of 1,000 tickets is a coarse ruler:
        read on 4,000, the same doubling is off by 0.29 points and never by a point. The ruler
        cuts both ways: after buying, one run on the team's own 1,000 gold tickets shows no
        gain or a loss in 11 of 60 worlds, where every one of them truly gained, and in the
        world of this lesson it would show 83.5% again. The last gain is a forecast that leans
        high: the next doubling truly gains 0.83 of the last on average. And one tempting
        yardstick fails: buying only when the gain is more than the two halves lie apart. Two
        runs lie 0.3 points apart in one world and over 2 in another, by luck, and that rule
        stops 19 purchases whose next doubling truly gains 1.15 points on average. The worlds
        are made up, so these numbers are no promise for another student or another task.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the tickets for the cut, the runs, <code>parts</code>,{' '}
        <code>percent</code> and <code>mean</code>, <code>gained_once</code>,{' '}
        <code>gains</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of lists.</strong> <code>RUNS</code> maps a number of labels to
          the right answers of every run of that size.
        </li>
        <li>
          <strong>A guard, then whole division.</strong> <code>raise ValueError</code> refuses
          a cut into more parts than there are items; <code>{'len(items) // count'}</code> is
          the size of a part, without a remainder.
        </li>
        <li>
          <strong>range with a step, and a slice.</strong>{' '}
          <code>range(0, size * count, size)</code> gives the place where each part begins,
          and <code>items[start:start + size]</code> is the part.
        </li>
        <li>
          <strong>sorted on a dictionary.</strong> <code>sorted(runs)</code> gives its keys in
          order, whatever the order in which they were written.
        </li>
        <li>
          <strong>Indexes from the end.</strong> <code>sizes[-1]</code> is the largest size
          and <code>sizes[-2]</code> the one before it.
        </li>
        <li>
          <strong>sum, len, min, and max.</strong> The mean of a list is its sum over its
          length; the lowest and the highest run frame it.
        </li>
        <li>
          <strong>zip of a list with its own tail.</strong>{' '}
          <code>zip(sizes, sizes[1:])</code> gives each size together with the next one.
        </li>
        <li>
          <strong>A tuple of three.</strong> Each doubling is appended as the size before, the
          size after, and the gain, and a loop takes the three apart again.
        </li>
        <li>
          <strong>A sign in a format.</strong> <code>{'{gain:+.1f}'}</code> prints a gain with
          its plus or minus sign.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the last doubling</strong> both ways: from 1,600 labels to 3,200.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>the runs of 1,600</td><td>the first one: 829 right</td><td>both: 829 and 809, a mean of 819</td></tr>
          <tr><td>the run of 3,200</td><td>835 right</td><td>835 right</td></tr>
          <tr><td>the difference</td><td>6 of 1,000</td><td>16 of 1,000</td></tr>
          <tr><td>the gain, and the answer</td><td>+0.6 points: stop</td><td>+1.6 points: buy</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The parts are equal and do not overlap, so every
        label is used exactly once at each size, and the runs of a size are separate draws.
        Every run is scored on the same gold tickets, so two runs differ by their labels and by
        nothing else. Each size is the double of the one before, because a curve of this kind
        flattens, and equal steps would crowd its flat end. The mean of every run stands for a
        size, because one run is one draw. And <code>gained_once</code> stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before paying for more, measure what the
        last step bought, with what is already there. The limits: the largest size has only
        one run, so its luck is in the last gain. The gold tickets are a ruler with noise of
        their own. The last gain is a forecast for the next doubling, and it leans high. And a
        cut in the order of buying is fair only if the labels came in no special order: if the
        easy tickets were labeled first, shuffle with a seed before the cut.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LabelCurveViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own runs at a reading pace: about thirty
          seconds in all. Four columns stand for 400, 800, 1600, and 3200 labels, and a dot
          for every student comes in: eight, four, two, and one. Brackets show how far the
          students of one size lie apart. Then a red line joins the two runs that were
          compared as shipped, the first half and the whole, with its gain. Then a green bar
          marks the mean of each column, a green curve joins the means, and each step gets the
          gain of its doubling. A table at the right lists the means and the gains beside the
          bar. Lines at the bottom give both answers and the result of the practice variation.
          In motion, the parts of the labels and their students come in one after another, the
          brackets grow down, the red line and the green means and curve grow, rings close on
          how far apart the runs lie with the fewest labels and with the halves, on the gain
          as shipped, and on the gain of the last doubling, and every text rises in. Step
          through with the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every result comes
          from the same rules run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One run of each size (what shipped)',
      preferWhen: 'A training run costs more than the labels do, and the step is many points, far more than the luck of one run.',
      cost: 'Off the true gain of the last doubling by 0.84 points on average over 60 seeded worlds, and by a point or more in 18 of them.',
    },
    {
      name: 'Every equal part, and the mean of each size (this lesson)',
      preferWhen: 'A training run is cheap next to the labels, and the labels came in no special order.',
      cost: 'Fourteen more runs for a curve of four sizes, and still off by 0.54 points on average with 1,000 gold tickets: in 4 of 11 worlds whose next doubling truly gained under half a point, it said buy.',
    },
    {
      name: 'A straight line through every point of the curve, carried on',
      preferWhen: 'The curve is still straight from doubling to doubling, far from where it flattens, so that three steps say more than one.',
      cost: 'It forgets the bend: as a forecast of the next doubling it was off by 0.99 points on average, where the last gain alone was off by 0.66.',
    },
  ],
};
