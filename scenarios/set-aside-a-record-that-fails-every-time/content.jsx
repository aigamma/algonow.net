import CodeBlock from '../../src/components/CodeBlock.jsx';
import SetAsideViz from './visuals/SetAsideViz.jsx';
import solutionSource from './python/src/set_aside/solution.py?raw';
import starterSource from './python/src/set_aside/starter.py?raw';
import answerSource from './python/src/set_aside/practice_answer.py?raw';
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
        Orbit's pipeline reads refund tickets from a stream and writes one row for each.
        The worker saves its place after every ticket. When the work on a ticket fails,
        the run ends, and a supervisor starts a new run at the saved place. One ticket
        had an amount that was no number. Every run died on it, at the same place, and
        every ticket behind it waited.
      </p>
      <p>
        <strong>The action to practice:</strong> set aside a record that fails every
        time. The rule fits in three sentences:
      </p>
      <ul>
        <li>Count the tries for the record at the place, in the store, before the work begins.</li>
        <li>A record that has been tried three times is set aside with its count, and the place moves on.</li>
        <li>What is set aside is kept and counted, never dropped.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten tickets, each a name and an amount. Nothing here is a
        real stream: the tickets are a list, and the store is a dictionary that outlives
        a run. Three tickets have a fault, and the file plays each one. The ten were made
        to show these faults. All of it is inline.
      </p>
      <table>
        <thead><tr><th>ticket</th><th>its fault</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>t4</td><td>the write times out once</td><td>written by the next run</td><td>written on try 2</td></tr>
          <tr><td>t6</td><td>the amount is no number</td><td>every run dies here</td><td>set aside after 3 tries</td></tr>
          <tr><td>t9</td><td>the work kills the process</td><td>never reached</td><td>set aside after 3 tries</td></tr>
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
        Change one behavior. For a while the store of rows cannot be reached, and the
        work fails for every ticket. As the practice file is written,{' '}
        <code>run_once</code> counts each of those tries against the ticket that happens
        to be at the place: after three tries a good ticket is set aside, and then the
        next one. Change <code>run_once</code> so that a try that ends with{' '}
        <code>ConnectionError</code> is not counted. The file below has eight tickets,
        an outage of seven tries, the supervisor of the worked example,{' '}
        <code>run_once</code> as shipped, and three checks at the bottom; as shipped it
        prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 11 runs, 7 of 8 tickets written, and set aside: t8 after 3 tries
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The try is still counted before the work. When the work ends with{' '}
          <code>ConnectionError</code>, the count is put back to what it was, and{' '}
          <code>raise</code> with nothing after it sends the same error on, so that the
          run ends there. There are two mistakes to look for. One is to take the count
          back for every error: then a ticket that fails every time is never set aside.
          The other is to catch the error and not send it on: then the place moves past
          a ticket that was never written. A version that ends the run with{' '}
          <code>return</code> passes the checks as well. Everything outside the marked
          region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/set_aside/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten tickets and the three faults that it plays. Runs alone.' },
    { path: 'python/src/set_aside/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a try that ends in an outage is no longer counted.' },
    { path: 'python/src/set_aside/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ten tickets and on small streams made for one purpose each, and checks the practice variation with two wrong versions of it. The same functions on 5,000 seeded tickets are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/tickets.json', role: 'fixture', language: 'json', source: ticketsFixture,
      description: 'The ten tickets, their faults, and the limits as the files define them, with the tickets of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped the place stays at t6 through all ten runs; that with the rule the
        stream reaches its end; that t6 and t9 are set aside, and no other ticket; that
        every ticket is written or set aside; that t4 was tried again and written with
        the right amount; and that what shipped sets nothing aside. Run your copy and
        compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> looks busy. The worker starts, dies, and starts
        again, and the log fills with one error. Nothing behind the bad record is
        worked on, so one record becomes an outage of everything after it.
      </p>
      <p>
        <strong>What shipped, on the same tickets.</strong> As shipped: 5 of 10 tickets
        written after 10 runs, and the place is still at t6. With the rule: 8 of 10
        written after 8 runs, and t6 and t9 set aside.
      </p>
      <p>
        <strong>How it was checked.</strong> Where a stream ends is compared with a count
        made without a loop over runs. The measurement uses 5,000 seeded tickets. Twenty
        fail every time: 15 have an amount that is no number, and 5 kill the process. A
        write times out on 2 tries in 100, and three times the store of rows cannot be
        reached, for 6, 14, and 30 tries. All of it is made up. As shipped the stream
        stopped after 321 tickets, and was there after 2,000 runs and after 20,000. With
        the rule all 20 were set aside and 4,964 tickets were written, in 204 runs. But
        16 good tickets were set aside with them. Each stood at the place while the
        store was down; without the outages none was set aside. That is the practice
        variation, and with its answer the count is 0. The limit matters as well. A
        limit of 1 set aside 142 good tickets, and still 93 with no outage at all, each
        for a single timeout; with a limit of 2 that number was 3. A limit of 5 costs
        244 runs. On the stream without its outages, a version that counts a failure
        after it has happened, in an except branch, set aside one ticket with a bad
        amount and then stopped for good at the first ticket that kills the process,
        with 621 written. And order is lost: 46 later tickets of the same customers
        were written while one of the 20 sat aside.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the limits, the tickets, <code>handle</code>,{' '}
        <code>as_shipped</code>, <code>by_the_rule</code>, <code>supervise</code>,{' '}
        <code>at</code>, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A tuple taken apart.</strong> <code>name, amount = ticket</code> gives
          each part its own name.
        </li>
        <li>
          <strong>get with a default.</strong>{' '}
          <code>{'store["tries"].get(name, 0)'}</code> is the count, or 0 for a ticket
          that was never tried.
        </li>
        <li>
          <strong>raise with the name of an error.</strong>{' '}
          <code>raise TimeoutError</code> plays a fault. <code>float</code> raises{' '}
          <code>ValueError</code> by itself for an amount like n/a.
        </li>
        <li>
          <strong>A dictionary in a dictionary.</strong>{' '}
          <code>{'store["rows"][name] = handle(...)'}</code>. The right side is worked out
          first, so when the work fails, no row is written.
        </li>
        <li>
          <strong>if and else, and only one branch works.</strong> A ticket that has its
          tries is set aside, and <code>handle</code> is not called for it.
        </li>
        <li>
          <strong>A function handed to a function.</strong>{' '}
          <code>supervise(by_the_rule, ...)</code> calls it as <code>run(...)</code>.
        </li>
        <li>
          <strong>while with two conditions.</strong> The supervisor goes on while the
          place is before the end <code>and</code> runs are left.
        </li>
        <li>
          <strong>try, and except Exception as problem.</strong> The supervisor catches
          whatever ended a run.
        </li>
        <li>
          <strong>type(problem).__name__.</strong> The name of the kind of error, such as
          ValueError, as text.
        </li>
        <li>
          <strong>dict(BLIPS), and assert with a message.</strong> A copy for each
          supervisor, and six facts checked before <code>OK</code>.
        </li>
      </ol>
      <p><strong>Trace t6</strong> through the runs of the rule.</p>
      <table>
        <thead><tr><th>run</th><th>tries of t6 in the store, before</th><th>what the run does at t6</th></tr></thead>
        <tbody>
          <tr><td>2</td><td>0</td><td>counts 1, then the work dies: ValueError</td></tr>
          <tr><td>3</td><td>1</td><td>counts 2, then the work dies</td></tr>
          <tr><td>4</td><td>2</td><td>counts 3, then the work dies</td></tr>
          <tr><td>5</td><td>3</td><td>sets t6 aside with the count 3, and goes on to t7</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The count is written before the work. A
        run that the system kills runs no except branch, so a count that is written
        after a failure misses exactly that failure; the file plays a kill with{' '}
        <code>MemoryError</code>, which the run does not catch. The count lives in the
        store, under the name of the ticket, so that it outlives the run and belongs to
        one ticket. The limit is 3 and not 1, so that a write that times out once does
        not send a good ticket aside. A ticket that is set aside is kept with its count,
        because someone has to look at it. And what shipped stays in the file, because
        it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Count before you try, in a place
        that outlives you. The limits: the faults here are played, and the rates of the
        measurement are made up. A restart for every failed try is slow; a worker may
        catch the errors that it can catch and try again in the same run, as long as
        the count is still written before the work. A ticket that is set aside is still
        not processed: the side list needs an owner who looks at it and sends it
        through again. Setting a ticket aside breaks the order of the stream, which
        matters when later tickets build on earlier ones. And to this rule an outage
        looks like a bad ticket, which is the practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SetAsideViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. The ten tickets stand in two rows, as shipped above and
          the rule below. A bar marks the saved place, and a red mark under a ticket is a
          try that failed on it. As shipped, the marks pile up under t6 and the bar never
          moves. With the rule, t6 gets three marks, and the next run sets it aside and
          goes on. The same happens at t9, which kills the process. A third row shows the
          practice variation, where the tries of an outage are counted against good
          tickets. In motion, each ticket rises into its place as it fades in, the bar of
          the saved place glides from where each run begins to where it ends as the
          tickets it goes past are written, the mark of each try that failed grows under
          its ticket, and a ring closes on t6, where the place as shipped stops, on the
          three marks of t6, on t6 and t9 as the rule sets them aside, and on t1 and t2,
          good tickets that the outage sets aside. Step through with the buttons. The
          figure rests for two minutes before it plays again, and the motion setting in
          the site header can slow or stop it. Every result comes from the same functions
          in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Stop at the failing record until someone fixes it (what shipped)',
      preferWhen: 'Every record must be applied in order, and a wrong order costs more than a delay, as in a ledger.',
      cost: 'One record stops everything behind it: in the measurement 321 of 5,000 tickets were written, however many runs were started.',
    },
    {
      name: 'Count the tries before the work, and set aside after three (this lesson)',
      preferWhen: 'Records are independent, and a late record costs less than a stopped stream.',
      cost: 'Three runs for each record that fails every time, a side list that someone must work off, 46 later tickets of the same customers written out of turn, and 16 good tickets set aside in outages until the practice change.',
    },
    {
      name: 'Set aside at the first failure',
      preferWhen: 'A failure can only be the fault of the record itself: the work is pure, with no network and no store behind it.',
      cost: 'Every fault that would have passed sends a good record aside: 142 good tickets in the measurement, and still 93 with no outage at all.',
    },
  ],
};
