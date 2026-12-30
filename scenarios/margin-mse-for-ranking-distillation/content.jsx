import CodeBlock from '../../src/components/CodeBlock.jsx';
import MarginViz from './visuals/MarginViz.jsx';
import solutionSource from './python/src/margin_loss/solution.py?raw';
import starterSource from './python/src/margin_loss/starter.py?raw';
import answerSource from './python/src/margin_loss/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a slow reranker, the teacher, into a fast retriever, the student. For each query the teacher
        scores a relevant passage and one that is not. The loss that shipped compared every student score with the
        teacher&apos;s score for the same passage. But the student scores on another scale, and a ranker only has to
        get the order right. Training fought over the scale, and the loss could not tell a student that ranks well
        from one that does not.
      </p>
      <p>
        <strong>The action to practice:</strong> compute a distillation loss for a ranker on margins. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>For each pair, the margin is the score of the relevant passage minus the score of the other one.</li>
        <li>The loss is the mean, over the pairs, of the squared difference between the student&apos;s margin and the teacher&apos;s margin.</li>
        <li>Adding the same number to every student score changes no margin, so a constant offset in the student’s scores stops mattering.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four pairs of teacher scores, and two students&apos; scores for the same pairs,
        inline. Each pair is the relevant passage first, then the other one.
      </p>
      <table>
        <thead><tr><th>pair</th><th>teacher</th><th>student a</th><th>student b</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.9, 0.3</td><td>5.9, 5.3</td><td>0.6, 0.6</td></tr>
          <tr><td>2</td><td>0.8, 0.5</td><td>5.8, 5.5</td><td>0.7, 0.6</td></tr>
          <tr><td>3</td><td>0.7, 0.1</td><td>5.7, 5.1</td><td>0.5, 0.3</td></tr>
          <tr><td>4</td><td>0.6, 0.4</td><td>5.6, 5.4</td><td>0.5, 0.5</td></tr>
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
        Change one behavior. A loss is one number for the whole batch, and when it is high the next question is
        which pair is responsible. Write <code>worst_pair</code>: it returns the number of the pair, counting from
        1, whose margin is furthest from the teacher&apos;s, and the squared difference of the two margins there.
        The file below is the worked solution with an empty version of that function and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> This is a best-so-far search. Keep the largest squared difference seen so far and
        the number of its pair in two variables. Walk the pairs with{' '}
        <code>enumerate(zip(teacher, student, strict=True), start=1)</code>, compute the squared difference of the
        margins as <code>margin_mse</code> does, and replace the two variables when the new value is strictly
        larger.
      </p>
      <p>
        <strong>Expected result.</strong> For student b the worst pair is pair 1, where the student&apos;s margin is
        0.00 and the teacher&apos;s is 0.60: a squared difference of 0.3600 out of a total of 0.6000.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The <code>for</code> line unpacks three levels at once: <code>enumerate</code> supplies the number, and{' '}
          <code>zip</code> supplies a pair of pairs, which the nested parentheses take apart. The search starts{' '}
          <code>worst_error</code> below any possible value, so the first pair always replaces it. The comparison
          is strictly greater, so the earliest pair wins a tie. One caution: two differences that are equal on paper
          can differ in the last bit once they are stored as floats, and then the later one may be chosen; the
          tests show it happening on seeded data, and show that the pair named is always a largest one. A version
          that collects the differences in a list and uses <code>max</code> with <code>index</code> prints the same
          output. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/margin_loss/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four pairs of teacher scores and two students\' scores, score_mse (the loss that shipped), margin_mse, pairs_in_order, and a demonstration that prints every pair with its margin for the teacher and both students, the pairs each student ranks in order, both losses for both students, the two rejected calls, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/margin_loss/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s data and losses with an empty worst_pair and a check for it. Prints NOT OK until the function names the pair whose margin is furthest from the teacher\'s.' },
    { path: 'python/src/margin_loss/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks both losses on the lesson pairs against the same arithmetic over exact fractions, the count of pairs in order, the rejected inputs, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the comparison of what each loss prefers are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/pairs.json', role: 'fixture', language: 'json',
      description: 'The four pairs of the teacher and of each student exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of score pairs that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of pairs; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: student a ranks four pairs in order
        and student b two; the loss that shipped is larger for student a than for student b; and the margin loss is
        zero for student a and above zero for student b. Run your copy and compare its output with the expected
        output above; they must match line for line.
      </p>
      <p>
        <strong>The failure cases.</strong> Lists of different lengths raise a <code>ValueError</code> from{' '}
        <code>zip</code> itself, because <code>strict=True</code> refuses to compare four teacher pairs with three
        student pairs. An empty batch raises one from the function, because a mean over no pairs is a division by
        zero. The demonstration prints both as rejected lines.
      </p>
      <p>
        <strong>What shipped, on the same pairs.</strong> Student a is the teacher shifted up by 5: every score is
        off by 5, so the loss on raw scores is 25.0000, although every gap is intact and all four pairs are in
        order. Student b is never more than 0.3 from the teacher&apos;s score, so the loss on raw scores is 0.0375,
        although it ties two pairs and ranks only two. Training on that loss prefers student b by a factor of more
        than six hundred. The margin loss is 0.0000 for student a and 0.1500 for student b: it prefers the student
        that ranks.
      </p>
      <p>
        <strong>How it was checked.</strong> Both losses are compared to twelve decimal places with the same
        arithmetic over exact fractions, on these pairs and on three hundred seeded random batches. On three
        hundred more, adding any constant to every student score leaves the margin loss unchanged and cannot
        change which pairs are in order, while a shifted copy of the teacher costs exactly the shift squared under
        the loss that shipped.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three lists of pairs, the loss that shipped, the margin loss, a count of the
        pairs ranked in order, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> <code>TEACHER</code> is a list of tuples, each holding two scores: the
          relevant passage first. The two students are lists of the same shape, in the same order.
        </li>
        <li>
          <strong>Two lists walked together.</strong> <code>zip(teacher, student, strict=True)</code> hands out one
          item from each list at a time, and raises an error if one list is longer.
        </li>
        <li>
          <strong>Nested unpacking.</strong> Each thing <code>zip</code> hands out is a pair of pairs.{' '}
          <code>for (t_pos, t_neg), (s_pos, s_neg) in ...</code> takes it apart in one step: the parentheses in the{' '}
          <code>for</code> line mirror the shape of the data, and four names are filled.
        </li>
        <li>
          <strong>A power.</strong> <code>** 2</code> squares a number. Squaring makes every nonzero difference positive
          and makes large differences count for more.
        </li>
        <li>
          <strong>A sum, then one division.</strong> <code>total</code> starts at 0.0, every pair adds to it, and
          the mean is taken once at the end. The loss that shipped divides by <code>2 * len(teacher)</code> because
          it adds two squared differences per pair; the margin loss adds one and divides by{' '}
          <code>len(teacher)</code>.
        </li>
        <li>
          <strong>The margin.</strong> <code>(s_pos - s_neg) - (t_pos - t_neg)</code> is the student&apos;s gap
          minus the teacher&apos;s gap. Add 5 to both student scores and <code>s_pos - s_neg</code> does not
          change, which is the whole point.
        </li>
        <li>
          <strong>Counting with a condition.</strong> <code>pairs_in_order</code> adds one whenever{' '}
          <code>pos &gt; neg</code>. A tie does not count: a ranker that cannot separate two passages has not
          ranked them.
        </li>
        <li>
          <strong>The demonstration.</strong> <code>enumerate(zip(...), start=1)</code> numbers the rows from 1
          while walking three lists at once. <code>for pos, neg in [teacher, a, b]</code> loops over a small list
          built on the spot. <code>line.rstrip()</code> removes the spaces left at the end of a built-up line.
        </li>
      </ol>
      <p><strong>Trace the margins.</strong> One row per pair; the last two columns are what the margin loss adds up:</p>
      <table>
        <thead><tr><th>pair</th><th>teacher margin</th><th>student a margin</th><th>student b margin</th><th>a: difference squared</th><th>b: difference squared</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.60</td><td>0.60</td><td>0.00</td><td>0</td><td>0.36</td></tr>
          <tr><td>2</td><td>0.30</td><td>0.30</td><td>0.10</td><td>0</td><td>0.04</td></tr>
          <tr><td>3</td><td>0.60</td><td>0.60</td><td>0.20</td><td>0</td><td>0.16</td></tr>
          <tr><td>4</td><td>0.20</td><td>0.20</td><td>0.00</td><td>0</td><td>0.04</td></tr>
        </tbody>
      </table>
      <p>
        For student b the four values add to 0.60, and a quarter of that is 0.15. For the loss that shipped, student
        a contributes 25 for each of its eight scores, so the mean is 25; student b contributes 0.09, 0.01, 0.04,
        and 0.01, each twice, which is 0.30 over eight scores, or 0.0375.
      </p>
      <p>
        <strong>Why these decisions.</strong> The loss is built on margins because a ranker is used for its order,
        and the order of two passages depends only on the gap between their scores. It keeps the size of the gap,
        not just its sign, because the teacher&apos;s gap says how sure it is: 0.60 against 0.20 is information the
        student should learn. The pairs are checked with <code>strict=True</code> because a student list that is
        one short would otherwise be cut off at the shorter length without a word. In the retrieval literature
        this loss is called Margin-MSE.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compare differences, not values, when only the differences
        matter: the same idea removes a constant offset between two graders, two sensors, or two scoring models.
        Its limits here: a student whose scores are the teacher&apos;s multiplied by ten still pays, because
        margins scale with the scores, so the two models have to agree on the unit; each pair needs a passage the
        teacher scored as relevant and one it did not, and choosing those pairs well is its own problem; and four
        pairs show the arithmetic, not how a trained student behaves.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <MarginViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own four pairs at a reading pace: a little under half a minute
          in all. There are three columns: the teacher, student a, and student b. Each pair is a line with two
          points on it, the relevant passage in white and the other one in grey, which slide out from the start
          of the scale to their scores, and the bar that grows between them is the margin, with its value at the
          right. Student a&apos;s column is on a scale from 5 to 6, and its bars are as long as the
          teacher&apos;s. Student b&apos;s column is on the teacher&apos;s scale, and its bars have almost
          disappeared; in two pairs the two points coincide, so there is no bar at all, and the point is ringed in
          red. Under each student appear the pairs it ranks in order and the two losses, and as they are told the
          teacher&apos;s margin of every pair slides across as a violet outline that ends at the student&apos;s
          relevant passage: on student a the outlines fit the bars, on student b they are far longer. The last
          steps state which student each loss prefers, and a box grows around the pair the practice variation
          finds. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every number comes
          from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Match the teacher\'s raw scores (what shipped)',
      preferWhen: 'The student is meant to reproduce the teacher\'s numbers, because something downstream uses them as numbers: a threshold on the score, or a calibrated probability.',
      cost: 'It spends the student\'s capacity on the teacher\'s scale and cannot tell a good ranker from a bad one. Here it scored a student with every pair in order at 25.0000 and one with two pairs in order at 0.0375.',
    },
    {
      name: 'Match the margins (this lesson)',
      preferWhen: 'The student is used for ranking and scores on its own scale, such as a dot product, and the teacher\'s gaps carry how sure it is.',
      cost: 'It needs pairs: a relevant passage and another one for each query, and the result depends on how those are chosen. The two models still have to agree on the unit, since a gap ten times too large is also penalized.',
    },
    {
      name: 'Match the order only',
      preferWhen: 'The teacher\'s scores are not trustworthy as numbers, only as a ranking, or the student should be free to choose any spacing that keeps the order.',
      cost: 'A loss on order alone throws away how sure the teacher was and treats a narrow win like a clear one. A hinge version also stops teaching a pair as soon as its gap clears the threshold.',
    },
  ],
};
