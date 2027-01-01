import CodeBlock from '../../src/components/CodeBlock.jsx';
import SentinelMissingViz from './visuals/SentinelMissingViz.jsx';
import solutionSource from './python/src/sentinel_missing/solution.py?raw';
import starterSource from './python/src/sentinel_missing/starter.py?raw';
import answerSource from './python/src/sentinel_missing/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit picks answers for its next fine-tune by how users rated them: an answer is kept
        when its mean rating is 4 stars or more. The export of the ratings writes -1 where a
        user gave no rating. Such a value, which stands for no value, is called a sentinel. The
        script that shipped took the mean of each list as it was exported, so every -1 counted
        as a rating of minus one star, and answers that every rater liked were dropped because
        some users had not rated at all.
      </p>
      <p>
        <strong>The action to practice:</strong> turn the sentinel into <code>None</code>{' '}
        before any number is computed. The rule fits in three sentences:
      </p>
      <ul>
        <li>A value that equals the sentinel becomes <code>None</code>; every other value stays as it is.</li>
        <li>The mean is taken over the ratings that are present, and their count goes with it.</li>
        <li>With no rating present there is no mean, and an answer with no mean is not kept.</li>
      </ul>
      <p>
        <strong>Input.</strong> Six answers with five exported ratings each, the sentinel -1,
        and the mean from which an answer is kept, 4.0. All of it is inline.
      </p>
      <table>
        <thead><tr><th>refund steps: 5, -1, 4, -1, 5</th><th>the values that count</th><th>the mean</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>5, -1, 4, -1, 5</td><td>12 / 5 = 2.40</td></tr>
          <tr><td>by the rule</td><td>5, 4, 5</td><td>14 / 3 = 4.67</td></tr>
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
        Change one behavior. A second source writes its sentinel in another way: the web app
        writes -1 where a user gave no rating, and the mobile app writes 0. As the practice
        file is written, <code>clean</code> knows -1 only, as the worked example does, so a 0
        from the mobile app counts as a rating of zero stars. Change <code>clean</code> so that
        every value in <code>SENTINELS</code> becomes <code>None</code>. The file below has
        four answers, the set of sentinels, <code>clean</code> as shipped, and three checks at
        the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>value in SENTINELS</code> is true when the value is one of
        the values of the set.
      </p>
      <p>
        <strong>Expected result.</strong> 3 of 4 answers kept.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One test with <code>in</code>, where the worked example had one with{' '}
          <code>==</code>. There are three mistakes to look for. Returning 0 for a sentinel
          puts a number back where no rating was, and a 0 counts in the mean just as a -1 did.
          Testing for the 0 alone forgets the -1 of the web app. And a test that is too wide,
          such as an absolute value of 1 or less, takes a rating of one star for no rating. As
          the practice file ships, on 2,000 seeded answers of which every second one comes from
          the mobile app, 3 of the 1,000 answers of the mobile app are kept, where 305 should
          be. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/sentinel_missing/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: six answers with their exported ratings, mean_as_shipped (what shipped), clean (the sentinel becomes None), mean_of (the mean of the ratings that are present, with their count), kept, and a demonstration. Runs alone.' },
    { path: 'python/src/sentinel_missing/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: four answers from two sources, the set of sentinels, clean as shipped, and three checks. Prints NOT OK until every sentinel of the set becomes None.' },
    { path: 'python/src/sentinel_missing/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every mean against an exact fraction over a filtered list, the decision for no mean, the answers that shipped wrong, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The measurement of what shipped on seeded ratings is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/ratings.json', role: 'fixture', language: 'json',
      description: 'The ratings, the sentinel, and the mean from which an answer is kept exactly as solution.py defines them, and the ratings and sentinels of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the mean of
        the first list is the mean of its three ratings; with no rating there is no mean; with
        nothing missing, both ways agree; an answer with no rating is not kept; and the counts
        are 1 kept as shipped, 3 by the rule, and 1 with no rating. Run your copy and compare
        its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a value that is a code and not a measurement. A
        -1 in a list of stars is not a low rating.
      </p>
      <p>
        <strong>What shipped, on the same ratings.</strong> As shipped 1 of 6 answers is kept.
        Refund steps, with ratings of 5, 4, and 5, comes out at 2.40, and delete an account
        comes out at -1.00, a mean that no rating could give. By the rule 3 of 6 answers are
        kept, and 1 has no rating at all.
      </p>
      <p>
        <strong>How it was checked.</strong> Every mean is compared with an exact fraction
        over a filtered list. The measurement is a seeded world of 2,000 answers, each seen by
        8 users of whom 4 in 10 rate, so that 9,531 of 16,000 exported values are a -1. Its
        shares are made up; what an answer should get is known there, which it never is in
        production: the mean of the stars of all eight users. As shipped the mean comes out
        two and a half stars too low, and 3 answers are kept where 597 should be. By the rule
        669 are kept, and 1,787 of the 1,974 answers with a rating get the decision that all
        eight users would give. The limits are measured too. A mean of few ratings is rough:
        with one or two ratings 92 of 588 decisions are wrong, and with five or more 15 of
        347. Asking for at least three ratings halves the answers kept wrongly, 62 where it
        was 135, and drops 206 that should be kept, where it was 63. Where unhappy users rate
        more often, the mean of the present ratings is 0.2 stars too low. And only one answer
        in 2,000 has all eight ratings, so keeping complete answers alone leaves next to
        nothing.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the ratings, <code>mean_as_shipped</code>,{' '}
        <code>clean</code>, <code>mean_of</code>, <code>kept</code>, and a demonstration. Here
        is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of lists.</strong> <code>RATINGS</code> maps the name of an
          answer to its exported ratings, and <code>RATINGS.items()</code> gives both in a
          loop.
        </li>
        <li>
          <strong>None.</strong> The value for nothing. <code>clean</code> returns it in place
          of the sentinel.
        </li>
        <li>
          <strong>is None and is not None.</strong> The two tests for it.
        </li>
        <li>
          <strong>A function that returns a pair.</strong>{' '}
          <code>return sum(present) / len(present), len(present)</code> gives the mean and
          the count, and <code>mean, count = mean_of(ratings)</code> takes them apart.
        </li>
        <li>
          <strong>not, on a list.</strong> <code>if not present</code> is true for an empty
          list. The test stands before the division, so nothing is divided by zero.
        </li>
        <li>
          <strong>and.</strong> <code>mean is not None and mean &gt;= KEEP</code> stops at
          the first part that is false, so <code>None</code> is never compared with a number,
          which would raise a <code>TypeError</code>.
        </li>
        <li>
          <strong>A conditional expression.</strong>{' '}
          <code>{'"no rating" if mean is None else f"{mean:.2f} from {count}"'}</code> picks
          one of two texts.
        </li>
        <li>
          <strong>True counted as one.</strong> <code>kept_ruled += kept(mean)</code> adds 1
          for an answer that is kept.
        </li>
        <li>
          <strong>assert with a message.</strong> Five facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one answer</strong> both ways: refund steps, exported as 5, -1, 4, -1, 5.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>the values that count</td><td>5, -1, 4, -1, 5</td><td>5, 4, 5</td></tr>
          <tr><td>their sum</td><td>12</td><td>14</td></tr>
          <tr><td>divided by</td><td>5</td><td>3</td></tr>
          <tr><td>the mean</td><td>2.40</td><td>4.67</td></tr>
          <tr><td>the decision</td><td>drop</td><td>keep</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> <code>None</code>, and not 0, because 0 is a
        number too and would count in the mean just as -1 did. The count comes back with the
        mean, because a mean of two ratings is not worth what a mean of five is, and the
        caller should see which one it has. No rating gives no mean, and not a mean of 0, for
        the same reason. The test for <code>None</code> stands in one place, in{' '}
        <code>kept</code>. And <code>mean_as_shipped</code> stays in the file, because it is
        what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Turn a code into <code>None</code> at
        the door, before any arithmetic, and carry the count of what was present with every
        number computed from it. The limits: the file knows one sentinel, and a second one,
        such as a 0 from another source, passes as a number; that is the practice variation.
        A mean of few ratings is rough. And the mean of the present ratings stands for all
        users only when those who rate are like those who do not.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SentinelMissingViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own ratings at a reading pace: about
          thirty-one seconds in all. The six answers come in, each with five boxes for what
          the export holds and a line of stars from -1 to 5. The -1 turn red, because as
          shipped they count, and a red ring marks the mean as shipped on each line. A
          vertical line at 4.0 shows from where an answer is kept: one ring is to the right of
          it. Then the -1 are struck out one by one, and a green dot moves from each ring to
          the mean of the ratings that are present: three dots end to the right of the line,
          and one answer gets no dot at all. Lines at the bottom give both results and the
          result of the practice variation. In motion, the answers rise in one after another,
          the red rings close in on the means as shipped, the line at 4.0 grows down, each
          strike is drawn across its box in turn, and the dots slide; rings close on both
          means of refund steps, on the answer kept as shipped, on the answer with no rating,
          and on the two answers that shipped drops and the rule keeps; and each text rises in
          as it comes. Step through with the buttons. The figure rests for two minutes before
          it plays again, and the motion setting in the site header can slow or stop it.
          Every result comes from the same functions run in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The mean of the column as exported (what shipped)',
      preferWhen: 'The export has no sentinel: every value in the column is a measurement.',
      cost: 'Every sentinel counts as a rating: on 2,000 seeded answers the mean came out two and a half stars too low, and 3 answers were kept where 597 should be.',
    },
    {
      name: 'The sentinel becomes None, and the mean is taken over what is present (this lesson)',
      preferWhen: 'Values are missing for reasons that have nothing to do with the value itself.',
      cost: 'A mean of few ratings is rough: with one or two ratings 92 of 588 decisions were wrong. And where unhappy users rate more often, the mean came out 0.2 stars too low.',
    },
    {
      name: 'Every gap filled with a number, such as the mean of all ratings',
      preferWhen: 'A model downstream needs a number in every cell, and a second column says which cells were filled.',
      cost: 'Every mean is pulled toward the number that was filled in: with 3.25 stars in every gap, 69 answers were kept and 528 that should be kept were dropped.',
    },
  ],
};
