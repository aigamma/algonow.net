import CodeBlock from '../../src/components/CodeBlock.jsx';
import WideRerankViz from './visuals/WideRerankViz.jsx';
import solutionSource from './python/src/wide_rerank/solution.py?raw';
import starterSource from './python/src/wide_rerank/starter.py?raw';
import answerSource from './python/src/wide_rerank/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import chunksFixture from './python/fixtures/chunks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s help search scores every chunk of the documentation with a fast count of
        shared words, and hands the best five to the model. A slower scorer, a model that reads
        the question and a chunk together, judges far better, but it is too slow to read every
        chunk. So the answer was often not among the five: it used other words than the question.
      </p>
      <p>
        <strong>The action to practice:</strong> rerank a wider set of candidates. The rule fits
        in three sentences:
      </p>
      <ul>
        <li>A fast scorer orders all the chunks and passes on a wide set, several times as many as the model will get.</li>
        <li>A slow scorer reads only that set, and its best few go to the model.</li>
        <li>What the first stage does not pass on cannot be found, so the share of the answers that it passes on is measured on its own.</li>
      </ul>
      <p>
        <strong>Input.</strong> Sixteen chunks, four queries with the chunk that answers each, and
        the scores of the slow scorer, which is a stand-in that looks them up. All of it is
        inline.
      </p>
      <table>
        <thead><tr><th>query</th><th>its answer</th><th>place with the fast scorer</th></tr></thead>
        <tbody>
          <tr><td>reset password</td><td>c02</td><td>2</td></tr>
          <tr><td>cancel subscription refund</td><td>c13</td><td>8</td></tr>
          <tr><td>export notes pdf</td><td>c14</td><td>16</td></tr>
          <tr><td>sync devices</td><td>c15</td><td>1</td></tr>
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
        Change one behavior. One query of the worked example is not helped by the rerank: its
        answer stands in place 16 with the fast scorer, so it is not among the ten that the slow
        scorer reads. No second stage can find what the first stage does not pass on. The team
        wants that number before it tunes anything: the share of the queries whose answer is among
        the first <code>wide</code> chunks of the fast scorer. As the practice file is written,{' '}
        <code>first_stage_recall</code> measures nothing and returns 0.0. Change it so that it
        returns that share, and 0.0 when there are no queries. The file below has the chunks, the
        queries, the functions of the worked example, <code>first_stage_recall</code> as shipped,
        and four checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>best(query, ids, cheap, wide)</code> is the list that the
        first stage passes on, and <code>in</code> asks whether the answer is in it.
      </p>
      <p>
        <strong>Expected result.</strong> The first stage passes on 2 of 4 answers at a width of
        5, 3 of 4 at 10, and 4 of 4 at 16, and the rerank keeps every one of them.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A guard, a count, and a division. For each query the list of the first stage is asked
          whether it holds the answer. There are three mistakes to look for: asking the rerank and
          not the first stage, which differ as soon as the slow scorer drops a chunk; forgetting
          the width; and a share of one for no queries. The number is a ceiling. Here the rerank
          reaches it at every width, which says where to work: a better slow scorer would change
          nothing, and a wider or a better first stage would. In the measurement below the same
          holds for 200 queries. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/wide_rerank/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: sixteen chunks, four queries, the scores of a slow scorer, cheap (the fast scorer: shared words), slow (a stand-in that looks its answer up), best (the ids that a scorer rates highest), retrieve_shipped (what shipped: the best five of the fast scorer), rerank (the best five of the second scorer among the best ten of the first, and the number of reads), and a demonstration for four queries and three widths. Runs alone.' },
    { path: 'python/src/wide_rerank/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the chunks, the queries, the functions of the worked example, first_stage_recall as shipped, and four checks. Prints NOT OK until it returns the share of the answers that the first stage passes on.' },
    { path: 'python/src/wide_rerank/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the two scorers, the order that best keeps for equal scores, what shipped, and every rerank against one written another way, which takes the best chunk again and again, the limits of the rerank, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/chunks.json', role: 'fixture', language: 'json', source: chunksFixture,
      description: 'The sixteen chunks, the four queries, and the scores of the slow scorer exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: as shipped, the
        five chunks for cancel subscription refund are c06 to c10, without the answer; reranked
        from ten, c13 is first and ten chunks are read; the answer to export notes pdf is not
        among the five at a width of ten, and is first when all sixteen are read; and with one
        scorer in both places the result is what shipped. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is an answer in other words than the question. c13 says
        that money comes back after you cancel, and the query says refund and subscription. It
        shares one word with the query, as five other chunks do, and two chunks share two. So it
        stands in place 8, and five go to the model.
      </p>
      <p>
        <strong>What shipped, on the same queries.</strong> The answers of 2 of 4 queries are
        among the five. Reranked from ten: 3 of 4, for 40 reads of the slow scorer. Reranked from
        all sixteen: 4 of 4, for 64 reads.
      </p>
      <p>
        <strong>How it was checked.</strong> Every list is compared with one from a rerank
        written another way, which takes the best chunk again and again in place of sorting. Then
        seeded scores for 200 queries and 1,000 chunks, in which the fast scorer sees the answer
        through a lot of noise and the slow scorer through little. As shipped, 41 of the 200
        answers are among the five, 20.5 percent: with the fast scorer, the answer of the middle
        query stands in place 29. With the rerank it is 61 at a width of 10, 78 at 20, 124 at 50,
        150 at 100, 175 at 200, and all 200 when the slow scorer reads all 1,000 chunks. At every
        width the rerank keeps exactly the answers that the first stage passes on. The price is
        reads: a width of 100 means 100 reads for each query, for 75 percent of the answers.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the chunks, the queries, the table of the slow scorer, two
        scorers, <code>best</code>, what shipped, the rerank, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary from a list of pairs.</strong> <code>dict(CHUNKS)</code> gives the
          text of a chunk by its id.
        </li>
        <li>
          <strong>get with a default.</strong> <code>SLOW[query].get(chunk, FLOOR)</code> looks a
          score up, and gives the floor for a chunk that is not in the table.
        </li>
        <li>
          <strong>A function handed over as a value.</strong> In{' '}
          <code>best(query, ids, cheap, 5)</code> the name <code>cheap</code> stands without
          brackets: the function itself is passed on, to be called later.
        </li>
        <li>
          <strong>sorted with a key.</strong>{' '}
          <code>{'key=lambda one: -score(query, one)'}</code> asks the scorer once for each id,
          and the minus puts the highest first.
        </li>
        <li>
          <strong>A sort keeps equal items in order.</strong> Two ids with one score stay as they
          came in, so the order of the first stage decides between them in the second.
        </li>
        <li>
          <strong>A slice for the first few.</strong> <code>[:count]</code> takes the first{' '}
          <code>count</code> items, and all of them when there are fewer.
        </li>
        <li>
          <strong>Two results.</strong> <code>rerank</code> returns the list and the number of
          chunks that were read, and <code>kept, reads = rerank(...)</code> takes both.
        </li>
        <li>
          <strong>index.</strong> <code>ids.index(chunk) + 1</code> is the place of a chunk,
          counted from one.
        </li>
        <li>
          <strong>None for not there.</strong> <code>place</code> gives <code>None</code> for a
          chunk that is missing, and <code>found</code> turns that into a word for the table.
        </li>
        <li>
          <strong>A loop over widths.</strong> The last table runs the same four queries at three
          widths, and adds up the hits and the reads.
        </li>
      </ol>
      <p><strong>Trace one query</strong> through both stages: cancel subscription refund.</p>
      <table>
        <thead><tr><th>stage</th><th>chunks, in order</th></tr></thead>
        <tbody>
          <tr><td>the fast scorer, first ten</td><td>c06 c07 c08 c09 c10 c11 c12 c13 c01 c02</td></tr>
          <tr><td>as shipped, five of them</td><td>c06 c07 c08 c09 c10</td></tr>
          <tr><td>the slow scorer on the ten</td><td>0.70 0.74 0.45 0.25 0.06 0.30 0.12 0.93 0.05 0.05</td></tr>
          <tr><td>kept after the rerank</td><td>c13 c07 c06 c08 c11</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> There are two scorers because of what a read costs:
        the fast one can look at everything, and the slow one is right. The functions take the
        scorers as values, so the same few lines serve any pair of scorers. The order of the
        first stage breaks a tie in the second for nothing, because the sort keeps equal items in
        place. <code>rerank</code> returns the number of reads, because the cost belongs to the
        answer. And <code>retrieve_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Let a cheap judge choose who is heard by an
        expensive one. The limits: the first stage is a ceiling, which is the practice variation.
        The rerank is only as right as its scorer, and it can lose a chunk that the fast scorer
        had among its five. Every candidate is a read, on every query, and the reads add up to
        waiting time and to a bill. The slow scorer here looks its scores up, and a real one is a
        model that has to be called. And the right width is found on queries with known answers,
        and it moves when the documents change.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <WideRerankViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on one of their own queries at a reading pace: about
          thirty-one seconds in all. The sixteen chunks stand in the order of the fast scorer,
          each with the number of words that it shares with the query, and the chunk that answers
          the query stands on a band, in place eight. A red line is drawn after the fifth chunk:
          the cut as shipped. A white line is drawn after the tenth: the slow scorer reads what
          stands above it. Then the scores of the slow scorer are written beside those ten, and
          the five that it rates highest get their new place, the answer first. Lines at the
          bottom give the count for all four queries each way, and the last step gives the result
          of the practice variation. In motion, each cut grows from the left and a ring closes on
          the answer: red when the cut as shipped leaves it out, white when the wider cut takes it
          in; a green ring then closes on the highest slow score. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The best five of the fast scorer (what shipped)',
      preferWhen: 'The fast scorer is good enough for the questions that come, or there is no time for a second look.',
      cost: 'An answer in other words is ranked low: 41 of 200 answers were among the five in the measurement.',
    },
    {
      name: 'A wide set from the fast scorer, reranked by the slow one (this lesson)',
      preferWhen: 'A better scorer exists, and it is too slow to read everything.',
      cost: 'Every candidate is a read on every query, 100 of them for 150 of 200 answers, and the first stage is a ceiling that no rerank lifts.',
    },
    {
      name: 'The slow scorer on every chunk',
      preferWhen: 'Never for a large collection. It is the right choice only when there are a few hundred chunks.',
      cost: '1,000 reads for each query in the measurement, where 200 reads had found 175 of the 200 answers.',
    },
  ],
};
