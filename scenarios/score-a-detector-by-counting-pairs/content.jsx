import CodeBlock from '../../src/components/CodeBlock.jsx';
import CountPairsViz from './visuals/CountPairsViz.jsx';
import solutionSource from './python/src/count_pairs/solution.py?raw';
import starterSource from './python/src/count_pairs/starter.py?raw';
import answerSource from './python/src/count_pairs/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import ticketsFixture from './python/fixtures/tickets.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit scores every support ticket for urgency, and pages a person for a ticket
        whose score reaches a threshold. Two versions of the detector were compared on
        labeled tickets at the threshold 0.50, by how many tickets each got right, and
        version A shipped. But the scores of version B are simply lower. It flags
        nothing at 0.50, and at 0.30 it is better than A is at any threshold. The
        comparison had measured where the scores sit, and not how well they tell urgent
        tickets from the rest.
      </p>
      <p>
        <strong>The action to practice:</strong> score a detector by the pairs it orders
        rightly. The rule fits in three sentences:
      </p>
      <ul>
        <li>Take every pair of one urgent ticket and one that is not.</li>
        <li>Count the pairs in which the urgent one has the higher score, and count a tie as half.</li>
        <li>The share of such pairs is 1 for a perfect order and about one half for a coin, whatever the threshold and whatever the size of the scores. It is known as the AUC.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve labeled tickets, four of them urgent, each with
        the score of version A and the score of version B. The twelve were made up to
        show the difference. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>right at 0.50</th><th>pairs in the right order</th><th>right at its own best threshold</th></tr></thead>
        <tbody>
          <tr><td>version A</td><td>10 of 12</td><td>26.5 of 32, or 0.83</td><td>10 of 12, at 0.55</td></tr>
          <tr><td>version B</td><td>8 of 12</td><td>31 of 32, or 0.97</td><td>11 of 12, at 0.30</td></tr>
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
        Change one behavior. Orbit's tickets come in two queues, and each queue has its
        own list, which is worked from the top. So a score is only ever compared with
        the scores of the same queue. As the practice file is written,{' '}
        <code>ordered</code> counts every pair of an urgent ticket and one that is not,
        also when the two are in different queues. The tickets of the billing queue
        score higher as a group, and more of them are urgent. So the pairs across the
        queues are nearly all in the right order, and they say nothing about either
        list. Change <code>ordered</code> so that it counts only pairs of two tickets
        from the same queue. The file below has twelve tickets in two queues,{' '}
        <code>ordered</code> as shipped, and two checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> within a queue: 8.0 of 12 pairs in the right order, 0.67
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line in the inner loop passes over a pair of two queues, before the pair
          is counted. There are two mistakes to look for. One is to pass over the pair
          after it was counted, which leaves the total at 32. The other is to lose the
          tie on the way. In the seeded measurement, tickets in three queues gave 0.80
          over every pair and 0.66 inside a queue, and no queue was above 0.68.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/count_pairs/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twelve tickets and the scores of two versions. Runs alone.' },
    { path: 'python/src/count_pairs/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until only pairs inside a queue are counted.' },
    { path: 'python/src/count_pairs/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twelve tickets and on small inputs made for one purpose each, and checks the practice variation with two wrong versions of it. The same functions on 2,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The twelve tickets with both scores as the files define them, and the tickets of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that at
        0.50 version A looks better; that by pairs version B orders the tickets better;
        the two counts of pairs, with one tie as a half; that at its own best threshold
        version B gets more tickets right; that at 0.50 version B flags nothing; and
        that one score for every ticket gives one half. Run your copy and compare its
        output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a fair test: the same tickets, the
        same threshold, one number for each version. But a threshold belongs to how a
        detector is used, and the number at 0.50 mostly says where the scores of a
        version sit.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> At 0.50: version A 10 of 12
        right, version B 8 of 12. By pairs: version A 0.83, version B 0.97.
      </p>
      <p>
        <strong>How it was checked.</strong> The count of pairs is compared with one made
        from ranks. The measurement uses 2,000 seeded tickets, 711 of them urgent, and
        two seeded detectors. Both see the same signal through noise. Detector A has
        more noise, and its scores are spread around one half; detector B has less
        noise, and every one of its scores is multiplied by 0.55. All of it is made up.
        At 0.50 detector A was right for 1,489 tickets and detector B for 1,291, two
        more than a detector that flags nothing. By pairs A had 0.82 and B 0.96. With
        each threshold chosen on the first 1,000 tickets and used on the other 1,000, B
        was right for 893 and A for 735. Squaring every score of A left its pairs as
        they were, and changed its count at 0.50 from 1,489 to 1,510. Scores drawn by
        chance gave between 0.49 and 0.51 in six runs. The limits were measured as well. On 40 tickets the share of pairs of detector B lay between
        0.90 and 1.00 in 9 samples of 10. And with 1 urgent ticket in 100 its share of
        pairs was 0.98, while to catch 8 urgent tickets in 10 it flagged 1,442 tickets,
        of which 160 were urgent.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the threshold, the tickets, <code>scored</code>,{' '}
        <code>right_at</code>, <code>ordered</code>, <code>auc</code>,{' '}
        <code>best_threshold</code>, <code>strip</code>, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A part of a tuple by its place.</strong> <code>ticket[1]</code> is the
          label, and <code>ticket[column]</code> the score of one version.
        </li>
        <li>
          <strong>Two truth values compared.</strong>{' '}
          <code>{'(score >= threshold) == urgent'}</code> is true when the flag and the
          label agree.
        </li>
        <li>
          <strong>Two lists filled in one loop.</strong> The urgent scores go into one,
          the others into the second.
        </li>
        <li>
          <strong>A loop inside a loop.</strong> Every urgent score meets every other
          score once: that is every pair.
        </li>
        <li>
          <strong>if and elif.</strong> A pair counts 1 when the urgent score is higher,
          and a half when the two are equal.
        </li>
        <li>
          <strong>Two results from one function.</strong> <code>ordered</code> returns
          the count and the number of pairs, and the caller takes them apart.
        </li>
        <li>
          <strong>A guard before a division.</strong> With no pair,{' '}
          <code>auc</code> raises <code>ValueError</code>.
        </li>
        <li>
          <strong>sorted and set.</strong> <code>sorted(set(scores))</code> is every
          score once, the lowest first.
        </li>
        <li>
          <strong>A best so far.</strong> <code>best, most = threshold, right</code>{' '}
          keeps a threshold with its count.
        </li>
        <li>
          <strong>A text built piece by piece, and assert with a message.</strong> Six
          facts are checked before <code>OK</code>.
        </li>
      </ol>
      <p><strong>Trace t04</strong>, an urgent ticket with a score of 0.30 under version A, against the eight tickets that are not urgent.</p>
      <table>
        <thead><tr><th>the other ticket</th><th>its score</th><th>the pair counts</th></tr></thead>
        <tbody>
          <tr><td>t05, t06, t07, t08</td><td>0.60, 0.45, 0.40, 0.35</td><td>0 each: the urgent ticket is lower</td></tr>
          <tr><td>t09</td><td>0.30</td><td>a half: a tie</td></tr>
          <tr><td>t10, t11, t12</td><td>0.20, 0.20, 0.10</td><td>1 each</td></tr>
        </tbody>
      </table>
      <p>
        That is 3.5 of 8. The other three urgent tickets give 8, 8, and 7, which makes
        26.5 of 32.
      </p>
      <p>
        <strong>Why these decisions.</strong> A tie counts as half, so that one score
        for every ticket gives one half, and neither 1 nor 0. Two urgent tickets are no
        pair, because their order says nothing about telling the two kinds apart. With
        no pair there is an error and not a number. The number of pairs is returned
        beside the count, so that the size of the test stays in view. And the best
        threshold is shown only to make one point: it is chosen and scored on the same
        twelve tickets, which is too kind to both versions.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Compare detectors by how they
        order, and choose a threshold afterwards, for how the detector is used. The
        limits: the share of pairs cannot see where the scores sit, so whether a score
        of 0.8 means eight in ten needs its own check. It weighs every pair alike,
        though often only the top of the list matters. When urgent tickets are rare, a
        high share still goes with many false alarms. On a small set it moves a lot.
        And two loops compare every urgent ticket with every other one, which is slow
        for very many tickets: then sort once and work with ranks.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CountPairsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each version has a line from the score 0 to the score 1,
          with the urgent tickets over it and the others under it, and a bar at the
          threshold. At 0.50 version A has two tickets wrong, in red, and version B four.
          Then a grid fills for each version, one cell for every pair: green when the
          urgent ticket is higher, red when it is lower, and half of each for a tie. Then
          each bar moves to the threshold that suits its version best. Two lines of text
          give the order of the tickets, and a last line the practice variation. In
          motion, each ticket fades and rises in after the one before it, the lines grow
          from their left and the bars down from their top, each cell of the pairs fades
          and rises in, the bars ease toward the thresholds that suit them, rings close
          on the tickets that the threshold of 0.50 gets wrong, on the share of the
          pairs, and on what each version gets right at its own threshold, and every text
          rises in. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or
          stop it. Every result comes from the same functions in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Count what one threshold gets right (what shipped)',
      preferWhen: 'The threshold is fixed by how the detector is used, and the scores of both versions are known to sit where it expects them.',
      cost: 'It measures where the scores sit: in the measurement the detector that orders worse was right for 198 more tickets at 0.50, and squaring every score changed the count.',
    },
    {
      name: 'The share of pairs in the right order, the AUC (this lesson)',
      preferWhen: 'Two detectors are compared before a threshold is chosen, or their scores are on different scales.',
      cost: 'It says nothing about false alarms when urgent tickets are rare, nothing about where the scores sit, and on 40 tickets it moved by a tenth.',
    },
    {
      name: 'The share of the flagged tickets that are urgent, at the threshold that catches a set share of the urgent ones',
      preferWhen: 'Urgent tickets are rare, and every alarm costs the time of a person.',
      cost: 'It looks at one point of the order, and it changes with how many tickets are urgent: the same detector gave 0.88 with 35 urgent tickets in 100, and 0.11 with 1 in 100.',
    },
  ],
};
