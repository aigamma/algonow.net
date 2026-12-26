import CodeBlock from '../../src/components/CodeBlock.jsx';
import BreakEvenViz from './visuals/BreakEvenViz.jsx';
import solutionSource from './python/src/break_even/solution.py?raw';
import starterSource from './python/src/break_even/starter.py?raw';
import answerSource from './python/src/break_even/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import costsFixture from './python/fixtures/costs.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit pays a large model for every ticket that it classifies. A proposal to distill a
        small student compared two prices: the student costs a thirtieth of the teacher for each
        request, so it pays for itself. The proposal left out what the project costs once, and the
        requests that the student still hands to the teacher. For a feature with forty thousand
        requests a month, the saving repays the project in more than five years.
      </p>
      <p>
        <strong>The action to practice:</strong> work out the break-even volume before the
        project. The rule fits in three sentences:
      </p>
      <ul>
        <li>A request with the student costs the price of the student, plus the price of the teacher for the share of requests that the student hands on.</li>
        <li>The break-even volume is what the project costs once, divided by what one request saves; divided by the volume of a month, it is a number of months.</li>
        <li>When a request saves nothing there is no break-even, and the function says so and does not divide.</li>
      </ul>
      <p>
        <strong>Input.</strong> The prices of a teacher and a student for a million tokens, the
        tokens of one request, what the project costs once, and three features. All of it is
        inline. The prices are made up for the lesson: put your own in their place.
      </p>
      <table>
        <thead><tr><th>feature</th><th>requests a month</th><th>handed to the teacher</th></tr></thead>
        <tbody>
          <tr><td>ticket routing</td><td>40,000</td><td>15 percent</td></tr>
          <tr><td>spam filter</td><td>2,000,000</td><td>5 percent</td></tr>
          <tr><td>legal review</td><td>40,000</td><td>97 percent</td></tr>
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
        Change one behavior. The worked example pays for the student by the token, like the
        teacher. In fact the student will run on a server of its own, which costs sixty dollars a
        month whether a request comes or not. That cost comes off the saving of every month. As
        the practice file is written, <code>months</code> does not look at the hosting. Change it
        so that the months are the cost of the project divided by what is left of a month&apos;s
        saving after the hosting, and <code>None</code> when nothing is left. The file below has
        the prices, the project, the features, the functions of the worked example,{' '}
        <code>months</code> as shipped, and four checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> Work out the saving of one month first, with the volume, and take
        the hosting off it. Ask whether anything is left before dividing.
      </p>
      <p>
        <strong>Expected result.</strong> With sixty dollars a month for the server, ticket
        routing is repaid after 336.4 months and not 65.6, and the spam filter after 1.2 months
        as before.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          One line holds the change: the saving of a month, less the server. Then the same guard
          as before, and one division. There are three mistakes to look for: taking the constant
          and not the amount that is handed in; no guard for a server that costs more than a month
          saves, which gives a number of months below zero; and asking whether anything is left
          only when there is a server, which loses the <code>None</code> of the worked example. A
          cost that is the same every month decides at a small volume and hardly shows at a large
          one. In the measurement below, sixty dollars a month take the cases that are never
          repaid from 10 to 71 of 210. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/break_even/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: two prices for a million tokens, one request, the costs of the project, three features, request_cost (the dollars of one request), blended_cost (the student, and the teacher for what is handed on), one_time_cost, pays_shipped (what shipped: two prices compared), break_even (the requests after which the project is repaid), months, and a demonstration that prints the saving of a month and the months to break even for each feature. Runs alone.' },
    { path: 'python/src/break_even/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the prices, the project, the features, the functions of the worked example, months as shipped with a hosting that it does not look at, and four checks. Prints NOT OK until the hosting comes off the saving of every month.' },
    { path: 'python/src/break_even/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the cost of a request, the blended cost, the cost of the project, what shipped, and every break-even against one found another way, by adding up the bills of each way month after month in exact fractions until they cross, the limits of the sum, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/costs.json', role: 'fixture', language: 'json', source: costsFixture,
      description: 'The prices, the request, the project, and the features exactly as solution.py defines them, with the hosting of the practice variation; the animation runs on this copy and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: what shipped says
        yes; a million requests cost $2,280.00 with the teacher, and the project $4,886.80;
        ticket routing is repaid after 65.6 months and the spam filter after 1.2; legal review
        has no break-even; and the fewer requests are handed on, the sooner the project is
        repaid. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a feature with a small volume. Ticket routing saves
        $74.53 a month. The project cost $4,886.80, of which $3,600.00 is forty hours of
        engineering. That is 65.6 months. The comparison of the two prices was right, and the
        conclusion drawn from it was wrong.
      </p>
      <p>
        <strong>What shipped, on the same features.</strong> Yes to all three, since the student
        is cheaper for each request. With the break-even: 65.6 months, 1.2 months, and never.
      </p>
      <p>
        <strong>How it was checked.</strong> Every break-even is compared with one found another
        way. The bills of each way are added up month after month, in exact fractions, until the
        bill with the student is the lower one, and the first such month is the break-even
        rounded up. That holds for 210 combinations of ten volumes and twenty-one shares, with
        and without a server. In that grid the project is repaid within a year in 87 cases, in
        the second year in 18, later in 95, and never in 10. So half of the grid is repaid after
        more than two years or never, and what shipped says yes to all of it. A request saves
        nothing from a share of 96.7 percent handed to the teacher. Ticket routing would need
        218,567 requests a month to be repaid in a year. And when the price of the teacher falls
        by half after the project, its 65.6 months become 136.6.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two prices, one request, the project, three features, six
        small functions, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary with two prices.</strong> <code>{'price["in"]'}</code> and{' '}
          <code>{'price["out"]'}</code> are the dollars for a million tokens, each way.
        </li>
        <li>
          <strong>Units in one place.</strong> Tokens times dollars for a million tokens, divided
          by a million, are the dollars of one request. Only <code>request_cost</code> does this.
        </li>
        <li>
          <strong>A function that uses another.</strong> <code>blended_cost</code> calls{' '}
          <code>request_cost</code> twice, once for each model.
        </li>
        <li>
          <strong>A sum over a dictionary.</strong> <code>for item in PROJECT</code> goes over
          its keys, and <code>PROJECT[item]</code> is the cost under each.
        </li>
        <li>
          <strong>A guard before a division.</strong> <code>{'if saving <= 0: return None'}</code>{' '}
          answers first the case that cannot be divided.
        </li>
        <li>
          <strong>None passed on.</strong> <code>months</code> asks{' '}
          <code>if requests is None</code>, and gives <code>None</code> back itself.
        </li>
        <li>
          <strong>A value that is replaced.</strong> <code>after = "never"</code> stands unless
          there is a break-even, and then it is written over.
        </li>
        <li>
          <strong>math.ceil.</strong> It rounds up to the next whole number: requests come whole.
        </li>
        <li>
          <strong>Formats for money.</strong> <code>{':,.2f'}</code> writes two decimals with
          commas between the thousands, and <code>{':.0%'}</code> writes a share as a percentage.
        </li>
        <li>
          <strong>A minus sign in its place.</strong> <code>dollars</code> writes an amount below
          zero with the minus in front of the dollar sign.
        </li>
      </ol>
      <p><strong>Trace the three features</strong> through the sum.</p>
      <table>
        <thead><tr><th>feature</th><th>a month with the teacher</th><th>with the student</th><th>saved</th><th>months</th></tr></thead>
        <tbody>
          <tr><td>ticket routing</td><td>$91.20</td><td>$16.67</td><td>$74.53</td><td>65.6</td></tr>
          <tr><td>spam filter</td><td>$4,560.00</td><td>$377.60</td><td>$4,182.40</td><td>1.2</td></tr>
          <tr><td>legal review</td><td>$91.20</td><td>$91.46</td><td>-$0.26</td><td>none</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The price of a request says whether the student is
        cheaper to run. The cost of the project says what has to be earned back. Only the two
        together say whether to build it. The requests that are handed on belong to the price of
        the student, because the student is paid for every request and the teacher once more for
        those. <code>None</code> stands for never, and not a very large number, because never is
        another answer than late. The hours of engineering are in the project, and they are its
        largest part. And <code>pays_shipped</code> stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Before a project that saves on every
        request, divide what it costs once by what a request saves. The limits: the sum takes the
        volume to stay the same for the whole time. The price of the teacher next year is not in
        it, and prices fall. Quality is in it only as the share that is handed on, so a student
        that is wrong without handing on costs something that is not counted here. Training the
        student again when the tickets change is another project each time. A server that costs
        the same every month is the practice variation. And a faster answer, which may be the
        real reason for a student, is not in the sum at all.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <BreakEvenViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own three features at a reading pace: about
          thirty-one seconds in all. Two charts show dollars against months. First the two prices
          for a million requests are written. Then a dot marks where the bill with the student
          starts, at the cost of the project. For ticket routing the two bills are drawn over six
          years: the one with the teacher rises from nothing, the one with the student rises more
          slowly, and they meet after 65.6 months. For the spam filter the same two lines are
          drawn over three months, and they meet after 1.2. A line of text gives legal review,
          whose two bills never meet. Lines at the bottom sum up each way, and the last step
          gives the result of the practice variation. Step through with the buttons. The figure
          rests for two minutes before it plays again, and the motion setting in the site header
          can slow or stop it. Every result comes from the same functions run in the browser and
          is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Compare the price of one request (what shipped)',
      preferWhen: 'The change costs nothing to make, such as a switch to a cheaper model that is as good.',
      cost: 'It says yes to every student that is cheaper to run: half of the 210 cases were repaid after more than two years or never.',
    },
    {
      name: 'The break-even volume and its months (this lesson)',
      preferWhen: 'A project has a cost that is paid once, and a saving on every request.',
      cost: 'It takes the volume and the prices to stay as they are, it knows quality only as the share that is handed on, and it leaves the upkeep out.',
    },
    {
      name: 'Keep the teacher, and make its requests cheaper',
      preferWhen: 'The volume is small: a shorter prompt or a cache of answers saves from the first day, and has almost no project.',
      cost: 'It saves a part of the bill of the teacher, where a student cuts that bill to a fraction, so at a large volume the student is ahead.',
    },
  ],
};
