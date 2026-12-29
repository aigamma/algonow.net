import CodeBlock from '../../src/components/CodeBlock.jsx';
import ApproximateIndexViz from './visuals/ApproximateIndexViz.jsx';
import solutionSource from './python/src/approximate_index/solution.py?raw';
import starterSource from './python/src/approximate_index/starter.py?raw';
import answerSource from './python/src/approximate_index/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import vectorsFixture from './python/fixtures/vectors.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's help search keeps a vector for every chunk of its knowledge base, and finds
        the chunks whose vectors are nearest to the vector of a question. To be fast, the
        index sorts the chunks into cells around a few centers, and a search measures only
        the cell whose center is nearest to the question: one probe. That shipped as it
        came, and the answers looked fine. But a chunk that lies just across the border of a
        cell is never measured, so some of the nearest chunks were missing from every such
        answer, and nobody had counted how many.
      </p>
      <p>
        <strong>The action to practice:</strong> measure what an approximate index loses.
        The rule fits in three sentences:
      </p>
      <ul>
        <li>An approximate index is measured against exact search on a sample of real questions before it ships: recall is the share of the true neighbors that it finds.</li>
        <li>The number of probes is set to the smallest one that reaches the target.</li>
        <li>The measurement is made again when the index or the data changes.</li>
      </ul>
      <p>
        <strong>Input.</strong> Sixteen chunks, each with its name and a vector of two
        numbers, four centers, five queries, the number of chunks that a search returns,
        and the target. All of it is inline.
      </p>
      <table>
        <thead><tr><th>query</th><th>exact search</th><th>with 1 probe</th><th>found</th></tr></thead>
        <tbody>
          <tr><td>q1</td><td>c7, c1, c6</td><td>c7, c6, c8</td><td>2 of 3: c1 lies across a border</td></tr>
          <tr><td>q2</td><td>c1, c4, c5</td><td>c1, c4, c5</td><td>3 of 3</td></tr>
          <tr><td>q4</td><td>c7, c16, c8</td><td>c16, c15</td><td>1 of 3: its cell holds two chunks</td></tr>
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
        Change one behavior. A cell can hold fewer chunks than a search asks for. The cell
        of query q4 holds two, so with one probe the search gives two names where three were
        asked for, and a caller that takes the third one fails. Change{' '}
        <code>approximate</code> so that it goes on to the next nearest cell while it has
        measured fewer than k chunks, and no further. The file below has the chunks, the
        centers, the queries, the cells, the exact search, <code>approximate</code> as
        shipped, and four checks at the bottom; as shipped it prints <code>NOT OK</code>{' '}
        and stops.
      </p>
      <p>
        <strong>Expected result.</strong> q4 with 1 probe: c7, c16, c8
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop now walks the cells nearest first, and stops as soon as it has searched
          as many as there are probes and has at least k chunks. There are three mistakes to
          look for. Always measuring one more cell costs every search, also the ones that
          had enough. Measuring every cell as soon as one is short turns a small gap into an
          exact search. And a loop that goes on while it has too few chunks, without asking
          whether a cell is left, fails on an index that holds fewer chunks than a search
          asks for. The second line of the output shows what the change is worth here: with
          one probe the recall is 0.73 where it was 0.60, because q4 now gets its three
          neighbors. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/approximate_index/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: sixteen chunks, four centers, and five queries, cells_of (the index), exact, approximate (the cells of the nearest centers only), recall, probes_for (the rule), and a demonstration that prints what one probe finds for every query and the recall with each number of probes. Runs alone.' },
    { path: 'python/src/approximate_index/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same chunks, centers, and queries, approximate as shipped, and four checks. Prints NOT OK until a search goes on to the next cell while it has measured fewer chunks than it was asked for.' },
    { path: 'python/src/approximate_index/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the cells and both searches against ones made another way on seeded indexes, checks that more probes never find less and that every cell searched is exact search, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on a seeded index of 1,500 vectors is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/vectors.json', role: 'fixture', language: 'json', source: vectorsFixture,
      description: 'The chunks, the centers, the queries, the number of chunks a search returns, and the target exactly as the files define them; the animation runs its searches on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        four cells hold 5, 5, 4, and 2 chunks; that exact search gives the nearest chunk
        first; that as shipped the index misses the target; that with one probe c1 is
        missed, across the border; that two probes reach the target; and that with every
        cell searched the search is exact. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an answer that looks like an answer. The search
        returns three chunks, quickly and without an error. One of them is not among the
        three nearest, and nothing in the answer says so. Only a comparison with exact
        search shows it.
      </p>
      <p>
        <strong>What shipped, on the same queries.</strong> As shipped, with 1 probe, the
        recall is 0.60, for 4.2 of 16 chunks measured. With the rule, 2 probes reach the
        target: 0.93, for 8.0 chunks.
      </p>
      <p>
        <strong>How it was checked.</strong> The cells and both searches are compared with
        ones made another way on seeded indexes. The measurement uses a seeded index of
        1,500 vectors of 8 numbers in 40 cells, with 200 queries and the 10 nearest vectors
        of each. That index is made up. With 1 probe the recall is 0.47: all ten neighbors
        are found for 2 of 200 queries, with 2.9 percent of the vectors measured. With 6
        probes it is 0.96, for 15.4 percent, and with 16 probes every neighbor is found, for
        39 percent. So the rule chooses 6 probes for a target of 0.95, at 6.5 times less
        work than exact search. The loss is not even: the quarter of the queries that lie
        deepest in their cell get 0.65 with one probe, and the quarter nearest to a border
        0.35. Fifty queries are enough to see it: four samples of 50 put the recall with 6
        probes between 0.944 and 0.960. The limits are measured too. The more neighbors a
        search asks for, the more it loses: one probe finds the nearest vector for 61.5
        percent of the queries, and 42.6 percent of the 20 nearest. And the measurement
        goes stale. After 750 vectors of a new kind were added to the old cells, 6 probes
        found 0.91 of the neighbors of queries about them, and measured 406 vectors where
        they had measured 231. With centers found again, they found 0.98 and measured 336.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the chunks, the centers, the queries,{' '}
        <code>cells_of</code>, <code>exact</code>, <code>approximate</code>,{' '}
        <code>recall</code>, <code>probes_for</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A pair of a name and a tuple.</strong> <code>("c1", (4.1, 3.1))</code>,
          taken apart with <code>for name, vector in chunks</code>.
        </li>
        <li>
          <strong>math.dist.</strong> The distance between two points, however many numbers
          each has.
        </li>
        <li>
          <strong>A list of empty lists.</strong> One for every center, and{' '}
          <code>cells[best].append(...)</code> puts a chunk into its cell.
        </li>
        <li>
          <strong>The best so far in a loop.</strong> <code>best = 0</code>, and a nearer
          center takes its place.
        </li>
        <li>
          <strong>Pairs that sort by themselves.</strong> A list of{' '}
          <code>(distance, name)</code> sorts by distance, and <code>[:k]</code> takes the
          first k. A slice past the end gives what there is.
        </li>
        <li>
          <strong>One list added to another.</strong>{' '}
          <code>candidates = candidates + cells[place]</code>.
        </li>
        <li>
          <strong>What two sets share.</strong> <code>set(got) &amp; set(truth)</code>, and
          its length is the number of neighbors found.
        </li>
        <li>
          <strong>Two values from one function.</strong> <code>recall</code> returns the
          share and the work, and <code>recall(...)[0]</code> is the share alone.
        </li>
        <li>
          <strong>A return from inside a loop.</strong> <code>probes_for</code> tries 1, 2,
          3, and returns the first number that is enough.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace query q1</strong> with one probe.</p>
      <table>
        <thead><tr><th>step</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>the centers, nearest first</td><td>the second (2.91 away), the first (3.62), the third (4.39), the fourth (5.05)</td></tr>
          <tr><td>one probe: the second cell</td><td>c6, c7, c8, c9, c10</td></tr>
          <tr><td>their distances, sorted</td><td>c7 2.12, c6 2.24, c8 3.51, c10 3.58, c9 4.26</td></tr>
          <tr><td>the 3 nearest of the 5</td><td>c7, c6, c8</td></tr>
          <tr><td>exact search over all 16</td><td>c7 2.12, c1 2.16, c6 2.24</td></tr>
          <tr><td>what the two share</td><td>c7 and c6: 2 of 3</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Recall against exact search, because exact
        search is the truth that the index stands for, and it needs no labels: the index is
        its own answer key. A sample of real questions, because the loss depends on where
        the questions fall. The smallest number of probes that reaches the target, because
        every probe is paid for on every search. And what shipped stays in the file,
        because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever answers faster by looking at
        less is measured against the slow thing it stands for. The limits: recall against
        exact search says nothing about whether the nearest chunks answer the question, and
        that takes labeled questions. Exact search over everything is slow, which is why it
        runs on a sample. The index here is the simplest kind; other kinds have other
        knobs, and the same measurement. And the number of probes that was right for one
        index is not right for the next.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ApproximateIndexViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. On the left, a dot is a chunk at the place of its vector, a
          cross is a center, and dotted lines are the borders of the four cells. For query
          q1, thin lines go to every chunk that a search measures, and thick ones to the
          chunks it returns; a circle stands around each of the three true neighbors. Exact
          search measures all sixteen. The search as shipped measures the five of one cell:
          one circled chunk, just across a border, gets no line, and a chunk that is further
          away gets one. With two probes the second cell is measured too, and all three
          circled chunks are reached. On the right, a table gives the same for the five
          queries, and bars give the recall with each number of probes against the target.
          Lines at the bottom give both results and the result of the practice variation. In
          motion, the frame of the plane closes in and its dots grow, the lines of each
          search grow out of its query, the circles close in on the true neighbors, the rows
          of the table rise in one after another, the bars grow, a red ring closes on the
          name of the true neighbor that one probe misses and a green one once two probes
          find it, red rings close on the counts under three, and every text rises in. Step
          through with the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every result comes
          from the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One probe, as the index came (what shipped)',
      preferWhen: 'Never without measuring: it may be enough, and nobody knows.',
      cost: 'On the seeded index a recall of 0.47: all ten neighbors were found for 2 of 200 queries.',
    },
    {
      name: 'The smallest number of probes that reaches a target recall (this lesson)',
      preferWhen: 'The index is too large for exact search on every query, and a sample of real queries is at hand.',
      cost: 'An exact search for every sampled query, for every new index. Here 6 probes reached 0.96 at 15.4 percent of the work of exact search.',
    },
    {
      name: 'Exact search on every query',
      preferWhen: 'The index is small, or the search can wait: nothing is lost, and there is no knob to set.',
      cost: 'Work that grows with every chunk: 1,500 vectors measured for each query, where 6 probes measured 231.',
    },
  ],
};
