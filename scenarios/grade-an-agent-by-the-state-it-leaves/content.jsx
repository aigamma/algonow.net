import CodeBlock from '../../src/components/CodeBlock.jsx';
import EndStateViz from './visuals/EndStateViz.jsx';
import solutionSource from './python/src/end_state/solution.py?raw';
import starterSource from './python/src/end_state/starter.py?raw';
import answerSource from './python/src/end_state/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import runsFixture from './python/fixtures/runs.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's support agent works with tools: it can look an order up, refund it,
        cancel it, and send an email. The test for it kept one list of calls for each
        task, the reference, and a run passed when its calls were that list. A new
        version of the agent looks an order up before it changes it. It did the tasks
        better, and it failed nearly every test. In the measurement below, a careful
        agent was right in 1,826 of 2,000 runs and passed 16 of them; a terse one was
        right in 1,487 and passed 1,410.
      </p>
      <p>
        <strong>The action to practice:</strong> grade an agent by the state it
        leaves. The rule fits in three sentences:
      </p>
      <ul>
        <li>Run the calls of a run on a fresh copy of the starting state, and the reference calls on another fresh copy.</li>
        <li>The run passes when the two states are equal.</li>
        <li>When they are not, say what differs.</li>
      </ul>
      <p>
        <strong>Input.</strong> One task, the three calls of its reference, and the
        calls of five runs. All of it is inline.
      </p>
      <table>
        <thead><tr><th>run</th><th>its calls</th><th>by its steps</th><th>by the state it leaves</th></tr></thead>
        <tbody>
          <tr><td>run 1</td><td>the reference calls</td><td>pass</td><td>pass</td></tr>
          <tr><td>run 2</td><td>the same, and two calls that only read</td><td>fail</td><td>pass</td></tr>
          <tr><td>run 3</td><td>the same, in another order</td><td>fail</td><td>pass</td></tr>
          <tr><td>run 4</td><td>cancels o19 in place of o18, and tells its customer</td><td>fail</td><td>fail</td></tr>
          <tr><td>run 5</td><td>sends no email</td><td>fail</td><td>fail</td></tr>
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
        Change one behavior. The agent can now write a note on an order, in its own
        words. The grader compares the whole state, so a run that did the task and
        wrote "refunded, and the customer was told" fails, because the reference
        wrote "refund issued". Change <code>comparable</code> so that two states
        compare by how many notes each order has, and not by what the notes say. A
        run with no note, with its note on another order, or with two notes where
        one is expected must still fail. Leave the state that{' '}
        <code>comparable</code> is given as it is. The file below has the task, four
        runs, the tools, <code>replay</code>, <code>comparable</code> as shipped, and
        five checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Expected result.</strong> 2 of 4 runs pass, with the notes compared by their number
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The copy is the point. <code>copy.deepcopy(state)</code> gives a state of
          its own, down to the lists of notes, so the loop can put a number in place
          of each list and leave the state that was given alone.{' '}
          <code>dict(state)</code> would not do: it copies the outer dictionary only,
          and the notes inside are still the same object. The loop changes the value
          of a key that is there, which a dictionary allows while a loop walks over
          it. Two mistakes to look for: taking the notes out of the comparison, so
          that a run with no note passes, and counting all the notes together, so
          that a note on another order passes. Everything outside the marked region
          is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/end_state/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own task, reference, and five runs. Runs alone.' },
    { path: 'python/src/end_state/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the notes compare by their number and not by their words.' },
    { path: 'python/src/end_state/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the runs of the lesson and on small inputs made for one purpose each, and checks the practice variation with five wrong versions of it. The same functions on 2,000 seeded runs of two made-up agents are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/runs.json', role: 'fixture', language: 'json', source: runsFixture,
      description: 'The task, the start, the reference, and the runs as the files define them, with those of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that
        the start is as it was after every replay; that one run passes by its steps
        and three by their state; that a read changes nothing; that the same calls in
        another order leave the same state, and that as shipped that run failed; that{' '}
        <code>dict</code> copies the outside only; that a call on an order that does
        not exist changes nothing; that an email nobody asked for is named; and that
        equal states have no difference. Run your copy and compare its output with
        the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a test that fails the better agent.
        Nothing crashes, and a number goes down: the team sees the pass rate fall,
        and takes the new version for the worse one.
      </p>
      <p>
        <strong>What shipped, on the same runs.</strong> By their steps 1 of 5 runs
        passes. By the state they leave 3 of 5 pass, and the two that fail are told
        why.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is 2,000 seeded tasks,
        each on a world of 12 orders, and two agents that are made up. The careful
        one looks an order up before 8 jobs in 10, does the jobs in another order in
        half of its runs, and slips in 1 run in 10. The terse one makes the reference
        calls, and slips in 3 runs in 10. The state that a run leaves is taken as
        what the task asked for, and every grader is counted against it. By the
        state the careful agent was right in 1,826 runs and the terse one in 1,487.
        By their steps the careful one passed 16 and the terse one 1,410: the test
        that shipped ranks the two the wrong way round. It never passed a wrong run,
        since the same calls leave the same state. It failed 1,810 right runs of the
        careful agent, 1,798 of them with a read among their calls.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the task, the start, the reference, five runs,
        four tools, a dictionary of the tools, <code>replay</code>,{' '}
        <code>by_steps</code>, <code>by_state</code>, <code>differences</code>, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A call as a tuple.</strong>{' '}
          <code>("email", "o17", "refunded")</code> is the name of a tool, and then
          what it is called with. <code>call[0]</code> is the name, and the slice{' '}
          <code>call[1:]</code> is the rest, a tuple again.
        </li>
        <li>
          <strong>A dictionary of functions.</strong> A function is a value like any
          other. <code>TOOLS</code> maps a name to a function, so{' '}
          <code>tools[name]</code> is a function, and the brackets after it call it.
        </li>
        <li>
          <strong>A star in a call.</strong>{' '}
          <code>tools[name](state, *arguments)</code> hands the parts of the tuple to
          the function one by one. So one line calls a tool with one argument or
          with two.
        </li>
        <li>
          <strong><code>copy.deepcopy</code>.</strong> It copies a state down to the
          dictionary and the set inside it. <code>dict(start)</code> copies the outer
          dictionary only: the orders inside are the same object, and a change of
          them is a change of the start.
        </li>
        <li>
          <strong>A set of pairs.</strong> <code>add</code> puts a pair in, the same
          pair twice is in the set once, and two sets are equal whatever the order
          the pairs came in. <code>expected["emails"] - got["emails"]</code> is the
          pairs that only the first set has.
        </li>
        <li>
          <strong><code>==</code> on dictionaries.</strong> Two states are equal when
          every key has an equal value, all the way down. That one comparison is the
          grader.
        </li>
        <li>
          <strong>A pair taken apart in the <code>for</code> line.</strong>{' '}
          <code>for order, kind in sorted(...)</code> names the two parts of every
          pair.
        </li>
        <li>
          <strong>Widths in an f-string, and assert with a message.</strong>{' '}
          <code>{'{len(calls):>5}'}</code> writes a number to the right in five
          places, and <code>{'{first:<12}'}</code> a word to the left in twelve.
        </li>
      </ol>
      <p><strong>Trace run 2</strong> through the replay.</p>
      <table>
        <thead><tr><th>call</th><th>o17</th><th>o18</th><th>o19</th><th>emails</th></tr></thead>
        <tbody>
          <tr><td>a fresh copy of the start</td><td>paid</td><td>paid</td><td>shipped</td><td>none</td></tr>
          <tr><td>lookup o17</td><td>paid</td><td>paid</td><td>shipped</td><td>none</td></tr>
          <tr><td>refund o17</td><td>refunded</td><td>paid</td><td>shipped</td><td>none</td></tr>
          <tr><td>email o17 refunded</td><td>refunded</td><td>paid</td><td>shipped</td><td>1</td></tr>
          <tr><td>lookup o18</td><td>refunded</td><td>paid</td><td>shipped</td><td>1</td></tr>
          <tr><td>cancel o18</td><td>refunded</td><td>cancelled</td><td>shipped</td><td>1</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The state is what the task asked for,
        so the state is what is compared; the path to it is the agent's own business.
        Each replay starts from a fresh copy, so that no run sees what another left.
        The expected state is not typed in: it is what the reference calls leave, so
        the reference and the tools cannot drift apart. And{' '}
        <code>differences</code> is kept apart from the verdict: the verdict is one
        comparison of everything, and the texts are for the person who reads a
        failure.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Grade the outcome, and keep the
        path for the report. The limits: the grader needs a world that can be run
        again from a known start, with no clock and no network in its tools. It takes
        one state as right, and a task with several right outcomes needs a looser
        comparison; the practice variation is a first step. It sees nothing that
        leaves no trace. The careful agent made a cancel that nobody asked for in 52
        runs, and 20 of them passed: the tool refused the call in 19, and in 1 the
        task cancels that order anyway. And it made 7.58 calls a run where the
        reference has 5.17. So
        count the calls beside the verdict. Last, the copy must be a deep one: with{' '}
        <code>dict</code> in place of <code>deepcopy</code>, all 2,000 runs of the
        terse agent passed, where 1,487 are right.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <EndStateViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The first row is the reference, and under it is a row
          for each of the five runs, with a box for each call and a darker box for a
          call that only reads. First come the verdicts by the steps: pass for run 1,
          fail for the four others. Then the state that each run leaves appears on the
          right, a cell for each order and one for the emails, in red where it is not
          what the reference leaves: o18 and the emails of run 4, and the emails of
          run 5. Then come the verdicts by the state: pass for runs 1, 2, and 3. A
          mark stands before run 2 and run 3, which fail only by their steps. Three
          lines give the results, and a last line the practice variation. In motion,
          each box, verdict, and cell drops into its place as it comes, and the lines
          of text rise in. Rings close on the calls of the reference; on the reads of
          run 2, and on the calls of run 3, made in another order; on the run that
          passes by the steps, and then on the failures of run 2 and run 3; on the
          state of the reference, and on that of run 2, which its reads leave as it
          is; on the runs that pass by the state, and on what run 4 and then run 5
          leave wrong; on the marks, which grow before run 2 and run 3, and on both
          of their verdicts; and on what the practice compares and how many runs it
          passes. Step through with the buttons. The figure rests for two minutes before it plays
          again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions in the browser and is compared with
          the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Match the calls of a reference (what shipped)',
      preferWhen: 'The path itself is the requirement: a fixed procedure, such as a check that must come before a payment.',
      cost: 'It fails every path but one. It failed 1,810 of the 1,826 right runs of the careful agent, and ranked it under the terse one, 16 passes to 1,410.',
    },
    {
      name: 'Compare the state at the end (this lesson)',
      preferWhen: 'A task is done when the world is as it should be, and the tools can be run again on a copy.',
      cost: 'A world that can be replayed, and one state taken as right. It does not see a call that a tool refused, or how many calls a run made: 7.58 a run for the careful agent, where the reference has 5.17.',
    },
    {
      name: 'A checklist: every reference call was made, in any order',
      preferWhen: 'There is no world to replay, only a log of calls, and a pass that is a little too easy does no harm.',
      cost: 'It fails no right run, and passes wrong ones: 48 of the 174 wrong runs of the careful agent and 125 of the 513 of the terse one, with a call too many that did harm, or the right calls in an order that matters.',
    },
  ],
};
