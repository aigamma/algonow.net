import CodeBlock from '../../src/components/CodeBlock.jsx';
import LastNumberViz from './visuals/LastNumberViz.jsx';
import solutionSource from './python/src/last_number/solution.py?raw';
import starterSource from './python/src/last_number/starter.py?raw';
import answerSource from './python/src/last_number/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import casesFixture from './python/fixtures/cases.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit tests an assistant on questions whose answer is a number. The grader that
        shipped marked a reply as right when the gold answer was somewhere in its text. But a
        reply shows its working, so it holds many numbers. One that passed 12 on its way to 21
        was marked right for a gold answer of 12, a gold 5 was found inside 15, and a right
        1,200 was marked wrong for 1200. The model that wrote more got the higher score.
      </p>
      <p>
        <strong>The action to practice:</strong> grade the last number of a reply, as a
        number. The rule fits in three sentences:
      </p>
      <ul>
        <li>The answer of a reply is its last number, and not any number that it holds.</li>
        <li>Read it as a number first: take off the signs around it and the commas inside it, so that 1,200 and 1200.0 are one answer.</li>
        <li>A reply without a number is wrong, and that is a grade and not an error.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight cases, each with the gold answer, the reply, and the
        grade that a person who read the reply gave. All of it is inline.
      </p>
      <table>
        <thead><tr><th>gold</th><th>reply</th><th>is the gold answer in the text?</th><th>the last number</th></tr></thead>
        <tbody>
          <tr><td>12</td><td>First I got 12, but the tax makes it 21.</td><td>yes: marked right</td><td>21: wrong</td></tr>
          <tr><td>5</td><td>The plan needs 15 seats.</td><td>yes, inside 15: marked right</td><td>15: wrong</td></tr>
          <tr><td>1200</td><td>That is 1,200 euros a year.</td><td>no: marked wrong</td><td>1,200 is 1200: right</td></tr>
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
        Change one behavior. Replies round: 66.7 where the gold answer is 66.6667. As the
        practice file is written, <code>by_last_number</code> asks for the gold answer
        exactly, so every rounded reply is marked wrong. Change it so that a reply counts as
        right when its last number is within one in a hundred of the gold answer, as a share of
        the larger of the two. The file below has seven replies, the tolerance,{' '}
        <code>by_last_number</code> as shipped, and three checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>math.isclose(one, other, rel_tol=TOLERANCE)</code> asks
        just that.
      </p>
      <p>
        <strong>Expected result.</strong> 7 of 7 grades are the ones that a person gave.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One call takes the place of the comparison. There are three mistakes to look for. A
          tolerance that is a hundred times too small still marks 3.14 wrong. A fixed distance
          of 0.01 is right for 3.14 and wrong for 1,200 against 1199.88: a tolerance has to
          grow with the number. And ten in a hundred lets 105 pass for 100. The tolerance has a
          price: a wrong reply that lands close is marked right. In the measurement the exact
          rule marked all 669 rounded replies wrong; with one in a hundred all of them were
          right, and so were 78 wrong replies that missed by less than that. And next to a gold
          answer of 0 nothing but 0 is close, because a share of nothing is nothing.
          Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/last_number/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: eight cases, contains (what shipped), number_of (a word as a number, or None), last_number (the last number of a reply), by_last_number (the last number compared with the gold answer), and a demonstration. Runs alone.' },
    { path: 'python/src/last_number/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: seven replies that round their answer, by_last_number as shipped, and three checks. Prints NOT OK until a reply within one in a hundred of the gold answer counts as right.' },
    { path: 'python/src/last_number/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every number against one read by the decimal module and every grade against one made from all the numbers of a reply, thirty words that are or are not numbers, replies without a number, numbers written in several ways, the limits of the rule, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded replies and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/cases.json', role: 'fixture', language: 'json', source: casesFixture,
      description: 'The eight cases exactly as solution.py defines them, and the cases and the tolerance of the practice file; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the last
        number of a reply is taken, and not the first; commas and zeros do not change a number;
        the signs around a number are taken off; a word is not a number, and neither is the
        word nan; a reply without a number is wrong; and the rule agrees with the person more
        often than what shipped. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a test that is true for the wrong reason: the
        text 5 is inside the text 15, and the text 12 is in a reply that ends on 21.
      </p>
      <p>
        <strong>What shipped, on the same replies.</strong> As shipped, 3 of the 8 grades are
        the ones that a person gave. By the last number it is 7 of 8. The eighth is a reply
        that says 30 percent and then 3 in 10: the rule takes the 10. Eight replies are an
        illustration: the shares come from the measurement.
      </p>
      <p>
        <strong>How it was checked.</strong> Every number is compared with one read by the
        decimal module, and every grade with one made from all the numbers of a reply. Then
        4,000 seeded replies of two made-up models: a terse one that is right in 1,429 of
        2,000 replies, and a wordy one that is right in 1,245 and shows its working. The shares
        of each kind of reply are made up; what carries over is which kinds each grader gets
        wrong. As shipped, 3,023 grades are true. 712 wrong replies are marked right: in 422
        the gold answer stands in the reply as a number of its own, as a step on the way or
        after the words and not, and in 290 it is only a part of another number. 265 right replies are marked wrong, and every one of them writes its
        number with a comma. By the last number 3,526 grades are true: 187 wrong replies end on
        the gold answer after the words and not, and 287 right ones give their working after
        the answer. And the order of the two models is turned around as shipped: the wordy one
        scores 1,621 and the terse one 1,500. By the last number they score 1,195 and 1,379.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the cases, <code>contains</code>,{' '}
        <code>number_of</code>, <code>last_number</code>, <code>by_last_number</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A text inside a text.</strong> <code>gold in reply</code> asks whether the
          signs of one text occur in another. It knows nothing of numbers, so the text 5 is in
          the text 15.
        </li>
        <li>
          <strong>lstrip, rstrip, and replace.</strong>{' '}
          <code>{'word.lstrip("($").rstrip(".,;:!?)%").replace(",", "")'}</code> takes a
          bracket or a money sign off the front, the signs of a sentence off the end, and the
          commas out.
        </li>
        <li>
          <strong>float inside try and except.</strong> <code>float(cleaned)</code> reads a
          text as a number, and raises a <code>ValueError</code> for a text that is none.{' '}
          <code>except</code> catches that, and the function returns <code>None</code>.
        </li>
        <li>
          <strong>A slice that cannot fail.</strong> <code>cleaned[-1:]</code> is the last
          sign, or an empty text. It has to be a digit, because <code>float</code> also reads
          the words nan and inf.
        </li>
        <li>
          <strong>reversed.</strong> <code>reversed(reply.split())</code> goes through the
          words from the last to the first, so the first number that is found is the last one
          of the reply.
        </li>
        <li>
          <strong>is not None.</strong> A zero is a number like any other.{' '}
          <code>if number:</code> would pass over it, and <code>is not None</code> does not.
        </li>
        <li>
          <strong>A difference under a tolerance.</strong>{' '}
          <code>{'abs(number - float(gold)) < 1e-9'}</code> compares two numbers without asking
          that their last digits be the same.
        </li>
        <li>
          <strong>A dictionary with True and False as keys.</strong>{' '}
          <code>word[shipped]</code> turns a grade into the word right or wrong.
        </li>
        <li>
          <strong>True counted as one.</strong>{' '}
          <code>{'agree["by the rule"] += ruled == right'}</code> adds 1 when the two grades
          are the same, and 0 when they are not.
        </li>
        <li>
          <strong>assert with a message.</strong> Six facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace one reply</strong> both ways: "First I got 12, but the tax makes it 21.", with a gold answer of 12.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>by the rule</th></tr></thead>
        <tbody>
          <tr><td>what is looked for</td><td>the text 12, anywhere</td><td>the last word that is a number</td></tr>
          <tr><td>what is found</td><td>12, after the word got</td><td>21, at the end</td></tr>
          <tr><td>the grade</td><td>right</td><td>21 is not 12: wrong</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The last number, because a reply that shows its
        working ends on its answer far more often than it begins with it. Numbers are compared
        as numbers, because 1,200, 1200, and 1200.0 are one answer in three spellings. The
        last sign has to be a digit, because <code>float</code> reads the words nan and inf,
        and a reply can hold such a word. A reply without a number gets a grade, and not an
        error, so that one odd reply does not stop a run of thousands. And{' '}
        <code>contains</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before you compare, take out the thing
        that you mean to compare: here the answer, and not the whole reply. The limits: a
        reply that goes on after its answer is graded on what comes last. A wrong reply that
        ends on the gold answer, as in "and not 12", is marked right. A percent sign is
        dropped, so 30% and 0.3 are two answers. Number words, ranges, and fractions are not
        read. And the surest fix is in the prompt, and not in the grader: ask for a last line
        that holds the answer alone.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <LastNumberViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own replies at a reading pace: about
          thirty-one seconds in all. Eight replies come in, each with its gold answer in front
          and the grade of a person at the end of its line. Then a red line shows where the
          grader that shipped finds the gold answer as a text, and its grade stands beside the
          reply; five of its eight grades turn red, because they are not the grade of the
          person. After that a green frame marks the last number of each reply, with the grade
          of the rule; one of those turns red. Lines at the bottom give both results and the
          result of the practice variation. In motion, each reply drops into its row, each
          red line grows from its left, each green frame closes in on its number, and each
          grade drops in beside its reply. Rings close on the gold answers and the grades of
          the person; on each gold answer found; on the wrong grades of what shipped, then on
          the answers found on the way or inside another number, and on the right numbers
          written another way; on 1,200 and 0.5, which the rule reads as numbers; on the
          reply that goes on to 10; and on the counts of the results and of the practice.
          Step through with the buttons. The figure rests for
          two minutes before it plays again, and the motion setting in the site header can slow
          or stop it. Every result comes from the same functions run in the browser and is
          compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'The gold answer anywhere in the text (what shipped)',
      preferWhen: 'The answer is a word or a name that does not turn up by chance, and replies are short.',
      cost: 'A number is found inside other numbers and among the working: 712 of 4,000 replies were marked right though they were wrong, and the model that wrote more scored higher than the one that was right more often.',
    },
    {
      name: 'The last number of the reply, read as a number (this lesson)',
      preferWhen: 'Replies are free text that shows its working and ends on its answer.',
      cost: 'A reply that goes on after its answer is graded on what comes last: of 4,000 replies, 287 right ones were marked wrong and 187 wrong ones right.',
    },
    {
      name: 'A marker for the answer, asked for in the prompt',
      preferWhen: 'You write the prompt, and can ask for a last line such as "Answer: 12".',
      cost: 'A reply without the marker cannot be graded: where the prompt asked for it, 1,005 of 4,000 replies had none, and 630 of those were right. With the marker, every grade was true.',
    },
  ],
};
