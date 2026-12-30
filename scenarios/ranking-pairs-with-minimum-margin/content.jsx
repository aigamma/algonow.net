import CodeBlock from '../../src/components/CodeBlock.jsx';
import PairMiningViz from './visuals/PairMiningViz.jsx';
import solutionSource from './python/src/pair_mining/solution.py?raw';
import starterSource from './python/src/pair_mining/starter.py?raw';
import answerSource from './python/src/pair_mining/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every number on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit distills a slow reranker, the teacher, into a fast retriever, the student, by showing the student
        pairs of passages and which of the two the teacher scored higher. What shipped used every pair of passages
        of every query. But the teacher&apos;s scores move by up to 0.03 between two runs, so two passages whose
        scores are 0.02 apart can come out in either order. On those pairs the student was being trained to
        reproduce noise.
      </p>
      <p>
        <strong>The action to practice:</strong> build ranking pairs from teacher scores, with a minimum margin.
        Here is the rule.
      </p>
      <ul>
        <li>For each query, sort its passages by teacher score, highest first.</li>
        <li>Take every pair of passages once, the better one first. The margin of a pair is the difference between its two scores.</li>
        <li>Keep a pair only when its margin is at least the minimum, which has to be wider than the noise in the scores.</li>
      </ul>
      <p>
        <strong>Input.</strong> The teacher&apos;s score for eight passages of two queries, inline, with{' '}
        <code>WOBBLE = 0.03</code> and <code>MIN_MARGIN = 0.10</code>.
      </p>
      <table>
        <thead><tr><th>query</th><th>passages and teacher scores, in the order they were stored</th></tr></thead>
        <tbody>
          <tr><td>q1</td><td>p1 0.55, p2 0.92, p3 0.10, p4 0.90, p5 0.52</td></tr>
          <tr><td>q2</td><td>p6 0.40, p7 0.80, p8 0.38</td></tr>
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
        Change one behavior. The first query has five passages and the second has three, so even with a margin the
        first supplies 8 pairs and the second 2. Write <code>hardest_pairs</code>: it keeps at most{' '}
        <code>per_query</code> pairs for each query, and of the pairs that pass the margin it keeps the ones with
        the smallest margins, because those are the ones a student is most likely to get wrong. The file below is
        the worked solution with a version of that function that keeps every pair and a check at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>ranking_pairs</code> works on any dictionary, including one with a single
        query: <code>ranking_pairs({'{'}query: passages{'}'}, min_margin)</code>. Call it once per query. Sort the
        list it returns by margin, which is the item at position 3 of each pair, with{' '}
        <code>pairs.sort(key=...)</code>, and add the first <code>per_query</code> of them to the result with a
        slice.
      </p>
      <p>
        <strong>Expected result.</strong> With at most 3 pairs for each query, q1 keeps the pairs with margins
        0.35, 0.37, and 0.38, and q2 keeps both of its pairs.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>{'{'}query: passages{'}'}</code> builds a dictionary with one entry, so the worked function does
          the pairing for one query at a time. <code>pairs.sort(key=...)</code> sorts the list in place, where{' '}
          <code>sorted</code> would return a new one. The sort is stable: pairs with equal margins stay in the
          order the worked function produced them. <code>chosen += pairs[:per_query]</code> appends at most that
          many, and fewer when the query has fewer. Note what the limit does and does not do: it evens out the
          queries, 3 and 2 where there were 8 and 2, and it throws away the easy pairs, which is only a good trade
          when the margin has already removed the noisy ones. Without a margin, the hardest pair of each query
          here would be exactly the noisiest. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/pair_mining/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: the teacher\'s scores for eight passages of two queries, ranking_pairs (every pair once, the better passage first, kept when the margin is large enough), and a demonstration that prints all 13 pairs with their margins, which ones the margin leaves out, the counts for each query, the pairs inside the teacher\'s wobble, the rejected call, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/pair_mining/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s scores and ranking_pairs with a hardest_pairs that keeps every pair and a check for it. Prints NOT OK until each query is limited to its hardest few pairs.' },
    { path: 'python/src/pair_mining/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every pair of the lesson against an independent builder that works in exact fractions, the margin, equal scores, the rejected input, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/scores.json', role: 'fixture', language: 'json',
      description: 'The scores, the wobble, and the minimum margin exactly as the lesson files define them, and the limit of the practice variation; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of teacher scores that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of scores; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: there are 13 pairs in all and 10
        with a margin of at least 0.10; every pair that is kept is further apart than two wobbles; and the pair of
        p2 and p4, 0.02 apart, is among all pairs and not among the kept ones. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case.</strong> A negative margin raises a <code>ValueError</code>. A query with one
        passage, or with passages that all score alike, is not an error: it simply contributes no pairs, which is
        worth watching for in a real set.
      </p>
      <p>
        <strong>What shipped, on the same scores.</strong> It trained on all 13 pairs. Three of them are 0.02,
        0.03, and 0.02 apart, inside the 0.06 by which two scores can move against each other. Scoring the
        passages again a thousand times, each score moved by up to 0.03 either way, turns those three pairs around
        208, 99, and 209 times, and never once any of the ten pairs that the margin keeps. In 436 of the thousand
        runs, at least one of the 13 pairs that shipped points the wrong way.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random tables of scores, the pairs equal
        those of an independent builder that walks the unsorted passages with two index loops and compares in
        exact fractions, at four different margins; at a margin of zero every query yields exactly n times n minus
        one, over two, pairs. On three hundred more, a larger margin always keeps a subset in the same order. On
        another three hundred, shuffling the passages in the input changes nothing. And a difference that equals
        the margin on paper, such as 0.5 minus 0.4, is kept although it is a hair under 0.1 in floating point.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: an import, a dictionary of scored passages and two constants, the function
        that builds the pairs, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>An import from the standard library.</strong>{' '}
          <code>from itertools import combinations</code> brings in one function. Nothing has to be installed.
        </li>
        <li>
          <strong>A dictionary of lists of pairs.</strong> <code>SCORES</code> maps each query to its passages,
          and each passage is a tuple of an id and a score. <code>scores.items()</code> hands out a query with its
          list.
        </li>
        <li>
          <strong>Sorting with a tuple key.</strong> The key is the score with a minus sign, so the highest comes
          first, and then the id, which settles equal scores. <code>passage[1]</code> is the score and{' '}
          <code>passage[0]</code> the id.
        </li>
        <li>
          <strong>Every pair once.</strong> <code>combinations(ranked, 2)</code> yields each pair of items exactly
          once, in the order of the list. Because the list is sorted, the first item of every pair is the better
          passage. A pair never appears twice, never in both orders, and never with itself.
        </li>
        <li>
          <strong>Nested unpacking.</strong> Each pair holds two passages, and each passage holds an id and a
          score. <code>for (better, high), (worse, low) in ...</code> takes all four apart in the{' '}
          <code>for</code> line.
        </li>
        <li>
          <strong>Rounding before comparing.</strong> <code>0.5 - 0.4</code> is 0.09999999999999998 in floating
          point, which is below 0.1. <code>round(..., 6)</code> turns it back into 0.1 before the comparison, so a
          difference that equals the margin is kept.
        </li>
        <li>
          <strong>A tuple for each result.</strong> A kept pair is appended as four values: the query, the two
          ids, and the margin.
        </li>
        <li>
          <strong>The demonstration.</strong> The same function is called with a margin of 0.0, which is what
          shipped, and with the minimum. <code>pair in kept</code> asks whether a tuple is in a list, and{' '}
          <code>&quot;&quot; if ... else ...</code> chooses between two strings in one expression.
        </li>
      </ol>
      <p><strong>Trace the pairs of q1.</strong> Sorted by score: p2 0.92, p4 0.90, p1 0.55, p5 0.52, p3 0.10. Each cell is the margin of the row&apos;s passage over the column&apos;s:</p>
      <table>
        <thead><tr><th>better \ worse</th><th>p4</th><th>p1</th><th>p5</th><th>p3</th></tr></thead>
        <tbody>
          <tr><td>p2</td><td>0.02, left out</td><td>0.37</td><td>0.40</td><td>0.82</td></tr>
          <tr><td>p4</td><td></td><td>0.35</td><td>0.38</td><td>0.80</td></tr>
          <tr><td>p1</td><td></td><td></td><td>0.03, left out</td><td>0.45</td></tr>
          <tr><td>p5</td><td></td><td></td><td></td><td>0.42</td></tr>
        </tbody>
      </table>
      <p>
        Ten cells, eight kept. For q2, sorted p7 0.80, p6 0.40, p8 0.38: p7 over p6 is 0.40, p7 over p8 is 0.42,
        and p6 over p8 is 0.02, which is left out.
      </p>
      <p>
        <strong>Why these decisions.</strong> The passages are sorted first so that the order inside every pair
        is decided once, by the scores, and not by how the passages happened to be stored. The margin is set
        above two wobbles because each of the two scores can move, in opposite directions. And what shipped is the
        same function with a margin of zero: the pairing was right, and the missing piece was one number.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> To compare things two at a time, sort them, take the
        combinations, and keep the differences that are larger than the noise. The same pattern builds preference
        pairs from human ratings, or regression checks from benchmark scores. Its limits here: the number of pairs
        grows with the square of the passages, 10 from 5 and 4,950 from 100; a long list supplies most of the
        pairs, which the practice variation evens out; a query whose passages all score alike yields nothing; and
        the wobble has to be measured, by scoring the same passages twice, before a margin can be chosen.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <PairMiningViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The function from the file, run on its own eight passages at a reading pace: a little under half a
          minute in all. Each query has a triangular grid. Its rows are the better passage and its columns the
          worse one, both in order of teacher score: the passages come in the order their scores arrived and
          move into that order, and then head the columns. So there is one cell for every pair and none for a
          pair the other way round. The cells fill in one at a time with the margin of the pair, each growing a
          bar as long as its margin: ten for q1 and three for q2. An amber outline grows around all thirteen,
          which is what shipped trained on. Then three cells turn red: the pairs that are 0.02 and 0.03 apart,
          close enough to swap on another run of the teacher. With the margin, a green tick marks 0.10 on every
          bar; the other ten, whose bars reach past it, are outlined in green, and those three are struck out.
          The last step marks, with an amber dot, the pairs the practice variation keeps, in the order it picks
          them. Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          number comes from the same function run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Every pair (what shipped)',
      preferWhen: 'The teacher\'s scores are exact, or the loss weighs each pair by its margin, so that a pair 0.02 apart counts for almost nothing anyway.',
      cost: 'With a loss that only asks which passage is better, near ties are noise. Here 3 of 13 pairs can swap on another run, and scoring again a thousand times turned them around 516 times.',
    },
    {
      name: 'Pairs with a minimum margin (this lesson)',
      preferWhen: 'The student learns an order from pairs, and the noise in the teacher\'s scores has been measured. If neither score moves by more than the assumed bound, every kept pair still points the same way.',
      cost: 'Real but small preferences are thrown away with the noise, a query whose passages score alike yields no pairs at all, and the margin is one more number to choose.',
    },
    {
      name: 'A few of the hardest pairs for each query (practice)',
      preferWhen: 'Queries have very different numbers of passages, or there are far more pairs than can be trained on. Each query then counts about the same.',
      cost: 'It keeps the pairs nearest to the margin and drops the easy ones, so it leans on the margin being right. Without one, the hardest pair of each query here is the noisiest.',
    },
  ],
};
