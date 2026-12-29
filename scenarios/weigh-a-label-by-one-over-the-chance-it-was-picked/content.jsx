import CodeBlock from '../../src/components/CodeBlock.jsx';
import PickWeightsViz from './visuals/PickWeightsViz.jsx';
import solutionSource from './python/src/pick_weights/solution.py?raw';
import starterSource from './python/src/pick_weights/starter.py?raw';
import answerSource from './python/src/pick_weights/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import promptsFixture from './python/fixtures/prompts.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a small router, the student, from its large
        assistant, the teacher. A label of the teacher costs a call, so
        only some prompts are sent to it: every prompt on which the
        student is unsure, and a part of the others, since the unsure ones
        teach the student most. Then the team asked how often the student
        agrees with the teacher, and counted on the labeled prompts. But
        the labeled prompts are not the traffic. The hard ones are all
        there, and of the easy ones one in four. In the measurement below
        the labels said 63.1% where the traffic had 71.6%, and the plain
        count was too low in every one of 400 draws.
      </p>
      <p>
        <strong>The action to practice:</strong> weigh a label by one over
        the chance it was picked. The rule fits in three sentences:
      </p>
      <ul>
        <li>A prompt is picked with a chance, and the chance is written down beside its label. No chance is zero.</li>
        <li>In a count that is meant for all the traffic, a label counts for one over that chance: a prompt picked with a chance of one in four stands for four prompts like it.</li>
        <li>The share is the weight of the labels that agree, over the weight of all the labels.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty prompts in the order of the margin
        of the student, the gap between its two best answers, and a seed
        for the draws. All of it is inline.
      </p>
      <table>
        <thead><tr><th>margin</th><th>chance</th><th>prompts</th><th>the student agrees on</th></tr></thead>
        <tbody>
          <tr><td>below 0.2</td><td>1.00</td><td>1 to 4</td><td>1 of 4</td></tr>
          <tr><td>from 0.2, below 0.5</td><td>0.50</td><td>5 to 10</td><td>4 of 6</td></tr>
          <tr><td>from 0.5</td><td>0.25</td><td>11 to 20</td><td>9 of 10</td></tr>
        </tbody>
      </table>
      <p>
        The last column is known for every prompt only because the table
        is made up. A real run knows it for the labeled prompts.
      </p>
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
        Change one behavior. Weights have a price. Eleven labels that
        count for 1, 2 and 4 say less about all the traffic than eleven
        labels of one weight: a label with a large weight speaks for many
        prompts, and nothing checks it. A rule of thumb for what such
        labels are worth is the square of the sum of the weights, divided
        by the sum of their squares: the number of labels of equal weight
        that would say about as much. As shipped,{' '}
        <code>effective</code> gives the number of labels, as if every
        weight were 1. Change it so that it gives that number, and{' '}
        <code>0.0</code> when there is no label. The file below has two
        checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> 11 labels count as 8.5 labels of equal weight
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop keeps two sums: of the weights, and of their squares.
          For the eleven labels the weights make 24 and the squares 68,
          and 576 over 68 is 8.47. Labels of one weight count in full,
          whatever the weight. One label with a weight of 100 beside 99
          labels with a weight of 1 leaves under 4 of the 100. Without a
          label both sums are zero, and the <code>if</code> gives{' '}
          <code>0.0</code> before the division is tried. The number is
          known as the effective sample size, in the form Kish gave it, and it
          is a rule of thumb:
          it knows the weights and not what was counted. On the seeded
          traffic the 7,897 labels of an average draw were worth 6,334 by it, and
          the weighted share was in fact as tight as that of 7,011 evenly
          picked labels. With a chance of one in twenty for the sure
          prompts, 5,373 labels were worth 1,508, and as tight as 1,849.
          So the count was cautious here, and it said the right thing:
          small chances buy labels that count for much and say little.
          Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/pick_weights/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twenty prompts and its seed. Runs alone.' },
    { path: 'python/src/pick_weights/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until effective gives the number of labels of equal weight.' },
    { path: 'python/src/pick_weights/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on inputs made for one purpose each, among them margins on both sides of each step of the chances, draws equal to their chance, and chances that are no chances, picks the twenty prompts a thousand times with other draws, and checks the practice variation with ten wrong versions of it and four right ones written another way. The same functions on seeded traffic of 20,000 prompts are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/prompts.json', role: 'fixture', language: 'json', source: promptsFixture,
      description: 'The seed, the twenty prompts as the file defines them, the twenty numbers that a generator with that seed hands out first, and the labeled prompts of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the student agrees on 6 of the 11 labeled prompts; that their
        weights make 24.0, of which 17.0 agree; that the table has 14 of
        20; that the weighted share is within a point of the share of the
        table and the plain one is not; that the same seed picks the same
        prompts; that labels picked with a chance of 1 count the same both
        ways; and that the input is as it was. Run your copy and compare
        its output with the expected output above; they must match line
        for line.
      </p>
      <p>
        <strong>The failure case</strong> has no error in it. 6 of 11 is a
        correct count of the labeled prompts. It answers another
        question: how often the student agrees on the prompts that were
        sent, and those are mostly the ones it is unsure of. A student
        that is judged this way looks worse than it is, and the better
        the picking finds the hard prompts, the worse it looks.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> Counted plain,
        the eleven labels say 54.5%, and the table has 70.0%: 15.5 points
        less. The four unsure prompts, on which the student agrees once,
        are more than a third of the labels and a fifth of the prompts.
        With the rule the 4 labels with a chance of 1 weigh 4, for the 4
        prompts of that chance. The 4 with a chance of one half weigh 8,
        for 6 prompts, and the 3 with one in four weigh 12, for 10. That
        is 24 for the 20 prompts, of which 17 agree: 70.8%.
      </p>
      <p>
        <strong>How it was checked.</strong> On seeded traffic of 20,000
        prompts, on 14,315 of which the student agrees with the teacher,
        71.6%: on 40.8% of the 2,109 unsure prompts and on 82.4% of the
        12,629 sure ones. The traffic is made up. The labels were bought
        400 times, each time with other draws, 7,897 labels on average.
        Counted plain they said 63.1% on average, 8.4 points less than
        the traffic. With the rule they said 71.6%, with a spread of 0.4
        points from draw to draw and the worst draw 1.3 points off, and
        the weighted share was the closer one in all 400 draws. The
        worked example itself is a good draw. Over a thousand draws of
        its twenty prompts the weighted share was 68.6% on average, where
        the plain one was 54.3% and the table has 70.0%, and in single
        draws it ran from 12.5% to 91.2%: eleven labels are few.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the seed and the twenty prompts,{' '}
        <code>chance_of</code>, <code>picked</code>, <code>plain</code>,{' '}
        <code>weighted</code>, <code>share</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>if margin &lt; 0.2: return 1.0</code></strong>{' '}
          leaves the function at the first <code>if</code> that holds.
          Three steps need no <code>else</code>.
        </li>
        <li>
          <strong><code>for number, margin, agrees in prompts</code></strong>{' '}
          walks a list of rows and takes each row apart in the line of
          the loop.
        </li>
        <li>
          <strong><code>random.Random(SEED)</code></strong> makes a
          generator of its own with a seed. The same seed hands out the
          same numbers, so the run can be repeated.
        </li>
        <li>
          <strong><code>if rng.random() &lt; chance</code></strong>: the
          generator is handed over as a value, and <code>random()</code>{' '}
          gives a number that is at least 0 and below 1. So the line is
          true with that chance.
        </li>
        <li>
          <strong><code>labeled.append((number, margin, chance, agrees))</code></strong>{' '}
          puts a row of four into a list: the chance is written down
          beside the label.
        </li>
        <li>
          <strong><code>row[-1]</code></strong> is the last part of a
          row, however long the row is. So <code>plain</code> counts the
          labeled prompts and the prompts of the table alike.
        </li>
        <li>
          <strong><code>if not 0 &lt; chance &lt;= 1: raise ValueError(...)</code></strong>{' '}
          asks two things in one line, and refuses a chance that is no
          chance.
        </li>
        <li>
          <strong><code>total += 1 / chance</code></strong>: one slash
          divides and gives a number with a point, and <code>+=</code>{' '}
          adds it to a sum.
        </li>
        <li>
          <strong><code>return agreed, total</code></strong> gives back
          two values, and <code>heavy, total = weighted(labeled)</code>{' '}
          takes them apart.
        </li>
        <li>
          <strong><code>"yes" if agrees else "no"</code></strong> picks
          one of two values in one line.
        </li>
        <li>
          <strong><code>{'{margin:>6.2f}'}</code></strong> inside an
          f-string writes a number with two places, at the right of a
          width of 6.
        </li>
      </ol>
      <p><strong>Trace four prompts both ways.</strong> A prompt is sent when its draw is below its chance.</p>
      <table>
        <thead><tr><th>prompt</th><th>margin</th><th>chance</th><th>draw</th><th>sent</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>3</td><td>0.12</td><td>1.00</td><td>0.763</td><td>yes</td><td>1</td><td>1.0</td></tr>
          <tr><td>5</td><td>0.22</td><td>0.50</td><td>0.495</td><td>yes</td><td>1</td><td>2.0</td></tr>
          <tr><td>7</td><td>0.31</td><td>0.50</td><td>0.651</td><td>no</td><td></td><td></td></tr>
          <tr><td>17</td><td>0.81</td><td>0.25</td><td>0.228</td><td>yes</td><td>1</td><td>4.0</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The chance is written down
        at the moment of the pick, since it cannot be worked out from the
        labels afterwards. No chance is zero: a prompt that can never be
        picked has no weight, since one over zero is no number, and no
        label speaks for it. In the measurement, sending only the 7,896
        prompts with the smallest margins gave labels that said 54.1%,
        and no count could repair it: 12,104 prompts had no chance. The
        share is taken over the sum of the weights and not over the
        number of prompts. Both are right on average, but a draw that
        happens to pick many prompts makes the agreeing weight and the
        whole weight large together, so their quotient is steadier: its
        spread was 0.4 points, against 0.9. And a chance of zero or above
        1 in a record is a fault of the record, so the count stops there
        and names the prompt.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a sample was
        not picked evenly and the chance of each pick is known, count
        each pick for one over its chance. The method is known as inverse
        probability weighting. The limits. Weights cost precision: with a
        chance of one in twenty for the sure prompts a label counts for
        20, and the spread of the weighted share was 1.0 point where it
        was 0.4. With few labels the share is rough, and a little low on
        average: 68.6% for the 70.0% of the table. The weights repair the
        picking and nothing else: a chance that was written down wrongly
        gives a wrong count. A library can take the weights too:
        scikit-learn's <code>accuracy_score</code> has a{' '}
        <code>sample_weight</code> argument for them. Whether to train
        with them is another decision. Without them the student trains
        mostly on what it is unsure of, which is why those prompts were
        picked.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PickWeightsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each prompt has a line, ten lines to a
          half of the picture: its id and its margin. Then the chance of
          each, by its margin, and the number it draws: a prompt is sent
          when its draw is below its chance, and the others say not sent.
          In red, as shipped, every label counts for 1, with a red box
          where the rule gives another weight. Then the rule, in green:
          the weight of each label, 1.0, 2.0 or 4.0, with a green box.
          Under the prompts stands how many of each chance were sent, and
          what the weights make. Amber shows the practice variation, what
          labels of unequal weight are worth. Three lines give the
          results. In motion, each new cell rises into its line as it
          comes, one prompt after another. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every label counts for one (what shipped)',
      preferWhen: 'The labels were picked evenly, each prompt with the same chance: then every weight is the same and the plain share is the weighted one.',
      cost: 'On the seeded traffic the labels said 63.1% where the traffic had 71.6%: 8.4 points less on average, and less in every one of 400 draws. Nothing in the count says so.',
    },
    {
      name: 'One over the chance it was picked with (this lesson)',
      preferWhen: 'The labels were picked with unequal chances that were written down: the weighted share was 71.6% on average, with a spread of 0.4 points, and closer than the plain one in all 400 draws.',
      cost: 'The chance has to be kept with every label and may never be zero. Large weights cost precision: with a chance of one in twenty for the sure prompts the spread was 1.0 point. And eleven labels gave anything from 12.5% to 91.2%.',
    },
    {
      name: 'An even sample, kept for measuring',
      preferWhen: 'The labels are bought to measure and not to train: as many labels picked evenly said 71.6% too, a little tighter (a spread of 0.0040 against 0.0043), with no weights and no record of chances.',
      cost: 'An even sample of 7,896 labels held 847 of the 2,109 unsure prompts, where the chances of the lesson sent all of them. Kept apart from the training labels, it is paid for a second time.',
    },
  ],
};
