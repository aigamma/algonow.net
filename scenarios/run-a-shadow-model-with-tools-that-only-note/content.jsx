import CodeBlock from '../../src/components/CodeBlock.jsx';
import ShadowRunViz from './visuals/ShadowRunViz.jsx';
import solutionSource from './python/src/shadow_run/solution.py?raw';
import starterSource from './python/src/shadow_run/starter.py?raw';
import answerSource from './python/src/shadow_run/practice_answer.py?raw';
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
        Orbit wants to replace the model that answers its support tickets. Before
        the switch, a candidate answers the same live tickets in the shadow of the
        model in use: its answers are compared and thrown away. But the handler
        that ran the candidate was the handler that ran the live model, with the
        same tools. So the refunds of the candidate were paid as well: some orders
        twice, and some that the live model had refused. In the measurement below,
        with every tenth of 6,000 tickets mirrored, the shadow paid 349 refunds
        that should not have been paid, 13,108.00.
      </p>
      <p>
        <strong>The action to practice:</strong> run a shadow model with tools that
        only note. The rule fits in three sentences:
      </p>
      <ul>
        <li>A shadow run is told that it is one: it comes with a list for its notes.</li>
        <li>It may read. A call to a tool that is not on the list of reads is written down and not run.</li>
        <li>The notes are the evidence: what the candidate would have done, beside what was done.</li>
      </ul>
      <p>
        <strong>Input.</strong> Eight tickets that ask for money back, each with its
        order and a sum in cents; the days since each order was delivered; and two
        stand-ins for models. The live model refunds within 30 days. The candidate
        refunds within 45 days, and leaves a sum over 100.00 to a person. All of it
        is inline. Four of the eight tickets:
      </p>
      <table>
        <thead><tr><th>order</th><th>days</th><th>sum</th><th>live model</th><th>candidate</th></tr></thead>
        <tbody>
          <tr><td>A1</td><td>12</td><td>15.00</td><td>refund</td><td>refund</td></tr>
          <tr><td>A2</td><td>40</td><td>42.00</td><td>no call</td><td>refund</td></tr>
          <tr><td>A5</td><td>61</td><td>39.00</td><td>no call</td><td>no call</td></tr>
          <tr><td>A6</td><td>25</td><td>129.00</td><td>refund</td><td>no call</td></tr>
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
        Change one behavior. A shadow run must not be able to hurt a ticket in any
        way. The worked example saw to it that it cannot act. But the candidate is
        new, and new things fail: in the practice file it gives no answer in time
        for one ticket, and for another it makes a call that the handler cannot
        read. As the file is written, such an error ends the ticket, which the live
        model had answered well, and every ticket after it. Change{' '}
        <code>serve</code> so that whatever goes wrong in the shadow run is written
        down, with the order and the name of the error, and the next ticket is
        served. An error of the live model must still pass on to its caller. The
        file below has the same eight tickets, <code>serve</code> as shipped, and
        five checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> the candidate failed on 2 of them: A2 TimeoutError, A7 ValueError
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The call to the live model stands outside the <code>try</code>, so its
          errors pass on as before. The shadow run stands inside, alone.{' '}
          <code>except Exception as error</code> catches whatever went wrong there
          and gives it a name, and <code>type(error).__name__</code> is the name of
          its kind as text. The catch is wide on purpose. In most code a wide catch
          hides faults; here the fault is written down with its order, and nothing
          a shadow does may reach a customer. In the measurement a candidate that
          failed on 22 of 600 mirrored tickets ended 22 requests with an error as
          the file ships, after the live model had answered them; with a try of its
          own none, and 22 failures were written down. Everything outside the
          marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/shadow_run/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own eight tickets. Runs alone.' },
    { path: 'python/src/shadow_run/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a failure of the shadow run is written down and the next ticket is served.' },
    { path: 'python/src/shadow_run/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the eight tickets of the lesson and on small inputs made for one purpose each, and checks the practice variation with six wrong versions of it. The same functions on 6,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The eight tickets and the days of their orders as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        as shipped nine refunds were paid, 301.00; which orders were paid twice and
        which although the live model refused; that with the rule the ledger holds
        the four refunds of the live model and nothing else; that there are five
        notes, and what the first one is; what the notes say the candidate would do
        differently; and that a shadow run whose list for notes is still empty
        writes its call down and pays nothing. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a handler that is used a second time.
        The answer of a shadow is thrown away, so the run looks harmless. But the
        handler does more than make an answer: it runs the calls that the model
        makes, and what a tool did is not thrown away with the answer.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> Nine refunds were paid,
        301.00: A1, A3, and A8 twice, and A2 and A7 although the live model had
        refused them. With the rule four refunds are paid, 168.00, all by the live
        model, and the five calls of the shadow are five notes.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 6,000 seeded
        tickets, of which every tenth is mirrored, and all of it is made up. As
        shipped 4,293 refunds were paid where the live model made 3,944: 283 orders
        twice and 66 that it had refused, 13,108.00. With the rule 3,944 were paid,
        and the 349 calls of the shadow were 349 notes. The notes did their work:
        they showed that the candidate answers 26.0 percent of the mirrored tickets
        differently, where over all 6,000 tickets it is 26.7 percent. It would
        refund 66 that the live model refused, 2,596.00, and would not refund 90
        that it paid, 16,290.00. The price is load: 6,600 model calls and 6,600
        look-ups for 6,000 tickets, with the rule as without it. With every ticket
        mirrored, the shadow as shipped paid 3,618 refunds, 137,616.00.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the orders and the tickets, two tools, two
        stand-in models, <code>run</code>, <code>answer</code>, <code>serve</code>,
        three small functions for the report, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary of functions.</strong> <code>TOOLS</code> maps a name
          to a function. <code>TOOLS[name]</code> is that function, and{' '}
          <code>(**arguments)</code> calls it with a dictionary as its named
          arguments.
        </li>
        <li>
          <strong>A call as data.</strong> A model returns a list of calls, each a
          name and a dictionary of arguments. The model only asks. The handler
          decides what is run.
        </li>
        <li>
          <strong>A default argument.</strong> <code>notes=None</code> in the{' '}
          <code>def</code> line: a caller that leaves it out gets a live run.
        </li>
        <li>
          <strong><code>is not None</code>, and not the truth of the list.</strong>{' '}
          An empty list counts as false, and the list for notes is empty when a
          shadow run begins. <code>if notes</code> would run the first call of
          every shadow run. <code>if notes is not None</code> asks the right
          question: was a list given at all?
        </li>
        <li>
          <strong>A set, and <code>not in</code>.</strong> <code>READS</code> names
          the tools that change nothing, and <code>name not in READS</code> is true
          for every other tool.
        </li>
        <li>
          <strong>One list, changed in place.</strong> <code>LEDGER.append</code>{' '}
          adds a payment, <code>list(LEDGER)</code> is a copy to keep, and{' '}
          <code>LEDGER.clear()</code> empties the same list.
        </li>
        <li>
          <strong>Set arithmetic with the keys of a dictionary.</strong>{' '}
          <code>would.keys() - by_live</code> are the orders with a note that the
          live model did not refund.
        </li>
        <li>
          <strong>Money in whole cents,</strong> printed with <code>.2f</code>, and
          assert with a message.
        </li>
      </ol>
      <p><strong>Trace four tickets</strong> through both runs.</p>
      <table>
        <thead><tr><th>order</th><th>live model</th><th>shadow</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>A1</td><td>refund 15.00</td><td>refund 15.00</td><td>paid twice</td><td>paid once, and noted</td></tr>
          <tr><td>A2</td><td>no call</td><td>refund 42.00</td><td>paid, though refused</td><td>noted</td></tr>
          <tr><td>A5</td><td>no call</td><td>no call</td><td>nothing</td><td>nothing</td></tr>
          <tr><td>A6</td><td>refund 129.00</td><td>no call</td><td>paid once</td><td>paid once</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The check stands in <code>run</code>,
        the one place that every call passes, so no caller can forget it. The list
        names the reads and not the tools that act: a tool that is added next year
        is written down until someone puts it on the list, and a call to a tool
        that does not exist is written down as well. The reads of a shadow are
        run, because the candidate needs what they return to decide. And a note
        keeps the name and the arguments as they came, since they are the result
        of the trial.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A trial on live requests must
        be unable to act. The limits: the list of reads is a claim that someone has
        to keep true, and a look-up that marks an order as seen, or that costs
        money for each call, is not a read. A shadow costs a second model call and
        a second read for every mirrored ticket. A run that would go on after an
        act gets the word noted where the answer of the tool would be: here the
        refund is the last step, and with more steps the rest of a shadow run is
        not what it would have been. A key that makes a repeated refund harmless
        could have stopped the double payments, but not the two refunds that only
        the candidate made. A canary, in which the candidate really answers a
        small share of the customers, comes after a shadow and not in its place.
        And the two models here are rules of thumb that stand in for models.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <ShadowRunViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. A table gets a row for each of the eight tickets,
          with the call of the live model and what it paid: four refunds. Then the
          calls of the candidate come in beside them, in its shadow. As shipped its
          five refunds are paid as well, and their sums stand in the paid column in
          red. With the rule they leave that column, row after row, and stand in
          the notes in green. A line counts the look-ups, which are still run.
          Marks then show the three tickets that the two models answer differently,
          and amber words the two tickets on which the candidate of the practice
          variation fails. Three lines give the results, and a last line the
          practice variation. In motion, each red sum turns green where it stood and
          glides into the notes, and each mark grows from its middle. Step through with
          the buttons. The figure rests for two minutes before it plays again, and the
          motion setting in the site header can slow or stop it. Every result comes from
          the same functions in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Run the shadow through the same handler, with the same tools (what shipped)',
      preferWhen: 'Never: the answer of a shadow is thrown away, and what its tools did is not.',
      cost: 'With every tenth of 6,000 tickets mirrored, 349 refunds that should not have been paid, 13,108.00: 283 orders twice and 66 that the live model had refused.',
    },
    {
      name: 'A shadow run that may read, and writes every other call down (this lesson)',
      preferWhen: 'A candidate has to be seen on live requests before it answers a customer, and its tools can be told apart: the reads, and the rest.',
      cost: 'A second model call and a second read for every mirrored ticket (6,600 of each for 6,000 tickets), a list of reads that someone has to keep true, and nothing is learned about what the candidate would do after an act.',
    },
    {
      name: 'Replay recorded tickets, with recorded answers of the tools',
      preferWhen: 'The tickets can be kept, and yesterday is like today: no load on the live system, no tool is touched at all, and every candidate can be run on the same tickets.',
      cost: 'An order that has changed since is read as it was, and a call that the recording does not hold has no answer.',
    },
  ],
};
