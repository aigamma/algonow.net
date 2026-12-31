import CodeBlock from '../../src/components/CodeBlock.jsx';
import SharedDeadlineViz from './visuals/SharedDeadlineViz.jsx';
import solutionSource from './python/src/shared_deadline/solution.py?raw';
import starterSource from './python/src/shared_deadline/starter.py?raw';
import answerSource from './python/src/shared_deadline/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s API promises an answer within 3 seconds, and its gateway cuts the connection at 3,000 ms.
        The model client retries a call that times out: up to four attempts, each with its own timeout of
        2,000 ms, and a wait before the next one that starts at 200 ms and doubles. During an incident the
        model was slow, and requests stayed busy for 9.4 seconds. Their callers had been gone for more than
        six of those. The retries were making model calls that nobody would read, at the moment the model
        could least afford them.
      </p>
      <p>
        <strong>The action to practice:</strong> give all the attempts of a request one deadline to share. The
        rule fits in three sentences:
      </p>
      <ul>
        <li>Before each attempt, work out what is left of the deadline, and give the attempt no more time than that.</li>
        <li>Cut the wait before the next attempt to what is left.</li>
        <li>Once nothing is left, start no attempt.</li>
      </ul>
      <p>
        <strong>Input.</strong> Four requests, inline. For each one, how long the model would take to answer
        the first attempt, the second, and so on, in milliseconds. The clock is a number that the code moves
        forward, so the file runs at once and gives the same result every time.
      </p>
      <table>
        <thead><tr><th>request</th><th>the model would take</th></tr></thead>
        <tbody>
          <tr><td>healthy</td><td>600 ms</td></tr>
          <tr><td>slow, then fast</td><td>5,000 ms, then 700 ms</td></tr>
          <tr><td>slow twice, then fast</td><td>5,000 ms twice, then 500 ms</td></tr>
          <tr><td>down</td><td>60,000 ms, for each of four attempts</td></tr>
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
        Change one behavior. With the shared deadline, a request that cannot be answered in time ends with
        nothing at 3,000 ms. Orbit can do better: a short fallback answer, a line that says the assistant is
        busy and links to the help pages, takes 300 ms to produce. Write <code>run_with_fallback</code>: the
        attempts share the deadline minus a reserve, and when none of them answers, the fallback takes the
        reserve, so the request still ends inside the deadline. The file below has the settings, the
        requests, and <code>run_with_deadline</code> of the worked solution, a version of the new function
        that is still the worked one, and checks at the bottom; as shipped it prints <code>NOT OK</code> and
        stops.
      </p>
      <p>
        <strong>Hint.</strong> <code>run_with_deadline</code> already does the work, if it is given a deadline
        that is shorter by the reserve. When its outcome is <code>&quot;answered&quot;</code>, return what it
        returned. When it is not, return a dictionary with the outcome <code>&quot;fallback&quot;</code>, its
        elapsed time plus the reserve, and its log.
      </p>
      <p>
        <strong>Expected result.</strong> The request with the model down ends with a fallback at 3,000 ms, and
        each of its attempts ends by 2,700 ms. Three of the four requests end with a fallback where two ended
        with nothing. One of them, the request that is slow and then fast, had a real answer at 2,900 ms
        without the reserve.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          The function calls the worked one with a shorter deadline, and that is the whole change to the
          attempts: the second attempt may now take 500 ms where it had 800, with no new arithmetic.{' '}
          <code>run[&quot;outcome&quot;] == &quot;answered&quot;</code> passes a real answer through untouched.
          The last line builds a new dictionary and reuses the log. It adds the reserve to the elapsed time
          and does not write the deadline there: when the attempts are used up early, the fallback follows
          at once. The price is in the output. The request that is slow and then fast needs 700 ms for its
          second attempt and now gets 500, so it ends with a fallback where it had a real answer. A reserve
          is paid by every request that needed those last 300 ms. In the simulated incident of the evidence
          section, 658 requests end with a fallback where 622 ended with nothing, and 342 get a real answer
          where 378 did. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/shared_deadline/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: four requests with the time the model would take for each attempt, run_shipped (every attempt gets the full timeout), run_with_deadline (all attempts share one deadline), in_time, late_work (the work after the deadline), and a demonstration that prints how each request ends both ways, the answers in time, the work after the deadline, and OK. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/shared_deadline/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the worked solution\'s settings, requests, and run_with_deadline, a run_with_fallback that is still the worked function, and four checks for it. Prints NOT OK until the attempts leave room for a fallback answer inside the deadline.' },
    { path: 'python/src/shared_deadline/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every run against a request walked through time one step of 50 ms after another, the time an attempt gets, the cut of a wait, the doubling of the waits, what happens at and after the deadline, the work counted as late, and the practice variation with three wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json',
      description: 'The settings and the four requests exactly as the lesson files define them; the animation runs on this copy and a test pins it to the files.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of requests that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of requests; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the request that is answered
        by its second attempt is the same run with the deadline as without; the request with the model down
        stays busy for 9,400 ms as shipped; and with the deadline no answer in time is lost and no work comes
        after the deadline. Run your copy and compare its output with the expected output above; they must
        match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a request that cannot be answered in time.{' '}
        <code>run_with_deadline</code> ends at the deadline with the outcome <code>&quot;gave up&quot;</code>,
        and its caller has to turn that into an error or a fallback; <code>in_time</code> does not count it as
        an answer. A deadline that has already passed makes no attempt at all.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> Two of the four are answered in time, with or
        without the deadline. As shipped, the third is answered at 5,100 ms, 2,100 ms after its caller left,
        and the fourth makes four attempts until 9,400 ms. Together that is 6,900 ms of work after the
        deadline. The worst case is every timeout and every wait added up: four times 2,000 ms, and waits of
        200, 400, and 800.
      </p>
      <p>
        <strong>How it was checked.</strong> Every run equals a request walked through time in steps of 50 ms,
        for the four requests and for two thousand seeded random ones. With the deadline no attempt starts at
        or after it, none ends after it, and an answer that came in time as shipped is the same run. In a
        simulated incident, a thousand requests with the model down for six attempts in ten, the client as
        shipped got 754 answers, and 376 of them came too late to be read. It started 824 attempts after the
        deadline, made 2,521 attempts against 1,697, and kept its requests busy for 4,990 seconds against
        2,412. Both versions answered the same 378 requests in time. Two other ways to stay inside the
        deadline were measured on the same requests: one attempt and no retry answers 303 in time, and four
        attempts of 400 ms, which fit with their waits exactly, answer 113, because an answer that takes
        600 ms never arrives.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three settings, four requests, the client as shipped, the client with a
        deadline, two small measures, and a demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Time as whole numbers.</strong> Every time is an <code>int</code> of milliseconds, so the
          arithmetic is exact: <code>3000 - 2200</code> is <code>800</code>. In seconds,{' '}
          <code>3.0 - 2.2</code> is <code>0.7999999999999998</code>, and an answer that takes 0.8 seconds
          would be refused by a hair.
        </li>
        <li>
          <strong>A dictionary of lists.</strong> <code>REQUESTS</code> maps a name to a list, and{' '}
          <code>.items()</code> gives both, in the order they were written.
        </li>
        <li>
          <strong>Numbers from 0.</strong> <code>for number, needed in enumerate(attempts)</code> gives each
          attempt its number, which the wait needs.
        </li>
        <li>
          <strong>A power.</strong> <code>FIRST_WAIT * 2 ** number</code> is 200, 400, 800. The power is
          worked out before the product.
        </li>
        <li>
          <strong>min as a cap.</strong> <code>min(ATTEMPT_TIMEOUT, left)</code> is the timeout, unless less
          is left. The same pattern cuts the wait.
        </li>
        <li>
          <strong>Three ways out of a loop.</strong> A <code>return</code> inside the loop ends the function
          with an answer. <code>break</code> ends the loop when nothing is left. And the loop ends by itself
          after the last attempt. The line after the loop serves the last two.
        </li>
        <li>
          <strong>A log of tuples.</strong> <code>log.append((clock, clock + needed, &quot;answered&quot;))</code>{' '}
          adds one tuple of three values, which is why there are two pairs of parentheses.{' '}
          <code>for start, end, _ in run[&quot;log&quot;]</code> takes each one apart again, and <code>_</code>{' '}
          is the usual name for a value that is not used.
        </li>
        <li>
          <strong>A dictionary as a result.</strong> Both functions return an outcome, a time, and the log
          under three keys, and a caller reads <code>run[&quot;outcome&quot;]</code>.
        </li>
        <li>
          <strong>True counts as 1.</strong> <code>kept_shipped += in_time(shipped, DEADLINE)</code> adds 1
          for <code>True</code> and 0 for <code>False</code>. The first line of the demonstration gives four
          names the same 0, which is safe for a number. With a list, the four names would share one list.
        </li>
        <li>
          <strong>Formats.</strong> <code>:,</code> writes 3000 as 3,000, <code>:&gt;5,</code> also moves it to
          the right of five places, and <code>:&lt;19</code> pads a label on the right.
        </li>
      </ol>
      <p><strong>Trace the third request</strong> with the deadline. The model would take 5,000 ms, 5,000 ms, then 500 ms.</p>
      <table>
        <thead><tr><th>attempt</th><th>clock</th><th>left</th><th>timeout</th><th>result</th><th>clock after it, and after the wait</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0</td><td>3,000</td><td>2,000</td><td>timed out</td><td>2,000, then 2,200</td></tr>
          <tr><td>2</td><td>2,200</td><td>800</td><td>800</td><td>timed out</td><td>3,000, and a wait cut to 0</td></tr>
          <tr><td>3</td><td>3,000</td><td>0</td><td></td><td>not started</td><td>3,000: gave up</td></tr>
        </tbody>
      </table>
      <p>
        As shipped, the second attempt runs until 4,200 ms, the wait until 4,600, and the third attempt
        answers at 5,100.
      </p>
      <p>
        <strong>Why these decisions.</strong> The deadline is one number that every attempt reads, and not a
        setting for each attempt, because the patience of a caller does not start again with every attempt.
        The wait is cut as well: a request that sleeps past its deadline holds a connection for nothing.
        Giving up is an outcome and not an exception: at the deadline nothing has gone wrong in the code, and
        the caller decides what the user sees. And <code>run_shipped</code> stays in the file, because it is
        what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A budget that several steps share is one number, and
        every step takes the smaller of its own limit and what is left. It works for tokens, for money, and
        for rows as it does for time. The limits: this file moves a number, and a real client reads a clock.
        That clock has to be <code>time.monotonic()</code>, which never goes backwards, and the timeout has to be
        handed to the HTTP library. A timeout stops the waiting and not always the work: unless the call is
        cancelled on the server, the model may go on generating. Here an attempt fails only by timing out; a
        real client also retries errors that come back at once, under the same deadline. The deadline has to
        travel: a service that calls another passes on what is left, less its own share. With 50 ms left an
        attempt cannot succeed, and a real client stops when less is left than its fastest answer takes. And
        these waits are fixed, where real ones are randomized, so that a thousand clients do not retry in the
        same instant.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <SharedDeadlineViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own requests at a reading pace: about thirty-five
          seconds in all. Time runs from left to right, with a mark for every second, and the dashed line is
          the moment the caller stops waiting. Each request has two rows: as shipped in amber, and with the
          deadline in green. An outline is the time an attempt was allowed. It is filled as far as the
          attempt worked: pale when it timed out, solid when it answered, and red for work after the
          deadline. The number in a bar is its length in milliseconds, and a thin line is a wait. The steps
          play one request after another: a healthy one, one that needs its second attempt, one whose answer
          comes too late as shipped and is given up with the deadline, and a model that is down. Then the
          totals appear, and the last step shades the 300 ms that the practice variation keeps for a
          fallback. Step through with the buttons. The figure rests for two minutes before it plays again,
          and the motion setting in the site header can slow or stop it. Every result comes from the same
          functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A timeout for each attempt, and a number of attempts (what shipped)',
      preferWhen: 'Nobody is waiting: a batch job or a queue worker, where an answer that comes late is still used.',
      cost: 'The worst case is every timeout and every wait added up, 9,400 ms here against a promise of 3,000, and the late attempts load a model that is already slow.',
    },
    {
      name: 'One deadline shared by all the attempts (this lesson)',
      preferWhen: 'A caller waits and leaves at a known moment, so that any work after that moment is wasted.',
      cost: 'The deadline has to be known and passed along with the request, and a request can end with nothing, which its caller has to handle.',
    },
    {
      name: 'One attempt and no retry',
      preferWhen: 'A second attempt could do harm, as with a call that is not safe to repeat, or the timeout already takes most of the deadline.',
      cost: 'Every answer that a second attempt would have brought in time is lost: in the simulated incident 303 requests are answered in time, against 378.',
    },
  ],
};
