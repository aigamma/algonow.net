import CodeBlock from '../../src/components/CodeBlock.jsx';
import RetryBudgetViz from './visuals/RetryBudgetViz.jsx';
import solutionSource from './python/src/retry_budget/solution.py?raw';
import starterSource from './python/src/retry_budget/starter.py?raw';
import answerSource from './python/src/retry_budget/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit's gateway tries a failed call to the model backend again, up to three
        times in all. For one call that fails by chance, that is right. But when the
        backend goes down, every request is tried three times, and the gateway sends
        three times the load to a backend that is already failing. In the measurement
        below, a backend that was slow for half a minute did not get well again in
        the rest of the run.
      </p>
      <p>
        <strong>The action to practice:</strong> give retries a budget that failures
        use up. The rule fits in three sentences:
      </p>
      <ul>
        <li>Keep a count of tokens: a call that fails takes one away, and a call that is answered gives half a token back, up to a maximum.</li>
        <li>Send a retry only while the count is over half of the maximum.</li>
        <li>Count every call, first tries and retries alike.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty requests in order, a stand-in for the backend
        that is down for eight of them and fails once by chance for two, three tries
        at the most, and a budget of four tokens. All of it is inline.
      </p>
      <table>
        <thead><tr><th></th><th>calls</th><th>requests answered</th><th>calls for the 8 requests of the outage</th></tr></thead>
        <tbody>
          <tr><td>as shipped</td><td>38</td><td>12 of 20</td><td>24</td></tr>
          <tr><td>with the rule</td><td>22</td><td>11 of 20</td><td>9</td></tr>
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
        Change one behavior. The backend can now say that a request is refused: it is
        too long, or it has no text. Such a request is wrong in itself, and no retry
        will change that. As the practice file is written, a refusal counts like any
        failed call: it takes a token, and it may be tried again. So refused requests
        use the budget up, and then a call that fails by chance is not tried again.
        Change <code>run</code> so that a refused request is not tried again and
        leaves the budget as it is. The file below has twelve requests, four of them
        refused, <code>run</code> as shipped, and three checks at the bottom; as
        shipped it prints <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Expected result.</strong> 8 of the 8 requests that can be answered are answered, in 14 calls
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          Two lines change. The budget is settled only when the backend did not
          refuse, and the loop goes on only after a call that failed. The mistake to
          look for is to make half of the change: a refused request that is not tried
          again but still takes a token empties the budget as before. The retry
          throttling that gRPC documents makes the same cut: only failures that could
          be retried count, so that a malformed request is not taken for trouble at
          the server. Everything outside the marked region is the practice file
          unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/retry_budget/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example, with its own twenty requests and a stand-in for the backend. Runs alone.' },
    { path: 'python/src/retry_budget/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file. Prints NOT OK until a refused request leaves the budget as it is.' },
    { path: 'python/src/retry_budget/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks every function on the twenty requests of the lesson and on small inputs made for one purpose each, and checks the practice variation with four wrong versions of it. The same functions in a seeded backend with a queue are measured in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/requests.json', role: 'fixture', language: 'json',
      description: 'The requests, the outage, and the numbers of the budget as the files define them, with the requests of the practice variation; the animation runs on this copy, and a test pins it to the files.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: that as
        shipped every request of the outage is called three times; that with the rule
        one retry goes into the outage; that a call that fails by chance is still
        tried again; that the price is one retry that would have helped; that the
        budget stays in its range; and that a retry needs a budget over half, and not
        at half. Run your copy and compare its output with the expected output above;
        they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> looks like care: every failed call gets a
        second and a third chance. But the calls that fail when a backend is down are
        not unlucky, and the retries are the load that keeps it down.
      </p>
      <p>
        <strong>What shipped, on the same requests.</strong> As shipped: 38 calls, 24
        of them for the 8 requests of the outage. With the rule: 22 calls, and 9.
      </p>
      <p>
        <strong>How it was checked.</strong> The measurement is a seeded backend with
        a queue: five minutes, about 80 requests a second, 100 calls a second served,
        and 30 a second for half a minute. The gateway gives up on a call after a
        second, and the call stays in the queue. A served call fails by chance 1 time
        in 100. All of it is made up. As shipped, the backend did not get well again
        in the three and a half minutes that were left: in the last minute the
        gateway sent 243 calls a second, and none was answered in time. With the rule it sent about one call for each request, the queue
        emptied, and the backend was well 74 seconds after the slow half minute. In
        five minutes with no slow half minute, retries as shipped turned 240 failures
        by chance into none, and the rule into 1.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: three numbers, the requests, <code>backend</code>,{' '}
        <code>settle</code>, <code>may_retry</code>, <code>as_shipped</code>,{' '}
        <code>by_the_rule</code>, <code>summed</code>, and a demonstration. Here is its
        Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>Numbers with names.</strong> <code>ATTEMPTS</code>,{' '}
          <code>MAX_TOKENS</code>, and <code>BACK</code> stand at the top and are used
          by name.
        </li>
        <li>
          <strong><code>min</code> and <code>max</code> keep a number in a range.</strong>{' '}
          <code>min(MAX_TOKENS, tokens + BACK)</code> never goes over the maximum, and{' '}
          <code>max(0, tokens - 1)</code> never under zero.
        </li>
        <li>
          <strong>A comparison as a result.</strong> <code>may_retry</code> returns{' '}
          <code>{'tokens > MAX_TOKENS / 2'}</code>, which is True or False.
        </li>
        <li>
          <strong><code>for</code> with <code>range</code> and <code>break</code>.</strong>{' '}
          What shipped counts the tries from 1 to 3 and leaves the loop when a call is
          answered.
        </li>
        <li>
          <strong><code>while True</code> with <code>break</code>.</strong> The rule
          has three reasons to stop, so the loop runs until one of them holds.
        </li>
        <li>
          <strong><code>or</code> and <code>not</code>.</strong> The three reasons
          stand in one condition.
        </li>
        <li>
          <strong>A tuple for each call.</strong> The request, the try, whether it was
          answered, and the budget after it are appended to a list.
        </li>
        <li>
          <strong><code>in</code> on a list.</strong> <code>request in DOWN</code>.
        </li>
        <li>
          <strong>A function that prints, and assert with a message.</strong>{' '}
          <code>report</code> writes the two lines of each way.
        </li>
      </ol>
      <p><strong>Trace the budget</strong> through the outage.</p>
      <table>
        <thead><tr><th>call</th><th>answered</th><th>budget after</th><th>a retry</th></tr></thead>
        <tbody>
          <tr><td>r06, first try</td><td>yes</td><td>4</td><td></td></tr>
          <tr><td>r07, first try</td><td>no</td><td>3</td><td>is sent: 3 is over half</td></tr>
          <tr><td>r07, second try</td><td>no</td><td>2</td><td>is not sent: 2 is half</td></tr>
          <tr><td>r08, first try</td><td>no</td><td>1</td><td>is not sent</td></tr>
          <tr><td>r09 to r14</td><td>no</td><td>0</td><td>is not sent</td></tr>
          <tr><td>r15, r16, r17</td><td>yes</td><td>0.5, 1, 1.5</td><td></td></tr>
          <tr><td>r18, first try</td><td>no</td><td>0.5</td><td>is not sent</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> One budget for all requests, because the
        limit of three tries cannot see that most calls are failing. A failed call
        costs twice what an answered call gives back, so the budget fills only while
        fewer than a third of the calls fail: with a fifth of the calls failing, a
        retry was allowed after 87 of 100 calls, and with half of them failing after
        8. Every call counts, because a retry that fails is as much a sign of trouble
        as a first try. And retries stop at half, not at zero, so that the budget
        closes early.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A limit for each request cannot
        see what all requests see together; a count that they share can. This is the
        retry throttling that gRPC documents, where the two numbers are called{' '}
        <code>maxTokens</code> and <code>tokenRatio</code>; with its example, 10
        tokens and a tenth back, the measurement came out nearly the same. The
        limits: the budget comes back slowly, so r18 is not tried again. It does not
        make a backend well: the queue still took 74 seconds to empty. Each process
        of the gateway has a budget of its own, so ten processes send ten times the
        retries of one. And with no retry at all the backend was well again as fast:
        the budget is for the quiet times, in which it keeps what retries are good
        for.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <RetryBudgetViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, really run in the browser at a reading pace: about
          thirty seconds in all. Two rows of boxes, one box for each call in the order
          they were made: a low box is a retry, and a red box is a call that fails.
          The upper row is the gateway as it shipped: in the outage every request has
          three red boxes. The lower row is the gateway with the rule, and under it a
          bar shows the budget after each call: green while it is over half, gray
          when it is not. In the outage the budget is at half after two calls, and
          from there each request has one box. After the outage the bars grow by half
          a token a call. A last line gives the practice variation. In motion, the
          calls rise into their rows one after another, the line over the outage
          grows with them, and the line at half and the bars of the budget grow;
          white rings close around the two calls of r03, on the word half, and around
          the call after which no retry is sent, and red rings around the calls of
          the outage both ways and around r18 and its bar. Step through with
          the buttons. The figure rests for two minutes before it plays again, and
          the motion setting in the site header can slow or stop it. Every result
          comes from the same functions in the browser and is compared with the
          Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'Retry every failed call, up to three times (what shipped)',
      preferWhen: 'Failures are rare and do not come together: a call now and then that fails by chance.',
      cost: 'A backend that was slow for half a minute got 243 calls a second for about 80 requests a second, and answered none in time for the rest of the run.',
    },
    {
      name: 'No retry at all',
      preferWhen: 'The caller will try again anyway, or a call must not be made twice.',
      cost: 'The backend was well again as fast as with the budget, but in five quiet minutes 240 requests failed by chance and stayed failed.',
    },
    {
      name: 'A budget that failures use up (this lesson)',
      preferWhen: 'Retries help in quiet times and must stop in an outage.',
      cost: 'One more number to keep for each backend. In five quiet minutes 1 request failed that a retry would have saved, and after an outage the budget comes back slowly.',
    },
  ],
};
