import CodeBlock from '../../src/components/CodeBlock.jsx';
import SpendCapViz from './visuals/SpendCapViz.jsx';
import solutionSource from './python/src/spend_cap/solution.py?raw';
import starterSource from './python/src/spend_cap/starter.py?raw';
import answerSource from './python/src/spend_cap/practice_answer.py?raw';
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
        Orbit pays a large teacher model to label tickets for a small one. Before a run,
        the script that shipped added up the tokens of the tickets, saw that they cost
        less than the budget, and began. It never looked at the money again. But a
        teacher also writes, and what it writes costs five times as much a token as
        what it reads: the run of this lesson was planned at under two cents and cost
        nearly five.
      </p>
      <p>
        <strong>The action to practice:</strong> stop a run before it can pass its
        budget. The rule fits in three sentences:
      </p>
      <ul>
        <li>Before every call, set aside the most that the call can cost: its input, and the longest answer that it may write.</li>
        <li>Stop before the call that could pass the budget.</li>
        <li>After a call, add what it really cost, so that the rest of what was set aside is free again.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight tickets with their tokens, two prices, a limit of
        400 tokens for an answer, and a budget of two cents. The prices are made up.
        All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>tickets labeled</th><th>spent</th><th>against the budget of $0.020000</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>8 of 8</td><td>$0.048360</td><td>$0.028360 over</td></tr>
          <tr><td>with the rule</td><td>3 of 8</td><td>$0.019350</td><td>$0.000650 left</td></tr>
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
        Change one behavior. Orbit now sends up to four calls at once, to finish sooner.
        As the practice file is written, a call joins a group when the money that is
        already paid, plus the worst case of that call, stays within the budget. The
        calls of the group that are still on their way are not counted, so each of four
        calls can be given the same room. Change <code>run</code> so that the worst
        cases of the calls that are on their way count as spent, until those calls
        come back with what they really cost. The file below has the same tickets and
        the same budget, <code>run</code> as shipped, and three checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 3 of 8 tickets labeled for $0.019350, in 2 groups
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A second running total, <code>promised</code>, begins at zero with every
          group and grows by the worst case of each call that joins. There are two
          mistakes to look for. One is never to let a promise go: then money that came
          back stays locked, and the run stops early. The other is to set aside what a
          call will really cost, which is not known before the call. In the seeded
          measurement with long documents, 16 calls at once passed a budget of 20
          dollars in 186 of 200 orders as the practice file shipped, by up to 2.41
          dollars, and in none with the answer. Everything outside the marked region
          is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/spend_cap/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight tickets, prices, and budget. Runs alone.' },
    { path: 'python/src/spend_cap/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the calls that are on their way count as spent.' },
    { path: 'python/src/spend_cap/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the eight tickets and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions on 5,000 seeded tickets and 300 seeded long documents are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The budget, the prices, the limit, and the eight tickets as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that the
        estimate said yes and the bill passed the budget; that with the rule the budget
        holds; that three tickets are labeled, with a stop before the fourth; that the
        call that was not made could have passed the budget; that the worst case of
        every call is at least what the call cost; and that money is written as text
        correctly. Run your copy and compare its output with the expected output
        above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like a careful plan: someone did count
        the tokens before the run. But the count had only what goes in, and one number
        before a run is not a limit during it.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped: 8 of 8 labeled
        for $0.048360, where the budget was $0.020000. With the rule: 3 of 8 for
        $0.019350.
      </p>
      <p>
        <strong>How it was checked.</strong> The rule is compared with a count made
        another way on 200 seeded sets. The measurement has 5,000 seeded tickets and a
        budget of 12 dollars, at the prices of the lesson. All of it is made up. As
        shipped, the input alone was estimated at 7.77 dollars, the run began, and it
        cost 24.80. With the rule, 2,410 tickets were labeled for 11.997894 dollars.
        What shipped is all or nothing: with a budget of 6 dollars its estimate was
        over the budget and it labeled no ticket, where the rule labeled 1,208. The
        other ways were measured as well, each over 200 orders of the tickets. A look
        at the money after every call ended over the budget every time, by under a
        cent. Setting aside a typical answer of 227 tokens ended over it in 44 orders.
        The rule never did, and left half a cent on average. With calls that are
        large and go out together, the gap grows: on 300 long documents, a look after
        every group of 16 calls passed a budget of 20 dollars by up to 2.85.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: two prices, the limit, the budget, the tickets,{' '}
        <code>teacher</code>, <code>cost</code>, <code>dollars</code>,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, and a demonstration. Here is
        its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Whole numbers for money.</strong> An amount is a number of millionths
          of a dollar, so every sum is exact; <code>0.1 + 0.2</code> is not{' '}
          <code>0.3</code> in decimal fractions.
        </li>
        <li>
          <strong>A tuple taken apart in the for line.</strong>{' '}
          <code>for name, tokens_in, tokens_out in tickets</code> names the three
          parts of each ticket.
        </li>
        <li>
          <strong>A place in a tuple.</strong> <code>ticket[1]</code> is the input,
          the one number that is known before the call.
        </li>
        <li>
          <strong>Three results from one function.</strong> The caller writes{' '}
          <code>labels, spent, stopped = by_the_rule(...)</code>.
        </li>
        <li>
          <strong>A running total.</strong> <code>spent += cost(...)</code> after
          every call.
        </li>
        <li>
          <strong>A return in the middle of a loop.</strong> The run ends at the first
          call that could pass the budget, and says at which ticket.
        </li>
        <li>
          <strong>None for no stop.</strong> A run that reaches the end has no ticket
          to name.
        </li>
        <li>
          <strong>Whole division and its remainder.</strong>{' '}
          <code>amount // 1000000</code> is the dollars, and{' '}
          <code>amount % 1000000</code> the millionths.
        </li>
        <li>
          <strong>A number filled with zeros.</strong> <code>:06d</code> writes 650 as
          000650.
        </li>
        <li>
          <strong>Two comparisons in one, and assert with a message.</strong>{' '}
          <code>{'estimate <= BUDGET < spent'}</code> is true when both hold.
        </li>
      </ol>
      <p><strong>Trace the rule</strong> through its four decisions. Amounts are in millionths of a dollar.</p>
      <table>
        <thead><tr><th>ticket</th><th>spent before</th><th>worst case</th><th>spent, and the worst case</th><th>decision</th><th>real cost</th></tr></thead>
        <tbody>
          <tr><td>t1</td><td>0</td><td>7,860</td><td>7,860</td><td>call</td><td>6,510</td></tr>
          <tr><td>t2</td><td>6,510</td><td>7,440</td><td>13,950</td><td>call</td><td>4,140</td></tr>
          <tr><td>t3</td><td>10,650</td><td>8,700</td><td>19,350</td><td>call</td><td>8,700</td></tr>
          <tr><td>t4</td><td>19,350</td><td>7,050</td><td>26,400, over 20,000</td><td>stop</td><td>not made</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The worst case, and not a typical one,
        because a budget that holds on average does not hold. The check comes before
        the call, because money that is spent cannot be taken back. The run stops at
        the first ticket that may not fit and does not skip ahead to a smaller one,
        so the labeled tickets are the first ones and the next run goes on where this
        one stopped. And the real cost replaces the worst case after every call:
        setting the worst case aside for good would have labeled two tickets here.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever is limited, money,
        tokens, or time, is set aside at its worst before the work and settled at its
        real size after it. The rule needs three things from the provider, and in the
        Claude API they are the token counting endpoint for the input, the limit{' '}
        <code>max_tokens</code>, which is a hard cap on what a call writes, its
        thinking included, and the <code>usage</code> that comes back with every
        answer. The limits: that count is an estimate that might differ by a small
        amount, so a careful rule adds a margin to it. With calls that read up to 5
        percent more than was counted, a made-up size, the rule passed a budget of 20
        dollars in 2 of 200 orders of the long documents, by under a third of a cent,
        and with 5 percent added to every count in none. The worst case here is for a
        plain call; tools that the provider runs, a second model that takes over, or
        input that is billed at another rate each need a worst case of their own. The
        rule leaves a little money unspent, and it labels 2 tickets fewer than a look
        after every call did. And an answer that reaches the limit is cut: 1,154 of
        5,000 in the measurement, which have to be dealt with before training.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SpendCapViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about thirty
          seconds in all. Money runs from left to right, with a bar at the budget. The first row
          is the estimate of the script that shipped, from the input alone, which ends before the
          bar. The second row is the run as it shipped: a segment for each of eight calls, red
          from the fourth on, far past the bar. The third row is the run with the rule: before
          each call a thin bar over the row shows what the call could cost, and then a green
          segment shows what it did cost. For the fourth ticket the thin bar is red and reaches
          past the budget, and the run stops. A last line gives the practice variation. In motion,
          the bar of the budget grows down, the estimate and every segment grow from the left,
          each thin bar grows as its call begins, rings close on the budget, the estimate, the
          call that passes the budget, the money past it, the first thin bar, the call that is not
          made, and what the rule paid, and every text rises in. Step through with the buttons.
          The figure rests for two minutes before it plays again, and the motion setting in the
          site header can slow or stop it. Every result comes from the same functions in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'One estimate of the whole file before the run (what shipped)',
      preferWhen: 'The question is whether a run is worth starting at all: then beside the rule, and with the output in it.',
      cost: 'From the input alone it said 7.77 dollars for a run that cost 24.80. With the longest answer for every ticket it says 37.77, and the run may not begin, though 2,410 tickets fit a budget of 12.',
    },
    {
      name: 'A look at the money after every call',
      preferWhen: 'The calls are small, they go out one at a time, and a budget that is passed by one call is no harm.',
      cost: 'It ended over the budget in 200 of 200 orders, by under a cent here. With 16 long documents at once, a look after every group passed a budget of 20 dollars by up to 2.85.',
    },
    {
      name: 'Set aside the worst case before every call (this lesson)',
      preferWhen: 'The budget has to hold: a limit that someone signed, a card that is charged, a run that nobody watches.',
      cost: 'It needs the input counted before each call and a limit on the answer. It left half a cent of 12 dollars unspent on average, and labeled 2 tickets fewer than a look after every call.',
    },
  ],
};
