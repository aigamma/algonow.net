import CodeBlock from '../../src/components/CodeBlock.jsx';
import HedgedRequestsViz from './visuals/HedgedRequestsViz.jsx';
import solutionSource from './python/src/hedged_requests/solution.py?raw';
import starterSource from './python/src/hedged_requests/starter.py?raw';
import answerSource from './python/src/hedged_requests/practice_answer.py?raw';
import expectedOutput from './python/fixtures/expected-output.txt?raw';

// Authored by Claude Fable 5.2 in the main thread. Every result on this page
// was produced by running the files below; the expected outputs are the files'
// actual output, compared byte for byte by the tests.
const answerSnippet = answerSource.split('# --- answer begins ---\n')[1].split('# --- answer ends ---')[0].trim();

export const content = {
  brief: (
    <>
      <p>
        Orbit&apos;s assistant sends every request to one replica of its model. Most answers come in
        under half a second, and now and then a replica is slow and takes seconds. The client that
        shipped waited for its answer, and asked again only after a timeout of three seconds. So a slow
        call was felt almost in full, and a call that took 2.4 seconds was not even counted as a
        problem.
      </p>
      <p>
        <strong>The action to practice:</strong> ask a second replica when the first one has not
        answered after a short delay, and take whichever answer comes first. The rule fits in three
        sentences:
      </p>
      <ul>
        <li>The delay is a high percentile of the first attempts: here the 90th, the time within which nine in ten answer.</li>
        <li>A call without an answer by then is sent to a second replica as well.</li>
        <li>The reply is the answer that comes first: the earlier of the first attempt, and the delay plus the second attempt.</li>
      </ul>
      <p>
        <strong>Input.</strong> Twenty calls, inline. Each is a pair: the seconds the first replica
        takes, and the seconds a second one would take.
      </p>
      <table>
        <thead><tr><th>call</th><th>first replica</th><th>second replica</th></tr></thead>
        <tbody>
          <tr><td>7</td><td>2.40</td><td>0.34</td></tr>
          <tr><td>14</td><td>5.20</td><td>0.41</td></tr>
          <tr><td>the other eighteen</td><td>0.27 to 0.44</td><td>0.28 to 0.43</td></tr>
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
        Change one behavior. The rule takes the answer that comes first, and as the practice file is
        written, both attempts then run to their end: the one that lost is paid for in full. Change{' '}
        <code>work</code> so that both attempts are stopped at the moment of the reply. The file below
        has the twenty calls, the delay of 0.44 seconds, <code>waited</code> from the worked solution,{' '}
        <code>work</code> as shipped, and three checks at the bottom; as shipped it prints{' '}
        <code>NOT OK</code> and stops.
      </p>
      <p>
        <strong>Hint.</strong> The reply comes after <code>waited(first, second, delay)</code> seconds.
        The first attempt has run that long. The second one was sent <code>delay</code> seconds in, so
        it has run for the reply minus the delay.
      </p>
      <p>
        <strong>Expected result.</strong> The twenty calls cost 8.69 replica seconds, not 14.66.
      </p>
      <details>
        <summary>Show the answer</summary>
        <CodeBlock filename="Practice answer" code={answerSnippet} />
        <p>
          A call that is answered before the delay has one attempt and costs its seconds: that line
          stays. Otherwise both attempts end at the reply. The first one started with the call, so it
          ran for the whole time until the reply. The second one started at the delay, so it ran for
          the reply minus the delay. Call 7 is answered after 0.78 seconds: 0.78 for the first attempt
          and 0.34 for the second, 1.12 in all, where letting both run costs 2.74. With the losing
          attempt stopped, the twenty calls cost 8.69 replica seconds. That is less than the 13.91 of
          one attempt for each call and no second one, because the slow attempts are cut short. The
          mistakes to look for are stopping only one of the two, and counting the second attempt from
          the start of the call. And the saving is real only when a replica that is told to stop
          really stops. Everything outside the marked region is the practice file unchanged.
        </p>
      </details>
    </>
  ),

  files: [
    { path: 'python/src/hedged_requests/solution.py', role: 'reference', language: 'python', source: solutionSource, primary: true,
      description: 'The complete worked example: twenty calls as pairs of seconds, percentile (the nearest rank), waited_shipped (what shipped: wait up to the timeout, then start again), waited (a second attempt after the delay, and the first answer wins), replies (the reply of every call under either function, and the attempts made), and a demonstration that prints the median, the 95th percentile, the slowest reply, and the attempts both ways, and the two calls whose first attempt was slow. Runs alone with Python 3.11 or newer.' },
    { path: 'python/src/hedged_requests/starter.py', role: 'starter', language: 'python', source: starterSource, primary: true,
      description: 'The practice file: the twenty calls, the delay, the worked solution\'s waited, work as shipped, total_work, and three checks. Prints NOT OK until work stops both attempts at the moment of the reply.' },
    { path: 'python/src/hedged_requests/practice_answer.py', role: 'reference', language: 'python', source: answerSource,
      description: 'The completed practice variation; the page shows the region between its answer markers.' },
    { path: 'python/fixtures/expected-output.txt', role: 'fixture', language: 'text', source: expectedOutput,
      description: 'What solution.py prints, byte for byte. The test runs the file alone and compares.' },
    { path: 'python/fixtures/expected-practice-output.txt', role: 'fixture', language: 'text',
      description: 'What practice_answer.py prints, byte for byte.' },
    { path: 'python/tests/test_lesson.py', role: 'test', language: 'python',
      description: 'Runs the three lesson files alone and compares their output byte for byte, checks the percentile against one found by counting, what shipped at and around the timeout, the rule with no delay, with a delay that never comes, and with a second replica that is slow too, every reply against the first answer among the events of the call walked in the order of the clock, the attempts counted, and the practice variation with five wrong versions of it, and pins the animation fixtures to the solution. The seeded property checks and the measurement of what shipped are in test_measurements.py, in the project download.' },
    { path: 'python/fixtures/calls.json', role: 'fixture', language: 'json',
      description: 'The timeout, the share, and the twenty calls exactly as solution.py defines them; the animation runs on this copy and a test pins it to the file.' },
    { path: 'python/fixtures/alternate-inputs.json', role: 'fixture', language: 'json',
      description: 'Two further sets of calls that the animation replays after each rest.' },
    { path: 'python/fixtures/alternate-traces.json', role: 'fixture', language: 'json',
      description: 'The trace the Python solution produces for each further set of calls; only the tests read it.' },
  ],

  evidence: (
    <>
      <p>
        <strong>What the file checks</strong> before it prints <code>OK</code>: the median is the same
        both ways; no reply takes a second with the rule, where the 95th percentile as shipped is
        beyond one; and the rule makes exactly one more attempt. Run your copy and compare its output
        with the expected output above; they must match line for line.
      </p>
      <p>
        <strong>The failure case</strong> is a slow call that stays under the timeout. Call 7 takes
        2.40 seconds. The client that shipped waits for it in full, and nothing counts it as a
        failure, because no timeout was reached.
      </p>
      <p>
        <strong>What shipped, on the same calls.</strong> A 95th percentile of 2.40 seconds and a
        slowest reply of 3.41, with 21 attempts. With the rule the 95th percentile is 0.78 and the
        slowest reply 0.85, with 22 attempts. The median is 0.35 both ways.
      </p>
      <p>
        <strong>How it was checked.</strong> For twenty thousand seeded random calls, the reply equals
        the first answer among the events of the call, walked in the order of the clock; a longer
        delay never brings an earlier reply; and a delay under the timeout is never slower than what
        shipped. Then 100,000 simulated calls in which one attempt in fifty is slow. As shipped, the
        99th percentile is 3.25 seconds and 2,045 replies take more than a second. With the delay at
        the 95th percentile, 0.61 seconds, the 99th percentile is 0.91 seconds and 471 replies take
        more than a second, for 4,978 second attempts: one call in twenty. When the slowness belongs
        to the request, and a heavy request is slow on every replica, the 99th percentile does not
        move: 5.17 seconds with the second attempts and without them.
      </p>
    </>
  ),

  solution: (
    <>
      <p>
        Read the file top to bottom: the timeout and the share, twenty calls, a percentile, what
        shipped, the rule, a function that runs either of them over all the calls, and a
        demonstration. Here is its Python, construct by construct.
      </p>
      <ol>
        <li>
          <strong>A list of pairs.</strong> Each call is a tuple of two numbers in round brackets: the
          seconds of the first attempt, and of a second one.
        </li>
        <li>
          <strong>Two names in a for.</strong> <code>for first, second in calls</code> takes each pair
          apart as it goes.
        </li>
        <li>
          <strong>sorted and math.ceil.</strong> <code>percentile</code> puts the values in order and
          rounds the rank up to a whole number: 90 percent of twenty values is rank 18.
        </li>
        <li>
          <strong>Ranks from one, positions from zero.</strong>{' '}
          <code>ordered[max(rank, 1) - 1]</code> takes one off, and never goes below the first value.
        </li>
        <li>
          <strong>Two ways out of a function.</strong> <code>waited_shipped</code> returns inside the{' '}
          <code>if</code>, or at the last line.
        </li>
        <li>
          <strong>min of two numbers.</strong> <code>min(first, delay + second)</code> is the earlier of
          two moments on one clock.
        </li>
        <li>
          <strong>A function handed to a function.</strong> <code>replies(calls, wait, limit)</code>{' '}
          calls whatever it was given as <code>wait</code>: <code>waited_shipped</code> once,{' '}
          <code>waited</code> once. The name is written without brackets when it is handed over.
        </li>
        <li>
          <strong>+= to count.</strong> One attempt for a call, and one more when the first attempt
          passed the limit.
        </li>
        <li>
          <strong>Two values returned.</strong> <code>return seconds, attempts</code> hands back a
          list and a count, and <code>old, old_attempts = replies(...)</code> takes them apart.
        </li>
        <li>
          <strong>range(len(...)).</strong> The last loop walks three lists by position:{' '}
          <code>CALLS</code>, <code>old</code>, and <code>new</code>.
        </li>
      </ol>
      <p><strong>Trace three calls</strong> through both functions.</p>
      <table>
        <thead><tr><th>call</th><th>first, second</th><th>as shipped, timeout 3.00</th><th>with the rule, delay 0.44</th></tr></thead>
        <tbody>
          <tr><td>1</td><td>0.31, 0.36</td><td>0.31</td><td>min(0.31, 0.80) = 0.31</td></tr>
          <tr><td>7</td><td>2.40, 0.34</td><td>2.40, under the timeout</td><td>min(2.40, 0.78) = 0.78</td></tr>
          <tr><td>14</td><td>5.20, 0.41</td><td>3.00 + 0.41 = 3.41</td><td>min(5.20, 0.85) = 0.85</td></tr>
        </tbody>
      </table>
      <p>
        <strong>Why these decisions.</strong> The delay comes from the calls themselves and not from a
        guess, so it moves with the service. It sits where most calls have answered, so that few
        second attempts are made: at the 90th percentile, one call in ten. The first attempt is not
        dropped when the second one is sent, so a second replica that is slow too costs no time. An
        answer at the very moment of the delay counts as answered. And <code>waited_shipped</code>{' '}
        stays in the file, because it is what shipped.
      </p>
      <p>
        <strong>The pattern, and its limits.</strong> A second attempt after a delay trades a little
        load for a much shorter tail. The limits: it helps only when the slowness belongs to the
        replica, and a request that is heavy everywhere is slow twice. Every second attempt is load,
        so when all replicas are slow because they are full, second attempts make it worse: cap them
        at a share of the calls. A delay set too high is no help: with one attempt in fifty slow, the
        99th percentile is itself a slow call&apos;s time. The call must be safe to run twice. And the
        attempt that lost keeps running unless it is stopped, which is the practice variation.
      </p>
    </>
  ),

  visual: (
    <figure className="fig">
      <HedgedRequestsViz />
      <figcaption className="fig-cap">
        <span className="fig-caption-text">
          The functions from the file, run on their own twenty calls at a reading pace: about
          thirty-one seconds in all. Every call is a line on one clock, as long as its first attempt
          takes. Eighteen are short, and two run far to the right; rings mark them once they are drawn.
          A red dotted line is drawn down at the timeout that shipped: one slow call ends before it
          and is waited for in full, and the other is dropped there and gets a short red second
          attempt, each ringed in turn. Then a green line sweeps out, counting the first attempts that
          have answered, and stops at eighteen of twenty, where a green dotted line marks the delay,
          just past the short lines. From it a green second attempt starts for each slow call, and a
          green mark grows where its answer comes: far to the left of the red one. Lines at the bottom
          rise in with the numbers both ways; as the tail line comes, each slow reply slides from its
          red mark to its green one. Rings then show the price in attempts and, in the practice
          variation, the length each losing attempt no longer runs. Step through with the buttons. The figure rests for two minutes
          before it plays again, and the motion setting in the site header can slow or stop it. Every
          result comes from the same functions run in the browser and is compared with the Python run.
        </span>
      </figcaption>
    </figure>
  ),

  tradeoffs: [
    {
      name: 'A timeout, then ask again (what shipped)',
      preferWhen: 'A call must never run twice at the same time, or the replicas are at their limit and can take no extra load.',
      cost: 'A slow call is waited for up to the timeout and then starts from nothing: 3.41 seconds here, and a 99th percentile of 3.25 seconds in the simulated calls.',
    },
    {
      name: 'A second attempt after a delay (this lesson)',
      preferWhen: 'The slowness comes from single replicas, a call is safe to run twice, and a few percent more attempts can be afforded.',
      cost: 'One call in twenty is asked twice with the delay at the 95th percentile, and nothing is gained for a request that is slow on every replica.',
    },
    {
      name: 'Two replicas at once for every call',
      preferWhen: 'Every part of a second counts and capacity is plentiful: in the simulated calls even the median improves, 0.24 seconds against 0.29.',
      cost: 'Twice the attempts for every call: 200,000 for 100,000 calls, where the delay made 104,978.',
    },
  ],
};
