import CodeBlock from '../../src/components/CodeBlock.jsx';
import GradedRankingViz from './visuals/GradedRankingViz.jsx';
import solutionSource from './python/src/graded_ranking/solution.py?raw';
import starterSource from './python/src/graded_ranking/starter.py?raw';
import answerSource from './python/src/graded_ranking/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compared two rankers for help search. Judges had graded the results: 2 for a page that answers
        the question, 1 for a page that relates to it, and 0 for the rest. The team used MRR, and counted every page
        with a positive grade as relevant. The new ranker won: it puts something with a positive grade first for every
        query. But users had to scroll, because what it puts first only relates to the question, and the page
        that answers it comes third or fourth.
      </p>
      <p>
        <strong>The action to practice:</strong> score a ranking with nDCG. The rule fits in three sentences:
      </p>
      <ul>
        <li>Give every result a gain for its grade, and divide the gain by a discount that grows with its rank.</li>
        <li>Add those up for the first k results.</li>
        <li>Divide by the same sum for the best possible first k, taken from everything that was judged for the query.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four queries, inline. Each has the grades of the pages that were judged, and the
        top five of the old and of the new ranker. Here are the grades in the order each ranker returned them;
        a question mark is a page that nobody judged.
      </p>
      <table>
        <thead><tr><th>query</th><th>old ranker</th><th>new ranker</th></tr></thead>
        <tbody>
          <tr><td>how long do refunds take</td><td>2, 1, 0, 0, 0</td><td>1, 1, 0, 2, 0</td></tr>
          <tr><td>reset my password</td><td>2, 0, 1, 0, 0</td><td>1, 0, 2, 0, 0</td></tr>
          <tr><td>export my data</td><td>2, 2, 0, 1, 0</td><td>1, ?, 2, 0, 2</td></tr>
          <tr><td>change the invoice address</td><td>0, 0, 0, 1, 2</td><td>1, ?, ?, 2, 0</td></tr>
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
        Change one behavior. The judges graded the pages that the old ranker had found. The new ranker also
        returns pages that nobody judged, and the worked example counts each of them as grade 0, which may be
        unfair. Write <code>ndcg_judged_only</code>: take every page that nobody judged out of the ranking
        first, and score what is left. The file below has the queries and the functions of the worked
        solution, a version of the new function that is still the worked <code>ndcg</code>, and a check at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Go through the whole ranking, not only its first k results, and collect the
        pages that are <code>in judged</code>. Then call <code>ndcg</code> on that list. A judged page that
        stood below a page nobody judged moves up one place.
      </p>
      <p>
        <strong>Expected result.</strong> For the third query the new ranker goes from 0.68 to 0.78, and for
        the fourth from 0.63 to 0.80. Its mean goes from 0.68 to 0.74, and the old ranker stays at 0.82.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop builds a new list and leaves the ranking as it was. <code>page in judged</code> asks
          whether the dictionary has that key, whatever the grade is, so a page of grade 0 stays in: it was
          judged, and judged to be of no use. The cut to the first k happens inside <code>ndcg</code>, after
          the pages are out, and that order matters: cut first, and a judged page at rank 6 could never move
          up into the first five. What the result says: with the three pages left out, the new ranker has
          0.74 where it had 0.68, and the old ranker still has 0.82. What it does not say is how good those
          three pages are. Leaving them out
          assumes that they are no better and no worse than the rest, and the only way to know is to have
          them judged. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/graded_ranking/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four queries with the judges\' grades and the top five of two rankers, gain (what a grade is worth), dcg (the discounted sum), ndcg (that sum over the best possible one), reciprocal_rank (what shipped), mean, and a demonstration that prints both metrics for every query and on average, what each says about the new ranker, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/graded_ranking/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s queries, gain, dcg, ndcg, and mean, an ndcg_judged_only that is still the worked ndcg, and a check for it. Prints NOT OK until the pages that nobody judged are left out of a ranking before it is scored.' },
    { path: 'python/src/graded_ranking/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every score against one whose best possible ranking was found by trying every order of the judged pages, the gain and the discount of each rank, that only the first k results count, the refusal of a query that cannot be scored, what shipped, and the practice variation with two wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/queries.json', role: 'fixture', language: 'json',
      description: 'The four queries with their grades and both rankings exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of queries that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of queries; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the discounted sum of the grades
        2, 1, 0, 0, 0 is 3 plus 1 over the logarithm of 3; the best possible order of the first query scores
        exactly 1; and on average the new ranker is ahead in MRR and behind in nDCG. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a query that cannot be scored. When no judged page is relevant,
        the best possible sum is zero, and <code>ndcg</code> raises a <code>ValueError</code> that says so,
        where it would otherwise stop with a division by zero. A k below 1 is refused as well.
      </p>
      <p>
        <strong>What shipped, on the same queries.</strong> MRR goes from 0.81 to 1.00, and nDCG at 5 goes from
        0.82 down to 0.68. MRR cannot tell a page that answers from a page that relates: with the answer moved
        to rank 1 in the new ranker&apos;s first list, its reciprocal rank stays 1.00 and its nDCG rises from
        0.71 to 0.98. And MRR does not look past the first page with a positive grade. The gap between the rankers is
        widest at the top: at k of 1 it is 0.75 against 0.33.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random pools of judged pages and
        rankings, every score lies between 0 and 1 and equals a score whose best possible ranking was found by
        trying every order of the judged pages. Moving a better page above a worse one never lowers the score.
        Two choices change what the metric says, and both were measured. With the best ranking made from a
        ranker&apos;s own results, a ranker that returns one related page and nothing else scores 1.00, where
        it scores 0.24 against everything that was judged. And with gains that grow in a straight line, 2 for
        a grade of 2, the gap between the rankers shrinks from 0.14 to 0.06.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: four queries, a gain, a discounted sum, the score, the metric that
        shipped, a mean, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Tuples of four.</strong> Each query is a tuple of a text, a dictionary of grades, and two
          lists, and <code>for text, judged, old, new in QUERIES</code> names the four parts.
        </li>
        <li>
          <strong>A power.</strong> <code>2 ** grade - 1</code> is 0, 1, or 3 for a grade of 0, 1, or 2, so a
          page that answers is worth three pages that relate.
        </li>
        <li>
          <strong>Ranks from 1.</strong> <code>enumerate(grades, start=1)</code> gives each grade its rank, and{' '}
          <code>math.log2(rank + 1)</code> is the discount: 1 for the first rank, 1.58 for the second, 2 for
          the third.
        </li>
        <li>
          <strong>The best possible order.</strong> <code>sorted(judged.values(), reverse=True)</code> is all
          the grades of the query, best first, and <code>[:k]</code> keeps the first k of them.
        </li>
        <li>
          <strong>A default for a missing key.</strong> <code>judged.get(page, 0)</code> is the grade of a
          page, and 0 for a page that nobody judged.
        </li>
        <li>
          <strong>One function built on another.</strong> <code>ndcg</code> calls <code>dcg</code> twice, once
          for the best possible grades and once for the grades of the ranking, and divides.
        </li>
        <li>
          <strong>Leaving a loop with an answer.</strong> In <code>reciprocal_rank</code>, the{' '}
          <code>return</code> inside the loop ends the function at the first page with a positive grade. The line
          after the loop is reached only when there was none.
        </li>
        <li>
          <strong>Four lists at once.</strong> <code>rr_old, rr_new, ndcg_old, ndcg_new = [], [], [], []</code>{' '}
          makes four separate empty lists, and <code>rr_old[-1]</code> is the value that was added last.
        </li>
        <li>
          <strong>Columns in a table.</strong> <code>:&lt;28</code> pads a text on the right, and{' '}
          <code>:&gt;8.2f</code> pads a number on the left and keeps two decimals.
        </li>
      </ol>
      <p><strong>Trace the first query.</strong> The best possible grades are 2, 1, 1, 0, 0, and their sum is 4.13.</p>
      <table>
        <thead><tr><th>rank</th><th>discount</th><th>old: grade, and what it adds</th><th>new: grade, and what it adds</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>1.00</td><td>2, adds 3.00</td><td>1, adds 1.00</td></tr>
          <tr><td>2</td><td>1.58</td><td>1, adds 0.63</td><td>1, adds 0.63</td></tr>
          <tr><td>3</td><td>2.00</td><td>0</td><td>0</td></tr>
          <tr><td>4</td><td>2.32</td><td>0</td><td>2, adds 1.29</td></tr>
          <tr><td>5</td><td>2.58</td><td>0</td><td>0</td></tr>
          <tr><td>sum, and score</td><td></td><td>3.63, or 0.88</td><td>2.92, or 0.71</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The best possible ranking is made from everything that was judged
        for the query, and not from what a ranker happened to return, so that a ranker cannot look good by
        finding little. The gain is a power of the grade, so that one page that answers outweighs two that
        only relate. A page that nobody judged counts as grade 0, which is the usual choice and a harsh one,
        and the file counts such pages so that the choice is seen. And <code>reciprocal_rank</code> stays in
        the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When results differ in how good they are, and in where
        they stand, let the metric see both. The limits: nDCG is only as good as the grades, and grades cost
        the time of judges. Pages that nobody judged pull a new ranker down, as three of twenty do here, so
        new results need new judgments. The number depends on choices that libraries make differently: the
        gain, the discount, the k, and what the best ranking is made from. Two numbers from two tools are
        not comparable until those agree. Four queries are an example and not a measurement: a difference in
        means needs many queries and an interval around it. And a score of 0.68 does not say what a user
        feels. It orders rankers; it does not grade them.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <GradedRankingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own queries at a reading pace: about thirty-five seconds
          in all. The top part works through the first query. Each row is a ranking, and each cell is one
          result with its grade, brighter for a higher grade, dropping into its place. First an amber outline
          closes in on what the metric that shipped looks at, the first result with a positive grade, which is at rank
          1 in both rows. Then the discounts appear above the ranks, and under each result of the old ranker
          stands what it adds: its gain divided by the discount, which grows as a green piece onto the end of
          the row&apos;s sum bar. The new ranker follows, with the page that answers at rank 4 adding only
          1.29. Then the best possible order appears as a third row with its own sum bar, whose length falls as
          a dashed outline onto each ranker&apos;s bar: each sum is divided by its sum, and the share of the
          outline that is filled is the score, written on the right. The table below shows both metrics for all four queries, with the means, and
          what each says about the new ranker. The last steps count the pages nobody judged and state the
          practice variation. Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every result comes from the
          same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'MRR with any page with a positive grade counted as relevant (what shipped)',
      preferWhen: 'There is one right result for a query and only its rank matters, as when a user looks for one known page.',
      cost: 'It sees neither grades nor anything after the first relevant result. Here it puts the new ranker ahead, 1.00 against 0.81, while the pages that answer moved down.',
    },
    {
      name: 'nDCG at k with graded relevance (this lesson)',
      preferWhen: 'Results differ in how well they answer, and several of them are read, so both the grade and the rank count.',
      cost: 'It needs enough judgments to make the comparison fair, and its value depends on the gain, the discount, the k, and the pages the best ranking is made from.',
    },
    {
      name: 'Precision and recall at k',
      preferWhen: 'Everything in the first k is passed on together, as the context of a prompt, so the order inside it matters little and what matters is how much of it is useful.',
      cost: 'A grade has to be cut into relevant or not, and a list with the answer at rank 5 scores the same as one with the answer at rank 1.',
    },
  ],
};
