import CodeBlock from '../../src/components/CodeBlock.jsx';
import WordingsViz from './visuals/WordingsViz.jsx';
import solutionSource from './python/src/wordings/solution.py?raw';
import starterSource from './python/src/wordings/starter.py?raw';
import answerSource from './python/src/wordings/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import marksFixture from './python/fixtures/marks.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit grades its assistant on test questions before a release.
        Every question had been written once, by the team. Model B
        answered more of them than model A, and shipped. Then users asked
        the same things in their own words, and B failed where the test
        said it knew the answer: it had been tuned on examples in the
        phrasing of the team. A question that is answered in one wording
        has not been shown to be known. In the measurement below B was
        ahead by 42 of 400 questions on the wording of the team, and
        behind by 281 of 2,000 answers over five wordings.
      </p>
      <p>
        <strong>The action to practice:</strong> score a question over
        every wording of it. The rule fits in three sentences:
      </p>
      <ul>
        <li>A test question is asked in several wordings that have the same right answer: the first is the team's own, and the others come from users.</li>
        <li>The score of a model is its share of right answers over all the wordings.</li>
        <li>A question counts as held only when every wording of it is answered.</li>
      </ul>
      <p>
        <strong>Input.</strong> The marks of two models on eight
        questions in three wordings each: a 1 for a right answer and a 0
        for a wrong one. All of it is inline.
      </p>
      <table>
        <thead><tr><th>model</th><th>first wording</th><th>all three wordings</th><th>every wording of a question</th></tr></thead>
        <tbody>
          <tr><td>A</td><td>6 of 8</td><td>18 of 24</td><td>4 of 8</td></tr>
          <tr><td>B</td><td>7 of 8</td><td>15 of 24</td><td>1 of 8</td></tr>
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
        Change one behavior. A share says how much a model holds, and
        not which questions to look at. The questions that are answered
        in some wordings and not in others are the ones where the wording
        decides: a question that is right every time is known, and one
        that is wrong every time is not, whatever the wording. As
        shipped, <code>depends</code> gives an empty list. Change it so
        that it gives the numbers of the questions that are answered in
        some wordings and not in others, counted from 1, in their order.{' '}
        <code>any(row)</code> is true when one mark of a row is a 1, and{' '}
        <code>all(row)</code> when every mark is. The file below has two
        checks at the bottom; as shipped it prints <code>NOT OK</code>{' '}
        and stops.
      </p>
      <p>
        <strong>Expected result.</strong> B: 7 of 8 questions depend on the wording: 1, 2, 3, 5, 6, 7, 8
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          <code>enumerate(marks, start=1)</code> hands out each row with
          its number, counted from 1. So the number never has to be
          looked up from the marks, and two questions with the same
          marks stay two questions. <code>any(row) and not all(row)</code>{' '}
          is true when a row has a 1 and a 0. Three questions of A and
          seven of B depend on the wording. On the seeded test set it
          was 123 of 400 questions for A and 281 for B. With the 239 and
          97 that are answered every time, and the 38 and 22 that never
          are, that is all 400. Those 281 are the questions to read: the
          model has the answer, and loses it with the phrasing.
          Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/wordings/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own marks of two models on eight questions in three wordings. Runs alone.' },
    { path: 'python/src/wordings/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until depends names the questions that are answered in some wordings and not in others.' },
    { path: 'python/src/wordings/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function by hand and on tables made for one purpose each, among them one question, one wording, two questions with the same marks, and a question with another number of wordings than the first, holds the shares of the rule against a second way to them on 200 seeded tables, and checks the practice variation with nine wrong versions of it and four right ones written another way. The same functions on a seeded test set of 400 questions in five wordings are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/marks.json', role: 'fixture', language: 'json', source: marksFixture,
      description: 'The marks of the two models as the file defines them, and those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped B is ahead and with the rule A; that the shares on the
        first wording are 75.0% and 87.5%; that over all the wordings
        they are 75.0% and 62.5%; that A holds half of the questions and
        B one in eight; that B is right on 87.5% of the first wordings
        and on 50.0% of the second and of the third; and that the input
        is as it was. Run your copy and compare its output with the
        expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> has no error in it. Seven of
        eight is a correct count. It is a count of first wordings, and B
        answers the wording that the team wrote and that its examples
        were written in. Of the seven questions that B answers there, it
        answers one in every wording.
      </p>
      <p>
        <strong>What shipped, on the same input.</strong> On the first
        wording B has 7 of 8 questions and A 6, so B is ahead. Over all
        three wordings A has 18 of 24 answers right and B 15. A holds 4
        of 8 questions in every wording, and B holds 1.
      </p>
      <p>
        <strong>How it was checked.</strong> On a seeded test set of 400
        questions in five wordings each, the first the team's own and
        four from users, answered by two models. One model gains a great
        deal from the wording of the team. The test set is made up. On
        the first wording B answered 352 of 400 questions and A 310. Over
        all five wordings A had 1,536 of 2,000 answers right and B 1,255,
        and A held 239 of 400 questions in every wording where B held 97.
        By wording, A was right on 304 to 310 of the 400 questions each
        time, and B on 352 in the wording of the team and on 221 to 230
        in each wording of a user. Another seed gave the same order both
        ways.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the marks of the two models,{' '}
        <code>first_wording</code>, <code>every_wording</code>,{' '}
        <code>by_wording</code>, <code>ahead</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong><code>for name, marks in RESULTS.items()</code></strong>{' '}
          walks a dictionary and takes each entry apart: a name, and the
          value that is kept under it.
        </li>
        <li>
          <strong><code>right += row[0]</code></strong> adds the first
          mark of a row, a 1 or a 0, to a count.
        </li>
        <li>
          <strong><code>sum(row)</code></strong> counts the ones of a
          row, and <code>all(row)</code> asks whether every mark of it
          is a 1.
        </li>
        <li>
          <strong><code>for number, row in enumerate(marks, start=1)</code></strong>{' '}
          hands out each row with its number, counted from 1.
        </li>
        <li>
          <strong><code>if len(row) != len(marks[0]): raise ValueError(...)</code></strong>{' '}
          refuses a question with another number of wordings than the
          first.
        </li>
        <li>
          <strong><code>ruled[name], held[name] = every_wording(marks)</code></strong>{' '}
          takes the two values that a function gives back, and puts each
          into a dictionary of its own.
        </li>
        <li>
          <strong><code>zip(*marks, strict=True)</code></strong> turns
          rows into columns: the star hands each row over as an argument
          of its own, and <code>zip</code> walks them together.
        </li>
        <li>
          <strong><code>max(scores, key=scores.get)</code></strong> gives
          the name whose score is highest. <code>scores.get</code> is
          handed over as a value, and <code>max</code> asks it for the
          score of each name.
        </li>
        <li>
          <strong><code>{'{value:>7.1%}'}</code></strong> inside an
          f-string writes a share in percent with one place, at the
          right of a width of 7.
        </li>
        <li>
          <strong><code>columns += ...</code></strong> builds a text
          piece by piece in a loop.
        </li>
      </ol>
      <p><strong>Trace three questions both ways.</strong> As shipped only the first mark of a row counts.</p>
      <table>
        <thead><tr><th>question</th><th>marks of A</th><th>marks of B</th><th>counts as shipped for</th><th>held by</th></tr></thead>
        <tbody>
          <tr><td>4</td><td>1 1 1</td><td>1 1 1</td><td>A and B</td><td>A and B</td></tr>
          <tr><td>5</td><td>0 0 0</td><td>1 0 0</td><td>B</td><td>neither</td></tr>
          <tr><td>8</td><td>1 0 1</td><td>0 1 1</td><td>A</td><td>neither</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The wording of the team
        stays in the test, as one wording among the others. Every
        question has the same number of wordings: a question with fewer
        would weigh less in the share and be easier to hold, so it is
        refused. There are two numbers, since they answer two questions.
        The share over all wordings says how often a user gets a right
        answer. The share of held questions says on how many questions a
        user can rely, whatever the phrasing. And both models are marked
        on the same wordings, so that the phrasing cannot favor one of
        them by chance.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a test has
        one phrasing of each question, it measures the phrasing too. The
        limits. More questions in the same hand do not help: 2,000
        questions in the wording of the team put B ahead again, 1,709
        against 1,498. For the comparison alone, one wording of a user
        for each question was enough: picked at random, it put A ahead in
        all 400 draws, for a fifth of the calls. The many wordings are
        needed for the count of held questions. That count gets stricter
        with every wording that is added, so two test sets with
        different numbers of wordings cannot be compared by it. The share
        over all wordings still counts the wording of the team, which
        lifted B by 6.3 points here. And a rewording has to keep the
        right answer, or it grades its writer.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <WordingsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Each model has a table with a line for
          each question. First the mark of each question in its first
          wording, the one the team wrote: a 1 for a right answer and a
          0 for a wrong one. A line under the tables counts them, and
          the result as shipped comes in red. Then the marks in two more
          wordings, column by column. A question that is answered in
          every wording is told as held, in green with a green box. A
          red box stands before a first mark that is right while another
          wording of its question is wrong. Then the counts of the rule,
          in green. Amber shows the practice variation, the questions
          that depend on the wording. In motion, as each red box comes, a
          red ring closes on each wording of its question that is wrong.
          Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header
          can slow or stop it. Every result comes from the same functions
          in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One wording for each question (what shipped)',
      preferWhen: 'The wording is taken from what users really write, and no model was tuned on questions written in the same hand.',
      cost: 'On the seeded test set B was ahead by 42 of 400 questions on the wording of the team, and five times as many questions in that wording put it ahead again, 1,709 of 2,000 against 1,498.',
    },
    {
      name: 'Every wording of each question (this lesson)',
      preferWhen: 'Users will phrase a question in their own ways: over five wordings A was ahead by 281 of 2,000 answers, and it held 239 of 400 questions in every wording where B held 97.',
      cost: 'Five times the calls, and somebody has to write wordings that keep the right answer. The share over all wordings still counts the wording of the team, which lifted B by 6.3 points.',
    },
    {
      name: 'One wording of a user for each question, picked at random',
      preferWhen: 'Only the comparison is wanted: A was ahead in all 400 draws, by 20.2 points on average, for 400 calls a model and not 2,000.',
      cost: 'It cannot tell which questions are answered in every wording, and the lead of A moved by 2.0 points from draw to draw.',
    },
  ],
};
