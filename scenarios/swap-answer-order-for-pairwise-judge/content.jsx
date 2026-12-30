import CodeBlock from '../../src/components/CodeBlock.jsx';
import JudgeOrderViz from './visuals/JudgeOrderViz.jsx';
import solutionSource from './python/src/judge_orders/solution.py?raw';
import starterSource from './python/src/judge_orders/starter.py?raw';
import answerSource from './python/src/judge_orders/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit compares two prompts by asking a judge model which of two answers is better. The harness always
        showed prompt A&apos;s answer first, and a judge tends to favor the answer it reads first. A won 9 of 12
        questions, and the team was about to ship it. Shown second, the same answers lose 4 to 8: the count was
        measuring the judge&apos;s habit as much as the prompts.
      </p>
      <p>
        <strong>The action to practice:</strong> ask a pairwise judge twice, once in each order. The rule fits in
        three sentences:
      </p>
      <ul>
        <li>Judge every pair twice, with the two answers in the opposite order the second time.</li>
        <li>Give a prompt the win only when the judge picks it both times; a judge that changes its mind with the order has decided nothing.</li>
        <li>Report how often the judge chose the answer it read first, because that number can reveal a preference for the first position.</li>
      </ul>
      <p>
        <strong>Input.</strong> The judge&apos;s verdicts for twelve questions, inline. Each question has two
        verdicts, one for each order, and a verdict names a position: <em>first</em> or <em>second</em>.
      </p>
      <table>
        <thead><tr><th>with A&apos;s answer first</th><th>with B&apos;s answer first</th><th>questions</th></tr></thead>
        <tbody>
          <tr><td>first</td><td>second</td><td>q01, q04, q08, q11</td></tr>
          <tr><td>second</td><td>first</td><td>q03, q07, q10</td></tr>
          <tr><td>first</td><td>first</td><td>q02, q05, q06, q09, q12</td></tr>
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
        Change one behavior. The worked example counts every question on which the judge changed its mind as a tie.
        That is 5 of the 12. Give each prompt half a point for each tie. Write <code>half_points</code>: each of the two judgments of a question
        gives half a point to the prompt it picks. A question that the judge decides the same way twice is still
        worth a whole point, and one on which it only picked the first answer gives half a point to each prompt.
        The file below is the worked solution with a version of that function that gives a whole point for every
        judgment, and a check at the bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Start with <code>points = {'{'}&quot;A&quot;: 0.0, &quot;B&quot;: 0.0{'}'}</code>.
        For every question, add 0.5 to <code>points[pick(&quot;AB&quot;, a_first)]</code> and 0.5 to{' '}
        <code>points[pick(&quot;BA&quot;, b_first)]</code>. The worked <code>pick</code> already turns a position
        into a prompt for either order.
      </p>
      <p>
        <strong>Expected result.</strong> A has 6.5 points and B has 5.5, of 12. The lead of A is as small as in
        the worked example, and no question was thrown away.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The call <code>pick(&quot;AB&quot;, a_first)</code> returns a letter, and that letter is used at once
          as the key of the dictionary. A question the judge decided twice the same way adds two halves to one
          prompt; a question decided by position adds one half to each. So the points are the wins plus half of
          every tie, and the lead is the same by either rule, here one question. What changes is what the report
          shows: the half points hide how many questions the judge could not decide, so print the ties beside
          them. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/judge_orders/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twelve pairs of verdicts, pick (a position turned into a prompt), one_order (the wins from one pass, which is what shipped), both_orders (a win only when the judge picks the same prompt twice), first_picks (how often it chose the answer it read first), and a demonstration that prints all of them, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/judge_orders/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s verdicts, pick, and counts with a half_points that gives a whole point for every judgment, and a check for it. Prints NOT OK until each judgment is worth half a point.' },
    { path: 'python/src/judge_orders/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every tally against an independent count of the four kinds of question, the refusal of a verdict that is neither first nor second, a judge that never changes its mind and one that only reads the first answer, and the practice variation, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/verdicts.json', role: 'fixture', language: 'json',
      description: 'The twelve pairs of verdicts exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of verdicts that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of verdicts; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the pass that shipped gives A 9
        and B 3; both orders give A 4, B 3, and 5 ties; every question is a win or a tie, and a prompt never has
        more wins in both orders than in one pass; and the other pass alone gives A 4 and B 8. Run your copy and
        compare its output with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a verdict that is neither <em>first</em> nor <em>second</em>, such
        as <em>tie</em>, or <em>First</em> with a capital letter. A judge model writes such things, and{' '}
        <code>pick</code> raises a <code>ValueError</code> that shows the verdict. Without that check, every
        unknown verdict would be counted for the second answer.
      </p>
      <p>
        <strong>What shipped, on the same verdicts.</strong> One pass says A leads 9 to 3. The other pass says B
        leads 8 to 4. Both are the same judge on the same answers. Over the 24 judgments it chose the answer it
        read first 17 times, 70.8%, where a judge with no taste for position would be near half.
      </p>
      <p>
        <strong>How it was checked.</strong> On three hundred seeded random sets of verdicts, every tally equals
        an independent count that sorts the questions into four kinds by their two verdicts, and naming the
        prompts the other way round mirrors every number. A simulated judge with equal prompts and a taste for
        the first position reported A ahead 710 to 290 in one pass of a thousand questions, and 318 to 682 in
        the other; both orders gave 228 to 200, with 572 ties. When A was really better, both orders still said
        so, 369 to 80. And of three hundred evaluations of twelve questions with equal prompts, one pass showed
        A ahead 9 to 3 or better in 140.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: twelve pairs of verdicts, a function that turns a position into a prompt,
        the count from one pass, the count from both, and a demonstration. Here is its Python, construct by
        construct.
      </p>
      <ol>
        <li>
          <strong>A list of tuples.</strong> Each row of <code>VERDICTS</code> is a tuple of three strings: the
          question, the verdict with A&apos;s answer first, and the verdict with B&apos;s answer first.
        </li>
        <li>
          <strong>Indexing a string.</strong> <code>order</code> is &quot;AB&quot; or &quot;BA&quot;, so{' '}
          <code>order[0]</code> is the prompt whose answer was shown first, and <code>order[1]</code> the other.
          The string itself is the translation table.
        </li>
        <li>
          <strong>Membership in a tuple.</strong> <code>verdict not in (&quot;first&quot;, &quot;second&quot;)</code>{' '}
          is true for anything else, and then <code>raise ValueError(...)</code> stops the count. In the
          message, <code>!r</code> shows the verdict with its quotes.
        </li>
        <li>
          <strong>A conditional expression.</strong> <code>order[0] if verdict == &quot;first&quot; else order[1]</code>{' '}
          is one value chosen by a test. The same form picks the verdict of the pass that is being counted.
        </li>
        <li>
          <strong>Unpacking in a for loop.</strong> <code>for question, a_first, b_first in verdicts</code> names
          the three parts of each row.
        </li>
        <li>
          <strong>A Counter.</strong> <code>tally[key] += 1</code> works for a key that was never seen, because a{' '}
          <code>Counter</code> starts every key at 0. Reading a key that never came, such as{' '}
          <code>fair[&quot;tie&quot;]</code>, gives 0 as well.
        </li>
        <li>
          <strong>An expression as a key.</strong> <code>tally[once if once == again else &quot;tie&quot;] += 1</code>{' '}
          decides between the prompt and the word tie right inside the brackets.
        </li>
        <li>
          <strong>A loop over two pairs.</strong> <code>for order, verdict in ((&quot;AB&quot;, a_first), (&quot;BA&quot;, b_first))</code>{' '}
          runs the same two lines for each pass, where copying them would invite a mistake in one copy.
        </li>
        <li>
          <strong>Widths in an f-string.</strong> <code>:&lt;10</code> left-aligns a value in ten characters, and{' '}
          <code>:.1%</code> prints a share as a percentage with one decimal.
        </li>
      </ol>
      <p><strong>Trace three questions,</strong> one of each kind.</p>
      <table>
        <thead><tr><th>question</th><th>A first: verdict</th><th>pick</th><th>B first: verdict</th><th>pick</th><th>result</th></tr></thead>
        <tbody>
          <tr><td>q01</td><td>first</td><td>A</td><td>second</td><td>A</td><td>A wins</td></tr>
          <tr><td>q02</td><td>first</td><td>A</td><td>first</td><td>B</td><td>tie</td></tr>
          <tr><td>q03</td><td>second</td><td>B</td><td>first</td><td>B</td><td>B wins</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The verdicts stay as positions, the way the judge gave them, and
        are translated in one place, so that the order of each pass cannot be confused. A disagreement between
        the two passes is a tie and not half a win, because it is the judge that failed there, and the report
        should show how often. A verdict outside the two words stops the count, because a silent default would
        hand every malformed reply to one prompt. And the share of first picks is printed with the result,
        because it shows how often the first position wins.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> When a measurement can depend on something that should not
        matter, measure twice with that thing reversed, and keep what survives. The same pattern shuffles the
        options of a multiple-choice question, or swaps which model is called first. Its limits here: both
        orders cost twice the judge calls. Twelve questions are few: 4 against 3 is no evidence for either
        prompt. Ties are not all bias, because a fair judge that cannot tell two answers apart also disagrees
        with itself; in a simulation it did so on half of a thousand questions. And a judge can have other
        habits that swapping does not cancel, such as a taste for longer answers.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <JudgeOrderViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twelve questions at a reading pace: a little under half
          a minute in all. Each question is a row. In the first column are the two answers as the judge read
          them in the first pass, A&apos;s answer on the left, with the one it picked filling in out of its
          middle. Then a token leaves every pick and goes to the count that shipped, on the right: A 9, B 3. Then
          the second column fills in, with B&apos;s answer on the left this time, and its picks go to its count:
          A 4, B 8. Where the filled box changes sides between the two columns, the judge picked the same prompt
          twice, and the result says which one wins. Where the filled box stays on the left in both columns, the
          judge followed the position, and the result is a tie. The two picks of each question travel to its
          result together, and the result is written as they meet. The counts on
          the right end with both passes, A 4, B 3, and 5 ties, and with the share of first picks, 17 of 24. The
          last step states the practice variation. Step through with the buttons. The figure rests for two
          minutes before it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One pass, with the same prompt always first (what shipped)',
      preferWhen: 'You have measured the judge and it has no taste for position: its share of first picks is near one half.',
      cost: 'Whatever the judge favors in the first position is added to one prompt. Here it turned 4 against 3 into 9 against 3, and with equal prompts it showed a lead of 9 to 3 or better in 140 of 300 small evaluations.',
    },
    {
      name: 'Both orders, and a win only when they agree (this lesson)',
      preferWhen: 'The result decides what ships, and you want to see how often the judge could not decide.',
      cost: 'Twice the judge calls, and fewer decided questions: 7 of 12 here. A small evaluation gets smaller.',
    },
    {
      name: 'A random order for each question, one pass',
      preferWhen: 'The evaluation is large, and one call for each question is all the budget allows.',
      cost: 'The habit of the judge turns into noise that is spread over both prompts, so it no longer favors one, and you never see how large it is. With few questions the noise can still decide the result.',
    },
  ],
};
