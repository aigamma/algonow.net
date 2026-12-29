import CodeBlock from '../../src/components/CodeBlock.jsx';
import SlotBackViz from './visuals/SlotBackViz.jsx';
import solutionSource from './python/src/slot_back/solution.py?raw';
import starterSource from './python/src/slot_back/starter.py?raw';
import answerSource from './python/src/slot_back/practice_answer.py?raw';
import lessonTests from './python/tests/test_lesson.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';
import expectedPracticeOutput from './python/fixtures/expected-practice-output.txt?raw';
import requestsFixture from './python/fixtures/requests.json?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's gateway lets at most three calls to the model run at once: more would
        only wait for the GPU. It counts the slots that are taken. A request takes a
        slot before its call and gives it back after it. As shipped, the slot was given
        back on the line after the call, and a call that raises an error never reaches
        that line. Every failed call cost one slot. After the third, the gateway
        refused every request, with no call running.
      </p>
      <p>
        <strong>The action to practice:</strong> give the slot back in{' '}
        <code>finally</code>. The rule fits in three sentences:
      </p>
      <ul>
        <li>Take the slot before <code>try</code>, so that a request that gets no slot gives nothing back.</li>
        <li>Do the call inside <code>try</code>, and give the slot back in <code>finally</code>.</li>
        <li><code>finally</code> runs when the call returns and when it raises, and the error still goes on to the caller.</li>
      </ul>
      <p>
        <strong>Input.</strong> Ten requests, one after another, and a stand-in for the
        model. The calls of three requests fail: two run out of time and one loses its
        connection. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>answered</th><th>failed</th><th>refused</th><th>slots taken at the end</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>4</td><td>3</td><td>3</td><td>3, with no call running</td></tr>
          <tr><td>with the rule</td><td>7</td><td>3</td><td>0</td><td>0</td></tr>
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
        Change one behavior. Orbit wants to know how many calls ran out of time. Many
        timeouts mean that the backend is in trouble, where a refused request only
        means that the gateway is full. Change <code>handle</code> so that it counts
        every call that ends with <code>TimeoutError</code> in{' '}
        <code>store["timeouts"]</code>. The error must still reach the caller, a call
        that fails in another way must not be counted, and the slot must still be given
        back every time. The file below has the same ten requests,{' '}
        <code>handle</code> with the rule of this lesson, and three checks at the
        bottom; as shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> answered 7, failed 3, refused 0; 2 of the failed calls ran out of time
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          An <code>except</code> block between <code>try</code> and{' '}
          <code>finally</code> counts the timeout, and a bare <code>raise</code> sends
          the same error on. There are three mistakes to look for. One is to leave out{' '}
          <code>raise</code>: the error ends here, and the caller takes the{' '}
          <code>None</code> that comes back for a refusal. Another is{' '}
          <code>except Exception</code>, which counts the lost connection too. The
          third is to give the slot back in the <code>except</code> block and drop{' '}
          <code>finally</code>: then the call that loses its connection costs a slot.
          In the seeded measurement the answer counted 38 timeouts, one for each call
          that got a slot and ran out of time. Everything outside the marked region is
          the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/slot_back/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own ten requests and a stand-in for the model. Runs alone.' },
    { path: 'python/src/slot_back/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until the calls that ran out of time are counted.' },
    { path: 'python/src/slot_back/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text', source: expectedPracticeOutput,
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python', source: lessonTests,
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the ten requests and on small inputs made for one purpose each, and checks the practice variation with three wrong versions of it. The same functions on 6,000 seeded requests whose calls overlap are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json', source: requestsFixture,
      description: 'The limit, the ten requests, and the three calls that fail, as the files define them; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped every slot is lost in the end; that the last three requests are
        refused; that with the rule no slot stays taken after any request; that with
        the rule nothing is refused; that the same three calls are reported as failed
        by both versions; and that the rule answers seven requests. Run your copy and
        compare its output with the expected output above; they must match line for
        line.
      </p>
      <p>
        <strong>The failure case</strong> looks like bookkeeping that cannot go wrong:
        plus one before the call, minus one after it. But the line after a call is only
        reached when the call returns. On the dashboard the lost slots look like a busy
        backend.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> As shipped: 4 answered, 3
        failed, 3 refused, 3 slots taken at the end. With the rule: 7 answered, 3
        failed, 0 refused, 0 slots taken.
      </p>
      <p>
        <strong>How it was checked.</strong> In this file the calls run one after
        another. The measurement lets them overlap: 6,000 seeded requests, about 3 a
        second for 33 minutes, at a gateway with 8 slots. A call lasts 0.3 to 1.7
        seconds; 39 calls run out of time, after 3 seconds, 14 lose their connection,
        and 33 are cancelled part way, as when a client goes away. All of it is made up. With no
        limit, 12 calls ran at once. With the rule never more than 8 did, 51 requests
        were refused in bursts, and the count was the number of running calls at every
        moment. As shipped, 8 calls that failed or were cancelled cost the 8 slots, and
        from request 1,229 on, six and a half minutes in, every request was refused.
        The damage starts with the first slot: of the first 500 requests, what shipped
        refused 77 and the rule 11. With 32 slots the end came at request 2,455. The
        limits were measured as well. A repair with <code>except Exception</code> gave
        the slot back for calls that failed and lost it for the cancelled ones, and
        refused everything from request 2,661 on. And a process that was killed while
        it waited inside <code>try</code> never ran its <code>finally</code>.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the limit, the requests, the calls that fail,{' '}
        <code>model</code>, <code>as_shipped</code>, <code>by_the_rule</code>,{' '}
        <code>serve</code>, two small helpers, and a demonstration. Here is its Python,
        construct by construct.
      </p>
      <ol>
        <li>
          <strong>A dictionary for the state.</strong> <code>store["taken"]</code> is
          the count, and the functions change it in place.
        </li>
        <li>
          <strong>get that gives None.</strong> <code>FAILS.get(request)</code> is{' '}
          <code>None</code> for a request that is not named.
        </li>
        <li>
          <strong>raise with a message.</strong>{' '}
          <code>raise TimeoutError(...)</code> ends <code>model</code> at once, and
          every function above it, until something catches the error.
        </li>
        <li>
          <strong>A function handed in.</strong> <code>call</code> is{' '}
          <code>model</code> here, and <code>call(request)</code> runs it.
        </li>
        <li>
          <strong>An early return.</strong> With no slot free the function returns{' '}
          <code>None</code> before anything is taken.
        </li>
        <li>
          <strong>try and finally.</strong> The block under <code>finally</code> runs
          however the block under <code>try</code> is left.
        </li>
        <li>
          <strong>return inside try.</strong> The answer is worked out, then{' '}
          <code>finally</code> runs, then the caller gets the answer.
        </li>
        <li>
          <strong>Two kinds of error in one except.</strong>{' '}
          <code>except (TimeoutError, ConnectionError)</code> catches both.
        </li>
        <li>
          <strong>is None.</strong> The test for a refusal.
        </li>
        <li>
          <strong>A list of zeros, a text built piece by piece, and assert with a
          message.</strong> <code>[0] * len(REQUESTS)</code> is ten zeros.
        </li>
      </ol>
      <p><strong>Trace r02</strong>, whose call runs out of time, through both versions.</p>
      <table>
        <thead><tr><th>step</th><th>as shipped</th><th>with the rule</th></tr></thead>
        <tbody>
          <tr><td>the count is under the limit</td><td>taken goes from 0 to 1</td><td>taken goes from 0 to 1</td></tr>
          <tr><td>the call raises TimeoutError</td><td>the function is left at once</td><td>the try block is left at once</td></tr>
          <tr><td>the slot</td><td>the line that gives it back is skipped: taken stays 1</td><td>finally runs: taken goes from 1 to 0</td></tr>
          <tr><td>the caller</td><td>gets the error</td><td>gets the same error</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The slot is taken before{' '}
        <code>try</code>. A request that is refused never enters the block, so{' '}
        <code>finally</code> cannot give back a slot that was never taken. With the
        slot taken inside the block, each refusal pushes the count down: in the
        measurement 3 refusals left the count at minus 3, and 11 calls ran at once
        against a limit of 8.
        The slot is given back in <code>finally</code> and not in an{' '}
        <code>except</code> block, because <code>finally</code> also runs for an error
        that nobody thought of. The error is not caught here: what to do with a
        timeout is for the caller to decide. And a full gateway refuses at once
        rather than waits, which keeps the example small.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> Whatever is taken before a piece
        of work and must be given back after it belongs in <code>finally</code>: a
        slot, a lock, a count of calls in flight. A <code>with</code> statement is the
        same pattern written by a library, and the Python documentation gives{' '}
        <code>async with</code> on an <code>asyncio.Semaphore</code> as acquire, try,
        finally release. The limits: <code>finally</code> runs when the block is left,
        and a process that is killed leaves nothing. A count inside the process dies
        with it, but a count in a store that several processes share keeps the lost
        slots. The count here is a plain number, which is right when one piece of code
        runs at a time, as in an asyncio server between two awaits; with threads it
        needs a lock. A streamed answer is a trap: a function that returns a stream
        has left its <code>try</code> before the first token is made, so the slot must
        be given back where the stream ends. And the limit itself refuses requests in
        a burst: 51 of 6,000 in the measurement.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SlotBackViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. There is a row for each version, with a column for every
          request: what became of it, and three small boxes for the slots. As shipped,
          each call that fails leaves one more box red, and after the third the last
          three requests are refused. With the rule every box is free again after
          every request, and a green mark stands under the three calls that failed.
          Then four lines for each version walk through the call of r02. A last line
          gives the practice variation. In motion, the names drop into their places,
          white rings close on the counts of slots, and red rings on the requests whose
          calls fail. Each column rises in as its call starts; a red ring closes on
          each slot that a failed call leaves taken, on each request refused, and on
          the slots still taken at the end. With the rule each green mark grows from
          its left as its call ends, and a green ring closes on it and then on the count.
          The lines of the walk rise in, and rings close on the line that is skipped,
          the line that finally runs, and where the error goes; amber rings close on
          where the practice counts and on what it counts. Step through with the buttons. The figure rests
          for two minutes before it plays again, and the motion setting in the site
          header can slow or stop it. Every result comes from the same functions in the
          browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Catch the error, give the slot back, and raise it again',
      preferWhen: 'Something must happen only when the call fails, such as counting a timeout: then beside finally, as in the practice variation, and not in its place.',
      cost: 'The giving back is written twice, and except Exception does not see a cancelled request, which is no Exception in asyncio: in the measurement it lost a slot for each of 8 cancelled calls and refused everything from request 2,661 on.',
    },
    {
      name: 'try and finally (this lesson)',
      preferWhen: 'Something must be given back however a piece of work ends: a slot, a lock, a count of calls in flight.',
      cost: 'It runs when the block is left, and not when the process is killed. And the limit that it keeps refuses requests in a burst: 51 of 6,000 here, where 12 calls would have run at once.',
    },
    {
      name: 'A slot that expires by itself after a set time, in place of finally',
      preferWhen: 'The count lives in a store that several processes share, and a process can die with slots in its hand.',
      cost: 'The time must be longer than every call. With 2 seconds, 9 calls ran at once against a limit of 8. With 5 seconds the limit held, and each lost slot was missing for 5 seconds: 69 requests were refused where the rule refused 51.',
    },
  ],
};
