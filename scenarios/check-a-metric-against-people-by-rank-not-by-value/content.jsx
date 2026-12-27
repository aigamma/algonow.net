import CodeBlock from '../../src/components/CodeBlock.jsx';
import RankAgreementViz from './visuals/RankAgreementViz.jsx';
import solutionSource from './python/src/rank_agreement/solution.py?raw';
import starterSource from './python/src/rank_agreement/starter.py?raw';
import answerSource from './python/src/rank_agreement/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import scoresFixture from './python/fixtures/scores.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit scores summaries of support conversations with an automatic metric, from 0 to
        100. Before the metric was used to choose between prompts, twelve summaries were also
        rated by three people, and the two were compared. The comparison that shipped was the
        correlation of the values: 0.82, and the metric was trusted. But one of the twelve was
        an empty summary, which the metric and the people both put at the very bottom. That
        one summary carried the whole number: without it the correlation is -0.10.
      </p>
      <p>
        <strong>The action to practice:</strong> check a metric against people by rank, not by
        value. The rule fits in three sentences:
      </p>
      <ul>
        <li>Each value is replaced by its rank: 1 for the smallest.</li>
        <li>Equal values share the mean of the ranks that they take up.</li>
        <li>The ranks are correlated, and not the values: a rank says where a summary stands, and not how far away it lies.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twelve summaries, each with the score of the metric and the
        points of three raters added, from 3 to 15. All of it is inline.
      </p>
      <table>
        <thead><tr><th>the same summaries, two ways</th><th>all twelve</th><th>without the empty one</th></tr></thead>
        <tbody>
          <tr><td>as shipped: the correlation of the values</td><td>0.82</td><td>-0.10</td></tr>
          <tr><td>by the rule: the correlation of the ranks</td><td>0.10</td><td>-0.18</td></tr>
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
        Change one behavior. How much does a result hang on one summary? Leave each summary
        out in turn, measure again, and look at the lowest result. As the practice file is
        written, <code>lowest</code> measures once, with every summary in. Change it so that
        it leaves out one summary after another, from both lists, and returns the lowest
        result with the place of the summary that was left out. A result of{' '}
        <code>None</code>, from a list that no longer varies, is passed over. The file below
        has the scores, the functions of the worked example, <code>lowest</code> as shipped,
        and three checks at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> The correlation of the values falls from 0.82 to
        -0.10 without s12.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two slices joined by a plus leave one item out, and the same is done to both lists,
          so that the pairs still belong together. There are three mistakes to look for.
          Leaving out only the last summary finds the empty one in the lesson, and misses it
          wherever else it stands. Leaving a summary out of one list only pairs every score
          with the points of another summary. And a comparison with <code>None</code>, for a
          list that no longer varies, ends in an error unless it is asked for first. Over
          1,000 seeded sets with one empty summary, the correlation of the values falls by
          0.5 or more in 797 when one summary is left out, always the empty one; the
          correlation of the ranks never falls by more than 0.45. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/rank_agreement/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve summaries with a score and the points of three raters, correlation (what shipped, on the values), ranks (equal values share a rank), by_rank (the rule), and a demonstration that prints both ranks of each summary and both correlations. Runs alone.' },
    { path: 'python/src/rank_agreement/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the same scores and functions, lowest as shipped, and three checks. Prints NOT OK until each summary is left out in turn.' },
    { path: 'python/src/rank_agreement/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every rank against one made from its definition and every correlation against Python\'s statistics module, for the lesson and for 400 seeded pairs of lists, shows that one summary far out moves the values and not the ranks, checks the limits of the rule and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement on seeded sets of summaries is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/scores.json', role: 'fixture', language: 'json', source: scoresFixture,
      description: 'The twelve summaries with their score and their points exactly as solution.py defines them; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the ranks of
        three values; that two equal values share a rank; that a rising straight line has a
        correlation of 1, and a rising curve less; that by rank a curve is a line; that a list
        that does not vary gives <code>None</code>; and the two numbers of the lesson, 0.82
        and 0.10. Run your copy and compare its output with the expected output above; they
        must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is one output far from the others. It stretches both
        scales at once, and the correlation of the values takes the stretch for agreement.
      </p>
      <p>
        <strong>What shipped, on the same summaries.</strong> As shipped the correlation of
        the values is 0.82. By the rule the correlation of the ranks is 0.10: the metric says
        next to nothing about what people think of the eleven summaries that are not empty.
      </p>
      <p>
        <strong>How it was checked.</strong> Every rank is compared with one made from its
        definition, and every correlation with the one of Python's own statistics module, for
        the lesson and for 400 seeded pairs of lists. The measurement is seeded worlds of
        1,000 sets of twelve summaries each, in which the relation between the metric and the
        quality is known. Their noise is made up. Where the metric has nothing to do with the
        quality and one summary of the twelve is empty, the correlation of the values is 0.72
        on average and at least 0.5 in 978 sets; that of the ranks is 0.24 on average and at
        least 0.5 in 156. Where the metric does follow the quality, the ranks lose little:
        0.78 against 0.80 for a straight line, and 0.83 against 0.80 for a curve. The limits
        are measured too. Twelve summaries are few: with nothing broken and no relation at
        all, the correlation of the ranks still reaches 0.5 by luck in 47 of 1,000 sets, and
        with 50 summaries in none. And the ranks are not free of the empty summary: it stands
        at rank 1 both ways and lifts the result from 0 to 0.24 on average.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the scores, <code>mean</code>,{' '}
        <code>correlation</code>, <code>ranks</code>, <code>by_rank</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of pairs.</strong> <code>SCORES</code> maps a summary to its
          score and its points, and{' '}
          <code>for summary, (score, points) in SCORES.items()</code> takes the pair apart in
          the line of the loop.
        </li>
        <li>
          <strong>Three running sums in one loop.</strong> <code>zip(xs, ys)</code> gives the
          two values of each summary together, and each round adds to three names.
        </li>
        <li>
          <strong>A power and a square root.</strong> <code>** 2</code> squares a distance,
          and <code>math.sqrt</code> takes the root of a product.
        </li>
        <li>
          <strong>A guard that returns None.</strong> A list that does not vary has no
          correlation with anything, and the function says so before it divides by zero.
        </li>
        <li>
          <strong>enumerate, and a list of pairs that is sorted.</strong> Each value is put
          into a pair with its place; tuples sort by their first part, so the pairs come out
          in the order of the values, and each still knows where it came from.
        </li>
        <li>
          <strong>A list of a given length.</strong> <code>[0.0] * len(values)</code> makes
          room for every rank, and <code>out[place] = shared</code> fills it in by place.
        </li>
        <li>
          <strong>A while loop inside a while loop.</strong> <code>start</code> stands at the
          first of a run of equal values, and <code>end</code> walks to the first value that
          differs.
        </li>
        <li>
          <strong>A slice.</strong> <code>order[start:end]</code> is the run of equal values,
          and all of them get the same rank.
        </li>
        <li>
          <strong>A function made of two.</strong> <code>by_rank</code> is{' '}
          <code>correlation</code> of the <code>ranks</code> of both lists.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the ranks</strong> of the points of the people, from the lowest.</p>
      <table>
        <thead><tr><th>points</th><th>summaries</th><th>ranks that they take up</th><th>rank of each</th></tr></thead>
        <tbody>
          <tr><td>3</td><td>s12</td><td>1</td><td>1.0</td></tr>
          <tr><td>10 and 11</td><td>s10, then s01</td><td>2, then 3</td><td>2.0, then 3.0</td></tr>
          <tr><td>12</td><td>s02, s04, s08, s09, s11</td><td>4 to 8</td><td>6.0</td></tr>
          <tr><td>13</td><td>s03, s06, s07</td><td>9 to 11</td><td>10.0</td></tr>
          <tr><td>14</td><td>s05</td><td>12</td><td>12.0</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> Equal values share the mean of their ranks, so
        that no summary gains from the order in which equal values happen to be written, and
        the ranks add up to the same sum with ties or without. A list that does not vary
        gives <code>None</code> and not 0: nothing to compare is not the same as no relation.
        The correlation is written once and used for both, so that the two numbers differ in
        what goes in and in nothing else. And the correlation of the values stays in the
        file, because it is what shipped. Python's own <code>statistics</code> module has
        both, as <code>correlation</code> and, from Python 3.12, with{' '}
        <code>method="ranked"</code>; the lesson writes them out so that every step can be
        seen, and the tests compare with the module.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before a number is used to choose,
        check that it agrees with the judgment it stands for, in a way that one odd case
        cannot carry. The limits: a rank does not say how far apart two summaries lie. Twelve
        summaries are few, and a result of 0.5 can be luck. People give few different marks,
        so many summaries tie. And an agreement on these summaries says nothing about another
        kind of text.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RankAgreementViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own scores at a reading pace: about
          thirty-one seconds in all. At the left the twelve summaries come in as dots at their
          values: the score of the metric across, and the points of the raters up. Eleven
          form a cloud, and the empty one lies far out. A red line that fits the dots best is
          drawn, with the correlation that shipped. Then every dot moves to the picture at
          the right, to the place of its two ranks, and the empty summary is one step from
          its neighbors. Rings mark the summaries that share a rank. A green line that fits
          the ranks best is drawn, nearly level, with the correlation of the rule. Lines at
          the bottom give both results and the result of the practice variation, with an
          amber ring around the summary that is left out. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same rules run in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The correlation of the values (what shipped)',
      preferWhen: 'Both scales are even, so that a step means the same everywhere, and no output lies far from the others.',
      cost: 'One output far out carries it: with one empty summary among twelve, a metric that had nothing to do with the quality reached 0.5 or more in 978 of 1,000 seeded sets.',
    },
    {
      name: 'The correlation of the ranks (this lesson)',
      preferWhen: 'The order is what matters: the metric will be used to say which of two outputs is the better one.',
      cost: 'It does not see how far apart two outputs lie, and twelve are few: by luck alone it reached 0.5 or more in 47 of 1,000 sets of unrelated numbers, and in 156 with one empty summary.',
    },
    {
      name: 'The share of pairs that both put in the same order',
      preferWhen: 'The number has to be said in plain words: of 100 pairs of outputs, the metric orders so many as people do.',
      cost: 'A pair that ties in either list says nothing, about 11 of the 66 pairs of twelve summaries in the seeded sets, and 50 in 100 is no agreement at all: with one empty summary it was 60 in 100.',
    },
  ],
};
