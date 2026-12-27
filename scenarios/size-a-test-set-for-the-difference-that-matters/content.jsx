import CodeBlock from '../../src/components/CodeBlock.jsx';
import ComparisonSizeViz from './visuals/ComparisonSizeViz.jsx';
import solutionSource from './python/src/comparison_size/solution.py?raw';
import starterSource from './python/src/comparison_size/starter.py?raw';
import answerSource from './python/src/comparison_size/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import comparisonFixture from './python/fixtures/comparison.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compared a new prompt with the old one on 200 questions. The new one had 3
        more right, 1.5 points, and it shipped as the better prompt. On the next 200
        questions it was 2 points behind. Nobody had asked how many questions such a
        comparison needs. With 200 questions, the range in which the true difference could
        well lie is more than 12 points wide: a difference of 3 points cannot be seen in it
        at all.
      </p>
      <p>
        <strong>The action to practice:</strong> size a test set for the difference that
        matters. The rule fits in three sentences:
      </p>
      <ul>
        <li>Before two prompts are compared, the smallest difference that would change the decision is written down.</li>
        <li>A pilot gives the share of questions on which the two prompts disagree, and the number of questions follows from those two numbers.</li>
        <li>A comparison names a winner only when its whole range lies on one side of zero; otherwise it says cannot tell.</li>
      </ul>
      <p>
        <strong>Input.</strong> A pilot of 40 questions as two marks for each question, the
        old prompt first; two comparisons, each with the questions that only the new prompt
        got right, the questions that only the old one got right, and the number of
        questions; and the smallest difference that matters, 3 points. All of it is inline.
      </p>
      <table>
        <thead><tr><th>comparison</th><th>questions</th><th>ahead by</th><th>could well be</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>shipped</td><td>200</td><td>3, or 1.5 points</td><td>-4.6 to 7.6 points</td><td>the new prompt is better</td><td>cannot tell</td></tr>
          <tr><td>run again</td><td>1,735</td><td>56, or 3.2 points</td><td>1.1 to 5.4 points</td><td>the new prompt is better</td><td>the new prompt is better</td></tr>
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
        Change one behavior. Another team ran its two prompts on different questions, so
        there are no pairs: only the share of right answers of each prompt. Then each
        prompt needs questions of its own, and the number depends on the two shares.
        Change <code>needed_apart</code> so that it returns how many questions each prompt
        needs, and <code>None</code> when the two shares are the same, since there is no
        difference to see. The file below has the two numbers of the worked example,{' '}
        <code>needed</code>, <code>needed_apart</code> as shipped, and four checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> two prompts on different questions, 80 and 83 percent right: 2,623 questions for each
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The spread of one share is the share times what is left of one, and with no pairs
          the two spreads add: nothing cancels. There are three mistakes to look for.
          Counting the spread of one prompt twice is right only when both shares are
          equally far from a half. A guard of <code>&lt;= 0</code> gives <code>None</code>{' '}
          whenever the new prompt is the worse one, though a difference that way matters
          just as much. And no guard at all divides by zero for equal shares. The second
          line of the output shows what the same questions are worth: 1,735 are enough for
          both prompts, where different questions take 2,623 for each. That holds because
          these two prompts disagree on 20 percent of the questions. Two prompts whose
          answers had nothing to do with each other would disagree on 30 percent, and then
          the same questions would save nothing. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/comparison_size/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: a pilot of forty questions, two comparisons, tally, interval (the range), as_shipped, verdict and needed (the rule), visible, and a demonstration that prints the size and what each comparison can and cannot say. Runs alone.' },
    { path: 'python/src/comparison_size/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the two numbers of the worked example, needed, needed_apart as shipped, and four checks. Prints NOT OK until needed_apart gives the questions that each of two prompts needs on questions of its own.' },
    { path: 'python/src/comparison_size/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the count of the marks, the range, and the number of questions against ones worked out another way on seeded numbers, checks that needed and visible undo each other, and the practice variation with four wrong versions of it, and pins the animation fixtures to the solution. The measurement on thousands of seeded comparisons is in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/comparison.json', role: 'fixture', language: 'json', source: comparisonFixture,
      description: 'The pilot, the two comparisons, the difference that matters, and the question counts of the curve exactly as the files define them; the animation works on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        pilot counts to 5 questions won, 3 lost, and 40 in all; that the size is 1,735 and
        the second comparison has it; that as shipped a winner was named; that with 200
        questions the range holds zero; that the second range is clear of zero, and would
        be the other way around too; and that <code>needed</code> and{' '}
        <code>visible</code> undo each other. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a winner that is noise. The new prompt was 3
        questions ahead, and it shipped. On the next 200 questions it was behind. Nothing
        failed, and both reports looked like results.
      </p>
      <p>
        <strong>What shipped, on the same numbers.</strong> As shipped: the new prompt is
        better. With the rule: cannot tell, since the difference could well be anything
        from -4.6 to 7.6 points.
      </p>
      <p>
        <strong>How it was checked.</strong> The count of the marks, the range, and the
        number of questions are compared with ones worked out another way, on the numbers
        of the lesson and on seeded ones. The measurement uses seeded comparisons, 2,000 of
        every size, in which the new prompt is truly 3 points better and the two prompts
        disagree on 20 percent of the questions. That world is made up. With 200 questions
        the old prompt came out ahead in 293 of the 2,000 comparisons, and as shipped each
        of those names the worse prompt. With the rule the worse prompt was named 4 times,
        and 1,694 comparisons could not tell. With 1,735 questions the range was clear of
        zero for the new prompt in 1,634 of 2,000 comparisons, four in five, and never for
        the old one. Then two equally good prompts, on 200 questions: as shipped one of
        them was named the winner in 1,866 of 2,000 comparisons, and with the rule in 91.
        The range held the true difference in 94.6 to 96.0 percent of the comparisons. The
        limits are measured too. The size is only as good as the pilot: two pilots of 40
        questions in three gave a size from 1,299 to 2,170, and one gave 210; pilots of 200
        questions gave 1,474 to 1,996. And looking early spoils the rule. Two equally good
        prompts, read after every 100 questions and stopped at the first clear range, gave
        a winner in 498 of 2,000 comparisons, where one reading at the end gave 96.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the two numbers of the rule, the pilot, the two
        comparisons, <code>tally</code>, <code>interval</code>, <code>as_shipped</code>,{' '}
        <code>verdict</code>, <code>needed</code>, <code>visible</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A string over several lines, and split.</strong> Triple quotes hold the
          pilot, and <code>text.split()</code> with nothing in its brackets cuts it at every
          run of spaces and line ends.
        </li>
        <li>
          <strong>Counting with if and elif.</strong> <code>"01"</code> is a question that
          only the new prompt got right, since the old prompt comes first.
        </li>
        <li>
          <strong>Three values from one function.</strong>{' '}
          <code>return won, lost, questions</code>, taken apart with{' '}
          <code>won, lost, questions = tally(PILOT)</code>.
        </li>
        <li>
          <strong>A power with two stars.</strong> <code>difference ** 2</code> is the
          square.
        </li>
        <li>
          <strong>math.sqrt and math.ceil.</strong> The root, and the next whole number up:
          a count of questions is rounded up, never down.
        </li>
        <li>
          <strong>A return for each case.</strong> <code>verdict</code> returns at the first
          test that holds, and the last line is what is left.
        </li>
        <li>
          <strong>A list of tuples with four names in the line of a loop.</strong>{' '}
          <code>for name, won, lost, questions in COMPARISONS</code>.
        </li>
        <li>
          <strong>A comma for thousands in a format.</strong> <code>{'f"{size:,}"'}</code>{' '}
          prints 1,735; <code>:.1f</code> keeps one decimal.
        </li>
        <li>
          <strong>Two strings side by side in brackets.</strong> Python joins them into
          one, which is how a long line of output is written over two lines of code.
        </li>
        <li>
          <strong>assert with a message.</strong> Seven facts about the result are checked
          before <code>OK</code> is printed.
        </li>
      </ol>
      <p><strong>Trace the comparison that shipped</strong>, and then the size.</p>
      <table>
        <thead><tr><th>step</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>won, lost, questions</td><td>21, 18, 200</td></tr>
          <tr><td>difference</td><td>(21 - 18) / 200 = 0.015</td></tr>
          <tr><td>disagree</td><td>(21 + 18) / 200 = 0.195</td></tr>
          <tr><td>error</td><td>the root of (0.195 - 0.015 ** 2) / 200 = 0.0312</td></tr>
          <tr><td>the range</td><td>0.015 - 1.96 * 0.0312 = -0.046, and 0.015 + 1.96 * 0.0312 = 0.076</td></tr>
          <tr><td>verdict</td><td>the range begins under zero and ends over it: cannot tell</td></tr>
          <tr><td>needed(0.20, 0.03)</td><td>2.8 ** 2 * (0.20 - 0.03 ** 2) / 0.03 ** 2 = 1734.4, so 1,735</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The difference that matters is written down
        first, because a number chosen after the result is chosen by the result. Both
        prompts answer the same questions, because what is hard for one is mostly hard for
        the other, and that cancels: only the questions on which they disagree carry the
        comparison. 2.8 standard errors and not 1.96, because at 1.96 a true difference of
        that size clears zero in only every second comparison; 0.84 more makes it four in
        five. Cannot tell is a result too: the range says how large the difference could
        still be. And what shipped stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever is decided by a difference
        needs a number of cases that fits the difference. The limits: the size is only as
        good as the pilot, and a pilot of 40 questions is rough. Half the difference takes
        four times the questions, so 1 point takes 15,673. The size is for one reading at
        the end; whoever looks again and again, and stops at the first clear range, finds
        winners that are not there. And questions that hang together, such as five about
        one document, count for fewer than their number.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ComparisonSizeViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. At the top left the pilot is a grid of forty squares, bright
          where only one of the two prompts was right. Under it, on a scale of points with
          zero in the middle, the comparison that shipped is a dot at 1.5 points, and its
          range grows from the dot until it reaches across zero: as shipped the new prompt
          is better, and with the rule the comparison cannot tell. On the right, a curve
          gives the smallest difference that a comparison can show against its number of
          questions. A dotted line marks the difference that matters, and the curve meets
          it at 1,735 questions. Run again on that many, the range is short and clear of
          zero. A second curve, for the practice variation, lies higher. Lines at the bottom
          give both results and the result of the practice variation. Step through with the
          buttons. The figure rests for two minutes before it plays again, and the motion
          setting in the site header can slow or stop it. Every result comes from the same
          functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Whoever is ahead is the better prompt (what shipped)',
      preferWhen: 'Never for a decision. It is a fine first look.',
      cost: 'With 200 questions it named the worse of two prompts in 293 of 2,000 seeded comparisons, and a winner between two equally good ones in 1,866.',
    },
    {
      name: 'A size from the difference that matters, and a range that must clear zero (this lesson)',
      preferWhen: 'A decision hangs on a difference of a known size, and both prompts can answer the same questions.',
      cost: 'A pilot, and many questions: 1,735 for 3 points here, and four times as many for half the difference. One reading, at the end.',
    },
    {
      name: 'A sequential test, with limits set for every look (as clinical trials use)',
      preferWhen: 'Every question is costly to answer or to grade, and a large difference should end the comparison early.',
      cost: 'The looks are planned before the first one, and each needs a wider range than the plain one. Read with the plain range, 18 looks named a winner between two equal prompts in 498 of 2,000 seeded comparisons.',
    },
  ],
};
