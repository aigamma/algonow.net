import CodeBlock from '../../src/components/CodeBlock.jsx';
import CheckedSampleViz from './visuals/CheckedSampleViz.jsx';
import solutionSource from './python/src/checked_sample/solution.py?raw';
import starterSource from './python/src/checked_sample/starter.py?raw';
import answerSource from './python/src/checked_sample/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import checkedFixture from './python/fixtures/checked.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compared two answer models with a judge model that says pass
        or fail. The judge passed 848 of 1,000 answers of model B and 815 of
        model A, so B shipped. But the judge passes a bad answer more easily
        when the answer is long, and B writes long answers. A judged rate is
        the rate of the judge, and not of the answers. In the measurement
        below, the judged rates put the better model ahead in 21 of 1,000
        runs.
      </p>
      <p>
        <strong>The action to practice:</strong> correct a judged pass rate
        with a sample that people have checked. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>People check some answers that the judge passed and some that it failed.</li>
        <li>Each pile counts for its share of all answers, times the share of its checked answers that people call good.</li>
        <li>The sum is the rate to report, and the judged rate alone is not compared between models.</li>
      </ul>
      <p>
        <strong>Input.</strong> For each of two models, how many of its 1,000
        answers the judge passed, and 50 checked answers, counted by what
        the judge said and what people said: 25 that the judge passed and
        25 that it failed. All of it is inline.
      </p>
      <table>
        <thead><tr><th>model</th><th>passed by the judge</th><th>good among 25 checked passed</th><th>good among 25 checked failed</th></tr></thead>
        <tbody>
          <tr><td>A</td><td>815 of 1,000</td><td>24</td><td>6</td></tr>
          <tr><td>B</td><td>848 of 1,000</td><td>21</td><td>4</td></tr>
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
        Change one behavior. The judge now has a third verdict: unsure. The
        answers of a model are counted by verdict in a dictionary, and
        people have checked some answers of every pile. As shipped,{' '}
        <code>corrected</code> knows two piles, passed and everything else,
        so it takes the answers that the judge was unsure of for failed
        ones. But people call many of them good: 8 of 15 for A, and 6 of
        15 for B. Change{' '}
        <code>corrected</code> so that every verdict that has answers is a
        pile of its own. The file below has two models and five checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> corrected A is at 81.0% and B at 72.6%
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The loop goes over <code>counts.items()</code>, so a pile is
          whatever verdict the counts have, and no verdict is known by
          name. <code>seen.get(verdict, 0)</code> gives 0 for a verdict
          that no checked answer has, and that is an error only when the
          pile has answers: a pile without answers is skipped before it.
          In the measurement the judge is unsure of 106 answers in 1,000.
          As the starter ships, the corrected rate was 2.2 points too low
          on average, and the order of the two models was right in 807 of
          1,000 runs. With a pile for every verdict it was right on
          average, and the order in 875. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/checked_sample/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own counts and checked answers of two models. Runs alone.' },
    { path: 'python/src/checked_sample/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until corrected makes a pile of every verdict.' },
    { path: 'python/src/checked_sample/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the two models of the lesson and on small counts made for one purpose each, with the rates worked out in fractions, and checks the practice variation with six wrong versions of it. The same functions on a seeded evaluation that is run 1,000 times are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/checked.json', role: 'fixture', language: 'json', source: checkedFixture,
      description: 'The counts and the checked answers as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the judged order is the wrong one; that five checked answers fall
        into two piles; that a judge that is always right changes nothing;
        that a judge that knows nothing gives half, whatever it passed; that
        a pile without answers needs no checked answer; and that with one
        judged rate the model whose passed answers are more often good has
        the better rate. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a number that looks measured.
        The judge ran on every answer, so its rate has three digits and no
        visible doubt. Nothing fails: both models get a rate, and the higher
        one wins. But a judge has errors of its own, and they need not be
        the same for two models. By the checked answers, this one passes
        about half of the bad answers of B and about a fifth of those of A.
      </p>
      <p>
        <strong>What shipped, on the same counts.</strong> As judged, B is
        ahead by 3.3 points: 84.8% against 81.5%. Corrected, A is ahead by
        9.0: 82.7% against 73.7%.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement runs the
        evaluation 1,000 times with other answers. The models and the judge
        are made up: 82 in 100 answers of A are good and 74 of B, and the
        judge passes 20 in 100 bad answers of A and 50 of B. In each run
        every way of reporting is held against what people would say for
        all 1,000 answers. The judged rate was 5.2 points too high on
        average, and it put the better model ahead in 21 runs. The rule,
        with 25 checked answers of each pile, was right on average and 5.1
        points off in a typical run, and it put the better model ahead in
        868 runs. With 100 of each pile it was 2.4 points off and right
        about the order in 990. With every answer checked it gives exactly
        the share that people call good.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the counts and the checked answers,{' '}
        <code>piles</code>, <code>corrected</code>, and a demonstration.
        Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>for (judge, people), count in checked.items()</code>.</strong>{' '}
          A key of two letters comes apart into two names, inside the pair
          that <code>items</code> gives. A key of one letter or of three
          stops with an error.
        </li>
        <li>
          <strong><code>judge not in seen</code></strong> asks a dictionary
          for a key, and <code>people not in &quot;gb&quot;</code> asks a
          text for a part.
        </li>
        <li>
          <strong><code>raise ValueError(f&quot;...&quot;)</code></strong>{' '}
          stops with a message that names what was wrong. A mistyped kind
          of answer is not counted as a bad one.
        </li>
        <li>
          <strong><code>count * (people == &quot;g&quot;)</code>.</strong>{' '}
          A truth value times a number: the number for <code>True</code>,
          and 0 for <code>False</code>.
        </li>
        <li>
          <strong><code>return seen, good</code></strong> gives two
          dictionaries back, and <code>seen, good = piles(checked)</code>{' '}
          takes them apart.
        </li>
        <li>
          <strong><code>if not 0 &lt;= passed &lt;= total</code>.</strong>{' '}
          A comparison can be chained, as it is written in arithmetic.
        </li>
        <li>
          <strong><code>for verdict, count in ((&quot;p&quot;, passed), (&quot;f&quot;, total - passed))</code></strong>{' '}
          walks two pairs that are written in place.
        </li>
        <li>
          <strong><code>continue</code></strong> goes on with the next pile:
          a pile without answers needs no checked answer.
        </li>
        <li>
          <strong><code>for model, (passed, total) in JUDGED.items()</code></strong>{' '}
          takes a pair apart that stands inside a pair.
        </li>
        <li>
          <strong><code>{'{rate:.1%}'}</code></strong> in an f-string writes
          a share as a percentage with one place.
        </li>
      </ol>
      <p><strong>Trace model B</strong> through the rule.</p>
      <table>
        <thead><tr><th>pile</th><th>its share of all answers</th><th>good among its checked answers</th><th>it adds</th></tr></thead>
        <tbody>
          <tr><td>passed</td><td>84.8%</td><td>21 of 25</td><td>71.23 points</td></tr>
          <tr><td>failed</td><td>15.2%</td><td>4 of 25</td><td>2.43 points</td></tr>
          <tr><td>both</td><td>100%</td><td></td><td>73.66, printed as 73.7%</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The piles are weighed by all
        answers and not by the checked ones, because people rarely check
        the piles in proportion. Of the 50 checked answers here, 30 and 25
        are good: 60% and 50%, far from any rate. In the measurement that
        plain share was 24 points too low. Taking the gap between the judge
        and the people off the judged rate is right only for a sample drawn
        from all answers; with equal piles it was 9 points too high. A
        correction with the two rates of error of the judge was the least
        steady: 10.6 points off with 50 checked answers. And a kind of
        checked answer that is mistyped stops the file, since a silent
        miscount would move the rate.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Use the judge to sort
        every answer into piles, and people to say what a pile holds.
        Statisticians call this a stratified estimate. The limits: the
        checked answers of a pile have to be drawn at random from that
        pile. A pile with few checked answers makes the rate noisy: 25 of
        each pile left 132 of 1,000 comparisons wrong. For the same 50
        checks, a sample drawn from all answers did a little better here,
        901 right against 868, since the passed pile is the large one. And
        the people who check are taken to be right.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <CheckedSampleViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A bar for each model stands for all its answers, with a
          red mark where the pile that the judge passed ends. The judged rates stand
          beside the bars, and B is marked as ahead. Then the checked answers come as
          small boxes under each pile, the good ones in green. The green grows inside
          each pile of the bar, as far as the share of its checked answers that are good,
          and the corrected rates put A ahead. A line says what the checked answers alone
          would give. Amber shows the practice variation. Three lines give the results.
          In motion, each bar grows from the left with its mark, each checked answer
          rises in after the one before it, the green grows eased, rings close on the
          judged rate of the model that is ahead, on the checked answers that the judge
          passed and people call bad, and on the corrected rate of the model that is
          ahead, and every text rises in. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Report the judged rate (what shipped)',
      preferWhen: 'Never to compare two models. At most to watch one model over time, with one judge whose errors have been checked.',
      cost: 'It was 5.2 points too high on average, and it put the better model ahead in 21 of 1,000 runs.',
    },
    {
      name: 'Weigh each pile of the judge by a checked sample (this lesson)',
      preferWhen: 'People can check some answers of each pile, however the piles were sampled.',
      cost: 'The time of the people, and noise: with 25 checked answers of each pile the order was right in 868 of 1,000 runs, and with 100 of each in 990.',
    },
    {
      name: 'The share of good answers among the checked ones, without the judge',
      preferWhen: 'The checked answers were drawn from all answers, and the judge is too poor to add anything.',
      cost: 'With 100 checked answers the order was right in 910 runs against 958 for the rule. With equal piles it is no rate at all: 24 points too low.',
    },
  ],
};
